import { describe, expect, it } from 'vitest';
import { FEASTS, feastAt, feastOn } from '../../src/gameplay/Calendar';
import { coverAt, gripOf, skyAt } from '../../src/gameplay/WeatherRules';

const hours = Array.from({ length: 24 * 70 }, (_, i) => ({ day: Math.floor(i / 24), hour: i % 24 }));

describe('weather', () => {
  it('snows only in winter and rains only outside it, and does all of it now and then', () => {
    const seen = { winter: new Set<string>(), other: new Set<string>() };
    for (const { day, hour } of hours) (feastOn(day).season === 'winter' ? seen.winter : seen.other).add(skyAt(day, hour));
    expect([...seen.winter].sort()).toEqual(['clear', 'clouds', 'snow']);
    expect([...seen.other].sort()).toEqual(['clear', 'clouds', 'rain']);
  });

  it('is the same for the same hour, and spoils neither a feast nor the fireworks', () => {
    for (const { day, hour } of hours) {
      expect(skyAt(day, hour)).toBe(skyAt(day, hour + 0.25));
      const feast = feastAt(day, hour)?.feast;
      if (feast) expect(skyAt(day, hour)).not.toBe('rain');
      if (feast?.id === 'silvester') expect(skyAt(day, hour)).toBe('clear');
    }
  });

  it('leaves snow lying in winter between the snowfalls, but not where the player wants another weather', () => {
    const eve = FEASTS.findIndex((f) => f.id === 'silvester'), hody = FEASTS.findIndex((f) => f.id === 'hody');
    expect(coverAt(eve, 'clear', 'auto')).toBeGreaterThan(0.5);
    expect(coverAt(eve, 'clear', 'clear')).toBe(0);
    expect(coverAt(hody, 'clear', 'auto')).toBe(0);
    expect(coverAt(hody, 'snow', 'snow')).toBe(1);
  });

  it('makes roads slippery, snow more than rain, and never undrivable', () => {
    expect(gripOf(0, 0)).toBe(1);
    expect(gripOf(1, 0)).toBeLessThan(1);
    expect(gripOf(0, 1)).toBeLessThan(gripOf(1, 0));
    expect(gripOf(1, 1)).toBeGreaterThan(0.4);
  });
});
