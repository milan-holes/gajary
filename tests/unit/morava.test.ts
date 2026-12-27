import { beforeAll, describe, expect, it } from 'vitest';
import { createTextureBundle } from '../../src/textures';
import { VehicleSystem, type DriveControls, type Vehicle } from '../../src/entities/VehicleSystem';
import { AUTOCROSS, Race } from '../../src/gameplay/Race';
import { LAP, LAP_LENGTH, OFFICE } from '../../src/world/Autocross';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { HARBOUR } from '../../src/world/Morava';
import { village } from './map';

let world: GajaryWorld, fleet: VehicleSystem;
beforeAll(async () => {
  ({ world } = await village());
  fleet = new VehicleSystem(world, createTextureBundle());
}, 180_000);

let time = 0;
/** Sit in it and drive; `steer` is asked every frame. */
function drive(v: Vehicle, seconds: number, steer: (v: Vehicle) => DriveControls): void {
  Object.assign(v, { isPlayer: true, parked: false });
  for (let t = 0; t < seconds; t += 1 / 30) fleet.update(1 / 30, (time += 1 / 30), steer(v), v, 0, () => undefined);
  Object.assign(v, { isPlayer: false, parked: true, speed: 0 });
}
const towards = (v: Vehicle, x: number, z: number): number => {
  const d = Math.atan2(x - v.x, z - v.z) - v.yaw;
  return Math.max(-1, Math.min(1, Math.atan2(Math.sin(d), Math.cos(d)) * 2));
};
const crowd = (): Vehicle[] => fleet.vehicles.filter((v) => v.spec.boat);

describe('the Morava', () => {
  it('can be reached by car from the village, over the embankment', () => {
    // Everything a car gets to west of the village, between the fields and the road
    const S = 2, x0 = -4420, z0 = -140, nx = 1560, nz = 240, seen = new Uint8Array(nx * nz), open = [Math.floor((131 - z0) / S) * nx + Math.floor((-1330 - x0) / S)];
    seen[open[0]] = 1;
    while (open.length) {
      const n = open.pop()!, i = n % nx, j = (n / nx) | 0;
      if (world.resolveCircleCollision(x0 + (i + 0.5) * S, z0 + (j + 0.5) * S, 1.1).hit) continue;
      seen[n] = 2;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const m = (j + b) * nx + i + a;
        if (i + a < 0 || i + a >= nx || j + b < 0 || j + b >= nz || seen[m]) continue;
        seen[m] = 1;
        open.push(m);
      }
    }
    expect(seen[Math.floor((HARBOUR.z - z0) / S) * nx + Math.floor((HARBOUR.x - x0) / S)]).toBe(2);
  });

  it('boats lie in the water, clear of banks, jetties and each other', () => {
    expect(crowd().length).toBeGreaterThan(12);
    for (const v of crowd()) {
      const at = `${v.spec.kind} ${v.x.toFixed(0)}, ${v.z.toFixed(0)}`, held = world.keepAfloat(v.x, v.z, v.spec.width * 0.55);
      expect(world.lakes.under(v.x, v.z)?.name, at).toBe('Morava');
      expect(Math.hypot(held.x - v.x, held.z - v.z), at).toBeLessThan(0.05);
      for (const o of crowd()) if (o !== v) expect(Math.hypot(o.x - v.x, o.z - v.z), at).toBeGreaterThan(2);
    }
  });

  it('a motorboat follows the river for a kilometre and never leaves the water', () => {
    const v = crowd().find((b) => b.spec.kind === 'motorboat')!, { flow } = world.mapData.morava!, from = { x: v.x, z: v.z };
    // Out of its berth first
    drive(v, 4, () => ({ throttle: 0.4, steer: 0, handbrake: false }));
    let next = flow.reduce((best, p, i) => (Math.hypot(p[0] - v.x, p[1] - v.z) < Math.hypot(flow[best][0] - v.x, flow[best][1] - v.z) ? i : best), 0) + 1, fastest = 0;
    drive(v, 95, (b) => {
      if (Math.hypot(flow[next][0] - b.x, flow[next][1] - b.z) < 22) next++;
      fastest = Math.max(fastest, b.speed);
      expect(world.lakes.under(b.x, b.z), `${b.x.toFixed(0)}, ${b.z.toFixed(0)}`).not.toBeNull();
      return { throttle: 1, steer: towards(b, ...flow[next]), handbrake: false };
    });
    expect(fastest).toBeGreaterThan(12.5);
    expect(Math.hypot(v.x - from.x, v.z - from.z)).toBeGreaterThan(700);
  });

  it('a boat runs onto no bank, and glides on without throttle', () => {
    const v = crowd().find((b) => b.spec.kind === 'motorboat' && b.x < -4300)!;
    drive(v, 3, () => ({ throttle: 0.4, steer: 0, handbrake: false }));
    drive(v, 20, () => ({ throttle: 1, steer: 0, handbrake: false }));
    expect(world.lakes.under(v.x, v.z)).not.toBeNull();
    v.speed = 10;
    Object.assign(v, { x: -4480, z: 300, yaw: 0.7 });
    const at = world.lakes.afloat(v.x, v.z, 2);
    Object.assign(v, at);
    Object.assign(v, { isPlayer: true, parked: false, speed: 10 });
    for (let i = 0; i < 15; i++) fleet.update(1 / 30, (time += 1 / 30), { throttle: 0, steer: 0, handbrake: false }, v, 0, () => undefined);
    const after = v.speed;
    Object.assign(v, { isPlayer: false, parked: true, speed: 0 });
    expect(after).toBeGreaterThan(5);
  });

  it('one walks into the boathouses and stands beside the boats', () => {
    for (const m of world.moorings.slice(2, 5)) {
      const at = (x: number, z: number) => ({ x: m.x + Math.cos(m.yaw) * x + Math.sin(m.yaw) * z, z: m.z - Math.sin(m.yaw) * x + Math.cos(m.yaw) * z });
      // Up the ramp behind the house, through the door, onto the boards at the side
      for (const [x, z] of [[0, -9], [0, -7.8], [0, -7], [0, -6], [0, -5], [1.6, -4.6], [2.5, -4], [2.5, -2], [2.5, 1], [2.5, 2.4]]) {
        const p = at(x, z);
        expect(world.resolveCircleCollision(p.x, p.z, 0.38, world.floorHeight(p.x, p.z), 'enter').hit, `${x}, ${z} at ${m.x.toFixed(0)}, ${m.z.toFixed(0)}`).toBe(false);
      }
      const beside = at(2.5, 0);
      expect(world.floorHeight(beside.x, beside.z)).toBeCloseTo(0.5, 1);
    }
  });

  it('nobody gets out of the world, and the current runs south', () => {
    const b = world.mapData.meta.beyond![0];
    expect(world.resolveCircleCollision(b.minX - 50, 0, 0.4).x).toBeGreaterThanOrEqual(b.minX);
    const [x, z] = world.mapData.morava!.flow[40], drift = world.lakes.current(x, z);
    expect(Math.hypot(drift.x, drift.z)).toBeGreaterThan(0.3);
    expect(drift.z).toBeGreaterThan(0);
    expect(world.lakes.current(-985, 135)).toEqual({ x: 0, z: 0 });
    // The village stays as flat as it was
    expect(world.hill(-24, 38)).toBe(0);
  });
});

