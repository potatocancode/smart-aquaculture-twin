/**
 * DO 日夜循環：預設晴天、完全不開水車，連續模擬 5 天取第 5 天（週期穩態）。
 * 輸出 ../assets/do-cycle.json，由 do-cycle-plot.py 畫圖。
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CONTROL, LIGHT, POND, TARIFF_PERIODS } from '../../src/config';
import { stepDO } from '../../src/model/dynamics';
import { clearSkyIrradiance, waterTemp } from '../../src/model/environment';
import { doSat } from '../../src/model/oxygen';
import { defaultSettings, pondParamsFrom } from '../../src/sim/settings';

const s = defaultSettings();
const p = pondParamsFrom(s);
let d = POND.initialDO;
let day: number[] = [];
const sat: number[] = [];
for (let k = 0; k < 5; k++) {
  day = [];
  for (let m = 0; m < 1440; m++) {
    day.push(d);
    const tempC = waterTemp(m, s.meanTempC, POND.tempAmplitudeC, POND.tempPeakHour);
    if (k === 4) sat.push(doSat(tempC, s.salinity));
    d = stepDO(p, { tempC, light: clearSkyIrradiance(m, LIGHT.sunriseH, LIGHT.sunsetH) }, d, 0, 1 / 60);
  }
}
const minIdx = day.indexOf(Math.min(...day));
const maxIdx = day.indexOf(Math.max(...day));
writeFileSync(resolve(__dirname, '../assets/do-cycle.json'), JSON.stringify({
  do: day.map((x) => +x.toFixed(3)),
  sat: sat.map((x) => +x.toFixed(3)),
  threshold: CONTROL.threshold,
  sunrise: LIGHT.sunriseH, sunset: LIGHT.sunsetH,
  min: { minute: minIdx, value: day[minIdx] },
  max: { minute: maxIdx, value: day[maxIdx] },
  tariff: TARIFF_PERIODS.new2024.summer,
}));
console.log('min', minIdx, day[minIdx].toFixed(2), 'max', maxIdx, day[maxIdx].toFixed(2), 'threshold', CONTROL.threshold);
