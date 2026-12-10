/**
 * ESG 月報：隨機天氣下連續模擬多天（DO 跨日延續），比較三種策略
 */
import { LIGHT, MONTHLY, SIM, Sky } from '../config';
import { STRATEGY_IDS, Simulation, StrategyId } from './engine';
import { Rng, mulberry32 } from './rng';
import { Settings } from './settings';
import { buildWeather } from './weather';

export interface MonthlyInput {
  settings: Settings;
  skyMix: Record<Sky, number>;
  days?: number;
  seed?: number;
  /** 預報命中率（其餘天數預報與實際不同）。假設值 0.8。 */
  forecastHit?: number;
}

export interface Totals {
  kWh: number;
  cost: number;
  co2: number;
  belowMin: number;
  minDO: number;
}

export interface DayResult {
  day: number;
  sky: Sky;
  forecastSky: Sky;
  /** 當日各策略數值 */
  daily: Record<StrategyId, Totals>;
}

export interface MonthlyResult {
  days: DayResult[];
  totals: Record<StrategyId, Totals>;
  settings: Settings;
  skyMix: Record<Sky, number>;
}

const SKIES: Sky[] = ['sunny', 'cloudy', 'rainy'];

function pickSky(rng: Rng, mix: Record<Sky, number>): Sky {
  const total = SKIES.reduce((a, k) => a + mix[k], 0) || 1;
  let r = rng() * total;
  for (const k of SKIES) {
    r -= mix[k];
    if (r <= 0) return k;
  }
  return 'sunny';
}

export function runMonthly(input: MonthlyInput, onProgress?: (done: number, total: number) => void): MonthlyResult {
  const days = input.days ?? MONTHLY.days;
  const rng = mulberry32(input.seed ?? SIM.seed);
  const hit = input.forecastHit ?? 0.8;
  const daySky: Sky[] = [];
  const fcSky: Sky[] = [];
  for (let d = 0; d < days; d++) {
    const s = pickSky(rng, input.skyMix);
    daySky.push(s);
    fcSky.push(rng() < hit ? s : SKIES.filter((x) => x !== s)[Math.floor(rng() * 2)]);
  }
  const cf = LIGHT.cloudFactor;
  const weather = buildWeather(
    rng, days,
    (m) => cf[daySky[Math.floor(m / 1440)]],
    (m) => cf[fcSky[Math.floor(m / 1440)]],
    daySky, fcSky,
  );
  const sim = new Simulation({ weather, settings: input.settings, days, gridStep: 0.1 });

  const out: DayResult[] = [];
  const snap = () => Object.fromEntries(STRATEGY_IDS.map((id) => {
    const r = sim.runs[id];
    return [id, { kWh: r.kWh, cost: r.cost, co2: r.co2, belowMin: r.belowMin, minDO: Infinity }];
  })) as Record<StrategyId, Totals>;
  let prev = snap();
  for (let d = 0; d < days; d++) {
    const minDO = { A: Infinity, B: Infinity, C: Infinity } as Record<StrategyId, number>;
    for (let m = 0; m < 1440; m++) {
      sim.step();
      for (const id of STRATEGY_IDS) minDO[id] = Math.min(minDO[id], sim.runs[id].do);
    }
    const cur = snap();
    const daily = Object.fromEntries(STRATEGY_IDS.map((id) => [id, {
      kWh: cur[id].kWh - prev[id].kWh,
      cost: cur[id].cost - prev[id].cost,
      co2: cur[id].co2 - prev[id].co2,
      belowMin: cur[id].belowMin - prev[id].belowMin,
      minDO: minDO[id],
    }])) as Record<StrategyId, Totals>;
    out.push({ day: d + 1, sky: daySky[d], forecastSky: fcSky[d], daily });
    prev = cur;
    onProgress?.(d + 1, days);
  }
  const totals = Object.fromEntries(STRATEGY_IDS.map((id) => {
    const r = sim.runs[id];
    return [id, { kWh: r.kWh, cost: r.cost, co2: r.co2, belowMin: r.belowMin, minDO: r.minDO }];
  })) as Record<StrategyId, Totals>;
  return { days: out, totals, settings: input.settings, skyMix: input.skyMix };
}

/** 自動生成摘要文字（全部由計算結果產生） */
export function monthlySummary(r: MonthlyResult): string {
  const a = r.totals.A, b = r.totals.B, c = r.totals.C;
  const n = r.days.length;
  const pct = (x: number, y: number) => ((x - y) / x * 100).toFixed(1);
  const cnt = (s: Sky) => r.days.filter((d) => d.sky === s).length;
  const miss = r.days.filter((d) => d.sky !== d.forecastSky).length;
  return (
    `本月（${n} 天；晴 ${cnt('sunny')} 天、多雲 ${cnt('cloudy')} 天、陰雨 ${cnt('rainy')} 天，其中 ${miss} 天預報失準）` +
    `智慧排程相較全時段開啟，節省 ${Math.round(a.kWh - c.kWh).toLocaleString()} 度電（${pct(a.kWh, c.kWh)}%）、` +
    `${Math.round(a.cost - c.cost).toLocaleString()} 元電費（${pct(a.cost, c.cost)}%），` +
    `減少 ${Math.round(a.co2 - c.co2).toLocaleString()} kgCO₂e 碳排。` +
    `相較固定定時，仍再節省 ${Math.round(b.cost - c.cost).toLocaleString()} 元（${pct(b.cost, c.cost)}%）。` +
    (c.belowMin === 0
      ? `整月智慧排程 DO 皆維持在安全閾值以上，最低 ${c.minDO.toFixed(2)} mg/L。`
      : `智慧排程累計 ${c.belowMin} 分鐘低於安全閾值（最低 ${c.minDO.toFixed(2)} mg/L），建議提高安全裕度。`)
  );
}
