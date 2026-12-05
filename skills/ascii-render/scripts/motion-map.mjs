#!/usr/bin/env node
// Motion map: how often each pixel of a live canvas changes, as numbers and a heat map.
// Tells BOIL (random per-frame flicker: solid hot areas inside surfaces) from MOTION (moving things: hot edges, trails).
//
//   node motion-map.mjs <url> [--out map.png] [--seconds 3] [--settle 2500] [--selector canvas]
//                             [--threshold 24] [--width 1280] [--height 800] [--playwright <path to playwright module>]
//
// Needs Playwright (npm i -D playwright && npx playwright install chromium). Resolved from the current folder, or
// --playwright /abs/path/node_modules/playwright/index.mjs.
// Runs entirely in the page: each animation frame the canvas is drawn into a half-size buffer and compared with the
// previous one (luma difference > threshold = changed). Prints:
//   changedPerFrame  mean / p95 share of pixels that changed between consecutive frames
//   hotShare         share of pixels that changed in more than half of the frames (a "boiling" pixel)
//   hotInSurface     share of inked, cell-sized blocks where >= 12 % of pixels are hot: the boil signal
// and writes the frame dimmed with the change count as heat (dark red -> yellow -> white).
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith('--') && !args[args.indexOf(a) - 1]?.startsWith('--'));
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
if (!url || args.includes('--help')) {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'));
  process.exit(url ? 0 : 1);
}
const out = opt('out', 'motion-map.png'), seconds = +opt('seconds', 3), settle = +opt('settle', 2500);
const selector = opt('selector', ''), threshold = +opt('threshold', 24);
const W = +opt('width', 1280), H = +opt('height', 800);

async function loadPlaywright() {
  const tries = [opt('playwright'), path.resolve('node_modules/playwright/index.mjs'), path.resolve('node_modules/@playwright/test/index.mjs')].filter(Boolean);
  for (const p of tries) if (fs.existsSync(p)) return import(pathToFileURL(p).href);
  try { return await import('playwright'); } catch { /* fall through */ }
  console.error('Playwright not found: npm i -D playwright, or pass --playwright /abs/path/node_modules/playwright/index.mjs');
  process.exit(2);
}

const { chromium } = await loadPlaywright();
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(settle);

const res = await page.evaluate(async ({ selector, seconds, threshold }) => {
  const cvs = selector ? [document.querySelector(selector)] : [...document.querySelectorAll('canvas')];
  // the largest visible canvas; among equal sizes the LAST in the document (an overlay drawn over a 3D canvas)
  const vis = cvs.filter((c) => c && c.offsetWidth > 0 && getComputedStyle(c).display !== 'none');
  const area = (c) => c.offsetWidth * c.offsetHeight, big = Math.max(...vis.map(area));
  const src = vis.filter((c) => area(c) === big).pop();
  if (!src) return { error: 'no visible canvas' };
  const w = Math.max(1, src.width >> 1), h = Math.max(1, src.height >> 1);
  const buf = document.createElement('canvas'); buf.width = w; buf.height = h;
  const g = buf.getContext('2d', { willReadFrequently: true });
  const n = w * h, count = new Uint16Array(n); let prev = null, frames = 0; const perFrame = [];
  const t0 = performance.now();
  while (performance.now() - t0 < seconds * 1000) {
    await new Promise(requestAnimationFrame);
    g.clearRect(0, 0, w, h); g.drawImage(src, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, y = new Float32Array(n);
    for (let i = 0; i < n; i++) y[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    if (prev) {
      let ch = 0;
      for (let i = 0; i < n; i++) if (Math.abs(y[i] - prev[i]) > threshold) { count[i]++; ch++; }
      perFrame.push(ch / n); frames++;
    }
    prev = y;
  }
  if (!frames) return { error: 'no frames' };
  // glyph strokes are thin, so boil shows as BLOCKS (about one character cell) full of hot strokes, not as solid
  // fills: a block is hot when >= 12 % of its pixels changed in more than half of the frames
  const half = frames / 2, B = 8; let hot = 0, hotB = 0, inkB = 0;
  const ink = g.getImageData(0, 0, w, h).data;
  for (let by = 0; by + B <= h; by += B) for (let bx = 0; bx + B <= w; bx += B) {
    let hb = 0, lit = 0;
    for (let yy = by; yy < by + B; yy++) for (let x = bx; x < bx + B; x++) {
      const i = yy * w + x; if (count[i] > half) hb++;
      if (ink[i * 4] + ink[i * 4 + 1] + ink[i * 4 + 2] > 60) lit++;
    }
    hot += hb; if (lit > 2 || hb) inkB++; if (hb >= B * B * 0.12) hotB++;
  }
  const solid = inkB ? hotB / inkB : 0;
  // heat map: the last frame dimmed, change count as heat
  const img = g.getImageData(0, 0, w, h), p = img.data;
  for (let i = 0; i < n; i++) {
    const k = Math.min(1, count[i] / frames * 2), base = 0.25;
    const r = p[i * 4] * base + 255 * Math.min(1, k * 2), gg = p[i * 4 + 1] * base + 255 * Math.max(0, k * 2 - 1), b = p[i * 4 + 2] * base + 255 * Math.max(0, k * 3 - 2);
    p[i * 4] = r; p[i * 4 + 1] = gg; p[i * 4 + 2] = b; p[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const sorted = [...perFrame].sort((a, b) => a - b);
  return {
    frames, fps: +(frames / seconds).toFixed(1),
    changedPerFrame: { mean: perFrame.reduce((a, b) => a + b, 0) / frames, p95: sorted[Math.floor(frames * 0.95)] },
    hotShare: hot / n, hotInSurface: solid, png: buf.toDataURL('image/png')
  };
}, { selector, seconds, threshold });

await browser.close();
if (res.error) { console.error(res.error); process.exit(1); }
fs.writeFileSync(out, Buffer.from(res.png.split(',')[1], 'base64'));
const pc = (v) => (v * 100).toFixed(2) + ' %';
console.log(`frames ${res.frames} (${res.fps} fps)`);
console.log(`changedPerFrame  mean ${pc(res.changedPerFrame.mean)}  p95 ${pc(res.changedPerFrame.p95)}`);
console.log(`hotShare         ${pc(res.hotShare)}   (pixels changing in > half the frames)`);
console.log(`hotInSurface     ${pc(res.hotInSurface)}   (share of inked cell-sized blocks that flicker: boil)`);
console.log(`verdict          ${res.hotInSurface > 0.03 ? 'BOIL: solid areas flicker every frame; look at the map' : res.changedPerFrame.mean > 0.05 ? 'BUSY: a lot changes per frame; check it is intended motion' : 'OK'}`);
if (errors.length) { console.log(`page errors      ${errors.length}: ${errors[0]}`); process.exitCode = 3; }
console.log(`map              ${out}`);
