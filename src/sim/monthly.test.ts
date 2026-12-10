import { describe, expect, it } from 'vitest';
import { MONTHLY } from '../config';
import { monthlySummary, runMonthly } from './monthly';
import { defaultSettings } from './settings';

describe('ESG 月報', () => {
  const t0 = performance.now();
  const r = runMonthly({ settings: defaultSettings(), skyMix: MONTHLY.skyMix, days: 30 });
  const ms = performance.now() - t0;
  it('30 天模擬完成，逐日加總等於總計', () => {
    expect(r.days).toHaveLength(30);
    const sum = r.days.reduce((a, d) => a + d.daily.C.cost, 0);
    expect(sum).toBeCloseTo(r.totals.C.cost, 6);
    console.log('monthly ms', ms.toFixed(0), JSON.stringify(r.totals));
  });
  it('智慧排程整月電費最低，且 DO 不低於閾值', () => {
    expect(r.totals.C.cost).toBeLessThan(r.totals.B.cost);
    expect(r.totals.C.cost).toBeLessThan(r.totals.A.cost);
    expect(r.totals.C.belowMin).toBe(0);
  });
  it('摘要文字由計算值產生', () => {
    const s = monthlySummary(r);
    expect(s).toContain(Math.round(r.totals.A.kWh - r.totals.C.kWh).toLocaleString());
  });
});
