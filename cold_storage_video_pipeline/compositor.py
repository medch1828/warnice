"""Frame-accurate compositor: scene visuals + crossfades + captions + logo, piped to ffmpeg.

Each scene gets a `FrameSource` that returns a PIL frame for any local time t:
  * LocalMotionSource  animates a still (ken_burns_in/out, pan_right, shake, shake_light,
                       pulse_glow, split_screen, logo_reveal)
  * ClipSource         plays an API-generated clip, normalised to the exact scene length

Frames are streamed as raw RGB into one ffmpeg process that also muxes the narration,
so nothing large is held in memory and timing is exact to the frame.
"""

from __future__ import annotations

import logging
import math
import subprocess
from abc import ABC, abstractmethod
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

from adapters.image_gen import SceneImages, split_half_size
from audio_captions import CaptionRenderer, Phrase, ffmpeg_exe, run_ffmpeg
from config import Settings, find_font
from scene_model import Scene, Storyboard

log = logging.getLogger(__name__)

CROSSFADE = 0.30   # seconds of blend at the end of each scene into the next
FADE_IN = 0.30     # from black at the very start
FADE_OUT = 0.50    # to black at the very end


def ease(x: float) -> float:
    """Smoothstep easing on [0, 1]."""
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def ease_out(x: float) -> float:
    x = min(1.0, max(0.0, x))
    return 1 - (1 - x) ** 3


# ============================================================================ frame sources
class FrameSource(ABC):
    def __init__(self, size: tuple[int, int], duration: float) -> None:
        self.size = size
        self.duration = duration

    @abstractmethod
    def frame(self, t: float) -> Image.Image:
        """RGB frame of exactly `self.size` at local time t (0 <= t < duration)."""

    def close(self) -> None:
        pass


class LocalMotionSource(FrameSource):
    """Animates a still (rendered with ~20% headroom) without any API."""

    def __init__(self, size: tuple[int, int], duration: float, images: SceneImages, motion: str) -> None:
        super().__init__(size, duration)
        self.motion = motion
        self.big = Image.open(images.main).convert("RGB")
        self.halves = {k: Image.open(p).convert("RGB") for k, p in images.halves.items()}
        if motion == "pulse_glow":
            self.bright = ImageEnhance.Brightness(self.big).enhance(1.45)

    # Crop window helpers -------------------------------------------------------
    def _window(self, img: Image.Image, zoom: float, fx: float = 0.5, fy: float = 0.5,
                dx: float = 0.0, dy: float = 0.0) -> tuple[float, float, float, float]:
        """Crop box for a zoom level (1 = whole image) centred at fractional (fx, fy) + pixel offset."""
        W, H = self.size
        bw, bh = img.size
        # Largest box with the output aspect ratio that fits in the image, then zoomed.
        base = min(bw / W, bh / H)
        cw, ch = W * base / zoom, H * base / zoom
        cx = min(max(cw / 2, fx * bw + dx), bw - cw / 2)
        cy = min(max(ch / 2, fy * bh + dy), bh - ch / 2)
        return (cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2)

    def _crop(self, img: Image.Image, box: tuple[float, float, float, float], size: tuple[int, int] | None = None) -> Image.Image:
        return img.resize(size or self.size, Image.BILINEAR, box=box)

    def frame(self, t: float) -> Image.Image:
        p = t / self.duration
        m = self.motion
        W, H = self.size
        if m == "ken_burns_in":
            return self._crop(self.big, self._window(self.big, 1.0 + 0.16 * ease(p)))
        if m == "ken_burns_out":
            return self._crop(self.big, self._window(self.big, 1.16 - 0.16 * ease(p)))
        if m == "pan_right":
            return self._crop(self.big, self._window(self.big, 1.12, fx=0.42 + 0.16 * ease(p)))
        if m in ("shake", "shake_light"):
            strong = m == "shake"
            amp = (0.010 if strong else 0.006) * W
            if strong:
                amp *= 0.4 + 0.6 * p  # tension builds through the scene
                on = 1.0
            else:  # phone buzz: 0.45 s bursts
                on = 1.0 if (t % 0.9) < 0.45 else 0.0
            dx = amp * on * (math.sin(t * 61.0) + 0.5 * math.sin(t * 97.0))
            dy = amp * on * (math.cos(t * 53.0) + 0.5 * math.sin(t * 89.0))
            return self._crop(self.big, self._window(self.big, 1.08 + 0.05 * p, dx=dx, dy=dy))
        if m == "pulse_glow":
            box = self._window(self.big, 1.0 + 0.14 * ease(p))
            base = self._crop(self.big, box)
            glow = 0.5 + 0.5 * math.sin(t * 2 * math.pi * 1.2)
            return Image.blend(base, self._crop(self.bright, box), 0.45 * glow * min(1.0, t / 0.6))
        if m == "split_screen":
            return self._split(t)
        if m == "logo_reveal":
            bob = math.sin(t * 2 * math.pi * 0.9) * 0.008 * H
            return self._crop(self.big, self._window(self.big, 1.05 + 0.05 * ease(p), dy=-bob))
        log.warning("Unknown local_motion %r, using ken_burns_in", m)
        return self._crop(self.big, self._window(self.big, 1.0 + 0.16 * ease(p)))

    def _split(self, t: float) -> Image.Image:
        W, H = self.size
        out = Image.new("RGB", self.size, (255, 255, 255))
        if not self.halves:
            return self._crop(self.big, self._window(self.big, 1.05))
        hw, hh = split_half_size(self.size)
        slide = ease_out(t / 0.7)
        zoom = 1.02 + 0.06 * (t / self.duration)
        size_b = (W, H - hh) if H > W else (W - hw, H)
        a = self._crop(self.halves["a"], self._window_for(self.halves["a"], (hw, hh), zoom), (hw, hh))
        b = self._crop(self.halves["b"], self._window_for(self.halves["b"], size_b, zoom), size_b)
        if H > W:  # top / bottom
            out.paste(a, (int(-W * (1 - slide)), 0))
            out.paste(b, (int(W * (1 - slide)), hh))
            ImageDraw.Draw(out).rectangle([0, hh - 4, W, hh + 4], fill="white")
        else:      # left / right
            out.paste(a, (0, int(-H * (1 - slide))))
            out.paste(b, (hw, int(H * (1 - slide))))
            ImageDraw.Draw(out).rectangle([hw - 4, 0, hw + 4, H], fill="white")
        return out

    @staticmethod
    def _window_for(img: Image.Image, size: tuple[int, int], zoom: float) -> tuple[float, float, float, float]:
        W, H = size
        base = min(img.width / W, img.height / H)
        cw, ch = W * base / zoom, H * base / zoom
        cx, cy = img.width / 2, img.height / 2
        return (cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2)


