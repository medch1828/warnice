# Cold-storage promo video pipeline

Builds the 55-second "Same failure. Same night." promo, with Sam's warehouse vs Lina's, from `scenes.json`:
stills → image-to-video → narration → styled captions → `output/final_video.mp4` plus a posting kit.

It runs fully offline out of the box. Placeholder art and local motion stand in until you plug in
image and video APIs, and each scene falls back on its own if an API call fails.

```
cold_storage_video_pipeline/
├── main.py              CLI entry point
├── config.py            settings (env / .env / CLI), resolutions, caption colours
├── scenes.json          10 scenes: timings, narration, visuals, prompts + character_bible
├── scene_model.py       typed loader, {TOKEN} expansion, timeline validation
├── adapters/
│   ├── image_gen.py     stills: local | files | openai
│   ├── video_gen.py     image-to-video: local | runway | veo | kling
│   └── placeholder_art.py  offline Pillow illustrations
├── audio_captions.py    TTS (edge-tts) / your recordings, pacing fit, word timings, caption rendering
├── compositor.py        local motion, clip playback, crossfades, logo, captions → ffmpeg
├── posting_kit.py       "Post 2" copy template → posting_kit.json / .md
└── tests/test_pipeline.py
```

## Quick start

```powershell
cd cold_storage_video_pipeline
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python main.py --dry-run        # ~20 s: half-res, silent, offline
.venv\Scripts\python main.py --render-local   # ~90 s: 1080x1920, real voice-over (edge-tts), local motion
```

No system ffmpeg is needed, because `imageio-ffmpeg` ships one. If an `ffmpeg` is on PATH, the pipeline uses that instead.

| Command | Output |
|---|---|
| `main.py --dry-run` | `output/preview_dry_run_9x16.mp4` (540x960, 24 fps, silent, estimated caption timing) |
| `main.py --render-local` | `output/final_video.mp4` (1080x1920, 30 fps, voice) |
| `main.py` | same, using the providers configured in `.env` |
| `main.py --ratio 16:9` | `output/final_video_16x9.mp4` (1920x1080) |
| `main.py --company "FrostByte"` | replaces `{COMPANY_NAME}` everywhere (narration, prompts, logo, post copy) |
| `main.py --prompts` | prints every image and motion prompt, so you can generate stills by hand |
| `main.py --force` | ignores caches (stills, clips and TTS are cached in `output/cache/<ratio>/`) |

Each build also writes:

- `<video>.srt`: plain captions file.
- `<video>_cover.jpg`: the split-screen frame, to use as the Reels cover.
- `<video>_timeline.json`: word-level timings per scene, with highlight flags.
- `posting_kit.json` and `posting_kit.md`.

## Editing the story

Everything lives in `scenes.json`:

- **`character_bible`**: one descriptor each for `SAM`, `LINA`, `WAREHOUSE`, `MASCOT`, `SENSOR`, `PHONE` and `STYLE`.
  Prompts reference them as `{SAM}`, `{WAREHOUSE}` and so on, so every generated image describes the characters the
  same way. Change a description once and every prompt picks it up.
- **Scenes**: `start`/`end` (validated to be contiguous and to end at `total_duration`), `narration`,
  `image_prompt`, `video_prompt` (motion), `local_motion` (the offline animation) and `placeholder` (the offline drawing).
- Scene 9 has a `split` block with separate `a` (Sam) and `b` (Lina) prompts. The halves are generated separately and
  composed top/bottom for 9:16 or left/right for 16:9.
- Scene 10 has `overlay_logo: true`. The company logo is drawn on top by the compositor, because AI-generated text in
  logos is unreliable. Put your real logo at `assets/logo.png` and it is used instead of the text logo.

Local motions: `ken_burns_in`, `ken_burns_out`, `pan_right`, `shake`, `shake_light` (phone buzz bursts),
`pulse_glow`, `split_screen`, `logo_reveal`.

## Plugging in image generation

Copy `.env.example` to `.env`, then pick one:

- **Your own stills.** Set `IMAGE_PROVIDER=files` and drop `scene_01.png` … `scene_10.png` and `scene_09a.png` /
  `scene_09b.png` into `assets/images/`. Any size works, because images are cover-cropped. Run `main.py --prompts` to get
  the prompts for Midjourney, Firefly, Ideogram and similar tools.
- **OpenAI.** Set `IMAGE_PROVIDER=openai` and `OPENAI_API_KEY=...` (model `OPENAI_IMAGE_MODEL`, default `gpt-image-1`).
- **Another API.** Subclass `ImageProvider` in `adapters/image_gen.py`, implement
  `generate(prompt, size, placeholder, label) -> PIL.Image`, and add it to `PROVIDERS`.

Delete `output/cache/<ratio>/images/` (or pass `--force`) after changing prompts.

