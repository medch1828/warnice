"""Narration audio (TTS or your own files), word timings, and styled captions.

Narration providers (TTS_PROVIDER or --tts-provider):
  edge   Microsoft Edge neural voices via `edge-tts` (free, needs internet). Gives word timings.
  files  Your own recordings: assets/audio/scene_01.mp3 (or .wav/.m4a) ... scene_10.
  none   Silent track; caption timings are estimated from text length.

Each scene's narration is placed at `scene.start + LEAD_IN` and, if it would run
past the scene end, sped up with ffmpeg `atempo` so the 55 s pacing never drifts.
"""

from __future__ import annotations

import asyncio
import hashlib
import logging
import re
import shutil
import subprocess
import wave
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from config import CAPTION_HIGHLIGHT, CAPTION_WHITE, HIGHLIGHT_PHRASES, Settings, find_font
from scene_model import Scene, Storyboard

log = logging.getLogger(__name__)

SAMPLE_RATE = 48_000
LEAD_IN = 0.10      # seconds of silence before each scene's line
TAIL_GAP = 0.15     # minimum silence left at the end of each scene
MUSIC_GAIN = 0.12   # background music level under the voice (assets/music.mp3, optional)


# ---------------------------------------------------------------------------- ffmpeg helpers
@lru_cache(maxsize=1)
def ffmpeg_exe() -> str:
    """System ffmpeg if on PATH, else the binary bundled with imageio-ffmpeg."""
    found = shutil.which("ffmpeg")
    if found:
        return found
    import imageio_ffmpeg

    return imageio_ffmpeg.get_ffmpeg_exe()


def run_ffmpeg(args: list[str]) -> None:
    cmd = [ffmpeg_exe(), "-hide_banner", "-loglevel", "error", "-y", *args]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg failed: {' '.join(cmd)}\n{proc.stderr}")


def _atempo_chain(factor: float) -> str:
    """atempo accepts 0.5–2.0 per stage; chain stages for larger factors."""
    parts: list[str] = []
    while factor > 2.0:
        parts.append("atempo=2.0")
        factor /= 2.0
    while factor < 0.5:
        parts.append("atempo=0.5")
        factor /= 0.5
    parts.append(f"atempo={factor:.5f}")
    return ",".join(parts)


def to_wav(src: Path, dst: Path, tempo: float = 1.0) -> Path:
    args = ["-i", str(src)]
    if abs(tempo - 1.0) > 1e-3:
        args += ["-filter:a", _atempo_chain(tempo)]
    run_ffmpeg([*args, "-ar", str(SAMPLE_RATE), "-ac", "2", "-c:a", "pcm_s16le", str(dst)])
    return dst


def read_wav(path: Path) -> np.ndarray:
    """Return float32 array shaped (samples, 2)."""
    with wave.open(str(path), "rb") as w:
        assert w.getsampwidth() == 2 and w.getframerate() == SAMPLE_RATE, f"unexpected wav format: {path}"
        data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
        return data.reshape(-1, w.getnchannels())


def write_wav(path: Path, data: np.ndarray) -> None:
    pcm = (np.clip(data, -1.0, 1.0) * 32767).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(pcm.shape[1])
        w.setsampwidth(2)
        w.setframerate(SAMPLE_RATE)
        w.writeframes(pcm.tobytes())


def wav_duration(path: Path) -> float:
    with wave.open(str(path), "rb") as w:
        return w.getnframes() / w.getframerate()


# ---------------------------------------------------------------------------- data types
@dataclass(frozen=True)
class WordTiming:
    text: str          # word as written in the script (with punctuation)
    start: float       # global seconds
    end: float
    highlight: bool = False


@dataclass(frozen=True)
class SceneAudio:
    scene_id: int
    wav: Path | None   # None when silent
    words: list[WordTiming]


# ---------------------------------------------------------------------------- highlighting
def _norm(word: str) -> str:
    return re.sub(r"[^a-z0-9']", "", word.lower())


def highlight_mask(words: list[str], phrases: tuple[str, ...] = HIGHLIGHT_PHRASES) -> list[bool]:
    """Deterministically flag words that belong to a highlight phrase.

    * Multi-word phrases ("before it happened") must match consecutive words exactly
      (case-insensitive, punctuation ignored).
    * Single-word phrases ("predict") match the whole word or its inflections
      (predicts, predicted, predicting, prediction), case-insensitive.
    """
    norm = [_norm(w) for w in words]
    mask = [False] * len(words)
    for phrase in phrases:
        target = [_norm(p) for p in phrase.split()]
        n = len(target)
        for i in range(len(norm) - n + 1):
            window = norm[i : i + n]
            if n == 1:
                ok = re.fullmatch(rf"{re.escape(target[0])}(s|ed|ing|ion|ions)?", window[0]) is not None
            else:
                ok = window == target
            if ok:
                for j in range(i, i + n):
                    mask[j] = True
    return mask


