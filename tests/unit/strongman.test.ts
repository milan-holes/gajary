import { beforeAll, describe, expect, it } from 'vitest';
import type { Humanoid } from '../../src/entities/Humanoid';
import type { PlayerAndPeds } from '../../src/entities/PlayerAndPeds';
import type { VehicleSystem } from '../../src/entities/VehicleSystem';
import { fareFor, hoursFor } from '../../src/gameplay/Taxi';
import { Ficak } from '../../src/gameplay/feasts/Ficak';
import type { FeastHost } from '../../src/gameplay/feasts/Scene';
import { CUP, DISCIPLINES, Hold, PRIZES, RIVALS, Stones, better, placeOf, standings } from '../../src/gameplay/feasts/StrongRules';
import { ARENA, inArena } from '../../src/gameplay/feasts/Strongmen';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { village } from './map';

/** Somebody who leans against the pull, but only sees it a moment later. */
function holdOut(late: number, start: number): number {
  const h = new Hold(start), seen: number[] = [];
  while (!h.over && h.time < 120) {
    seen.push(h.lean);
    const was = seen[Math.max(0, seen.length - 1 - Math.round(late * 60))];
    h.update(1 / 60, was > 0.08 ? -1 : was < -0.08 ? 1 : 0);
  }
  return h.time;
}

describe('the rules of the strongman', () => {
  it('pillars tear down whoever does nothing, and tire out whoever is good', () => {
    for (const start of [0, 1, 2.5, 4]) {
      const idle = new Hold(start);
      while (!idle.over && idle.time < 60) idle.update(1 / 60, 0);
      expect(idle.time).toBeLessThan(12);
      const good = holdOut(0.2, start);
      expect(good, `start ${start}`).toBeGreaterThan(Math.min(...RIVALS.map((r) => r.hercules)));
      expect(good).toBeLessThan(75);
    }
  });

  it('five stones go up for whoever presses in the green, and slip otherwise', () => {
    const lift = (when: (s: Stones) => boolean) => { const s = new Stones(); let slips = 0; while (!s.over && s.time < 90) { if (!s.busy && when(s) && s.press() === false) slips++; s.update(1 / 60); } return { time: s.time, done: s.done, slips }; };
    const sure = lift((s) => s.needle > s.field[0] + 0.03 && s.needle < s.field[1]);
    expect(sure).toMatchObject({ done: 5, slips: 0 });
    expect(sure.time).toBeLessThan(Math.min(...RIVALS.map((r) => r.stones)));
    expect(lift(() => true).done).toBe(0);
  });

  it('counts long holds and short times, and adds up points', () => {
    expect([better('hercules', 40, 30), better('truck', 40, 30), better('truck', null, 30), better('stones', 9, null)]).toEqual([true, false, false, true]);
    expect([placeOf('truck', 10), placeOf('truck', 20), placeOf('truck', 99), placeOf('hercules', null)]).toEqual([1, 2, 4, 4]);
    expect(PRIZES).toHaveLength(RIVALS.length + 1);
    const all = standings({ truck: 10, hercules: 60, stones: 11 });
    expect(all[0]).toEqual({ rival: null, points: 12 });
    expect(standings({}).every((r) => r.points === 0)).toBe(true);
    expect(standings({ truck: null }).at(-1)).toEqual({ rival: null, points: 0 });
  });
});

it('a taxi costs more the further it goes', () => {
  expect(fareFor(100)).toBe(3);
  expect(fareFor(2000)).toBeGreaterThan(fareFor(900));
  expect(hoursFor(600)).toBeCloseTo(1);
});

describe('at the Fičák', () => {
  let world: GajaryWorld, earned = 0, s: Ficak;
  const stolen: { kind: string; owner: Humanoid | null }[] = [], keys = { x: 0, z: 0, space: false };
  const peds = { perch: null, perched: null } as unknown as PlayerAndPeds;
  const host = {
    peds, vehicles: { closeStreets: () => undefined } as unknown as VehicleSystem, hour: 14, setHour: () => undefined, earn: (e: number) => (earned += e), heal: () => undefined, banner: () => undefined, place: () => undefined,
    sound: () => undefined, bang: () => undefined, music: () => undefined, keys, duel: () => undefined, drink: () => undefined, steal: (kind: string, _c: number, _x: number, _z: number, _yaw: number, owner: Humanoid | null) => stolen.push({ kind, owner }),
  } as unknown as FeastHost;
  const run = (seconds: number, me: { x: number; z: number }, hour = 14) => { for (let t = 0; t < seconds; t += 1 / 30) s.update(1 / 30, hour, me); };
  beforeAll(async () => {
    ({ world } = await village());
    Object.assign(host, { world });
    s = new Ficak(host);
  }, 180_000);

  it('the arena stands on free grass, clear of houses, trees and the cars', () => {
    for (let a = -6.5; a <= 5.5; a += 0.5) {
      for (let b = 1.4; b <= 5; b += 0.6) {
        const p = inArena(a, b);
        expect(world.resolveCircleCollision(p.x, p.z, 0.4).hit, `${a}, ${b}`).toBe(false);
      }
    }
    for (const [x, z] of world.mapData.trees ?? []) expect(Math.hypot(ARENA.x - x, ARENA.z - z)).toBeGreaterThan(3);
  });

  it('three disciplines can be won, each prize is paid once, and the best of all takes the cup', () => {
    const at = inArena(3, 0.6);
    run(1, at);
    expect(s.prompt(at.x, at.z)?.use).toBe('muscle');
    earned = 0;
    s.use(at.x, at.z);
    expect(s.busy).toBe(true);
    for (let i = 0; i < 100 * 30 && s.busy; i++) {
      // The panel shows the lean; the hands answer it
      const bar = s.panel()!.note, where = bar.indexOf('◆') - 1;
      keys.x = where < 5 ? -1 : where > 5 ? 1 : 0;
      s.update(1 / 30, 14, at);
    }
    expect(s.busy).toBe(false);
    const held = s.strongmen.results.hercules!;
    expect(held).toBeGreaterThan(20);
    expect(earned).toBe(PRIZES[placeOf('hercules', held) - 1]);
    // The best results for the rest: the same prize does not come twice
    s.strongmen.finish('hercules', 80);
    s.strongmen.finish('stones', 11);
    const before = earned;
    s.strongmen.finish('stones', 10.5);
    expect(earned).toBe(before);
    s.strongmen.finish('truck', 12);
    expect(earned).toBe(PRIZES[0] * DISCIPLINES.length + CUP);
  });

  it('a vintage car can be stolen with its owner in it, and is back the next year', () => {
    const c = s.cars[2], { x, z } = c.group.position, side = { x: x - 2, z };
    run(0.5, side);
    expect(s.prompt(side.x, side.z)?.use).toBe('car');
    s.use(side.x, side.z);
    expect(stolen).toHaveLength(1);
    expect(stolen[0].kind).toBe(c.kind);
    expect(stolen[0].owner).not.toBeNull();
    expect(c.group.visible).toBe(false);
    run(3, side);
    expect(s.prompt(x, z)?.text ?? '').not.toContain('veterána');
    expect(world.resolveCircleCollision(x, z, 0.4).hit).toBe(false);
    s.close();
    expect(c.group.visible).toBe(true);
  });
});
