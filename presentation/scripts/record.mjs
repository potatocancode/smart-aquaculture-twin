/**
 * Demo 備用錄影：晴天、豪雨、斷網三個情境各錄一段（1x 倍速播完 24 小時，約 60 秒）。
 * 先在專案根目錄 `npx vite preview --port 4173`，再執行：node record.mjs [網址]
 * 輸出 ../assets/video/demo-*.mp4 與封面 demo-*.png（ffmpeg-static 轉檔）。
 */
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const FFMPEG = require('ffmpeg-static');
const URL = process.argv[2] ?? 'http://localhost:4173/';
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../assets/video');
const TMP = join(OUT, 'raw');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SIZE = { width: 1920, height: 1080 };

mkdirSync(TMP, { recursive: true });
const b = await chromium.launch({ executablePath: CHROME });

const scenarios = [['1', 'sunny'], ['2', 'rain'], ['3', 'outage']];
for (const [key, name] of scenarios) {
  const ctx = await b.newContext({ viewport: SIZE, recordVideo: { dir: TMP, size: SIZE } });
  const p = await ctx.newPage();
  const t0 = Date.now();
  await p.goto(URL);
  await p.waitForTimeout(1500);
  await p.keyboard.press(key); // 切情境並重設
  await p.waitForTimeout(800);
  const lead = (Date.now() - t0) / 1000; // 錄影開頭的載入時間，轉檔時剪掉
  await p.locator('.speeds .chip', { hasText: '1x' }).click();
  await p.locator('.btn-play').click();
  await p.mouse.move(5, 5);
  await p.waitForFunction(() => document.querySelector('.clock').textContent === '24:00', null, { timeout: 180000 });
  await p.waitForTimeout(3000);
  const video = p.video();
  await ctx.close();
  const raw = await video.path();
  const mp4 = join(OUT, `demo-${name}.mp4`);
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-ss', lead.toFixed(2), '-i', raw,
    '-vf', 'scale=1280:-2', '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', mp4]);
  // 封面：結尾的畫面（24:00 結果）
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-sseof', '-1', '-i', mp4, '-frames:v', '1', join(OUT, `demo-${name}.png`)]);
  console.log(name, mp4, `lead ${lead.toFixed(1)}s`);
}
await b.close();
for (const f of readdirSync(TMP)) rmSync(join(TMP, f));
rmSync(TMP, { recursive: true });
