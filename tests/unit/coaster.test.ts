import { describe, expect, it } from 'vitest';
import { LAP, TOP, TRAIN, Train, posts, rail } from '../../src/gameplay/CoasterRules';
import { COASTER } from '../../src/world/Fair';

const run = (dt: number): { time: number; top: number; slowest: number; log: { s: number; v: number }[] } => {
  const t = new Train(), log: { s: number; v: number }[] = [];
  let time = 0, top = 0, slowest = 99;
  while (!t.update(dt, true)) {
    time += dt;
    top = Math.max(top, t.v);
    if (t.s > TOP + 3 && t.s < LAP - 14) slowest = Math.min(slowest, t.v);
    log.push({ s: t.s, v: t.v });
    if (time > 200) throw new Error('the train never came home');
  }
  return { time, top, slowest, log };
};

describe('the roller coaster', () => {
  it('takes three laps on its own weight and stops at the platform', () => {
    const { time, top, slowest } = run(1 / 60);
    expect(time).toBeGreaterThan(35);
    expect(time).toBeLessThan(85);
    // As fast as six metres of height allow, and never about to stop on a hill
    expect(top).toBeGreaterThan(7);
    expect(top).toBeLessThan(Math.sqrt(2 * 9.81 * 5.6));
    expect(slowest).toBeGreaterThan(2);
  });

  it('runs the same with few pictures a second', () => {
    expect(Math.abs(run(1 / 20).time - run(1 / 120).time)).toBeLessThan(3);
  });

  it('does not press harder than a family coaster may', () => {
    let worst = 0;
    for (const { s, v } of run(1 / 60).log) {
      // Over the length of one car
      const a = rail(s - 0.75).ahead.clone(), b = rail(s + 0.75).ahead;
      worst = Math.max(worst, ((a.angleTo(b) / 1.5) * v * v) / 9.81);
    }
    expect(worst).toBeLessThan(3.5);
  });

  it('keeps inside its fence, and the train clear of the track above it', () => {
    const at = Array.from({ length: 400 }, (_, i) => rail((i / 400) * LAP)).map(({ x, y, z }) => ({ x, y, z }));
    for (const p of at) {
      expect(Math.abs(p.x)).toBeLessThan(COASTER.w / 2 - 0.7);
      expect(Math.abs(p.z)).toBeLessThan(COASTER.l / 2 - 0.7);
      expect(p.y).toBeGreaterThan(0.9);
    }
    const way = LAP / 400;
    at.forEach((p, i) => at.forEach((q, j) => {
      const along = Math.min(Math.abs(i - j), 400 - Math.abs(i - j)) * way;
      if (along < 5) return;
      expect(Math.hypot(p.x - q.x, p.z - q.z) > 1.5 || Math.abs(p.y - q.y) > 2.1, `${(i * way).toFixed(0)} m and ${(j * way).toFixed(0)} m`).toBe(true);
    }));
    expect(posts().length).toBeGreaterThan(15);
  });

  it('waits at the platform until somebody lets it go', () => {
    const t = new Train();
    for (let k = 0; k < 100; k++) expect(t.update(0.05, false)).toBe(false);
    expect([t.s, t.home]).toEqual([0, true]);
    expect(TRAIN.cars * TRAIN.gap).toBeLessThan(9);
  });
});
