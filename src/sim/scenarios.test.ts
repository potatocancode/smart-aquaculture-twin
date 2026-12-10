import { describe, expect, it } from 'vitest';
import { Simulation } from './engine';
import { EventDetector, SimEvent, endSummary } from './events';
import { SIM } from '../config';
import { SCENARIOS, scenarioById } from './scenarios';
import { defaultSettings } from './settings';

function run(id: Parameters<typeof scenarioById>[0], over = {}) {
  const sc = scenarioById(id);
  const s = { ...defaultSettings(), ...over };
  const sim = new Simulation({ weather: sc.weather(s), settings: s, outages: sc.outages });
  const det = new EventDetector(sim);
  const events: SimEvent[] = [];
  const modes: string[] = [];
  while (!sim.done) {
    const info = sim.step()!;
    modes.push(info.smart.mode);
    events.push(...det.detect(info));
  }
  return { sim, events, modes };
}

describe.each(['sunny', 'cloudBurst'] as const)('情境 %s', (id) => {
  const { sim } = run(id);
  it('智慧模式實際 DO 從未低於安全閾值', () => {
    const series = Array.from(sim.runs.C.doSeries);
    expect(Math.min(...series)).toBeGreaterThanOrEqual(sim.settings.threshold);
    expect(sim.runs.C.belowMin).toBe(0);
  });
  it('智慧模式電費低於傳統模式', () => {
    expect(sim.runs.C.cost).toBeLessThan(sim.runs.A.cost);
    expect(sim.runs.C.co2).toBeLessThan(sim.runs.A.co2);
  });
});

describe('節省百分比由模擬計算', () => {
  it('等於 (A − C) / A，且隨情境改變', () => {
    const a = run('sunny').sim;
    const b = run('cloudBurst').sim;
    const sv = a.savings();
    expect(sv.cost).toBeCloseTo((a.runs.A.cost - a.runs.C.cost) / a.runs.A.cost, 10);
    expect(sv.cost).toBeGreaterThan(0);
    expect(sv.cost).not.toBeCloseTo(b.savings().cost, 3);
  });
  it('改變參數（生物量加倍）會改變節省比例', () => {
    const base = run('sunny').sim.savings().cost;
    const heavy = run('sunny', { biomass: 0.6 }).sim.savings().cost;
    expect(heavy).not.toBeCloseTo(base, 3);
  });
});

describe('豪雨：預報失準', () => {
  const { sim, events } = run('cloudBurst');
  it('轉陰後智慧排程的用電高於晴天', () => {
    expect(sim.runs.C.kWh).toBeGreaterThan(run('sunny').sim.runs.C.kWh);
  });
  it('固定定時跌破安全閾值，智慧排程維持在閾值以上', () => {
    expect(sim.runs.B.minDO).toBeLessThan(sim.settings.threshold);
    expect(sim.runs.B.belowMin).toBeGreaterThan(0);
    expect(sim.runs.C.minDO).toBeGreaterThanOrEqual(sim.settings.threshold);
    expect(sim.runs.C.belowMin).toBe(0);
  });
  it('產生「實測日照低於預報」與「固定定時跌破閾值（緊迫）」事件', () => {
    expect(events.some((e) => e.text.includes('實測日照'))).toBe(true);
    const warn = events.find((e) => e.text.includes('固定定時 DO 跌破'))!;
    expect(warn.toast).toBe(true);
    expect(warn.text).toContain('緊迫');
  });
});

describe('斷網故障：Fail-safe', () => {
  const { sim, modes, events } = run('outage');
  const a = SIM.outageStartHour * 60, b = SIM.outageEndHour * 60;
  it('斷網時段設定為 16:00–18:00', () => {
    expect([SIM.outageStartHour, SIM.outageEndHour]).toEqual([16, 18]);
  });
  it('接管期間硬體全開（n_on = N），結束後回到 MPC', () => {
    for (let m = a; m < b; m++) {
      expect(modes[m]).toBe('failsafe');
      expect(sim.runs.C.nSeries[m]).toBe(sim.settings.aeratorCount);
    }
    expect(modes[b]).toBe('mpc');
    expect(sim.takeoverMin).toBe(b - a);
  });
  it('斷網情境的智慧排程電費高於晴天，且接管額外電費 > 0', () => {
    expect(sim.runs.C.cost).toBeGreaterThan(run('sunny').sim.runs.C.cost);
    expect(sim.takeoverExtraCost).toBeGreaterThan(0);
  });
  it('事件旁白含動態數值', () => {
    const e = events.find((x) => x.text.includes('網路中斷'))!;
    expect(e.text.startsWith('16:00')).toBe(true);
    const back = events.find((x) => x.text.includes('網路恢復'))!;
    expect(back.text).toMatch(/DO \d+\.\d mg\/L/);
    expect(back.text).toContain(`${Math.round(sim.takeoverExtraCost)} 元`);
  });
});

describe('結束摘要同時比較全開與定時', () => {
  it('包含兩種比較，數值由模擬計算', () => {
    const { sim, events } = run('cloudBurst');
    const last = events.at(-1)!.text;
    expect(last).toContain('比 24 小時全開省下電費');
    expect(last).toContain('比固定定時');
    expect(last).toContain(`${sim.runs.B.belowMin} → ${sim.runs.C.belowMin} 分鐘`);
    expect(last).toContain(endSummary(sim));
    const vb = sim.versusFixed();
    expect(vb.costDiff).toBeCloseTo((sim.runs.C.cost - sim.runs.B.cost) / sim.runs.B.cost, 10);
  });
});

describe('所有情境都能跑完', () => {
  it.each(SCENARIOS.map((s) => s.id))('%s', (id) => {
    const { sim, events } = run(id);
    expect(sim.done).toBe(true);
    expect(events.at(-1)!.text).toContain('模擬結束');
  });
});
