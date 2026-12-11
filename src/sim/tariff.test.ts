import { describe, expect, it } from 'vitest';
import { dayTypeAt, rateAt, rateTable, tierAt } from './tariff';

const at = (day: number, h: number) => day * 1440 + h * 60;

describe('台電低壓三段式時間電價', () => {
  it('day 0 is Monday; day 5 Saturday, day 6 Sunday, day 7 Monday again', () => {
    expect(dayTypeAt(at(0, 12))).toBe('weekday');
    expect(dayTypeAt(at(4, 23))).toBe('weekday');
    expect(dayTypeAt(at(5, 0))).toBe('saturday');
    expect(dayTypeAt(at(6, 12))).toBe('sunday');
    expect(dayTypeAt(at(7, 0))).toBe('weekday');
  });

  it('summer weekday: off 00-09, semi 09-16, peak 16-22, semi 22-24', () => {
    expect(rateAt(at(0, 8.9), 'summer', 'new2024')).toBe(1.44);
    expect(rateAt(at(0, 9), 'summer', 'new2024')).toBe(3.22);
    expect(rateAt(at(0, 16), 'summer', 'new2024')).toBe(5.19);
    expect(tierAt(at(0, 21.9), 'summer', 'new2024')).toBe('peak');
    expect(rateAt(at(0, 22), 'summer', 'new2024')).toBe(3.22);
  });

  it('summer Saturday: semi 09-24 at 1.94, no peak; Sunday all day 1.44', () => {
    expect(rateAt(at(5, 8), 'summer', 'new2024')).toBe(1.44);
    expect(rateAt(at(5, 18), 'summer', 'new2024')).toBe(1.94);
    expect(tierAt(at(5, 18), 'summer', 'new2024')).toBe('semi');
    for (const h of [0, 10, 18, 23]) expect(rateAt(at(6, h), 'summer', 'new2024')).toBe(1.44);
  });

  it('non-summer weekday: no peak, 11-14 is off-peak', () => {
    expect(rateAt(at(0, 5), 'nonSummer', 'new2024')).toBe(1.37);
    expect(rateAt(at(0, 6), 'nonSummer', 'new2024')).toBe(3.13);
    expect(rateAt(at(0, 12), 'nonSummer', 'new2024')).toBe(1.37);
    expect(rateAt(at(0, 14), 'nonSummer', 'new2024')).toBe(3.13);
    expect(rateAt(at(0, 18), 'nonSummer', 'new2024')).toBe(3.13);
    expect(rateAt(at(5, 18), 'nonSummer', 'new2024')).toBe(1.86);
    expect(rateAt(at(6, 18), 'nonSummer', 'new2024')).toBe(1.37);
  });

  it('rate table spans absolute minutes across days', () => {
    const t = rateTable('summer', 'new2024', 0, 8 * 1440);
    expect(t[at(0, 17)]).toBe(5.19);
    expect(t[at(5, 17)]).toBe(1.94);
    expect(t[at(6, 17)]).toBe(1.44);
    expect(t[at(7, 17)]).toBe(5.19);
  });
});