# ---------------------------------------------------------------------------- TTS
async def _edge_tts(text: str, voice: str, rate: str, mp3: Path) -> list[tuple[str, float, float]]:
    import edge_tts

    try:
        comm = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    except TypeError:  # edge-tts < 7 has no `boundary` arg and emits word boundaries by default
        comm = edge_tts.Communicate(text, voice, rate=rate)
    bounds: list[tuple[str, float, float]] = []
    with mp3.open("wb") as fh:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                fh.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = chunk["offset"] / 1e7  # 100-ns ticks
                bounds.append((chunk["text"], start, start + chunk["duration"] / 1e7))
    return bounds


def _estimate_timings(words: list[str], t0: float, t1: float) -> list[tuple[float, float]]:
    """Spread words over [t0, t1] proportionally to length (+ pause weight after punctuation)."""
    weights = [len(w) + 2 + (3 if w[-1] in ".,!?:" else 0) for w in words]
    total = sum(weights)
    out: list[tuple[float, float]] = []
    t = t0
    for w in weights:
        d = (t1 - t0) * w / total
        out.append((t, t + d * 0.9))
        t += d
    return out


def _align(words: list[str], bounds: list[tuple[str, float, float]]) -> list[tuple[float, float]]:
    """Map TTS word boundaries onto script words. Falls back to estimation on mismatch."""
    if len(bounds) == len(words):
        return [(b[1], b[2]) for b in bounds]
    log.debug("Word boundary count mismatch (%d vs %d); estimating.", len(bounds), len(words))
    if bounds:
        return _estimate_timings(words, bounds[0][1], bounds[-1][2])
    return _estimate_timings(words, 0.0, max(0.5, len(words) / 2.6))


def tighten_pauses(data: np.ndarray, bounds: list[tuple[str, float, float]],
                   word_gap: float = 0.08, sentence_gap: float = 0.20, pad: float = 0.05
                   ) -> tuple[np.ndarray, list[tuple[str, float, float]]]:
    """Cut leading/trailing silence and cap pauses between words, using TTS word timings.

    Cuts only fall inside silences between words (keeping `pad` around speech), so the
    voice itself is untouched; word timings are remapped onto the shortened audio.
    """
    if not bounds:
        return data, bounds
    total = len(data) / SAMPLE_RATE
    cuts: list[tuple[float, float]] = [(0.0, max(0.0, bounds[0][1] - pad))]
    for (text, _, end), (_, nstart, _) in zip(bounds, bounds[1:]):
        keep = sentence_gap if text and text[-1] in ".!?:," else word_gap
        gap = nstart - end
        if gap > keep:
            mid = end + gap / 2
            cuts.append((mid - (gap - keep) / 2, mid + (gap - keep) / 2))
    cuts.append((min(total, bounds[-1][2] + 2 * pad), total))
    cuts = [(a, b) for a, b in cuts if b - a > 1e-3]

    def remap(t: float) -> float:
        removed = sum(min(b, t) - a for a, b in cuts if a < t)
        return t - removed

    keep_mask = np.ones(len(data), dtype=bool)
    for a, b in cuts:
        keep_mask[int(a * SAMPLE_RATE): int(b * SAMPLE_RATE)] = False
    return data[keep_mask], [(w, remap(a), remap(b)) for w, a, b in bounds]


def _source_audio(sc: Scene, settings: Settings, work: Path) -> tuple[Path | None, list[tuple[str, float, float]]]:
    """Get the raw narration file for a scene (before tempo fitting)."""
    if settings.tts_provider == "none":
        return None, []
    if settings.tts_provider == "files":
        for ext in (".wav", ".mp3", ".m4a", ".aac", ".flac"):
            p = settings.assets_dir / "audio" / f"{sc.slug}{ext}"
            if p.exists():
                return p, []
        log.warning("No narration file for %s in assets/audio; scene will be silent.", sc.slug)
        return None, []
    if settings.tts_provider == "edge":
        key = hashlib.sha1(f"{sc.narration}|{settings.tts_voice}|{settings.tts_rate}".encode()).hexdigest()[:10]
        mp3 = work / f"{sc.slug}_{key}.mp3"
        timings = work / f"{sc.slug}_{key}.words"
        if mp3.exists() and timings.exists() and not settings.force:
            bounds = [(a, float(b), float(c)) for a, b, c in
                      (line.split("\t") for line in timings.read_text(encoding="utf-8").splitlines() if line)]
            return mp3, bounds
        bounds = asyncio.run(_edge_tts(sc.narration, settings.tts_voice, settings.tts_rate, mp3))
        timings.write_text("\n".join(f"{a}\t{b}\t{c}" for a, b, c in bounds), encoding="utf-8")
        return mp3, bounds
    raise ValueError(f"Unknown TTS_PROVIDER {settings.tts_provider!r}")


