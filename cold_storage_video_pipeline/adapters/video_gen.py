"""Image-to-video adapters (Runway, Veo, Kling) plus the local fallback.

Each provider takes a scene still + motion prompt and returns an MP4 clip. The
compositor then normalises every clip to the exact scene length, so providers
can return 5 s / 8 s / 10 s clips without breaking the 55 s timeline.

Providers (set VIDEO_PROVIDER or --video-provider):
  local   No API call. Returns None, and the compositor animates the still itself
          (Ken Burns, shake, glow pulse, split-screen slide, logo reveal).
  runway  Runway API, image_to_video.     Needs RUNWAYML_API_SECRET.
  veo     Google Veo via google-genai.    Needs GEMINI_API_KEY (pip install google-genai).
  kling   Kling AI image2video.           Needs KLING_ACCESS_KEY + KLING_SECRET_KEY.

The request formats follow each vendor's public docs at the time of writing.
Model names and parameters change often: check the docs and adjust the
`_submit` methods (or the *_MODEL env vars) before a paid run.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import io
import json
import logging
import time
from abc import ABC, abstractmethod
from pathlib import Path

from PIL import Image

from adapters.image_gen import SceneImages
from config import Settings
from scene_model import Scene, Storyboard

log = logging.getLogger(__name__)

POLL_SECONDS = 8
TIMEOUT_SECONDS = 15 * 60


def _jpeg_bytes(path: Path, max_side: int = 1536) -> bytes:
    """Re-encode a still as JPEG (smaller uploads, all vendors accept it)."""
    img = Image.open(path).convert("RGB")
    img.thumbnail((max_side, max_side), Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=92)
    return buf.getvalue()


def _download(url: str, out: Path) -> Path:
    import requests

    with requests.get(url, stream=True, timeout=300) as r:
        r.raise_for_status()
        with out.open("wb") as fh:
            for chunk in r.iter_content(1 << 16):
                fh.write(chunk)
    return out


class VideoProvider(ABC):
    name = "base"

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    @abstractmethod
    def animate(self, image: Path, prompt: str, duration: float, out: Path) -> Path | None:
        """Animate `image` following `prompt`. Return the MP4 path, or None for local rendering."""

    @staticmethod
    def request_seconds(duration: float) -> int:
        """Clip length to ask for. Short clips are stretched slightly by the compositor."""
        return 5 if duration <= 7.5 else 10


class LocalMotionProvider(VideoProvider):
    name = "local"

    def animate(self, image: Path, prompt: str, duration: float, out: Path) -> Path | None:
        return None  # compositor.LocalMotionSource handles it


class RunwayProvider(VideoProvider):
    """https://docs.dev.runwayml.com/ — POST /v1/image_to_video, then poll /v1/tasks/{id}."""

    name = "runway"
    BASE = "https://api.dev.runwayml.com/v1"
    API_VERSION = "2024-11-06"

    def _headers(self) -> dict[str, str]:
        if not self.settings.runway_api_key:
            raise RuntimeError("RUNWAYML_API_SECRET is not set")
        return {"Authorization": f"Bearer {self.settings.runway_api_key}", "X-Runway-Version": self.API_VERSION}

    def animate(self, image: Path, prompt: str, duration: float, out: Path) -> Path | None:
        import requests

        data_uri = "data:image/jpeg;base64," + base64.b64encode(_jpeg_bytes(image)).decode()
        ratio = "720:1280" if self.settings.is_vertical else "1280:720"
        body = {
            "model": self.settings.runway_model,
            "promptImage": data_uri,
            "promptText": prompt[:1000],
            "ratio": ratio,
            "duration": self.request_seconds(duration),
        }
        r = requests.post(f"{self.BASE}/image_to_video", headers=self._headers(), json=body, timeout=120)
        r.raise_for_status()
        task_id = r.json()["id"]
        log.info("Runway task %s submitted", task_id)

        deadline = time.time() + TIMEOUT_SECONDS
        while time.time() < deadline:
            time.sleep(POLL_SECONDS)
            t = requests.get(f"{self.BASE}/tasks/{task_id}", headers=self._headers(), timeout=60).json()
            status = t.get("status")
            if status == "SUCCEEDED":
                return _download(t["output"][0], out)
            if status in ("FAILED", "CANCELLED"):
                raise RuntimeError(f"Runway task {task_id} {status}: {t.get('failure')}")
        raise TimeoutError(f"Runway task {task_id} timed out")


