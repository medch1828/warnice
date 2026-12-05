# Warnnice — 35s vertical reel (1080×1920, 60fps)

An animated explainer for Warnnice, written in Algerian Darija and drawn on an HTML5 canvas. `render(t)` is a pure function of time: every frame depends only on `t`. That keeps the scrubber, frame stepping, real-time recording and offline export in sync.

| File | What it is |
| --- | --- |
| `index.html` | Player: canvas stage and control panel |
| `styles.css` | Player UI styles |
| `app.js` | Every scene, the timeline, captions, voice-over, recording |
| `assets/ice-logo.png` | *(optional)* ice emblem taken from `video_2.mp4`. Without it, a vector stand-in is drawn |
| `tools/extract-ice-logo.ps1` | Pulls the ice emblem out of `video_2.mp4` (0:00–0:03) |
| `tools/export-frames.mjs` | Frame-perfect MP4 export with Puppeteer and ffmpeg |

## Run it

```powershell
cd warnnice_reel
python -m http.server 5173
```

Then open http://localhost:5173. Serve the folder over http rather than double-clicking `index.html`. When the page is opened from `file://`, a PNG logo blocks canvas recording.

URL parameters: `?t=24.5` opens at a time, `?autoplay=1` starts playback, `?subs=0` hides captions.

## Controls

- **Play/Pause**, **Replay**, **±1 frame**, and a 0–35s scrubber (1/60s steps) with scene ticks.
- **Scene markers** `0-4s · 4-10s · 10-17s · 17-24s · 24-30s · 30-35s`. Click one, or press `1`–`6`.
- **Subtitles**: Darija captions that reveal word by word.
- **Web Speech voice-over**: reads each scene's line with an installed Arabic voice (`ar-DZ` first, then `ar-MA`/`ar-TN`, then any `ar`). Pronunciation depends on the voice; for the final video, record a real Darija voice-over.
- **Safe-area guides**: overlays the zones the Reels and TikTok interface covers.
- Keys: `Space`, `←`/`→` (one frame; with `Shift`, one second), `R`.

## Timeline

| Time | Scene | Caption |
| --- | --- | --- |
| 0–4s | Isometric map, red pin pulsing over a cold room | واش لو غرفة التبريد تقدر تنبّهك قبل ما تكبر الخسارة؟ |
| 4–10s | Warnnice node sends a sensor along a route to شركة تبريد | Warnnice تمدّ الأجهزة والبرنامج للشركات… |
| 10–17s | Camera zooms into the cold room; sensor lights up; temperature, humidity, door and cooling readouts; dashboard | الحساس يراقب واش راه يتبدّل… |
| 17–24s | Client opens the app; camera tracks the meat's colour; company and client both following | الشركة وزبونها يقدرو يتبعو الحالة… |
| 24–30s | Push alert «مؤشر يستحق التفقد», then the team's response steps | كي يبان مؤشر يستحق التفقد… |
| 30–35s | Map pulls back: Warnnice ↔ شركة التبريد ↔ الزبون; call to action | اذا حاب اكثر details خلي ice فالكومننت |

**"ice" trigger:** at 31.6s the comment box types `ice`. At 32.1s (`ICE_AT` in `app.js`), the ice emblem bursts in next to the call to action, with shards, a ring and a repeating shine. The same emblem appears on the app icon, on the notification, and in the brand chip.

To change timings, edit `SCENES`, `CAM` (camera keyframes) and the `P(t, start, end)` windows in each scene function.

## Ice logo from `video_2.mp4`

The video was not in the project, so `app.js` draws a faceted vector cube as a stand-in. To use the real emblem:

```powershell
winget install Gyan.FFmpeg
```

```powershell
.\tools\extract-ice-logo.ps1 -Video ..\video_2.mp4 -Preview
```

```powershell
.\tools\extract-ice-logo.ps1 -Video ..\video_2.mp4 -Time 1.6 -Crop "520:520:280:560" -KeyColor 0xFFFFFF
```

The preview writes `assets/_ice_candidates.png`, a grid of 8 frames from 0–3s with timestamps. Choose the time and the crop box (`w:h:x:y`). Use `-KeyColor none` if the background shouldn't be keyed out. Reload the page and the PNG replaces the vector everywhere.

## Exporting the 1080×1920 reel

**Quick option (in the browser):** click **● Record 1080×1920 video**. It plays the 35s in real time and downloads an MP4 (recent Chrome) or a WebM. Keep the tab in front while it records.

**Frame-perfect option (headless):**

```powershell
npm i -D puppeteer
```

```powershell
node tools/export-frames.mjs
```

This renders all 2100 frames through `window.__reel.renderAt(t)` and encodes `out/warnnice-reel.mp4` (H.264, CRF 16, yuv420p, faststart). Add `--audio vo.mp3` to mux a voice-over, `--fps 30` for a lighter file, or `--png` to write numbered PNGs only.

To convert a browser WebM recording into an MP4 for Instagram or TikTok:

```powershell
ffmpeg -i warnnice-reel-1080x1920.webm -c:v libx264 -crf 17 -pix_fmt yuv420p -r 60 -movflags +faststart warnnice-reel.mp4
```

Fonts (Cairo / Tajawal) load from Google Fonts, so the first load needs internet.