def build_narration(board: Storyboard, settings: Settings) -> tuple[Path, list[SceneAudio]]:
    """Create per-scene narration, fit it into each scene slot, and mix one master WAV."""
    work = settings.cache_dir / "audio"
    work.mkdir(parents=True, exist_ok=True)
    total = np.zeros((int(board.total_duration * SAMPLE_RATE), 2), dtype=np.float32)
    scene_audio: list[SceneAudio] = []

    for sc in board.scenes:
        words = sc.narration.split()
        mask = highlight_mask(words)
        slot = sc.duration - LEAD_IN - TAIL_GAP
        try:
            src, bounds = _source_audio(sc, settings, work)
        except Exception as exc:  # noqa: BLE001 - network / TTS errors
            if not settings.fallback_on_error:
                raise
            log.warning("TTS failed for %s (%s); scene will be silent.", sc.slug, exc)
            src, bounds = None, []

        if src is None:
            spans = _estimate_timings(words, 0.0, slot)
            wav = None
        else:
            raw_wav = to_wav(src, work / f"{sc.slug}_raw.wav")
            if bounds:  # TTS with word timings: drop dead air first, then measure
                tight, bounds = tighten_pauses(read_wav(raw_wav), bounds)
                write_wav(raw_wav, tight)
            dur = wav_duration(raw_wav)
            tempo = max(1.0, dur / slot)  # only ever speed up, never slow the voice down
            if tempo > 1.0:
                log.info("%s narration %.2fs > slot %.2fs: speeding up x%.3f", sc.slug, dur, slot, tempo)
                if tempo > 1.25:
                    log.warning("%s needs x%.2f speed-up; consider shortening the line or TTS_RATE.", sc.slug, tempo)
            wav = to_wav(raw_wav, work / f"{sc.slug}_fit.wav", tempo) if tempo > 1.0 else raw_wav
            spans = [(a / tempo, b / tempo) for a, b in _align(words, bounds)] if bounds else \
                _estimate_timings(words, 0.0, min(slot, wav_duration(wav)))
            data = read_wav(wav)
            off = int((sc.start + LEAD_IN) * SAMPLE_RATE)
            end = min(len(total), off + len(data))
            total[off:end] += data[: end - off]

        offset = sc.start + LEAD_IN
        timings = [WordTiming(w, offset + a, offset + b, hl) for w, (a, b), hl in zip(words, spans, mask)]
        scene_audio.append(SceneAudio(sc.id, wav, timings))

    total = _mix_music(total, settings)
    master = settings.cache_dir / "audio" / "narration_master.wav"
    write_wav(master, total)
    return master, scene_audio


def _mix_music(voice: np.ndarray, settings: Settings) -> np.ndarray:
    """Optional bed music from assets/music.(mp3|wav), looped/trimmed and faded out."""
    for ext in (".mp3", ".wav", ".m4a"):
        src = settings.assets_dir / f"music{ext}"
        if src.exists():
            music = read_wav(to_wav(src, settings.cache_dir / "audio" / "music.wav"))
            reps = int(np.ceil(len(voice) / max(1, len(music))))
            music = np.tile(music, (reps, 1))[: len(voice)] * MUSIC_GAIN
            fade = int(1.5 * SAMPLE_RATE)
            music[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]
            return voice + music
    return voice


# ---------------------------------------------------------------------------- captions
@dataclass
class Phrase:
    words: list[WordTiming]
    show_from: float
    show_until: float
    frames: list[Image.Image]  # frames[k] = phrase with first k+1 words revealed
    pos: tuple[int, int]       # top-left paste position


def group_phrases(words: list[WordTiming], max_words: int) -> list[list[WordTiming]]:
    """Split a scene's words into short caption phrases.

    Breaks after sentence punctuation or when `max_words` is reached, but never
    splits a highlighted span ("before it happened" always stays together).
    """
    groups: list[list[WordTiming]] = []
    cur: list[WordTiming] = []
    for i, w in enumerate(words):
        cur.append(w)
        nxt = words[i + 1] if i + 1 < len(words) else None
        inside_highlight = w.highlight and nxt is not None and nxt.highlight
        punct = w.text[-1] in ".!?:,"
        if nxt is None or (not inside_highlight and (punct or len(cur) >= max_words)):
            groups.append(cur)
            cur = []
    return groups