class ClipSource(FrameSource):
    """Streams an API clip that was normalised (size, fps, exact length) by ffmpeg."""

    def __init__(self, size: tuple[int, int], duration: float, clip: Path, fps: int, work: Path) -> None:
        super().__init__(size, duration)
        self.fps = fps
        self.norm = self._normalise(clip, work)
        self.proc: subprocess.Popen[bytes] | None = None
        self.idx = -1
        self.last: Image.Image | None = None

    def _normalise(self, clip: Path, work: Path) -> Path:
        import imageio_ffmpeg

        W, H = self.size
        out = work / f"{clip.stem}_{W}x{H}_{self.fps}.mp4"
        if out.exists() and out.stat().st_mtime >= clip.stat().st_mtime:
            return out
        _, secs = imageio_ffmpeg.count_frames_and_secs(str(clip))
        stretch = max(1.0, self.duration / max(secs, 0.1))  # slow down short clips, trim long ones
        vf = (f"setpts={stretch:.5f}*PTS,scale={W}:{H}:force_original_aspect_ratio=increase,"
              f"crop={W}:{H},fps={self.fps}")
        run_ffmpeg(["-i", str(clip), "-an", "-vf", vf, "-t", f"{self.duration:.3f}",
                    "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", "-threads", "4", str(out)])
        return out

    def _open(self) -> None:
        W, H = self.size
        self.proc = subprocess.Popen(
            [ffmpeg_exe(), "-loglevel", "error", "-i", str(self.norm), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
            stdout=subprocess.PIPE,
        )

    def frame(self, t: float) -> Image.Image:
        W, H = self.size
        want = int(t * self.fps)
        if self.proc is None:
            self._open()
        assert self.proc and self.proc.stdout
        while self.idx < want:
            raw = self.proc.stdout.read(W * H * 3)
            if len(raw) < W * H * 3:
                break  # clip ended early: hold last frame
            self.last = Image.frombytes("RGB", (W, H), raw)
            self.idx += 1
        # Copy: callers paste captions/logo onto the returned frame.
        return self.last.copy() if self.last is not None else Image.new("RGB", self.size)

    def first_frame(self) -> Image.Image:
        W, H = self.size
        raw = subprocess.run(
            [ffmpeg_exe(), "-loglevel", "error", "-i", str(self.norm), "-frames:v", "1",
             "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
        return Image.frombytes("RGB", (W, H), raw[: W * H * 3])

    def close(self) -> None:
        if self.proc:
            self.proc.kill()
            self.proc.wait()


# ============================================================================ logo overlay
class LogoOverlay:
    """Company name card for the final scene (assets/logo.png is used if present)."""

    def __init__(self, settings: Settings) -> None:
        W, H = settings.size
        self.size = settings.size
        logo_file = settings.assets_dir / "logo.png"
        if logo_file.exists():
            logo = Image.open(logo_file).convert("RGBA")
            logo.thumbnail((int(W * 0.7), int(H * 0.18)), Image.LANCZOS)
            self.card = logo
        else:
            self.card = self._text_logo(settings.company_name, W, H)
        self.center = (W // 2, int(H * (0.20 if H > W else 0.22)))

    @staticmethod
    def _text_logo(name: str, W: int, H: int) -> Image.Image:
        from PIL import ImageFont

        px = int(min(W, H) * 0.15)
        path = find_font()
        font = ImageFont.truetype(path, px) if path else ImageFont.load_default(size=px)
        small = ImageFont.truetype(path, px // 3) if path else ImageFont.load_default(size=px // 3)
        tw = int(font.getlength(name))
        tag = "COLD-CHAIN INTELLIGENCE"
        sw = int(small.getlength(tag))
        cw, ch = max(tw, sw) + px, int(px * 2.0)
        card = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        glow = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        ImageDraw.Draw(glow).text((cw // 2, int(px * 0.7)), name, font=font, fill=(120, 220, 255, 200), anchor="mm")
        card.alpha_composite(glow.filter(ImageFilter.GaussianBlur(px // 6)))
        d = ImageDraw.Draw(card)
        d.text((cw // 2, int(px * 0.7)), name, font=font, fill="white", anchor="mm")
        d.text((cw // 2, int(px * 1.55)), tag, font=small, fill=(140, 230, 230), anchor="mm")
        return card

    def apply(self, frame: Image.Image, t: float) -> Image.Image:
        """Scale-in + fade between t=0.2s and t=0.9s of the scene."""
        p = ease_out((t - 0.2) / 0.7)
        if p <= 0:
            return frame
        s = 0.85 + 0.15 * p
        card = self.card.resize((max(1, int(self.card.width * s)), max(1, int(self.card.height * s))), Image.BILINEAR)
        if p < 1:
            alpha = card.getchannel("A").point(lambda a: int(a * p))
            card.putalpha(alpha)
        x = self.center[0] - card.width // 2
        y = self.center[1] - card.height // 2
        frame.paste(card, (x, y), card)
        return frame


# ============================================================================ main render
def make_source(sc: Scene, settings: Settings, images: SceneImages, clip: Path | None) -> FrameSource:
    if clip is not None:
        return ClipSource(settings.size, sc.duration, clip, settings.fps, settings.cache_dir / "clips")
    return LocalMotionSource(settings.size, sc.duration, images, sc.local_motion)


def render_video(board: Storyboard, images: dict[int, SceneImages], clips: dict[int, Path | None],
                 narration: Path, phrases: list[Phrase], settings: Settings, out: Path,
                 cover_at: float | None = None) -> Path:
    W, H = settings.size
    fps = settings.fps
    total_frames = round(board.total_duration * fps)
    logo = LogoOverlay(settings)
    cover_path = out.with_name(out.stem + "_cover.jpg")

    cmd = [
        ffmpeg_exe(), "-hide_banner", "-loglevel", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-",
        "-i", str(narration),
        "-map", "0:v", "-map", "1:a",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
        "-threads", str(settings.encoder_threads),
        "-c:a", "aac", "-b:a", "192k",
        "-t", f"{board.total_duration:.3f}", "-movflags", "+faststart", str(out),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    assert proc.stdin is not None

    scenes = board.scenes
    sources: dict[int, FrameSource] = {}
    first_frames: dict[int, Image.Image] = {}

    def source(i: int) -> FrameSource:
        sc = scenes[i]
        if sc.id not in sources:
            sources[sc.id] = make_source(sc, settings, images[sc.id], clips.get(sc.id))
        return sources[sc.id]

    def first_frame(i: int) -> Image.Image:
        sc = scenes[i]
        if sc.id not in first_frames:
            src = source(i)
            first_frames[sc.id] = src.first_frame() if isinstance(src, ClipSource) else src.frame(0.0)
            if sc.overlay_logo:
                first_frames[sc.id] = logo.apply(first_frames[sc.id], 0.0)
        return first_frames[sc.id].copy()

    try:
        si = 0
        for n in range(total_frames):
            t = n / fps
            while si < len(scenes) - 1 and t >= scenes[si + 1].start - 1e-9:
                sources.pop(scenes[si].id).close()
                si += 1
            sc = scenes[si]
            lt = t - sc.start
            frame = source(si).frame(lt)
            if sc.overlay_logo:
                frame = logo.apply(frame, lt)

            # Crossfade into the next scene's first frame.
            if si < len(scenes) - 1 and sc.end - t < CROSSFADE:
                a = 1.0 - (sc.end - t) / CROSSFADE
                frame = Image.blend(frame, first_frame(si + 1), ease(a))

            # Global fade in / out.
            if t < FADE_IN:
                frame = Image.blend(Image.new("RGB", (W, H)), frame, ease(t / FADE_IN))
            elif board.total_duration - t < FADE_OUT:
                frame = Image.blend(Image.new("RGB", (W, H)), frame, ease((board.total_duration - t) / FADE_OUT))

            cap = CaptionRenderer.frame_for(phrases, t)
            if cap is not None:
                img, pos = cap
                frame.paste(img, pos, img)

            if cover_at is not None and n == round(cover_at * fps):
                frame.save(cover_path, quality=92)
            proc.stdin.write(frame.tobytes())
            if n % (fps * 5) == 0:
                log.info("  frame %d/%d (%.0fs)", n, total_frames, t)
    finally:
        for s in sources.values():
            s.close()
        proc.stdin.close()
        code = proc.wait()
    if code != 0:
        raise RuntimeError(f"ffmpeg encoder exited with code {code}")
    return out