## Plugging in image-to-video (Runway / Veo / Kling)

Each provider sends the scene still plus its `video_prompt`, polls until the clip is ready, and downloads it to
`output/cache/<ratio>/clips/`. The compositor then normalises every clip to the exact scene length: short clips are
slowed slightly and long clips are trimmed, so the 55-second timeline never drifts.

| Provider | `.env` | Notes |
|---|---|---|
| Runway | `VIDEO_PROVIDER=runway`, `RUNWAYML_API_SECRET`, `RUNWAY_MODEL` (default `gen4_turbo`) | `POST /v1/image_to_video`, polls `/v1/tasks/{id}` |
| Veo | `VIDEO_PROVIDER=veo`, `GEMINI_API_KEY`, `VEO_MODEL`; `pip install google-genai` | `client.models.generate_videos(...)`, clips are ~8 s |
| Kling | `VIDEO_PROVIDER=kling`, `KLING_ACCESS_KEY`, `KLING_SECRET_KEY`, `KLING_MODEL`, `KLING_BASE_URL` | JWT auth, `POST /v1/videos/image2video` |

> These adapters follow each vendor's public API as I know it, but they have **not been run against live accounts**.
> Model names, endpoints and allowed durations change often. Check the vendor docs and test with one scene before a
> full paid run, for example with `--no-fallback` so errors surface instead of silently falling back.

Recommended order: generate and approve the stills first (`IMAGE_PROVIDER=openai` with `VIDEO_PROVIDER=local`), then
switch on video. Approved stills stay cached, so you only pay for animation. To redo one scene, delete its file in the
cache folder and rerun.

To add a provider, subclass `VideoProvider` in `adapters/video_gen.py` and implement
`animate(image, prompt, duration, out) -> Path`.

## Voice-over

- **`TTS_PROVIDER=edge`** (default): free Microsoft neural voices, which need internet. Set `TTS_VOICE`
  (`edge-tts --list-voices`) and `TTS_RATE` (default `+10%`).
- **`TTS_PROVIDER=files`**: your own recordings (or ElevenLabs exports) as `assets/audio/scene_01.mp3` …
  `scene_10.mp3` (wav, m4a and flac also work). One file per scene, each line as short as it can be.
- **`TTS_PROVIDER=none`**: silent track.
- **Background music**: put a file at `assets/music.mp3`. It is looped, mixed at 12% under the voice, and faded out.

How lines are fitted to the fixed scene slots:

1. With edge-tts word timings, dead air before, between and after words is trimmed. Sentence pauses are capped at
   0.20 s and word gaps at 0.08 s, and the voice itself is not touched.
2. If a line is still longer than its slot, it is sped up with ffmpeg `atempo`, and its caption timings are scaled to
   match. A warning appears above ×1.25 speed-up. Shorten the line or lower `TTS_RATE` if you see one.

With the default voice, only scene 1 needs a speed-up (×1.12).

## Captions

- The caption is phrase-synced with a word-by-word reveal: up to 4 words per phrase on 9:16 and 6 on 16:9, breaking
  at punctuation. It sits on a dark translucent box with a black outline.
- Highlighting (`audio_captions.highlight_mask`) is deterministic and case-insensitive, and ignores punctuation.
  - `"before it happened"` must match three consecutive words. It is never split across two caption phrases.
    `"before it starts"` is not highlighted.
  - `"predict"` matches the whole word plus `-s`, `-ed`, `-ing`, `-ion`. `"unpredictable"` does not match.
  - Highlighted words are `#FFD600`. Everything else is `#FFFFFF`. Both are set in `config.py`, along with `HIGHLIGHT_PHRASES`.
- Font: Arial Bold or Segoe UI Bold on Windows, DejaVu Sans Bold on Linux. Set `CAPTION_FONT=path/to/font.ttf` to override.

## Posting kit

`posting_kit.json` and `posting_kit.md` contain the hook, body, CTA (comment **`DEMO`**), hashtags, a suggested
auto-reply and per-platform notes. **The "Post 2" copy is a template draft.** Replace the strings in
`posting_kit.py → POST_TEMPLATES["post_2"]` with your approved copy. The keyword and hashtags live in `scenes.json → posting`.

## Tests

```powershell
.venv\Scripts\python tests\test_pipeline.py
```

These cover highlight matching, keeping the highlighted span together, the timeline and bible expansion, and the
alignment of trimmed pauses.

## Troubleshooting

- **`x264 malloc failed` / broken pipe.** The machine is low on RAM. Keep `ENCODER_THREADS` low (the default is 4).
- **edge-tts or network errors.** With `FALLBACK_ON_ERROR=1`, scenes go silent with estimated caption timing.
  Rerun when you are online; finished lines are cached.
- **Changed `scenes.json` but the video didn't change.** Stills and clips are cached. Use `--force` or delete
  `output/cache/`.
