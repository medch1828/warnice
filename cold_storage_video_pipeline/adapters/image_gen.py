"""Still-image generation adapters.

Providers (set IMAGE_PROVIDER or --image-provider):
  local   Procedural Pillow placeholders (offline, free, default).
  files   Your own stills from assets/images/scene_01.png ... (scene_09a.png / scene_09b.png for the split).
  openai  OpenAI Images API (gpt-image-1). Needs OPENAI_API_KEY.

To add another provider (Imagen, Flux, Midjourney export ...), subclass `ImageProvider`,
implement `generate()`, and register it in `PROVIDERS`.
"""

from __future__ import annotations

import base64
import io
import logging
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from pathlib import Path

from PIL import Image

from adapters.placeholder_art import draw_placeholder
from config import Settings
from scene_model import Scene, Storyboard

log = logging.getLogger(__name__)

# Stills are rendered larger than the output so the local renderer can pan/zoom.
HEADROOM = 1.2


def cover_resize(img: Image.Image, size: tuple[int, int]) -> Image.Image:
    """Scale + centre-crop `img` so it exactly fills `size` (like CSS object-fit: cover)."""
    tw, th = size
    scale = max(tw / img.width, th / img.height)
    resized = img.convert("RGB").resize((max(tw, round(img.width * scale)), max(th, round(img.height * scale))),
                                        Image.LANCZOS)
    left = (resized.width - tw) // 2
    top = (resized.height - th) // 2
    return resized.crop((left, top, left + tw, top + th))


class ImageProvider(ABC):
    name: str = "base"

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    @abstractmethod
    def generate(self, prompt: str, size: tuple[int, int], placeholder: dict, label: str) -> Image.Image:
        """Return an RGB image exactly `size` for the given prompt.

        `placeholder` is the scene's offline drawing spec; `label` is e.g. "scene_03" or "scene_09a".
        """


class LocalPlaceholderProvider(ImageProvider):
    name = "local"

    def generate(self, prompt: str, size: tuple[int, int], placeholder: dict, label: str) -> Image.Image:
        return draw_placeholder(placeholder, size)


class FilesProvider(ImageProvider):
    """Use stills you made elsewhere (Midjourney, Firefly, photos ...)."""

    name = "files"

    def generate(self, prompt: str, size: tuple[int, int], placeholder: dict, label: str) -> Image.Image:
        folder = self.settings.assets_dir / "images"
        for ext in (".png", ".jpg", ".jpeg", ".webp"):
            p = folder / f"{label}{ext}"
            if p.exists():
                return cover_resize(Image.open(p), size)
        raise FileNotFoundError(f"No still for {label} in {folder} (expected {label}.png/.jpg/.webp)")


class OpenAIImageProvider(ImageProvider):
    name = "openai"
    URL = "https://api.openai.com/v1/images/generations"

    def generate(self, prompt: str, size: tuple[int, int], placeholder: dict, label: str) -> Image.Image:
        import requests

        if not self.settings.openai_api_key:
            raise RuntimeError("OPENAI_API_KEY is not set")
        api_size = "1024x1536" if size[1] > size[0] else "1536x1024"
        resp = requests.post(
            self.URL,
            headers={"Authorization": f"Bearer {self.settings.openai_api_key}"},
            json={"model": self.settings.openai_image_model, "prompt": prompt, "size": api_size, "n": 1},
            timeout=300,
        )
        resp.raise_for_status()
        data = resp.json()["data"][0]
        if "b64_json" in data:
            raw = base64.b64decode(data["b64_json"])
        else:  # some models return a URL instead
            raw = requests.get(data["url"], timeout=120).content
        return cover_resize(Image.open(io.BytesIO(raw)), size)


PROVIDERS: dict[str, type[ImageProvider]] = {
    "local": LocalPlaceholderProvider,
    "files": FilesProvider,
    "openai": OpenAIImageProvider,
}


def get_image_provider(settings: Settings) -> ImageProvider:
    try:
        return PROVIDERS[settings.image_provider](settings)
    except KeyError:
        raise ValueError(f"Unknown IMAGE_PROVIDER {settings.image_provider!r}; choose from {list(PROVIDERS)}")


