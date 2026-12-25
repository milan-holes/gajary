import { describe, expect, it } from 'vitest';
import { BITE, Fishing, SPECIES } from '../../src/gameplay/Fishing';

const until = (f: Fishing, phase: string, most = 20) => {
  const events: string[] = [];
  for (let t = 0; t < most && f.phase !== phase; t += 0.05) {
    const e = f.update(0.05);
    if (e) events.push(e);
  }
  return events;
};

describe('fishing', () => {
  it('casts, waits, bites, and the pulled fish is paid by its weight', () => {
    const f = new Fishing(() => 0.5);
    f.cast(3, 4);
    expect(until(f, 'bite')).toEqual(['splash', 'bite']);
    const got = f.pull()!;
    expect(got.kg).toBeGreaterThanOrEqual(got.species.min);
    expect(got.kg).toBeLessThanOrEqual(got.species.max);
    expect(got.euros).toBe(Math.round(got.kg * got.species.price));
    expect(f).toMatchObject({ phase: 'landing', caught: 1, best: got.kg });
    expect(f.pull()).toBeNull();
    expect(until(f, 'idle')).toEqual(['done']);
  });

  it('pulling too soon only winds the line in', () => {
    const f = new Fishing(() => 0.5);
    f.cast(0, 0);
    until(f, 'wait');
    expect(f.pull()).toBeNull();
    expect(f).toMatchObject({ phase: 'idle', caught: 0 });
  });

  it('who pulls too late loses the fish and may go on waiting', () => {
    const f = new Fishing(() => 0.5);
    f.cast(0, 0);
    until(f, 'bite');
    let lost = false;
    for (let t = 0; t < BITE + 0.2; t += 0.05) lost ||= f.update(0.05) === 'lost';
    expect(lost).toBe(true);
    expect(f.phase).toBe('wait');
  });

  it('every kind can be caught, the boot is worth nothing', () => {
    let n = 0;
    const f = new Fishing(() => (++n * 0.6180339) % 1), seen = new Set<string>();
    for (let i = 0; i < 600; i++) {
      f.cast(0, 0);
      until(f, 'bite', 40);
      const got = f.pull()!;
      seen.add(got.species.en);
      if (!got.species.price) expect(got.euros).toBe(0);
    }
    expect([...seen].sort()).toEqual(SPECIES.map((s) => s.en).sort());
  });
});
