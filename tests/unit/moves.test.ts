import { describe, expect, it } from 'vitest';
import { BEAT, FIGURES, PHRASE, ROUTINE, figureAt, groove, jive, type Pose } from '../../src/entities/Moves';

/** How far every joint turns between two poses, all together. */
const between = (a: Pose, b: Pose): number => Object.entries(a.turn).reduce((s, [k, v]) => s + v.reduce((q, n, i) => q + Math.abs(n - (b.turn as Record<string, number[]>)[k][i]), 0), 0);

describe('dancing', () => {
  it('has figures that differ from one another, and none only raises both hands', () => {
    const names = Object.keys(FIGURES) as (keyof typeof FIGURES)[];
    expect(names.length).toBeGreaterThanOrEqual(7);
    for (const a of names) for (const b of names) if (a < b) expect(Math.max(...[0.5, 1.5, 2.5, 3.5].map((t) => between(FIGURES[a](t), FIGURES[b](t)))), `${a} ${b}`).toBeGreaterThan(0.6);
    // Over a whole phrase the hands are up together for less than half of the time
    for (const n of names) {
      const up = Array.from({ length: 64 }, (_, i) => FIGURES[n](i / 8).turn).filter((t) => t.armL[0] < -2 && t.armR[0] < -2).length;
      expect(up, n).toBeLessThan(32);
    }
  });

  it('goes through its routine without a jump that tears the body', () => {
    expect(new Set(ROUTINE).size).toBeGreaterThanOrEqual(6);
    let last = groove(0);
    for (let t = 0.02; t < BEAT * PHRASE * ROUTINE.length; t += 0.02) {
      const p = groove(t);
      for (const v of Object.values(p.turn)) for (const n of v) expect(Number.isFinite(n)).toBe(true);
      for (const j of ['thighL', 'thighR', 'shinL', 'shinR'] as const) expect(Math.abs(p.turn[j][0] - last.turn[j][0]), `${j} at ${t.toFixed(2)}`).toBeLessThan(1.1);
      last = p;
    }
  });

  it('begins another figure where somebody asks for it', () => {
    expect(figureAt(0, 0)).not.toEqual(figureAt(0, 1));
  });

  it('keeps the kicks of a couple small', () => {
    for (let t = 0; t < 12; t += 0.05) for (const leads of [true, false]) expect(Math.min(jive(t, leads).turn.thighL[0], jive(t, leads).turn.thighR[0])).toBeGreaterThanOrEqual(-0.42);
  });
});
