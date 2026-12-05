"""Typed loading of `scenes.json` with prompt templating from the character bible."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

_TOKEN = re.compile(r"\{([A-Z_]+)\}")


@dataclass(frozen=True)
class SplitHalf:
    image_prompt: str
    placeholder: dict[str, Any]


@dataclass(frozen=True)
class Scene:
    id: int
    start: float
    end: float
    visual: str
    narration: str
    image_prompt: str
    video_prompt: str
    local_motion: str
    placeholder: dict[str, Any]
    split: dict[str, SplitHalf] = field(default_factory=dict)
    overlay_logo: bool = False

    @property
    def duration(self) -> float:
        return round(self.end - self.start, 3)

    @property
    def slug(self) -> str:
        return f"scene_{self.id:02d}"


@dataclass(frozen=True)
class Storyboard:
    title: str
    total_duration: float
    character_bible: dict[str, str]
    scenes: list[Scene]
    posting: dict[str, Any]


def _expand(text: str, tokens: dict[str, str], depth: int = 3) -> str:
    """Replace {TOKEN} with bible entries (recursively, so bible entries can use {COMPANY_NAME})."""
    for _ in range(depth):
        new = _TOKEN.sub(lambda m: tokens.get(m.group(1), m.group(0)), text)
        if new == text:
            break
        text = new
    return text


def load_storyboard(path: Path, company_name: str) -> Storyboard:
    raw = json.loads(path.read_text(encoding="utf-8"))
    tokens: dict[str, str] = {"COMPANY_NAME": company_name}
    tokens.update({k: _expand(v, {"COMPANY_NAME": company_name}) for k, v in raw["character_bible"].items()})

    scenes: list[Scene] = []
    for s in raw["scenes"]:
        split = {
            key: SplitHalf(_expand(half["image_prompt"], tokens), half.get("placeholder", {}))
            for key, half in s.get("split", {}).items()
        }
        scenes.append(
            Scene(
                id=int(s["id"]),
                start=float(s["start"]),
                end=float(s["end"]),
                visual=s["visual"],
                narration=_expand(s["narration"], tokens),
                image_prompt=_expand(s["image_prompt"], tokens),
                video_prompt=_expand(s["video_prompt"], tokens),
                local_motion=s.get("local_motion", "ken_burns_in"),
                placeholder=s.get("placeholder", {}),
                split=split,
                overlay_logo=bool(s.get("overlay_logo", False)),
            )
        )

    _validate_timeline(scenes, float(raw["total_duration"]))
    return Storyboard(
        title=_expand(raw.get("title", ""), tokens),
        total_duration=float(raw["total_duration"]),
        character_bible=tokens,
        scenes=scenes,
        posting=raw.get("posting", {}),
    )


def _validate_timeline(scenes: list[Scene], total: float) -> None:
    """Scenes must be contiguous, start at 0 and end exactly at `total`."""
    t = 0.0
    for sc in scenes:
        if abs(sc.start - t) > 1e-6:
            raise ValueError(f"Scene {sc.id} starts at {sc.start}s, expected {t}s (gap/overlap)")
        if sc.end <= sc.start:
            raise ValueError(f"Scene {sc.id} has non-positive duration")
        t = sc.end
    if abs(t - total) > 1e-6:
        raise ValueError(f"Timeline ends at {t}s but total_duration is {total}s")
