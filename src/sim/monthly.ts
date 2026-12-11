/**
 * ESG 月報：隨機天氣下連續模擬多天（DO 跨日延續），比較三種策略
 */
import { DayType, LIGHT, MONTHLY, SIM, Sky } from '../config';
import { dayTypeAt } from './tariff';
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
  /** MPC DO 網格間距（月報放寬以加速；誤差由安全裕度吸收） */
  gridStep?: number;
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
  dayType: DayType;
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

/**
 * 依滑桿比例分配天數：各天氣先四捨五入，再把差額補給（或扣自）小數部分最大（最小）的天氣，
 * 使總和恰為 days。例：50/30/20、30 天 → 15/9/6。
 */
export function allocateSkyDays(mix: Record<Sky, number>, days: number): Record<Sky, number> {
  const total = SKIES.reduce((a, k) => a + Math.max(0, mix[k]), 0);
  const exact = SKIES.map((k) => (total > 0 ? (Math.max(0, mix[k]) / total) * days : k === 'sunny' ? days : 0));
  const cnt = exact.map((x) => Math.round(x));
  const diff = days - cnt.reduce((a, b) => a + b, 0); // 三項各誤差 ≤ 0.5，差額只會是 −1、0、+1
  // 捨入誤差（實際 − 取整）最大者補一天；最小者扣一天
  const err = exact.map((x, i) => x - cnt[i]);
  const idx = [0, 1, 2].filter((i) => diff > 0 || cnt[i] > 0).sort((a, b) => (err[b] - err[a]) * diff);
  if (diff !== 0) cnt[idx[0]] += diff;
  return { sunny: cnt[0], cloudy: cnt[1], rainy: cnt[2] };
}

/** 依分配好的天數排出每天的天氣，再以固定種子打亂順序（Fisher–Yates） */
export function skySequence(rng: Rng, mix: Record<Sky, number>, days: number): Sky[] {
  const n = allocateSkyDays(mix, days);
  const seq: Sky[] = SKIES.flatMap((k) => Array<Sky>(n[k]).fill(k));
  for (let i = seq.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [seq[i], seq[j]] = [seq[j], seq[i]];
  }
  return seq;
}

export function runMonthly(input: MonthlyInput, onProgress?: (done: number, total: number) => void): MonthlyResult {
  const days = input.days ?? MONTHLY.days;
  const rng = mulberry32(input.seed ?? SIM.seed);
  const hit = input.forecastHit ?? 0.8;
  const daySky = skySequence(rng, input.skyMix, days);
  // 預報：每天以命中率決定是否與實際相同，失準時隨機挑另一種天氣
  const fcSky = daySky.map((s) => (rng() < hit ? s : SKIES.filter((x) => x !== s)[Math.floor(rng() * 2)]));
  const cf = LIGHT.cloudFactor;
  const weather = buildWeather(
    rng, days,
    (m) => cf[daySky[Math.floor(m / 1440)]],
    (m) => cf[fcSky[Math.floor(m / 1440)]],
    daySky, fcSky,
  );
  // 第 1 天設為週一，週六、週日套用對應電價
  const sim = new Simulation({ weather, settings: input.settings, days, startDow: 0, gridStep: input.gridStep ?? 0.1 });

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
    out.push({ day: d + 1, dayType: dayTypeAt(d * 1440), sky: daySky[d], forecastSky: fcSky[d], daily });
    prev = cur;
    onProgress?.(d + 1, days);
  }
  const totals = Object.fromEntries(STRATEGY_IDS.map((id) => {
    const r = sim.runs[id];
    return [id, { kWh: r.kWh, cost: r.cost, co2: r.co2, belowMin: r.belowMin, minDO: r.minDO }];
  })) as Record<StrategyId, Totals>;
  return { days: out, totals, settings: input.settings, skyMix: input.skyMix };
}

/**
 * 自動生成摘要文字（全部由計算結果產生）
 * 主軸：智慧排程以接近定時的成本，消除定時模式的缺氧風險。
 * 若實際結果不符合主軸（智慧排程也有缺氧風險、或成本明顯高於定時），句型會如實改寫。
 */
export function monthlySummary(r: MonthlyResult): string {
  const a = r.totals.A, b = r.totals.B, c = r.totals.C;
  const n = r.days.length;
  const pct = (x: number, y: number) => Math.abs(((x - y) / x) * 100).toFixed(1);
  const cnt = (s: Sky) => r.days.filter((d) => d.sky === s).length;
  const miss = r.days.filter((d) => d.sky !== d.forecastSky).length;
  const head = `本月（${n} 天；晴 ${cnt('sunny')} 天、多雲 ${cnt('cloudy')} 天、陰雨 ${cnt('rainy')} 天，其中 ${miss} 天預報失準）`;
  const diff = (c.cost - b.cost) / b.cost;
  const costPhrase =
    Math.abs(diff) <= 0.15
      ? `以接近定時的成本（${Math.round(c.cost).toLocaleString()} 元，比定時${diff > 0 ? '多花' : '省'} ${pct(b.cost, c.cost)}%）`
      : `以比定時${diff > 0 ? '多花' : '省'} ${pct(b.cost, c.cost)}% 的電費（${Math.round(c.cost).toLocaleString()} 元）`;
  let core: string;
  if (c.belowMin === 0 && b.belowMin > 0) {
    core = `智慧排程${costPhrase}，消除了定時模式累計 ${b.belowMin.toLocaleString()} 分鐘的缺氧風險。`;
  } else if (c.belowMin === 0) {
    core = `三種策略皆無缺氧風險，智慧排程${costPhrase}。`;
  } else {
    core = `智慧排程${costPhrase}，缺氧風險 ${c.belowMin.toLocaleString()} 分鐘（定時 ${b.belowMin.toLocaleString()} 分鐘），建議提高安全裕度。`;
  }
  const vsA =
    `相較 24 小時全開，則節省 ${Math.round(a.kWh - c.kWh).toLocaleString()} 度電、` +
    `${Math.round(a.cost - c.cost).toLocaleString()} 元電費（${pct(a.cost, c.cost)}%），減少 ${Math.round(a.co2 - c.co2).toLocaleString()} kgCO₂e。`;
  return `${head}${core}${vsA}整月智慧排程最低 DO ${c.minDO.toFixed(2)} mg/L。`;
}
