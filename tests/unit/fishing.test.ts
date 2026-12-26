import { describe, expect, it } from 'vitest';
import { BITE, Fishing, LIMIT, SPECIES, lengthOf, type FishingEvent } from '../../src/gameplay/Fishing';

const until = (f: Fishing, phase: string, most = 20) => {
  const events: string[] = [];
  for (let t = 0; t < most && f.phase !== phase; t += 0.05) {
    const e = f.update(0.05);
    if (e) events.push(e);
  }
  return events;
};

/** Plays the fish as somebody would who watches it: winds in, and lets go while it runs. */
const land = (f: Fishing, wind = (g: Fishing) => !g.running, most = 90): FishingEvent | null => {
  for (let t = 0; t < most; t += 0.05) {
    const e = f.update(0.05, wind(f));
    if (e && e !== 'run') return e;
  }
  return null;
};
const kind = (en: string) => SPECIES.find((s) => s.en === en)!;
const hook = (f: Fishing, en: string, kg: number) => {
  f.cast(0, 10, { x: 0, z: 0 });
  until(f, 'bite', 40);
  f.pull();
  f.prey = { species: kind(en), kg, euros: 1 };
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
    // On the hook is not on the bank
    expect(f).toMatchObject({ phase: 'fight', caught: 0 });
    expect(f.pull()).toBeNull();
    expect(land(f)).toBe('caught');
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
    let seed = 7;
    const f = new Fishing(() => (seed = (seed * 16807) % 2147483647) / 2147483647), seen = new Set<string>();
    for (let i = 0; i < 600; i++) {
      f.cast(0, 0);
      until(f, 'bite', 40);
      const got = f.pull()!;
      expect(land(f), got.species.en).toBe('caught');
      seen.add(got.species.en);
      if (!got.species.price) expect(got.euros).toBe(0);
    }
    expect([...seen].sort()).toEqual(SPECIES.map((s) => s.en).sort());
  });

  it('the float twitches before the bite, not while nothing is there', () => {
    const f = new Fishing(() => 0.5);
    f.cast(0, 0);
    until(f, 'wait');
    expect(f.nibbling).toBe(false);
    let seen = false;
    for (let t = 0; t < 20 && f.phase === 'wait'; t += 0.05) { f.update(0.05); seen ||= f.nibbling; }
    expect(seen).toBe(true);
    expect(f.phase).toBe('bite');
  });

  it('a big fish tears the line when one winds against it, and is landed when one gives way', () => {
    let seed = 11;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, results = { stubborn: 0, patient: 0 };
    for (let i = 0; i < 20; i++) {
      const f = new Fishing(rand);
      hook(f, 'Wels catfish', 30);
      if (land(f, () => true) === 'snapped') results.stubborn++;
      hook(f, 'Wels catfish', 30);
      if (land(f) === 'caught') results.patient++;
    }
    expect(results.stubborn).toBeGreaterThan(15);
    expect(results.patient).toBeGreaterThan(17);
  });

  it('a small one can simply be wound in, and a slack line loses any', () => {
    let seed = 5;
    const f = new Fishing(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 20; i++) {
      hook(f, 'Roach', 0.3);
      let most = 0;
      expect(land(f, (g) => { most = Math.max(most, g.tension); return true; })).toBe('caught');
      expect(most).toBeLessThan(LIMIT);
    }
    hook(f, 'Carp', 3);
    f.running = false;
    expect(land(f, () => false)).toBe('off');
    expect(f).toMatchObject({ phase: 'idle', prey: null });
  });

  it('a hooked fish stays in the water', () => {
    // A pond from 3 to 14 metres in front of the angler
    const wet = (x: number, z: number) => z > 3 && z < 14 && Math.abs(x) < 2;
    let seed = 3;
    const f = new Fishing(() => (seed = (seed * 16807) % 2147483647) / 2147483647, wet);
    hook(f, 'Wels catfish', 40);
    for (let t = 0; t < 60 && f.phase === 'fight'; t += 0.05) {
      f.update(0.05, !f.running);
      if (f.phase === 'fight') expect(wet(f.at.x, f.at.z), `${f.at.x}, ${f.at.z}`).toBe(true);
    }
  });

  it('fish are as long as their weight says', () => {
    const long = (en: string, kg: number) => lengthOf({ species: kind(en), kg, euros: 0 });
    expect(long('Carp', 5)).toBeGreaterThan(0.6);
    expect(long('Carp', 5)).toBeLessThan(0.75);
    expect(long('Pike', 5)).toBeGreaterThan(long('Carp', 5));
    expect(long('Wels catfish', 42)).toBeLessThan(2);
    expect(long('Roach', 0.2)).toBeLessThan(0.3);
  });
});