class CaptionRenderer:
    """Pre-renders caption images so per-frame cost is a single paste."""

    def __init__(self, settings: Settings) -> None:
        self.W, self.H = settings.size
        vertical = settings.is_vertical
        self.font_px = int((0.066 if vertical else 0.040) * self.W)
        font_path = find_font(settings.font_path)
        self.font = ImageFont.truetype(font_path, self.font_px) if font_path else ImageFont.load_default(size=self.font_px)
        self.stroke = max(2, self.font_px // 12)
        self.max_words = 4 if vertical else 6
        self.max_width = int(0.86 * self.W)
        self.center_y = int((0.70 if vertical else 0.84) * self.H)
        self.pad = int(self.font_px * 0.35)
        self.line_gap = int(self.font_px * 0.18)
        self.space = self.font.getlength(" ")

    def _layout(self, words: list[WordTiming]) -> list[list[tuple[WordTiming, float]]]:
        """Wrap words into lines; returns [[(word, width), ...], ...]."""
        lines: list[list[tuple[WordTiming, float]]] = [[]]
        width = 0.0
        for w in words:
            ww = self.font.getlength(w.text)
            if lines[-1] and width + self.space + ww > self.max_width - 2 * self.pad:
                lines.append([])
                width = 0.0
            width += (self.space if lines[-1] else 0) + ww
            lines[-1].append((w, ww))
        return lines

    def _render(self, lines: list[list[tuple[WordTiming, float]]], reveal: int) -> Image.Image:
        line_h = self.font_px + self.line_gap
        widths = [sum(ww for _, ww in ln) + self.space * (len(ln) - 1) for ln in lines]
        box_w = int(max(widths) + 2 * self.pad + 2 * self.stroke)
        box_h = int(len(lines) * line_h - self.line_gap + 2 * self.pad + 2 * self.stroke)
        img = Image.new("RGBA", (box_w, box_h), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        # Dark translucent box behind the full phrase (stable size while words reveal).
        d.rounded_rectangle([0, 0, box_w - 1, box_h - 1], radius=int(self.font_px * 0.3), fill=(0, 0, 0, 150))
        k = 0
        y = self.pad + self.stroke
        for ln, lw in zip(lines, widths):
            x = (box_w - lw) / 2
            for w, ww in ln:
                if k < reveal:
                    color = CAPTION_HIGHLIGHT if w.highlight else CAPTION_WHITE
                    d.text((x, y), w.text, font=self.font, fill=color,
                           stroke_width=self.stroke, stroke_fill=(0, 0, 0))
                x += ww + self.space
                k += 1
            y += line_h
        return img

    def build(self, scene_audio: list[SceneAudio], board: Storyboard) -> list[Phrase]:
        phrases: list[Phrase] = []
        ends = {sc.id: sc.end for sc in board.scenes}
        for sa in scene_audio:
            groups = group_phrases(sa.words, self.max_words)
            for gi, g in enumerate(groups):
                if gi + 1 < len(groups):  # hold until the next phrase starts
                    show_until = groups[gi + 1][0].start
                else:  # last phrase of the scene: linger briefly, never past the cut
                    show_until = min(ends[sa.scene_id], g[-1].end + 0.8)
                lines = self._layout(g)
                frames = [self._render(lines, k + 1) for k in range(len(g))]
                fw, fh = frames[0].size
                pos = ((self.W - fw) // 2, self.center_y - fh // 2)
                phrases.append(Phrase(g, g[0].start, show_until, frames, pos))
        return phrases

    @staticmethod
    def frame_for(phrases: list[Phrase], t: float) -> tuple[Image.Image, tuple[int, int]] | None:
        for p in phrases:
            if p.show_from <= t < p.show_until:
                k = sum(1 for w in p.words if w.start <= t) - 1
                return p.frames[max(0, k)], p.pos
        return None


def write_srt(scene_audio: list[SceneAudio], path: Path, max_words: int = 6) -> None:
    """Plain SRT (no colours) for platforms that want an uploaded caption file."""

    def ts(t: float) -> str:
        ms = int(round(t * 1000))
        return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"

    n = 0
    out: list[str] = []
    for sa in scene_audio:
        for g in group_phrases(sa.words, max_words):
            n += 1
            out.append(f"{n}\n{ts(g[0].start)} --> {ts(g[-1].end + 0.2)}\n{' '.join(w.text for w in g)}\n")
    path.write_text("\n".join(out), encoding="utf-8")
