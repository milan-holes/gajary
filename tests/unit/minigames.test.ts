import { beforeAll, describe, expect, it } from 'vitest';
import { BeerContest, GULPS, LIVES, PATIENCE, served } from '../../src/gameplay/BeerRules';
import { BEER, Drinking, FLOORED, TIPSY } from '../../src/gameplay/Drinking';
import { Course, PRIZES, VIA, ranking, rivalSpeed, routeAlong } from '../../src/gameplay/RaceRules';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { map, village } from './map';

describe('drinking', () => {
  it('one beer does nothing to the eyes, a few do, and it passes', () => {
    const d = new Drinking();
    d.drink();
    expect(d.blur(true)).toBe(0);
    for (let i = 0; i < 4; i++) expect(d.drink()).toBe(false);
    expect(d.level).toBeCloseTo(5 * BEER);
    expect(d.blur(true)).toBeGreaterThan(2);
    expect(d.wobble).toBeGreaterThan(0.5);
    let blurred = 0;
    for (; d.blur(true) > 0 && blurred < 1000; blurred++) d.update(1);
    // Some minutes, not for ever
    expect(blurred).toBeGreaterThan(90);
    expect(blurred).toBeLessThan(300);
    expect(d.level).toBeLessThanOrEqual(TIPSY);
  });

  it('nobody drinks for ever', () => {
    const d = new Drinking();
    let glasses = 1;
    while (!d.drink()) glasses++;
    expect(glasses).toBe(Math.ceil(FLOORED / BEER));
    d.sober();
    expect(d.blur(false)).toBe(0);
  });

  it('nothing moves by itself for those who want less motion', () => {
    const d = new Drinking();
    d.level = 2;
    const seen = new Set<number>();
    for (let i = 0; i < 20; i++) { d.update(0.001); seen.add(Math.round(d.blur(true))); expect(d.sway(true)).toEqual({ roll: 0, yaw: 0, pitch: 0 }); }
    expect(seen.size).toBe(1);
  });
});

/** Plays as well as `skill` allows: waits for the marker to be inside the mark. */
function play(c: BeerContest, careful: boolean): string[] {
  const events: string[] = [];
  for (let t = 0; t < 400 && !c.over; t += 1 / 60) {
    const e = c.update(1 / 60);
    if (e) events.push(e);
    if (c.pause <= 0 && (careful ? Math.abs(c.mark) < c.zone * 0.8 : Math.abs(c.mark) > c.zone)) {
      const g = c.gulp();
      if (g) events.push(g);
    }
  }
  return events;
}

describe('last beer standing', () => {
  it('a steady hand wins after everybody else has given up', () => {
    const c = new BeerContest(3, () => 0.5);
    const events = play(c, true);
    expect(c).toMatchObject({ over: 'won', place: 1, prize: 300, lives: LIVES });
    expect(events.filter((e) => e === 'gulp').length).toBe((GULPS - 1) * c.emptied);
    expect(events.filter((e) => e === 'dropout').length).toBe(2);
    expect(c.others.map((o) => o.round)).toEqual(c.others.map((o) => o.holds));
  });

  it('spilling three times is the end', () => {
    const c = new BeerContest();
    expect(play(c, false)).toEqual(['spill', 'spill', 'lost']);
    expect(c).toMatchObject({ over: 'lost', place: 4, prize: 0 });
  });

  it('dawdling counts as spilling', () => {
    const c = new BeerContest(), events: string[] = [];
    for (let t = 0; t < PATIENCE * LIVES + 3; t += 0.1) { const e = c.update(0.1); if (e) events.push(e); }
    expect(events).toEqual(['spill', 'spill', 'lost']);
  });

  it('gets harder, and every third glass is wine', () => {
    const c = new BeerContest(), first = c.zone;
    c.round = 6;
    expect(c.zone).toBeLessThan(first * 0.6);
    expect([1, 2, 3, 4, 5, 6].map(served)).toEqual(['beer', 'beer', 'wine', 'beer', 'beer', 'wine']);
    expect(c.gulp()).toBeNull();
  });
});

describe('need for tractor', () => {
  let world: GajaryWorld, course: Course;
  beforeAll(async () => {
    world = (await village()).world;
    course = new Course(routeAlong(map.roads, VIA));
  }, 60_000);

  it('is a lap on real streets that ends where it starts', () => {
    expect(course.length).toBeGreaterThan(1500);
    expect(course.length).toBeLessThan(3000);
    const [a, b] = [course.pts[0], course.pts[course.pts.length - 1]];
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(1);
  });

  it('a tractor fits through everywhere', () => {
    const blocked: string[] = [];
    for (let s = 0; s <= course.length; s += 3) for (const side of [-0.5, 0.5]) {
      const p = course.point(s, side);
      if (world.resolveCircleCollision(p.x, p.z, 1.5).hit) blocked.push(`${Math.round(p.x)},${Math.round(p.z)}`);
    }
    expect(blocked).toEqual([]);
  });

  it('knows how far somebody is, and does not take the finish for the start', () => {
    let s = 0;
    for (let d = 0; d <= course.length; d += 5) {
      const p = course.point(d, 1.5);
      s = course.progress(p, s).s;
      expect(Math.abs(s - d)).toBeLessThan(4);
    }
    expect(s).toBeGreaterThan(course.length - 6);
    expect(course.progress(course.point(0), 0).s).toBeLessThan(5);
  });

  it('ranks by time at the finish, then by distance', () => {
    const [a, b, c, d] = [{ s: 900, finished: null }, { s: 2000, finished: 130 }, { s: 2000, finished: 120 }, { s: 950, finished: null }];
    expect(ranking([a, b, c, d])).toEqual([c, b, d, a]);
    expect(PRIZES[0]).toBeGreaterThan(PRIZES[1]);
  });

  it('rivals brake for corners and wait a little for the player', () => {
    const straight = Array.from({ length: 60 }, (_, i) => i * 30).filter((s) => course.bend(s, 34) < 0.05)[0];
    const corner = Array.from({ length: 600 }, (_, i) => i * 3).find((s) => course.bend(s, 34) > 1.2)!;
    const at = (s: number, player = s) => rivalSpeed(course, { s, finished: null }, 1, player, 18);
    expect(at(straight)).toBeCloseTo(18, 0);
    expect(at(corner)).toBeLessThan(10);
    expect(at(straight, straight - 60)).toBeLessThan(at(straight));
    expect(at(straight, straight + 60)).toBeGreaterThan(at(straight));
  });
});
