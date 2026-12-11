/**
 * 單日情境數字（晴天、豪雨、斷網），供投影片與講稿引用。輸出 ../assets/scenarios.json
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { STRATEGY_IDS, Simulation } from '../../src/sim/engine';
import { SCENARIOS } from '../../src/sim/scenarios';
import { defaultSettings, pondParamsFrom } from '../../src/sim/settings';
import { respiration } from '../../src/model/dynamics';
import { doSat } from '../../src/model/oxygen';

const out: Record<string, unknown> = {};
for (const sc of SCENARIOS.filter((x) => !x.free)) {
  const settings = defaultSettings();
  const sim = new Simulation({ weather: sc.weather(settings), settings, outages: sc.outages });
  while (!sim.done) sim.step();
  const runs = Object.fromEntries(STRATEGY_IDS.map((id) => {
    const r = sim.runs[id];
    return [id, { cost: r.cost, kWh: r.kWh, co2: r.co2, minDO: r.minDO, belowMin: r.belowMin }];
  }));
  out[sc.id] = { name: sc.name, runs, savings: sim.savings(), versusFixed: sim.versusFixed(), takeoverExtraYuan: sim.takeoverExtraYuan, takeoverMin: sim.takeoverMin };
  console.log(sc.id, JSON.stringify(out[sc.id]));
}
// 附錄：豪雨夜間「全開也拉不回來」的速率比較（日均水溫、無日照）
{
  const st = defaultSettings();
  const p = pondParamsFrom(st);
  const env = { tempC: st.meanTempC, light: 0 };
  const sat = doSat(st.meanTempC, st.salinity);
  const doA = (out.cloudBurst as { runs: { A: { minDO: number } } }).runs.A.minDO;
  const supplyAll = (p.kNat + st.aeratorCount * p.kAer) * (sat - doA);
  out.nightBalance = { tempC: st.meanTempC, sat, doA, respiration: respiration(p, env), supplyAllOn: supplyAll, kAer: p.kAer, n: st.aeratorCount };
  console.log('nightBalance', JSON.stringify(out.nightBalance));
}
writeFileSync(resolve(__dirname, '../assets/scenarios.json'), JSON.stringify(out, null, 2));
