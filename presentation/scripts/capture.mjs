/**
 * 網站截圖（1920×1080）。先在專案根目錄 `npm run build && npx vite preview --port 4173`，
 * 或傳入其他網址：node capture.mjs http://localhost:4173/
 * 做法：4x 播放到目標前 1 小時，再切 0.5x 逼近，到點暫停後截圖。
 */
import { chromium } from 'playwright-core';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL = process.argv[2] ?? 'http://localhost:4173/';
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../assets');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const b = await chromium.launch({ executablePath: CHROME });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto(URL);
await p.waitForTimeout(1500);

const clockMin = () => p.evaluate(() => {
  const [h, m] = document.querySelector('.clock').textContent.split(':').map(Number);
  return h * 60 + m;
});
const setSpeed = async (label) => p.locator('.speeds .chip', { hasText: label }).click();

async function runTo(scenarioKey, hh, mm) {
  await p.keyboard.press(scenarioKey); // 切情境會重設
  await p.waitForTimeout(300);
  const target = hh * 60 + mm;
  await setSpeed('4x');
  await p.locator('.btn-play').click();
  if (target >= 1440) {
    await p.waitForFunction(() => document.querySelector('.clock').textContent === '24:00', null, { timeout: 120000 });
  } else {
    while ((await clockMin()) < target - 60) await p.waitForTimeout(40);
    await setSpeed('0.5x');
    while ((await clockMin()) < target) await p.waitForTimeout(25);
    await p.locator('.btn-play').click(); // 暫停
    await setSpeed('1x'); // 截圖上顯示一般倍速
  }
  await p.mouse.move(5, 5);
  await p.waitForTimeout(700);
  const at = await p.locator('.clock').textContent();
  return at;
}

const shots = [
  ['1', 14, 0, 'sim-sunny-1400.png'],
  ['2', 18, 20, 'sim-rain-1820.png'],
  ['2', 24, 0, 'sim-rain-2400.png'],
  ['3', 17, 0, 'sim-outage-1700.png'],
];
for (const [key, hh, mm, file] of shots) {
  const at = await runTo(key, hh, mm);
  await p.screenshot({ path: `${OUT}/${file}` });
  console.log(file, 'at', at);
}
await p.locator('.tabs button', { hasText: 'ESG 報表' }).click();
await p.waitForSelector('.kpis', { timeout: 120000 });
await p.waitForTimeout(1500);
await p.screenshot({ path: `${OUT}/esg.png` });
console.log('esg.png');
await p.locator('.tabs button', { hasText: '模型說明' }).click();
await p.waitForSelector('.katex', { timeout: 30000 });
await p.waitForTimeout(800);
await p.screenshot({ path: `${OUT}/docs.png` });
console.log('docs.png');
await b.close();