@dataclass
class SceneImages:
    """Stills for one scene. `main` is always set; `halves` only for split-screen scenes."""

    main: Path
    halves: dict[str, Path] = field(default_factory=dict)


def split_half_size(size: tuple[int, int]) -> tuple[int, int]:
    """Vertical video splits top/bottom; horizontal video splits left/right."""
    w, h = size
    return (w, h // 2) if h > w else (w // 2, h)


def compose_split(a: Image.Image, b: Image.Image, size: tuple[int, int], divider: int = 8) -> Image.Image:
    """Static split-screen still (used as the input frame for image-to-video APIs)."""
    w, h = size
    out = Image.new("RGB", size, "white")
    if h > w:
        out.paste(cover_resize(a, (w, h // 2)), (0, 0))
        out.paste(cover_resize(b, (w, h - h // 2)), (0, h // 2))
        out.paste(Image.new("RGB", (w, divider), "white"), (0, h // 2 - divider // 2))
    else:
        out.paste(cover_resize(a, (w // 2, h)), (0, 0))
        out.paste(cover_resize(b, (w - w // 2, h)), (w // 2, 0))
        out.paste(Image.new("RGB", (divider, h), "white"), (w // 2 - divider // 2, 0))
    return out


def _generate_one(provider: ImageProvider, fallback: ImageProvider | None, prompt: str, size: tuple[int, int],
                  placeholder: dict, label: str) -> Image.Image:
    try:
        return provider.generate(prompt, size, placeholder, label)
    except Exception as exc:  # noqa: BLE001 - provider errors are varied (HTTP, IO, quota ...)
        if fallback is None:
            raise
        log.warning("Image provider %s failed for %s (%s); using local placeholder.", provider.name, label, exc)
        return fallback.generate(prompt, size, placeholder, label)


def generate_scene_images(board: Storyboard, settings: Settings) -> dict[int, SceneImages]:
    """Create (or reuse cached) stills for every scene."""
    provider = get_image_provider(settings)
    fallback = LocalPlaceholderProvider(settings) if settings.fallback_on_error and provider.name != "local" else None
    out_dir = settings.cache_dir / "images"
    w, h = settings.size
    big = (round(w * HEADROOM) // 2 * 2, round(h * HEADROOM) // 2 * 2)
    results: dict[int, SceneImages] = {}

    for sc in board.scenes:
        main_path = out_dir / f"{sc.slug}.png"
        halves: dict[str, Path] = {}
        if sc.split:
            hs = split_half_size(big)
            imgs: dict[str, Image.Image] = {}
            for key, half in sc.split.items():
                hp = out_dir / f"{sc.slug}{key}.png"
                if settings.force or not hp.exists():
                    log.info("Image %s%s via %s", sc.slug, key, provider.name)
                    _generate_one(provider, fallback, half.image_prompt, hs, half.placeholder, f"{sc.slug}{key}").save(hp)
                halves[key] = hp
                imgs[key] = Image.open(hp)
            if settings.force or not main_path.exists():
                compose_split(imgs["a"], imgs["b"], big).save(main_path)
        elif settings.force or not main_path.exists():
            log.info("Image %s via %s", sc.slug, provider.name)
            _generate_one(provider, fallback, sc.image_prompt, big, sc.placeholder, sc.slug).save(main_path)
        results[sc.id] = SceneImages(main=main_path, halves=halves)
    return results


def scene_prompt_sheet(scenes: list[Scene]) -> str:
    """Human-readable prompt sheet (handy when generating stills by hand)."""
    lines: list[str] = []
    for sc in scenes:
        lines.append(f"## {sc.slug}  ({sc.start:.0f}-{sc.end:.0f}s)\nIMAGE: {sc.image_prompt}\nMOTION: {sc.video_prompt}")
        for key, half in sc.split.items():
            lines.append(f"IMAGE {sc.slug}{key}: {half.image_prompt}")
        lines.append("")
    return "\n".join(lines)
