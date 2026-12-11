/**
 * 報告中引用的所有數字：一律由 ../assets/report-data.json 計算，不手寫。
 */
const fs = require('fs');
const path = require('path');

const D = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/report-data.json'), 'utf8'));
const round = (x) => Math.floor(x + 0.5); // 與簡報相同的四捨五入
const pct = (x) => round(x * 100);
const f0 = (x) => round(x).toLocaleString('en-US');
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const f2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

const c = D.config;
const thr = c.control.threshold;

// 不開水車的日夜循環
const cyc = D.cycle.do;
const iMin = cyc.indexOf(Math.min(...cyc));
const iMax = cyc.indexOf(Math.max(...cyc));
const below = cyc.map((x, i) => (x < thr ? i : -1)).filter((i) => i >= 0);
const cycle = {
  min: cyc[iMin], minAt: hhmm(iMin), max: cyc[iMax], maxAt: hhmm(iMax),
  belowFrom: hhmm(below[0]), belowTo: hhmm(below[below.length - 1] + 1),
  satMin: Math.min(...D.cycle.sat), satMax: Math.max(...D.cycle.sat),
};

// 單日情境
function scen(key) {
  const s = D.scenarios[key];
  const r = s.runs;
  const maxDO = (k) => Math.max(...r[k].do);
  return {
    A: r.A, B: r.B, C: r.C,
    saveA: s.savings.cost, // (A−C)/A
    diffB: s.versusFixed.costDiff, // (C−B)/B，正值＝智慧排程多花
    riskB: s.versusFixed.riskB, riskC: s.versusFixed.riskC,
    takeoverYuan: s.takeoverExtraYuan, takeoverMin: s.takeoverMin,
    maxA: maxDO('A'), maxB: maxDO('B'), maxC: maxDO('C'),
  };
}
const sunny = scen('sunny');
const rain = scen('cloudBurst');
const outage = scen('outage');

// 30 天月報（預設比例、第一組種子）
const mo = D.monthly;
const T = mo.totals;
const skyCount = { sunny: 0, cloudy: 0, rainy: 0 };
let miss = 0, weekend = 0;
for (const d of mo.daily) {
  skyCount[d.sky]++;
  if (d.sky !== d.forecastSky) miss++;
  if (d.dayType !== 'weekday') weekend++;
}
const monthly = {
  T, skyCount, miss, weekend, days: mo.days, seed: mo.seed,
  saveA: (T.A.cost - T.C.cost) / T.A.cost,
  saveB: (T.B.cost - T.C.cost) / T.B.cost,
  kWhVsA: T.A.kWh - T.C.kWh, costVsA: T.A.cost - T.C.cost, co2VsA: T.A.co2 - T.C.co2,
  kWhVsB: T.B.kWh - T.C.kWh, costVsB: T.B.cost - T.C.cost,
};
monthly.co2Year = (monthly.co2VsA * 12) / 1000;

// 天氣敏感度（presentation/scripts/sensitivity.ts）
const NAME = { '晴多': '晴天多', '預設': '預設', '陰雨多': '陰雨多' };
const sens = D.sensitivity;
const mixes = sens.mixes.map((m) => {
  const vsB = m.runs.map((r) => -r.diffVsB);
  const vsA = m.runs.map((r) => r.saveVsA);
  const riskB = m.runs.map((r) => r.riskB);
  return {
    name: NAME[m.label] ?? m.label, mix: m.mix, ratio: `${m.mix.sunny}/${m.mix.cloudy}/${m.mix.rainy}`,
    vsB: pct(mean(vsB)), vsBmin: pct(Math.min(...vsB)), vsBmax: pct(Math.max(...vsB)),
    vsA: pct(mean(vsA)), vsAmin: pct(Math.min(...vsA)), vsAmax: pct(Math.max(...vsA)),
    riskBmin: Math.min(...riskB), riskBmax: Math.max(...riskB),
    riskC: Math.max(...m.runs.map((r) => r.riskC)),
    minDOC: Math.min(...m.runs.map((r) => r.minDOC)),
  };
});
const runsN = sens.mixes.length * sens.seeds.length;
const allRiskB = mixes.flatMap((m) => [m.riskBmin, m.riskBmax]);

module.exports = {
  D, c, thr, round, pct, f0, f1, f2, hhmm,
  cycle, sunny, rain, outage, monthly, mixes, runsN,
  seeds: sens.seeds, sensDays: sens.days,
  riskBmin: Math.min(...allRiskB), riskBmax: Math.max(...allRiskB),
  riskCmax: Math.max(...mixes.map((m) => m.riskC)),
  minDOCall: Math.min(...mixes.map((m) => m.minDOC)),
  saveAlo: Math.min(...mixes.map((m) => m.vsAmin)), saveAhi: Math.max(...mixes.map((m) => m.vsAmax)),
  night: D.night,
  EF: c.carbonFactor,
  params: D.params,
};