describe('autocross', () => {
  it('has a closed lap of clay with room on both sides, away from the real roads', () => {
    expect(LAP_LENGTH).toBeGreaterThan(600);
    for (const p of LAP) {
      expect(world.resolveCircleCollision(p.x, p.z, 4.5).hit, `${p.x.toFixed(0)}, ${p.z.toFixed(0)}`).toBe(false);
      expect(world.lakes.depth(p.x, p.z)).toBe(0);
    }
  });

  it('a buggy flies over a hump and lands on its wheels', () => {
    const v = fleet.vehicles.find((q) => q.spec.kind === 'buggy')!, hump = LAP[23], before = LAP[14], home = { x: v.x, z: v.z, yaw: v.yaw };
    Object.assign(v, { x: before.x, z: before.z, yaw: Math.atan2(hump.x - before.x, hump.z - before.z), speed: 24 });
    let air = 0;
    drive(v, 2.2, (q) => {
      if (q.y > world.groundUnder(q.x, q.z) + 0.25) air += 1 / 30;
      const next = LAP.reduce((best, p) => (Math.abs(Math.hypot(p.x - q.x, p.z - q.z) - 14) < Math.abs(Math.hypot(best.x - q.x, best.z - q.z) - 14) && Math.abs(towards(q, p.x, p.z)) < 0.9 ? p : best), hump);
      return { throttle: 1, steer: towards(q, next.x, next.z), handbrake: false };
    });
    expect(air).toBeGreaterThan(0.2);
    expect(v.y).toBeCloseTo(world.groundUnder(v.x, v.z), 1);
    fleet.park(Object.assign(v, home));
  });

  it('rivals drive three laps without help, and the race ends when the player is through', () => {
    const race = new Race(world, fleet, AUTOCROSS);
    expect(race.near(OFFICE.x, OFFICE.z)).toBe(true);
    const mine = race.start('Test');
    mine.isPlayer = true;
    let end: ReturnType<Race['update']> = null, s = 0;
    for (let t = 0; t < 260 && end?.kind !== 'end'; t += 1 / 30) {
      s = race.course.progress(mine, s, 36).s;
      const aim = race.course.point(s + 6 + mine.speed * 0.5), slow = race.course.bend(s, 26) > 0.5 ? 12 : 19;
      fleet.update(1 / 30, (time += 1 / 30), race.locked ? { throttle: 0, steer: 0, handbrake: true } : { throttle: mine.speed < slow ? 1 : -0.4, steer: towards(mine, aim.x, aim.z), handbrake: false }, mine, 0, () => undefined);
      end = race.update(1 / 30, t, false);
    }
    expect(end?.kind).toBe('end');
    if (end?.kind !== 'end') return;
    // Somebody was faster, somebody was not: a fair race for a careful driver
    expect(end.time).toBeGreaterThan(80);
    expect(end.time).toBeLessThan(200);
    expect(end.place).toBeLessThan(6);
    console.info(`autocross ${end.time.toFixed(1)} s, place ${end.place}`);
    expect(fleet.vehicles.filter((v) => v.puppet).length).toBe(0);
  });
});
