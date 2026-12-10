import { describe, expect, it } from 'vitest';
import { Simulation } from './engine';
import { EventDetector, SimEvent } from './events';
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

describe('陰天突襲：滾動修正', () => {
  it('轉陰後智慧排程的用電高於晴天', () => {
    expect(run('cloudBurst').sim.runs.C.kWh).toBeGreaterThan(run('sunny').sim.runs.C.kWh);
  });
  it('產生「實測日照低於預報」事件', () => {
    expect(run('cloudBurst').events.some((e) => e.text.includes('實測日照'))).toBe(true);
  });
});

describe('斷網故障：Fail-safe', () => {
  const { sim, modes, events } = run('outage');
  it('02:00–04:00 硬體接管，水車全開', () => {
    for (let m = 120; m < 240; m++) {
      expect(modes[m]).toBe('failsafe');
      expect(sim.runs.C.nSeries[m]).toBe(sim.settings.aeratorCount);
    }
    expect(modes[240]).toBe('mpc');
  });
  it('事件旁白含動態數值', () => {
    const e = events.find((x) => x.text.includes('網路中斷'))!;
    expect(e.text.startsWith('02:00')).toBe(true);
    const back = events.find((x) => x.text.includes('網路恢復'))!;
    expect(back.text).toMatch(/DO \d+\.\d mg\/L/);
  });
});

describe('所有情境都能跑完', () => {
  it.each(SCENARIOS.map((s) => s.id))('%s', (id) => {
    const { sim, events } = run(id);
    expect(sim.done).toBe(true);
    expect(events.at(-1)!.text).toContain('模擬結束');
  });
});
