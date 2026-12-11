/**
 * 天氣敏感度：三種天氣比例 × 5 個種子，各跑 30 天月報。
 * 電價、碳排係數或模型參數更新後，重跑 `npm run data` 即可更新投影片數字。
 * 輸出：../assets/sensitivity.json
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CARBON_FACTOR, MONTHLY, SIM } from '../../src/config';
import { runMonthly } from '../../src/sim/monthly';
import { defaultSettings } from '../../src/sim/settings';

const MIXES = [
  { label: '晴多', mix: { sunny: 70, cloudy: 20, rainy: 10 } },
  { label: '預設', mix: { sunny: 50, cloudy: 30, rainy: 20 } },
  { label: '陰雨多', mix: { sunny: 30, cloudy: 30, rainy: 40 } },
];
const SEEDS = [SIM.seed, SIM.seed + 1, SIM.seed + 2, SIM.seed + 3, SIM.seed + 4];

const range = (xs: number[]) => ({ min: Math.min(...xs), max: Math.max(...xs) });
const out = MIXES.map(({ label, mix }) => {
  const runs = SEEDS.map((seed) => {
    const t0 = Date.now();
    const r = runMonthly({ settings: defaultSettings(), skyMix: mix, days: MONTHLY.days, seed });
    const { A, B, C } = r.totals;
    const row = {
      seed,
      saveVsA: (A.cost - C.cost) / A.cost,
      diffVsB: (C.cost - B.cost) / B.cost, // 正值＝智慧排程多花
      riskB: B.belowMin,
      riskC: C.belowMin,
      costA: A.cost, costB: B.cost, costC: C.cost,
      kWhA: A.kWh, kWhB: B.kWh, kWhC: C.kWh,
      co2A: A.co2, co2C: C.co2,
      minDOC: C.minDO,
    };
    console.log(label, seed, `${Date.now() - t0} ms`, JSON.stringify({ saveVsA: row.saveVsA.toFixed(3), diffVsB: row.diffVsB.toFixed(3), riskB: row.riskB, riskC: row.riskC }));
    return row;
  });
  return {
    label, mix, runs,
    saveVsA: range(runs.map((r) => r.saveVsA)),
    diffVsB: range(runs.map((r) => r.diffVsB)),
    riskB: range(runs.map((r) => r.riskB)),
    riskC: range(runs.map((r) => r.riskC)),
  };
});
const file = resolve(__dirname, '../assets/sensitivity.json');
writeFileSync(file, JSON.stringify({ generatedAt: new Date().toISOString(), days: MONTHLY.days, seeds: SEEDS, carbonFactor: CARBON_FACTOR, mixes: out }, null, 2));
console.log('wrote', file);
