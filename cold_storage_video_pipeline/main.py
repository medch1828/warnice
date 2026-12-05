"""CLI: build the ~55 s cold-storage promo video.

Examples
  python main.py --dry-run                 # fast, offline, silent half-res preview
  python main.py --render-local            # full-res, local art + motion, edge-tts voice
  python main.py                           # use providers from .env (image/video/TTS APIs)
  python main.py --ratio 16:9 --company "FrostByte"
  python main.py --prompts                 # print every image/motion prompt and exit
"""

from __future__ import annotations

import argparse
import json
import logging
import sys
import time
from pathlib import Path

from adapters.image_gen import generate_scene_images, scene_prompt_sheet
from adapters.video_gen import generate_scene_clips
from audio_captions import CaptionRenderer, build_narration, write_srt
from compositor import render_video
from config import RATIOS, Settings
from posting_kit import build_posting_kit, write_posting_kit
from scene_model import load_storyboard

log = logging.getLogger("pipeline")


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Cold-storage promo video pipeline")
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true",
                      help="offline half-resolution preview: placeholder art, local motion, no TTS")
    mode.add_argument("--render-local", action="store_true",
                      help="full resolution with placeholder art + local motion (no paid APIs); TTS still on")
    p.add_argument("--ratio", choices=list(RATIOS), help="9:16 (default) or 16:9")
    p.add_argument("--company", help="value for {COMPANY_NAME} (default ColdGuard / $COMPANY_NAME)")
    p.add_argument("--image-provider", choices=["local", "files", "openai"])
    p.add_argument("--video-provider", choices=["local", "runway", "veo", "kling"])
    p.add_argument("--tts-provider", choices=["edge", "files", "none"])
    p.add_argument("--voice", help="edge-tts voice, e.g. en-US-AriaNeural")
    p.add_argument("--fps", type=int)
    p.add_argument("--out", type=Path, help="output MP4 path")
    p.add_argument("--force", action="store_true", help="ignore caches and regenerate everything")
    p.add_argument("--no-fallback", action="store_true", help="fail instead of falling back to local rendering")
    p.add_argument("--prompts", action="store_true", help="print the prompt sheet and exit")
    p.add_argument("-v", "--verbose", action="store_true")
    return p.parse_args(argv)


def build_settings(args: argparse.Namespace) -> Settings:
    s = Settings.from_env().with_overrides(
        ratio=args.ratio,
        company_name=args.company,
        image_provider=args.image_provider,
        video_provider=args.video_provider,
        tts_provider=args.tts_provider,
        tts_voice=args.voice,
        fps=args.fps,
        force=args.force or None,
    )
    if args.no_fallback:
        s = s.with_overrides(fallback_on_error=False)
    if args.dry_run:
        s = s.with_overrides(preview_scale=0.5, fps=args.fps or 24, image_provider="local",
                             video_provider="local", tts_provider=args.tts_provider or "none")
    elif args.render_local:
        s = s.with_overrides(image_provider="local", video_provider="local")
    return s


def default_output(s: Settings, args: argparse.Namespace) -> Path:
    if args.out:
        return args.out
    if args.dry_run:
        return s.output_dir / f"preview_dry_run_{s.ratio_tag}.mp4"
    return s.output_dir / ("final_video.mp4" if s.ratio == "9:16" else f"final_video_{s.ratio_tag}.mp4")


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    logging.basicConfig(level=logging.DEBUG if args.verbose else logging.INFO,
                        format="%(asctime)s %(levelname)-7s %(message)s", datefmt="%H:%M:%S")
    s = build_settings(args)
    board = load_storyboard(s.scenes_file, s.company_name)

    if args.prompts:
        print(scene_prompt_sheet(board.scenes))
        return 0

    s.ensure_dirs()
    out = default_output(s, args)
    out.parent.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    log.info("Building %s | %s %dx%d @%dfps | image=%s video=%s tts=%s",
             s.company_name, s.ratio, *s.size, s.fps, s.image_provider, s.video_provider, s.tts_provider)

    log.info("[1/5] Stills")
    images = generate_scene_images(board, s)

    log.info("[2/5] Image-to-video clips")
    clips = generate_scene_clips(board, images, s)

    log.info("[3/5] Narration")
    narration, scene_audio = build_narration(board, s)

    log.info("[4/5] Captions + compositing -> %s", out)
    phrases = CaptionRenderer(s).build(scene_audio, board)
    split_scene = next((sc for sc in board.scenes if sc.split), None)
    cover_at = (split_scene.start + split_scene.duration * 0.6) if split_scene else None
    render_video(board, images, clips, narration, phrases, s, out, cover_at=cover_at)

    log.info("[5/5] Posting kit, captions file, timeline")
    srt = out.with_suffix(".srt")
    write_srt(scene_audio, srt)
    cover = out.with_name(out.stem + "_cover.jpg")
    kit = build_posting_kit(board, s.company_name, out, cover if cover.exists() else None, srt, s.ratio)
    write_posting_kit(kit, out.parent)
    timeline = [
        {
            "scene": sc.id, "start": sc.start, "end": sc.end, "narration": sc.narration,
            "source": "api_clip" if clips.get(sc.id) else f"local:{sc.local_motion}",
            "words": [{"w": w.text, "start": round(w.start, 3), "end": round(w.end, 3), "highlight": w.highlight}
                      for w in sa.words],
        }
        for sc, sa in zip(board.scenes, scene_audio)
    ]
    (out.parent / f"{out.stem}_timeline.json").write_text(json.dumps(timeline, indent=2), encoding="utf-8")

    log.info("Done in %.0fs -> %s", time.time() - t0, out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
