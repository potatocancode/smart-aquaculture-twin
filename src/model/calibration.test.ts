/**
 * 參數校正驗證：預設晴天情境（config.ts 預設值）下的三項行為
 * 以連續模擬多天取「週期穩態」的一天來判斷，排除初始值影響。
 */
import { describe, expect, it } from 'vitest';
import { LIGHT, POND } from '../config';
import { defaultSettings, pondParamsFrom } from '../sim/settings';
import { stepDO } from './dynamics';
import { clearSkyIrradiance, waterTemp } from './environment';

const p = pondParamsFrom(defaultSettings());
const N = defaultSettings().aeratorCount;

function steadyDay(nOn: number): number[] {
  let d = POND.initialDO;
  let day: number[] = [];
  for (let k = 0; k < 5; k++) {
    day = [];
    for (let m = 0; m < 1440; m++) {
      day.push(d);
      const env = {
        tempC: waterTemp(m, POND.meanTempC, POND.tempAmplitudeC, POND.tempPeakHour),
        light: clearSkyIrradiance(m, LIGHT.sunriseH, LIGHT.sunsetH),
      };
      d = stepDO(p, env, d, nOn, 1 / 60);
    }
  }
  return day;
}

const min = (a: number[]) => Math.min(...a);
const max = (a: number[]) => Math.max(...a);

describe('模型校正（預設晴天）', () => {
  const off = steadyDay(0);
  const allOn = steadyDay(N);

  it('完全不開水車：凌晨 04:00–06:00 DO 降到 3 mg/L 以下', () => {
    expect(min(off.slice(4 * 60, 6 * 60))).toBeLessThan(3);
  });

  it('完全不開水車：下午 DO 過飽和，約 8–12 mg/L', () => {
    const pm = max(off.slice(12 * 60, 18 * 60));
    expect(pm).toBeGreaterThanOrEqual(8);
    expect(pm).toBeLessThanOrEqual(12);
  });

  it(`${N} 台全開：夜間（18:00–06:00）DO 維持在 4.5 mg/L 以上`, () => {
    const night = [...allOn.slice(18 * 60), ...allOn.slice(0, 6 * 60)];
    expect(min(night)).toBeGreaterThanOrEqual(4.5);
  });

  it('DO 下限截斷為 0', () => {
    expect(stepDO({ ...p, rSed: 1000 }, { tempC: 28, light: 0 }, 0.1, 0, 1)).toBe(0);
  });
});
