/**
 * 把投影片用的方程式以 KaTeX 渲染成透明背景 PNG（3 倍解析度）。數值由 config.ts 讀取。
 * 輸出：../assets/eq-*.png（深色底用）；FORMULA_THEME=light 或加 --light 時輸出 ../assets/v2/eq-*.png（白底用）
 */
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import katex from 'katex';
import { chromium } from 'playwright-core';
import { AERATOR, CONTROL, MPC } from '../../src/config';

const LIGHT = process.env.FORMULA_THEME === 'light' || process.argv.includes('--light');
const [T, C, A, R, M] = LIGHT
  ? ['#0b2a3c', '#0f7c74', '#c9771a', '#c8372d', '#5b6b75']
  : ['#e9f5f1', '#5ff0c2', '#e0a84a', '#ff5a6e', '#9dbdb5'];
const OUT_DIR = resolve(__dirname, LIGHT ? '../assets/v2' : '../assets');
const EQ: Record<string, string> = {
  'eq-do': String.raw`\dfrac{d\,\mathrm{DO}}{dt} = \color{${A}}{P} \;\color{${T}}{-}\; \color{${R}}{R} \;\color{${T}}{+}\; \color{${T}}{(}\color{${M}}{K_{nat}} \color{${T}}{+} \color{${C}}{n\cdot K_{aer}}\color{${T}}{)\,(\mathrm{DO_{sat}} - \mathrm{DO})}`,
  'eq-kaer': String.raw`K_{aer} = \frac{P_{\mathrm{kW}} \times \mathrm{SAE} \times 1000}{V \times \mathrm{DO_{sat}}(20^{\circ}\mathrm{C},\ S{=}0)}`,
  'eq-cost': String.raw`C_{\text{elec}} = \sum_{t} n_t\, P_{\mathrm{kW}}\, \Delta t \cdot \color{${A}}{c(t)}`,
  'eq-co2': String.raw`E_{\mathrm{CO_2}} = \sum_{t} n_t\, P_{\mathrm{kW}}\, \Delta t \cdot \color{${C}}{\mathrm{EF}}`,
  'eq-obj': String.raw`\min_{n_1,\dots,n_H}\ \sum_{k=1}^{H} n_k\, P_{\mathrm{kW}}\, \Delta t\,\big(\color{${A}}{c_k} + \color{${C}}{\lambda\cdot \mathrm{EF}}\big)`,
  'eq-cons1': String.raw`\hat{\mathrm{DO}}_t \ \ge\ ${CONTROL.threshold.toFixed(1)} + ${CONTROL.margin}\ \ \text{mg/L}`,
  'eq-cons2': String.raw`n_k \in \{0, 1, \dots, ${AERATOR.count}\}`,
  'eq-cons3': String.raw`T_{on} \ge ${MPC.minOnMin}\ \text{min},\quad T_{off} \ge ${MPC.minOffMin}\ \text{min}`,
};

const css = pathToFileURL(resolve(__dirname, '../../node_modules/katex/dist/katex.min.css')).href;
const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${css}">
<style>body{margin:0;background:transparent;color:${T}} .eq{display:inline-block;padding:6px 10px;font-size:60px;white-space:nowrap} .eq .katex-display{margin:0}</style></head><body>
${Object.entries(EQ).map(([id, tex]) => `<div class="eq" id="${id}">${katex.renderToString(tex, { displayMode: false, strict: false })}</div><br>`).join('\n')}
</body></html>`;
const tmp = resolve(__dirname, LIGHT ? '.formulas-light.html' : '.formulas.html');
writeFileSync(tmp, html);

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const p = await b.newPage({ deviceScaleFactor: 3, viewport: { width: 2400, height: 1600 } });
  await p.goto(pathToFileURL(tmp).href);
  await p.evaluate(() => document.fonts.ready);
  for (const id of Object.keys(EQ)) {
    const el = p.locator(`#${id}`);
    const box = await el.boundingBox();
    await el.screenshot({ path: resolve(OUT_DIR, `${id}.png`), omitBackground: true });
    console.log(id, Math.round(box!.width), 'x', Math.round(box!.height), 'css px');
  }
  await b.close();
  readFileSync(tmp); // 保留 .formulas.html 方便除錯
})();
