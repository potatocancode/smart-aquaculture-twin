/**
 * 書面報告用數據：直接呼叫模擬程式計算，輸出 ../assets/report-data.json。
 * 天氣敏感度沿用 presentation/assets/sensitivity.json（同一支 sensitivity.ts 的結果）。
 * 執行（專案根目錄）：npm --prefix report/scripts run data
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  AERATOR, BIO, CARBON_FACTOR, CONTROL, LIGHT, MONTHLY, MPC, POND, SAFETY, SIM,
  TARIFF_PERIODS, TARIFF_RATES, WEEKEND_PERIODS, pondVolume,
} from '../../src/config';
import { STRATEGY_IDS, Simulation } from '../../src/sim/engine';
import { SCENARIOS } from '../../src/sim/scenarios';
import { defaultSettings, pondParamsFrom } from '../../src/sim/settings';
import { runMonthly } from '../../src/sim/monthly';
import { stepDO, respiration } from '../../src/model/dynamics';
import { clearSkyIrradiance, waterTemp } from '../../src/model/environment';
import { doSat } from '../../src/model/oxygen';

const ROOT = resolve(__dirname, '../..');
const OUT = resolve(__dirname, '../assets');
mkdirSync(OUT, { recursive: true });
const r3 = (x: number) => Math.round(x * 1000) / 1000;

// ---- 1. 不開水車的 DO 日夜循環（晴天，第 5 天週期穩態） ----
const s0 = defaultSettings();
const p0 = pondParamsFrom(s0);
let d = POND.initialDO;
let cycle: number[] = [];
const sat: number[] = [];
for (let k = 0; k < 5; k++) {
  cycle = [];
  for (let m = 0; m < 1440; m++) {
    cycle.push(d);
    const tempC = waterTemp(m, s0.meanTempC, POND.tempAmplitudeC, POND.tempPeakHour);
    if (k === 4) sat.push(doSat(tempC, s0.salinity));
    d = stepDO(p0, { tempC, light: clearSkyIrradiance(m, LIGHT.sunriseH, LIGHT.sunsetH) }, d, 0, 1 / 60);
  }
}

// ---- 2. 單日情境（晴天、豪雨、斷網） ----
const scenarios: Record<string, unknown> = {};
for (const sc of SCENARIOS.filter((x) => !x.free)) {
  const settings = defaultSettings();
  const sim = new Simulation({ weather: sc.weather(settings), settings, outages: sc.outages });
  while (!sim.done) sim.step();
  scenarios[sc.id] = {
    name: sc.name,
    outages: sc.outages,
    runs: Object.fromEntries(STRATEGY_IDS.map((id) => {
      const r = sim.runs[id];
      return [id, {
        cost: r.cost, kWh: r.kWh, co2: r.co2, minDO: r.minDO, belowMin: r.belowMin,
        do: Array.from(r.doSeries).map(r3), n: Array.from(r.nSeries),
      }];
    })),
    mode: Array.from(sim.modeSeries),
    savings: sim.savings(),
    versusFixed: sim.versusFixed(),
    takeoverExtraYuan: sim.takeoverExtraYuan,
    takeoverMin: sim.takeoverMin,
  };
  console.log(sc.id, 'C cost', sim.runs.C.cost.toFixed(1));
}

// ---- 3. 30 天月報（預設天氣比例、第一組種子），逐日累計 ----
const mix = { sunny: 50, cloudy: 30, rainy: 20 };
const month = runMonthly({ settings: defaultSettings(), skyMix: mix, days: MONTHLY.days, seed: SIM.seed });
const monthly = {
  mix, seed: SIM.seed, days: MONTHLY.days,
  totals: month.totals,
  daily: month.days.map((x) => ({ day: x.day, dayType: x.dayType, sky: x.sky, forecastSky: x.forecastSky, cost: { A: x.daily.A.cost, B: x.daily.B.cost, C: x.daily.C.cost }, belowMin: { A: x.daily.A.belowMin, B: x.daily.B.belowMin, C: x.daily.C.belowMin } })),
};
console.log('monthly C', month.totals.C.cost.toFixed(0), 'B', month.totals.B.cost.toFixed(0), 'A', month.totals.A.cost.toFixed(0));

// ---- 4. 夜間增氧收支（解釋全開時 DO 只有約 4.3） ----
const doA = (scenarios.cloudBurst as { runs: { A: { minDO: number } } }).runs.A.minDO;
const satMean = doSat(s0.meanTempC, s0.salinity);
const night = {
  tempC: s0.meanTempC, sat: satMean, doA,
  respiration: respiration(p0, { tempC: s0.meanTempC, light: 0 }),
  supplyAllOn: (p0.kNat + s0.aeratorCount * p0.kAer) * (satMean - doA),
};

// ---- 5. 天氣敏感度（沿用簡報腳本結果） ----
const sens = JSON.parse(readFileSync(resolve(ROOT, 'presentation/assets/sensitivity.json'), 'utf8'));
const params = JSON.parse(readFileSync(resolve(ROOT, 'presentation/assets/params.json'), 'utf8'));

writeFileSync(resolve(OUT, 'report-data.json'), JSON.stringify({
  generatedAt: new Date().toISOString(),
  cycle: { do: cycle.map(r3), sat: sat.map(r3), threshold: CONTROL.threshold, sunrise: LIGHT.sunriseH, sunset: LIGHT.sunsetH },
  scenarios, monthly, night, sensitivity: sens, params: params.rows,
  config: {
    pond: { areaM2: POND.areaM2, depthM: POND.depthM, volume: pondVolume(), salinity: s0.salinity, meanTempC: s0.meanTempC, tempAmp: POND.tempAmplitudeC, initialDO: POND.initialDO },
    aerator: { count: AERATOR.count, kW: AERATOR.powerKW, sae: AERATOR.sae, kAer: p0.kAer, kNat: p0.kNat },
    bio: { theta: BIO.theta, pMax: BIO.pMax, rBio: BIO.rBio, biomass: BIO.biomass, rSed: BIO.rSed, kNat: BIO.kNat },
    control: { threshold: CONTROL.threshold, margin: CONTROL.margin, lambda: CONTROL.lambda, fixedOn: CONTROL.fixedOnHour, fixedOff: CONTROL.fixedOffHour, forceOn: SAFETY.forceOnOffset, release: SAFETY.releaseOffset },
    mpc: { replanMin: MPC.replanMin, horizonH: MPC.horizonH, slotMin: MPC.slotMin, gridStep: MPC.gridStep, minOn: MPC.minOnMin, minOff: MPC.minOffMin },
    sim: { cloudBurstHour: SIM.cloudBurstHour, cloudBurstFactor: SIM.cloudBurstFactor, outageStart: SIM.outageStartHour, outageEnd: SIM.outageEndHour, secondsPerDayAt1x: SIM.secondsPerDayAt1x },
    light: { cloudFactor: LIGHT.cloudFactor, sunrise: LIGHT.sunriseH, sunset: LIGHT.sunsetH, noiseStd: LIGHT.noiseStd, forecastErrorStd: LIGHT.forecastErrorStd },
    tariff: { periods: TARIFF_PERIODS.new2024, weekend: WEEKEND_PERIODS, rates: TARIFF_RATES },
    carbonFactor: CARBON_FACTOR,
  },
  night,
}, null, 1));
console.log('wrote report-data.json');
