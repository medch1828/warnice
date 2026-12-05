"""Social post copy that ships with the video (posting_kit.json + posting_kit.md).

"Post 2" is a TEMPLATE: the wording below is a starting draft. Replace the
strings in POST_TEMPLATES (or add "post_3" ...) with your approved copy.
"""

from __future__ import annotations

import json
from pathlib import Path

from scene_model import Storyboard

POST_TEMPLATES: dict[str, dict[str, str]] = {
    "post_2": {
        "label": "Post 2 – Same failure. Same night.",
        "hook": "Same failure. Same night. Only one of them found out before it happened.",
        "body": (
            "Sam and Lina both run cold-storage warehouses.\n"
            "Both had a compressor fail at night.\n"
            "Sam found out in the morning – every pallet lost, clients gone.\n"
            "Lina got an alert at 2 AM – fixed before a single pallet was lost.\n\n"
            "The difference? {COMPANY_NAME} sensors + an app that predict spoilage before it starts."
        ),
        "cta": "Comment \"{KEYWORD}\" and we'll send you a free demo.",
        "auto_reply": "Thanks for your interest! Here's how to book your free {COMPANY_NAME} demo: [LINK]",
        "on_screen_title": "Same failure. Same night.",
    }
}


def build_posting_kit(board: Storyboard, company: str, video: Path, cover: Path | None,
                      srt: Path | None, ratio: str) -> dict:
    posting = board.posting
    keyword = posting.get("comment_keyword", "DEMO")
    tpl = POST_TEMPLATES[posting.get("template", "post_2")]
    fill = {"COMPANY_NAME": company, "KEYWORD": keyword}
    copy = {k: v.format(**fill) for k, v in tpl.items()}
    hashtags: list[str] = posting.get("hashtags", [])
    caption = f"{copy['hook']}\n\n{copy['body']}\n\n{copy['cta']}\n\n{' '.join(hashtags)}"
    return {
        "template": posting.get("template", "post_2"),
        "template_label": copy["label"],
        "company_name": company,
        "comment_keyword": keyword,
        "video_file": str(video),
        "cover_image": str(cover) if cover else None,
        "captions_srt": str(srt) if srt else None,
        "aspect_ratio": ratio,
        "duration_seconds": board.total_duration,
        "hook": copy["hook"],
        "body": copy["body"],
        "cta": copy["cta"],
        "hashtags": hashtags,
        "full_caption": caption,
        "comment_auto_reply": copy["auto_reply"],
        "on_screen_title": copy["on_screen_title"],
        "platform_notes": {
            "instagram_reels": "Upload 9:16. Pick the cover from the split-screen frame. Keep the first line as the hook.",
            "tiktok": "Upload 9:16. Keep caption under ~150 chars: use the hook + CTA + 3 hashtags.",
            "youtube_shorts": "Upload 9:16, title = on_screen_title, description = full_caption.",
            "linkedin": "Prefer the 16:9 render (--ratio 16:9). Drop to 3 hashtags.",
        },
        "is_template": True,
    }


def write_posting_kit(kit: dict, out_dir: Path) -> tuple[Path, Path]:
    jpath = out_dir / "posting_kit.json"
    mpath = out_dir / "posting_kit.md"
    jpath.write_text(json.dumps(kit, indent=2, ensure_ascii=False), encoding="utf-8")
    md = f"""# Posting kit — {kit['template_label']}

> Template copy: review and edit before posting.

**Video:** `{kit['video_file']}` ({kit['aspect_ratio']}, {kit['duration_seconds']:.0f}s)
**Cover:** `{kit['cover_image']}`
**Captions file:** `{kit['captions_srt']}`

## Caption

```
{kit['full_caption']}
```

## Comment keyword

Ask viewers to comment **`{kit['comment_keyword']}`**.

Suggested auto-reply / DM:

> {kit['comment_auto_reply']}

## Platform notes

""" + "\n".join(f"- **{k}**: {v}" for k, v in kit["platform_notes"].items()) + "\n"
    mpath.write_text(md, encoding="utf-8")
    return jpath, mpath
