import { describe, expect, it } from 'vitest';
import { MONTHLY } from '../config';
import { allocateSkyDays, monthlySummary, runMonthly, skySequence } from './monthly';
import { mulberry32 } from './rng';
import { defaultSettings } from './settings';

const t0 = performance.now();
const r = runMonthly({ settings: defaultSettings(), skyMix: MONTHLY.skyMix, days: 30 });
const ms = performance.now() - t0;

describe('ESG 月報', () => {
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

describe('ESG 天氣天數分配', () => {
  const count = (seq: string[], k: string) => seq.filter((x) => x === k).length;
  it('50/30/20、30 天 → 晴 15、多雲 9、陰雨 6', () => {
    expect(allocateSkyDays({ sunny: 50, cloudy: 30, rainy: 20 }, 30)).toEqual({ sunny: 15, cloudy: 9, rainy: 6 });
  });
  it('各種比例：總和恰為 30 天，且每種天氣與比例的差距不超過 1 天', () => {
    const mixes = [
      { sunny: 33, cloudy: 33, rainy: 34 }, { sunny: 1, cloudy: 1, rainy: 1 }, { sunny: 45, cloudy: 45, rainy: 10 },
      { sunny: 100, cloudy: 0, rainy: 0 }, { sunny: 10, cloudy: 15, rainy: 75 }, { sunny: 0.55, cloudy: 0.35, rainy: 0.1 },
    ];
    for (const mix of mixes) {
      const n = allocateSkyDays(mix, 30);
      expect(n.sunny + n.cloudy + n.rainy).toBe(30);
      const tot = mix.sunny + mix.cloudy + mix.rainy;
      for (const k of ['sunny', 'cloudy', 'rainy'] as const) {
        expect(Math.abs(n[k] - (mix[k] / tot) * 30)).toBeLessThan(1);
        expect(n[k]).toBeGreaterThanOrEqual(0);
      }
    }
  });
  it('月報實際天數與滑桿比例一致，順序以固定種子打亂', () => {
    const mix = { sunny: 50, cloudy: 30, rainy: 20 };
    const seq = skySequence(mulberry32(1), mix, 30);
    expect([count(seq, 'sunny'), count(seq, 'cloudy'), count(seq, 'rainy')]).toEqual([15, 9, 6]);
    expect(seq.slice(0, 15).every((x) => x === 'sunny')).toBe(false);
    expect(skySequence(mulberry32(1), mix, 30)).toEqual(seq);
    const want = allocateSkyDays(MONTHLY.skyMix, 30);
    const skies = r.days.map((d) => d.sky);
    expect([count(skies, 'sunny'), count(skies, 'cloudy'), count(skies, 'rainy')]).toEqual([want.sunny, want.cloudy, want.rainy]);
  });
});
