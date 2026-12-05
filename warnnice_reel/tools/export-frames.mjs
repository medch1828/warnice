// Frame-perfect export of the reel: renders all 2100 frames (35s × 60fps) headlessly
// and pipes them into ffmpeg as an H.264 1080×1920 MP4.
//
//   cd warnnice_reel
//   npm i -D puppeteer
//   python -m http.server 5173        (in another terminal)
//   node tools/export-frames.mjs                         -> out/warnnice-reel.mp4
//   node tools/export-frames.mjs --fps 30 --audio vo.mp3 -> with a recorded voice-over
//   node tools/export-frames.mjs --png                   -> out/frames/00000.png ... (no ffmpeg needed)
//
// Options: --url http://localhost:5173/  --fps 60  --audio <file>  --png  --subs 0

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const url = opt('url', 'http://localhost:5173/');
const fps = Number(opt('fps', 60));
const audio = opt('audio', null);
const pngOnly = opt('png', false) === true;
const subs = opt('subs', '1');

mkdirSync('out/frames', { recursive: true });

const browser = await puppeteer.launch({ headless: 'new', args: ['--font-render-hinting=none'] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 1000 });
await page.goto(`${url}?subs=${subs}`, { waitUntil: 'networkidle0' });
await page.evaluate(() => window.__reel.ready);
const DUR = await page.evaluate(() => window.__reel.DUR);
const total = Math.round(DUR * fps);

let ff = null;
if (!pngOnly) {
  const ffArgs = ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-'];
  if (audio) ffArgs.push('-i', audio, '-c:a', 'aac', '-b:a', '192k', '-shortest');
  ffArgs.push('-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'out/warnnice-reel.mp4');
  ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
}

for (let f = 0; f <= total; f++) {
  const dataUrl = await page.evaluate((t) => { window.__reel.renderAt(t); return document.getElementById('reel').toDataURL('image/png'); }, f / fps);
  const buf = Buffer.from(dataUrl.split(',')[1], 'base64');
  if (pngOnly) writeFileSync(`out/frames/${String(f).padStart(5, '0')}.png`, buf);
  else if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if (f % fps === 0) process.stdout.write(`\r${(f / fps).toFixed(0)}s / ${DUR}s`);
}
await browser.close();
if (ff) { ff.stdin.end(); await new Promise((r) => ff.on('close', r)); console.log('\nWrote out/warnnice-reel.mp4'); }
else console.log(`\nWrote ${total + 1} PNGs to out/frames/  ->  ffmpeg -framerate ${fps} -i out/frames/%05d.png -c:v libx264 -crf 16 -pix_fmt yuv420p out/warnnice-reel.mp4`);
