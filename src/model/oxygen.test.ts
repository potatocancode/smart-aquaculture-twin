import { describe, expect, it } from 'vitest';
import { doSat } from './oxygen';

describe('DO_sat (Benson & Krause)', () => {
  it('25 °C、鹽度 0 約 8.26 mg/L', () => {
    expect(doSat(25, 0)).toBeCloseTo(8.26, 1);
    expect(Math.abs(doSat(25, 0) - 8.262)).toBeLessThan(0.01);
  });
  it('20 °C、鹽度 0 約 9.09 mg/L；0 °C 約 14.62 mg/L', () => {
    expect(Math.abs(doSat(20, 0) - 9.092)).toBeLessThan(0.01);
    expect(Math.abs(doSat(0, 0) - 14.621)).toBeLessThan(0.01);
  });
  it('海水（25 °C、35 ppt）約 6.7 mg/L', () => {
    expect(Math.abs(doSat(25, 35) - 6.74)).toBeLessThan(0.05);
  });
  it('隨水溫、鹽度上升而遞減', () => {
    expect(doSat(30, 15)).toBeLessThan(doSat(25, 15));
    expect(doSat(25, 30)).toBeLessThan(doSat(25, 10));
  });
});
