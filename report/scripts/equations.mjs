/**
 * 書面報告的方程式（KaTeX → 透明背景 PNG，黑色）與網站截圖。
 * 數值由 ../assets/report-data.json 讀取；尺寸寫入 ../assets/equations.json 供 build-report.js 排版。
 * 網站截圖需先在專案根目錄 `npx vite preview --port 4173`。
 * 執行：node equations.mjs [網站網址]
 */
import { writeFileSync, readFileSync, copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const OUT = resolve(HERE, '../assets');
const req = createRequire(resolve(ROOT, 'presentation/scripts/package.json'));
const katex = createRequire(resolve(ROOT, 'package.json'))('katex');
const { chromium } = req('playwright-core');
const D = JSON.parse(readFileSync(resolve(OUT, 'report-data.json'), 'utf8'));
const c = D.config;
const FONT_PX = 40;

const EQ = {
  'eq4-1': String.raw`\frac{d\,\mathrm{DO}}{dt} = P(t) - R(t) + K_{nat}\,(\mathrm{DO}_{sat}-\mathrm{DO}) + n(t)\,K_{aer}\,(\mathrm{DO}_{sat}-\mathrm{DO})`,
  'eq4-2': String.raw`P(t) = P_{max}\cdot\frac{I(t)}{I_{max}}\cdot\theta^{\,T-20},\qquad \frac{I(t)}{I_{max}} = \sin\!\left(\pi\,\frac{t-t_{rise}}{t_{set}-t_{rise}}\right)\cdot c_{cloud}`,
  'eq4-3': String.raw`R(t) = \left(r_{bio}\,B + r_{sed}\right)\theta^{\,T-20},\qquad T(t) = \bar T + \Delta T\cos\!\left(\frac{2\pi\,(t-15)}{24}\right)`,
  'eq4-4': String.raw`\begin{aligned}\ln C^{*} = &-139.34411 + \frac{1.575701\times10^{5}}{T_K} - \frac{6.642308\times10^{7}}{T_K^{2}} \\ &+ \frac{1.2438\times10^{10}}{T_K^{3}} - \frac{8.621949\times10^{11}}{T_K^{4}} \\ &- S\left(0.017674 - \frac{10.754}{T_K} + \frac{2140.7}{T_K^{2}}\right)\end{aligned}`,
  'eq4-5': String.raw`K_{aer} = \frac{P_{aer}\cdot \mathrm{SAE}\times 10^{3}}{V\cdot \mathrm{DO}_{sat,20}}`,
  'eq4-6': String.raw`C_{elec} = \sum_t n_t\,P_{aer}\,\Delta t\;c_t,\qquad E_{\mathrm{CO_2}} = \mathrm{EF}\sum_t n_t\,P_{aer}\,\Delta t`,
  'eq4-7': String.raw`\min_{n_1,\dots,n_K}\ \sum_{k=1}^{K} n_k\,P_{aer}\,\Delta t\,\big(c_k + \lambda\cdot \mathrm{EF}\big)`,
  'eq4-8': String.raw`\text{s.t.}\quad\begin{aligned}
&\mathrm{DO}_{k+1} = \mathrm{DO}_k + \Delta t\big[\hat P_k - R_k + (K_{nat} + n_k K_{aer})(\mathrm{DO}_{sat,k} - \mathrm{DO}_k)\big] \\
&\mathrm{DO}_k \ \ge\ \mathrm{DO}_{min} + \delta \qquad \forall k \\
&n_k \in \{0,1,\dots,N\} \\
&n_{k} > n_{k-1} \Rightarrow \text{至少運轉 } ${c.mpc.minOn}\ \text{分鐘};\quad n_{k} < n_{k-1} \Rightarrow \text{至少停機 } ${c.mpc.minOff}\ \text{分鐘}
\end{aligned}`,
  'eq4-9': String.raw`\hat c_{cloud}(t+\tau) = c^{fc}_{cloud}(t+\tau) + \big(c^{obs}_{cloud}(t) - c^{fc}_{cloud}(t)\big)\,e^{-\tau/180\,\text{min}}`,
  'eq4-10': String.raw`\begin{aligned}V_k(\mathrm{DO}, n_{k-1}, \ell) = \min_{n_k}\ \Big[&n_k P_{aer}\Delta t\,(c_k+\lambda\,\mathrm{EF}) \\ &+ M\!\int\!\big(\mathrm{DO}_{min}+\delta - \mathrm{DO}\big)^{+}dt + V_{k+1}(\mathrm{DO}', n_k, \ell')\Big]\end{aligned}`,
  'eq4-11': String.raw`\text{節省率} = \frac{C_{elec,A} - C_{elec,C}}{C_{elec,A}}`,
};

const css = pathToFileURL(resolve(ROOT, 'node_modules/katex/dist/katex.min.css')).href;
const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${css}">
<style>body{margin:0;background:transparent;color:#000} .eq{display:inline-block;padding:4px 6px;font-size:${FONT_PX}px;white-space:nowrap}</style></head><body>
${Object.entries(EQ).map(([id, tex]) => `<div class="eq" id="${id}">${katex.renderToString(tex, { displayMode: true, strict: false })}</div><br>`).join('\n')}
</body></html>`;
const tmp = resolve(HERE, '.equations.html');
writeFileSync(tmp, html);

const b = await chromium.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const p = await b.newPage({ deviceScaleFactor: 4, viewport: { width: 2400, height: 1600 } });
await p.goto(pathToFileURL(tmp).href);
await p.evaluate(() => document.fonts.ready);
const sizes = {};
for (const id of Object.keys(EQ)) {
  const el = p.locator(`#${id}`);
  const box = await el.boundingBox();
  await el.screenshot({ path: resolve(OUT, `${id}.png`), omitBackground: true });
  sizes[id] = { w: box.width, h: box.height, fontPx: FONT_PX };
}
writeFileSync(resolve(OUT, 'equations.json'), JSON.stringify(sizes, null, 1));
console.log('equations', Object.keys(sizes).length);

// 網站截圖（第五章）：即時模擬與 ESG 月報沿用簡報腳本 capture.mjs 的最新截圖；模型說明頁重新擷取
for (const f of ['sim-sunny-1400.png', 'esg.png']) copyFileSync(resolve(ROOT, 'presentation/assets', f), resolve(OUT, `ui-${f}`));
const URL = process.argv[2] ?? 'http://localhost:4173/';
const q = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await q.goto(URL);
await q.waitForTimeout(1200);
await q.locator('.tabs button', { hasText: '模型說明' }).click();
await q.waitForSelector('.katex', { timeout: 30000 });
await q.waitForTimeout(800);
await q.screenshot({ path: resolve(OUT, 'ui-docs.png') });
console.log('screenshots');
await b.close();
