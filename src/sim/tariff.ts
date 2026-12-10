/**
 * 時間電價與碳排計算
 *   電費 = Σ(運轉台數 × 單台 kW × 時長 × 該時段費率)
 */
import { Season, TARIFF_PERIODS, TARIFF_RATES, TariffScheme, Tier } from '../config';

export function tierAt(minute: number, season: Season, scheme: TariffScheme): Tier {
  const h = ((minute / 60) % 24 + 24) % 24;
  for (const p of TARIFF_PERIODS[scheme][season]) if (h >= p.start && h < p.end) return p.tier;
  return 'off';
}

/** 該分鐘的費率 (元/kWh) */
export function rateAt(minute: number, season: Season, scheme: TariffScheme): number {
  return TARIFF_RATES[season][tierAt(minute, season, scheme)];
}

/** 每分鐘費率表（0–1439），給 MPC 與圖表快速查表 */
export function rateTable(season: Season, scheme: TariffScheme): Float64Array {
  const t = new Float64Array(1440);
  for (let m = 0; m < 1440; m++) t[m] = rateAt(m, season, scheme);
  return t;
}

/** 單步（dtMin 分鐘）用電量 (kWh) */
export const energyKWh = (nOn: number, kW: number, dtMin: number) => (nOn * kW * dtMin) / 60;
