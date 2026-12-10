import { describe, expect, it } from 'vitest';
import { fixedSchedule } from './baseline';
import { failSafe, safetyLayer } from './safety';
import { MpcProblem, solveMpc } from './mpc';

describe('固定定時', () => {
  it('18:00–09:00 全開，其他關閉', () => {
    expect(fixedSchedule(18 * 60, 4, 18, 9)).toBe(4);
    expect(fixedSchedule(3 * 60, 4, 18, 9)).toBe(4);
    expect(fixedSchedule(9 * 60, 4, 18, 9)).toBe(0);
    expect(fixedSchedule(12 * 60, 4, 18, 9)).toBe(0);
  });
});

describe('安全層', () => {
  it('DO < 閾值+0.3 強制全開，直到 ≥ 閾值+1.0 才解除', () => {
    let s = safetyLayer(false, 4.25, 4);
    expect(s.forced && s.triggered).toBe(true);
    s = safetyLayer(true, 4.8, 4);
    expect(s.forced).toBe(true);
    s = safetyLayer(true, 5.0, 4);
    expect(s.forced).toBe(false);
    expect(s.released).toBe(true);
  });
  it('Fail-safe：失去訊號時全開', () => {
    expect(failSafe(true, 0, 4)).toBe(4);
    expect(failSafe(false, 1, 4)).toBe(1);
  });
});

function problem(over: Partial<MpcProblem> = {}): MpcProblem {
  const len = 24 * 15;
  const fill = (v: number | ((j: number) => number)) =>
    Float64Array.from({ length: len }, (_, j) => (typeof v === 'function' ? v(j) : v));
  return {
    do0: 6, nPrev: 0, lock: 0, nMax: 4, slots: 24, slotMin: 15,
    P: fill(0), R: fill(0.45), sat: fill(7.3), price: fill((j) => (j < 180 ? 2.5 : 9.4)),
    kNat: 0.02, kAer: 0.04, kW: 1.5, target: 4.5, lockUp: 1, lockDown: 0, gridStep: 0.05, gridMax: 16,
    ...over,
  };
}

describe('MPC 動態規劃', () => {
  it('求解時間 < 50 ms', () => {
    // 暖機（JIT）後取 7 次的中位數，避免 CI 共用主機上單次計時的雜訊
    for (let i = 0; i < 3; i++) solveMpc(problem());
    const times = Array.from({ length: 7 }, () => solveMpc(problem()).solveMs).sort((a, b) => a - b);
    expect(times[3]).toBeLessThan(50);
  });
  it('預測 DO 不低於目標（可行時）', () => {
    const r = solveMpc(problem());
    expect(r.violation).toBeLessThan(1e-3);
    expect(Math.min(...r.predicted)).toBeGreaterThanOrEqual(4.45);
  });
  it('趁便宜時段存氧：前 3 小時（便宜）用電量不少於後 3 小時（昂貴）', () => {
    const r = solveMpc(problem());
    const cheap = r.slots.slice(0, 12).reduce((a, b) => a + b, 0);
    const pricey = r.slots.slice(12).reduce((a, b) => a + b, 0);
    expect(cheap).toBeGreaterThanOrEqual(pricey);
  });
  it('DO 遠高於目標且無耗氧時不開機', () => {
    const r = solveMpc(problem({ do0: 10, R: new Float64Array(360) }));
    expect(r.slots.every((n) => n === 0)).toBe(true);
  });
  it('遵守最少運轉時間：加開後下一時段不得減少', () => {
    const r = solveMpc(problem({ do0: 4.6 }));
    for (let k = 1; k < r.slots.length - 1; k++) {
      if (r.slots[k] > r.slots[k - 1]) expect(r.slots[k + 1]).toBeGreaterThanOrEqual(r.slots[k]);
    }
  });
  it('鎖定狀態（剛加開）時第一時段不得減少', () => {
    const r = solveMpc(problem({ do0: 12, nPrev: 3, lock: 1, R: new Float64Array(360) }));
    expect(r.slots[0]).toBe(3);
    expect(r.slots[1]).toBe(0);
  });
  it('初始 DO 已低於目標時（軟約束）仍有解並趨近全開', () => {
    const r = solveMpc(problem({ do0: 3.5 }));
    expect(r.slots[0]).toBe(4);
  });
});
