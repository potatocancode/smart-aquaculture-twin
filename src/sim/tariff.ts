/**
 * 時間電價與碳排計算
 *   電費 = Σ(運轉台數 × 單台 kW × 時長 × 該時段費率)
 * 分鐘數為模擬開始起算的絕對分鐘；第 0 天的星期由 startDow 決定（0 = 週一 … 6 = 週日）。
 */
import { DayType, Season, TARIFF_PERIODS, TARIFF_RATES, TariffPeriod, TariffScheme, Tier, WEEKEND_PERIODS } from '../config';

export function dayTypeAt(minute: number, startDow = 0): DayType {
  const day = Math.floor(minute / 1440);
  const dow = (((startDow + day) % 7) + 7) % 7;
  return dow === 5 ? 'saturday' : dow === 6 ? 'sunday' : 'weekday';
}

export function periodsFor(season: Season, scheme: TariffScheme, dayType: DayType): TariffPeriod[] {
  return dayType === 'weekday' ? TARIFF_PERIODS[scheme][season] : WEEKEND_PERIODS[dayType][season];
}

export function tierAt(minute: number, season: Season, scheme: TariffScheme, startDow = 0): Tier {
  const h = ((minute / 60) % 24 + 24) % 24;
  for (const p of periodsFor(season, scheme, dayTypeAt(minute, startDow))) if (h >= p.start && h < p.end) return p.tier;
  return 'off';
}

/** 該分鐘的費率 (元/kWh) */
export function rateAt(minute: number, season: Season, scheme: TariffScheme, startDow = 0): number {
  return TARIFF_RATES[season][dayTypeAt(minute, startDow)][tierAt(minute, season, scheme, startDow)];
}

/** 每分鐘費率表（絕對分鐘 0 … length−1），給 MPC 與圖表快速查表 */
export function rateTable(season: Season, scheme: TariffScheme, startDow = 0, length = 1440): Float64Array {
  const t = new Float64Array(length);
  for (let m = 0; m < length; m++) t[m] = rateAt(m, season, scheme, startDow);
  return t;
}

/** 單步（dtMin 分鐘）用電量 (kWh) */
export const energyKWh = (nOn: number, kW: number, dtMin: number) => (nOn * kW * dtMin) / 60;