class VeoProvider(VideoProvider):
    """Google Veo through the google-genai SDK (Gemini API key)."""

    name = "veo"

    def animate(self, image: Path, prompt: str, duration: float, out: Path) -> Path | None:
        try:
            from google import genai
            from google.genai import types
        except ImportError as exc:
            raise RuntimeError("pip install google-genai to use VIDEO_PROVIDER=veo") from exc
        if not self.settings.google_api_key:
            raise RuntimeError("GEMINI_API_KEY is not set")

        client = genai.Client(api_key=self.settings.google_api_key)
        op = client.models.generate_videos(
            model=self.settings.veo_model,
            prompt=prompt,
            image=types.Image(image_bytes=_jpeg_bytes(image), mime_type="image/jpeg"),
            config=types.GenerateVideosConfig(
                aspect_ratio="9:16" if self.settings.is_vertical else "16:9",
                number_of_videos=1,
            ),
        )
        deadline = time.time() + TIMEOUT_SECONDS
        while not op.done:
            if time.time() > deadline:
                raise TimeoutError("Veo operation timed out")
            time.sleep(POLL_SECONDS)
            op = client.operations.get(op)
        if not op.response or not op.response.generated_videos:
            raise RuntimeError(f"Veo returned no video: {op.error if hasattr(op, 'error') else op}")
        video = op.response.generated_videos[0].video
        client.files.download(file=video)
        video.save(str(out))
        return out


class KlingProvider(VideoProvider):
    """Kling AI image2video. Auth is a short-lived HS256 JWT built from access/secret keys."""

    name = "kling"

    def _token(self) -> str:
        ak, sk = self.settings.kling_access_key, self.settings.kling_secret_key
        if not ak or not sk:
            raise RuntimeError("KLING_ACCESS_KEY / KLING_SECRET_KEY are not set")

        def b64(d: dict | bytes) -> str:
            raw = d if isinstance(d, bytes) else json.dumps(d, separators=(",", ":")).encode()
            return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()

        now = int(time.time())
        head = b64({"alg": "HS256", "typ": "JWT"})
        payload = b64({"iss": ak, "exp": now + 1800, "nbf": now - 5})
        sig = hmac.new(sk.encode(), f"{head}.{payload}".encode(), hashlib.sha256).digest()
        return f"{head}.{payload}.{b64(sig)}"

    def animate(self, image: Path, prompt: str, duration: float, out: Path) -> Path | None:
        import requests

        base = self.settings.kling_base_url.rstrip("/")
        headers = {"Authorization": f"Bearer {self._token()}", "Content-Type": "application/json"}
        body = {
            "model_name": self.settings.kling_model,
            "image": base64.b64encode(_jpeg_bytes(image)).decode(),  # raw base64, no data: prefix
            "prompt": prompt[:2500],
            "duration": str(self.request_seconds(duration)),
            "mode": "std",
        }
        r = requests.post(f"{base}/v1/videos/image2video", headers=headers, json=body, timeout=120)
        r.raise_for_status()
        res = r.json()
        if res.get("code") != 0:
            raise RuntimeError(f"Kling error: {res}")
        task_id = res["data"]["task_id"]
        log.info("Kling task %s submitted", task_id)

        deadline = time.time() + TIMEOUT_SECONDS
        while time.time() < deadline:
            time.sleep(POLL_SECONDS)
            headers["Authorization"] = f"Bearer {self._token()}"
            t = requests.get(f"{base}/v1/videos/image2video/{task_id}", headers=headers, timeout=60).json()
            data = t.get("data", {})
            status = data.get("task_status")
            if status == "succeed":
                return _download(data["task_result"]["videos"][0]["url"], out)
            if status == "failed":
                raise RuntimeError(f"Kling task {task_id} failed: {data.get('task_status_msg')}")
        raise TimeoutError(f"Kling task {task_id} timed out")


PROVIDERS: dict[str, type[VideoProvider]] = {
    "local": LocalMotionProvider,
    "runway": RunwayProvider,
    "veo": VeoProvider,
    "kling": KlingProvider,
}


def get_video_provider(settings: Settings) -> VideoProvider:
    try:
        return PROVIDERS[settings.video_provider](settings)
    except KeyError:
        raise ValueError(f"Unknown VIDEO_PROVIDER {settings.video_provider!r}; choose from {list(PROVIDERS)}")


def generate_scene_clips(board: Storyboard, images: dict[int, SceneImages], settings: Settings) -> dict[int, Path | None]:
    """Return {scene_id: clip path or None}. None means "animate locally in the compositor".

    Clips are cached in output/cache/<ratio>/clips/; delete them or pass --force to regenerate.
    """
    provider = get_video_provider(settings)
    clips: dict[int, Path | None] = {}
    for sc in board.scenes:
        clips[sc.id] = _clip_for_scene(provider, sc, images[sc.id], settings)
    return clips


def _clip_for_scene(provider: VideoProvider, sc: Scene, imgs: SceneImages, settings: Settings) -> Path | None:
    if provider.name == "local":
        return None
    out = settings.cache_dir / "clips" / f"{sc.slug}_{provider.name}.mp4"
    if out.exists() and not settings.force:
        return out
    try:
        log.info("Animating %s via %s (this can take minutes)", sc.slug, provider.name)
        return provider.animate(imgs.main, sc.video_prompt, sc.duration, out)
    except Exception as exc:  # noqa: BLE001
        if not settings.fallback_on_error:
            raise
        log.warning("Video provider %s failed for %s (%s); using local motion.", provider.name, sc.slug, exc)
        return None
