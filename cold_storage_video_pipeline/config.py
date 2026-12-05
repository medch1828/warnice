"""Central configuration for the cold-storage promo video pipeline.

Every setting can be overridden with an environment variable (or a `.env`
file next to this module). CLI flags in `main.py` override both.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field, replace
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def _load_dotenv(path: Path) -> None:
    """Minimal .env loader (KEY=VALUE lines) so python-dotenv is not required."""
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv(ROOT / ".env")


def _env(name: str, default: str = "") -> str:
    return os.environ.get(name, default).strip()


# Output resolutions per aspect ratio.
RATIOS: dict[str, tuple[int, int]] = {
    "9:16": (1080, 1920),  # Reels / TikTok / Shorts
    "16:9": (1920, 1080),  # YouTube / LinkedIn landscape
}

# Caption colours.
CAPTION_WHITE = "#FFFFFF"
CAPTION_HIGHLIGHT = "#FFD600"
# Phrases rendered in CAPTION_HIGHLIGHT (matched case-insensitively, ignoring punctuation).
HIGHLIGHT_PHRASES: tuple[str, ...] = ("before it happened", "predict")


@dataclass(frozen=True)
class Settings:
    """Runtime settings. Build with `Settings.from_env()` then `with_overrides()`."""

    company_name: str = "ColdGuard"
    ratio: str = "9:16"
    fps: int = 30
    # x264 threads. Low by default: x264 with many threads at 1080x1920 needs a lot of RAM.
    encoder_threads: int = 4
    # Scale factor for fast previews (dry-run uses 0.5).
    preview_scale: float = 1.0

    # Providers: see adapters/ for the accepted names.
    image_provider: str = "local"   # local | files | openai
    video_provider: str = "local"   # local | runway | veo | kling
    tts_provider: str = "edge"      # edge | files | none

    tts_voice: str = "en-US-GuyNeural"
    tts_rate: str = "+10%"

    # If an API provider fails, fall back to the local renderer instead of aborting.
    fallback_on_error: bool = True
    # Re-generate cached images/clips/audio.
    force: bool = False

    # API credentials (empty = provider unavailable).
    openai_api_key: str = ""
    openai_image_model: str = "gpt-image-1"
    runway_api_key: str = ""
    runway_model: str = "gen4_turbo"
    google_api_key: str = ""
    veo_model: str = "veo-3.0-generate-001"
    kling_access_key: str = ""
    kling_secret_key: str = ""
    kling_model: str = "kling-v2-1"
    kling_base_url: str = "https://api-singapore.klingai.com"

    font_path: str = ""

    # Paths.
    scenes_file: Path = ROOT / "scenes.json"
    assets_dir: Path = ROOT / "assets"
    output_dir: Path = ROOT / "output"

    extra: dict[str, str] = field(default_factory=dict)

    # ------------------------------------------------------------------ helpers
    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            company_name=_env("COMPANY_NAME", "ColdGuard"),
            ratio=_env("VIDEO_RATIO", "9:16"),
            fps=int(_env("VIDEO_FPS", "30")),
            encoder_threads=int(_env("ENCODER_THREADS", "4")),
            image_provider=_env("IMAGE_PROVIDER", "local").lower(),
            video_provider=_env("VIDEO_PROVIDER", "local").lower(),
            tts_provider=_env("TTS_PROVIDER", "edge").lower(),
            tts_voice=_env("TTS_VOICE", "en-US-GuyNeural"),
            tts_rate=_env("TTS_RATE", "+10%"),
            fallback_on_error=_env("FALLBACK_ON_ERROR", "1") not in ("0", "false", "no"),
            openai_api_key=_env("OPENAI_API_KEY"),
            openai_image_model=_env("OPENAI_IMAGE_MODEL", "gpt-image-1"),
            runway_api_key=_env("RUNWAYML_API_SECRET") or _env("RUNWAY_API_KEY"),
            runway_model=_env("RUNWAY_MODEL", "gen4_turbo"),
            google_api_key=_env("GEMINI_API_KEY") or _env("GOOGLE_API_KEY"),
            veo_model=_env("VEO_MODEL", "veo-3.0-generate-001"),
            kling_access_key=_env("KLING_ACCESS_KEY"),
            kling_secret_key=_env("KLING_SECRET_KEY"),
            kling_model=_env("KLING_MODEL", "kling-v2-1"),
            kling_base_url=_env("KLING_BASE_URL", "https://api-singapore.klingai.com"),
            font_path=_env("CAPTION_FONT"),
        )

    def with_overrides(self, **kwargs: object) -> "Settings":
        clean = {k: v for k, v in kwargs.items() if v is not None}
        return replace(self, **clean)  # type: ignore[arg-type]

    @property
    def size(self) -> tuple[int, int]:
        """Final output (width, height), after preview scaling (kept even for H.264)."""
        if self.ratio not in RATIOS:
            raise ValueError(f"Unsupported ratio {self.ratio!r}; use one of {list(RATIOS)}")
        w, h = RATIOS[self.ratio]
        s = self.preview_scale
        return (int(w * s) // 2 * 2, int(h * s) // 2 * 2)

    @property
    def is_vertical(self) -> bool:
        w, h = self.size
        return h > w

    @property
    def ratio_tag(self) -> str:
        return self.ratio.replace(":", "x")

    # Cache folders are split per ratio so 9:16 and 16:9 builds don't collide.
    @property
    def cache_dir(self) -> Path:
        return self.output_dir / "cache" / self.ratio_tag

    def ensure_dirs(self) -> None:
        for sub in ("images", "clips", "audio"):
            (self.cache_dir / sub).mkdir(parents=True, exist_ok=True)
        self.output_dir.mkdir(parents=True, exist_ok=True)


def find_font(preferred: str = "") -> str | None:
    """Return a bold TTF path that exists on this machine, or None (Pillow default)."""
    candidates = [
        preferred,
        str(ROOT / "assets" / "fonts" / "caption.ttf"),
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/segoeuib.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/Library/Fonts/Arial Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ]
    for c in candidates:
        if c and Path(c).exists():
            return c
    return None
