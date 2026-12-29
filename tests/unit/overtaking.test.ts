import { beforeAll, describe, expect, it } from 'vitest';
import { BusLine } from '../../src/entities/BusLine';
import { effort, paceOf, straight, wayFree } from '../../src/entities/Overtaking';
import { PlayerAndPeds } from '../../src/entities/PlayerAndPeds';
import { Riders } from '../../src/entities/Riders';
import { Runners, runnersFor } from '../../src/entities/Runners';
import { VehicleSystem, type Vehicle, type VehicleKind } from '../../src/entities/VehicleSystem';
import { settings } from '../../src/settings';
import { createTextureBundle } from '../../src/textures';
import type { RoadData } from '../../src/types';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { village } from './map';

const STEP = 1 / 20;
let world: GajaryWorld, fleet: VehicleSystem, time = 0;
const far = { x: 24, z: 32 };
const drive = (watch?: () => void) => {
  fleet.update(STEP, (time += STEP), null, far, 0, () => undefined);
  watch?.();
};
/** The longest straight piece of a wide street. */
let road: RoadData, seg = 0, long = 0;

beforeAll(async () => {
  ({ world } = await village());
  settings.people = 28;
  fleet = new VehicleSystem(world, createTextureBundle());
  for (const r of world.mapData.roads) {
    if (!r.drivable || !r.name || r.width < 5.5) continue;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const l = Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
      const x = (r.pts[i][0] + r.pts[i + 1][0]) / 2, z = (r.pts[i][1] + r.pts[i + 1][1]) / 2;
      if (l > long && !world.roadBlocks.some((b) => Math.hypot(b.x - x, b.z - z) < l)) [road, seg, long] = [r, i, l];
    }
  }
}, 90_000);

/** Put somebody on the street, `at` metres from its start, driving on (1) or back (-1). */
function put(kind: VehicleKind, at: number, dir: 1 | -1, pace: number): Vehicle {
  const from = dir > 0 ? seg : seg + 1, [ax, az] = road.pts[from], [bx, bz] = road.pts[from + dir], ux = (bx - ax) / long, uz = (bz - az) / long, m = dir > 0 ? at : long - at;
  const lane = kind === 'bicycle' ? road.width / 2 - 0.7 : Math.min(1.6, road.width / 4);
  const v = fleet.spawnVehicle(kind, ax + ux * m - uz * lane, az + uz * m + ux * lane, Math.atan2(ux, uz), 0xffffff, '');
  Object.assign(v, { aiRoad: road, aiSegIdx: from, aiDir: dir, speed: pace, pace, ridden: kind === 'bicycle' });
  return v;
}
const along = (v: Vehicle) => {
  const [ax, az] = road.pts[seg], [bx, bz] = road.pts[seg + 1];
  return ((v.x - ax) * (bx - ax) + (v.z - az) * (bz - az)) / long;
};
/** Metres between two bodies, each taken as three circles; below 0 they touch. */
const between = (a: Vehicle, b: Vehicle) => {
  const row = (v: Vehicle) => [-1, 0, 1].map((k) => { const l = Math.max(0, v.spec.length / 2 - v.spec.width / 2) * k; return [v.x + Math.sin(v.yaw) * l, v.z + Math.cos(v.yaw) * l]; });
  return Math.min(...row(a).flatMap(([x, z]) => row(b).map(([p, q]) => Math.hypot(p - x, q - z)))) - (a.spec.width + b.spec.width) / 2;
};
/** Only these on the street. */
function alone(list: () => Vehicle[], run: (list: Vehicle[]) => void): void {
  const all = [...fleet.vehicles];
  fleet.vehicles.length = 0;
  const mine = list();
  try {
    run(mine);
  } finally {
    fleet.vehicles.splice(0, fleet.vehicles.length, ...all);
    for (const v of mine) v.mesh.removeFromParent();
  }
}

describe('overtaking', () => {
  it('everybody has a speed of their own, slow tractors and quick cars', () => {
    const paces = Array.from({ length: 40 }, (_, i) => paceOf('octavia', i));
    expect(new Set(paces.map((p) => p.toFixed(1))).size).toBeGreaterThan(12);
    expect(Math.max(...paces)).toBeLessThan(14.5);
    for (let i = 0; i < 40; i++) expect(paceOf('tractor', i)).toBeLessThan(Math.min(...paces));
  });

  it('knows when it is worth it, when somebody comes, and where the street bends', () => {
    const v = { x: 0, z: 0, yaw: 0, speed: 8, spec: { width: 1.8, length: 4 } }, o = { ...v, z: 14, speed: 5 };
    expect(effort(v, { ...o, speed: 11.5 }, 8, 12)).toBeNull();
    const need = effort(v, o, 8, 12)!;
    expect(wayFree(v, o, need, 2.3, [v, o], [])).toBe(true);
    const comes = { ...v, x: 2.6, yaw: Math.PI, speed: 12 };
    expect(wayFree(v, o, need, 2.3, [{ ...comes, z: need.metres + 20 }], [])).toBe(false);
    expect(wayFree(v, o, need, 2.3, [{ ...comes, z: 200 }], [])).toBe(true);
    expect(wayFree(v, o, need, 2.3, [], [{ x: 2.5, z: 20 }])).toBe(false);
    expect(straight([[0, 0], [0, 50], [0, 120]], 0, 1, 10, 90)).toBe(true);
    expect(straight([[0, 0], [0, 50], [40, 80]], 0, 1, 10, 90)).toBe(false);
    expect(straight([[0, 0], [0, 50]], 0, 1, 10, 90)).toBe(false);
  });

  it.each(['bicycle', 'tractor'] as const)('a car gets past a %s, comes back into its lane and touches nobody', (kind) => {
    expect(long).toBeGreaterThan(110);
    alone(() => [put('octavia', 3, 1, 13), put(kind, 22, 1, kind === 'tractor' ? 5.5 : 4.5)], ([car, slow]) => {
      let least = 9;
      for (let t = 0; t < 20 && along(car) < along(slow) + 9; t += STEP) drive(() => (least = Math.min(least, between(car, slow))));
      expect(along(car)).toBeGreaterThan(along(slow) + 8);
      expect(least).toBeGreaterThan(0.1);
    });
  });

  it('waits behind while somebody comes towards it', () => {
    alone(() => [put('octavia', 3, 1, 13), put('tractor', 20, 1, 5.5), put('golf', 85, -1, 12)], ([car, slow, other]) => {
      let least = 9, waited = 0;
      for (let t = 0; t < 8; t += STEP) {
        drive(() => (least = Math.min(least, between(car, slow), between(car, other))));
        if (along(other) > along(car) + 4) {
          expect(car.passing === null).toBe(true);
          waited++;
        }
      }
      expect(waited).toBeGreaterThan(20);
      expect(least).toBeGreaterThan(0.1);
    });
  });

  it('the bus gets past a cyclist and back into its lane, without touching', () => {
    alone(() => [], () => {
      const line = new BusLine(world, fleet), hooks = { horn: () => undefined, arrive: () => undefined, edge: () => undefined };
      const { runs } = line as unknown as { runs: { s: number; left: number; bus: Vehicle }[] }, { bus: v } = runs[0];
      const point = (s: number) => (line as unknown as { point(s: number): { x: number; z: number; yaw: number } }).point(s);
      fleet.vehicles.splice(fleet.vehicles.indexOf(runs[1].bus), 1);
      const run = () => line.update(STEP, { x: 0, z: 900 }, null, hooks);
      let passed = 0, least = 9, widest = 0;
      for (let tries = 0; tries < 12; tries++) {
        // Another part of the street each time
        const from = 150 + tries * 110;
        Object.assign(runs[0], { s: from, next: (line as unknown as { after(s: number): number }).after(from), left: 0, passing: null });
        for (let i = 0; i < 900 && !(i > 60 && v.speed > 9 && runs[0].left < 0.05); i++) run();
        const bike = fleet.spawnVehicle('bicycle', v.x, v.z, v.yaw, 0, '');
        // Keeps to the edge of the same street
        let at = runs[0].s + 26;
        for (let t = 0; t < 14; t += STEP) {
          const p = point((at += 4 * STEP));
          Object.assign(bike, { x: p.x - Math.cos(p.yaw) * 0.6, z: p.z + Math.sin(p.yaw) * 0.6, yaw: p.yaw, speed: 4 });
          run();
          least = Math.min(least, between(v, bike));
          widest = Math.max(widest, runs[0].left);
          if (runs[0].s > at + 10) {
            passed++;
            break;
          }
        }
        fleet.remove(bike);
      }
      expect(passed).toBeGreaterThan(2);
      expect(least).toBeGreaterThan(0.1);
      expect(widest).toBeLessThan(3.2);
      for (let i = 0; i < 400; i++) run();
      expect(runs[0].left).toBeLessThan(0.05);
    });
  });

  it('minutes in the village: they do overtake, nobody stays behind for good, and hardly anybody touches', () => {
    const riders = new Riders(world, fleet, () => undefined), moving = () => fleet.vehicles.filter((v) => v.aiRoad && !v.parked);
    let passes = 0, touching = 0, overtaking = 0, all = 0;
    const was = new Map<Vehicle, Vehicle | null>(), way = new Map<Vehicle, number>();
    // Who meets whom is chance: three minutes, and on until enough of them have overtaken
    for (let t = 0; t < 180 || (passes <= 5 && t < 480); t += STEP) {
      drive();
      riders.update(STEP, far, null, () => undefined);
      const list = moving();
      for (const [i, v] of list.entries()) {
        if (was.get(v) && !v.passing) passes++;
        was.set(v, v.passing);
        way.set(v, (way.get(v) ?? 0) + Math.abs(v.speed) * STEP);
        all++;
        for (const o of list.slice(i + 1)) if (Math.abs(o.x - v.x) < 6 && Math.abs(o.z - v.z) < 6 && between(v, o) < -0.05) {
          touching++;
          if (v.passing || o.passing) overtaking++;
        }
      }
    }
    expect(passes).toBeGreaterThan(5);
    expect(overtaking).toBe(0);
    expect(touching / all).toBeLessThan(0.01);
    for (const [v, m] of way) if (!v.ridden) expect(m, v.spec.kind).toBeGreaterThan(300);
  }, 60_000);
});

describe('runners', () => {
  it('run by day, most in the morning and the evening, none in an empty village', () => {
    expect(runnersFor(28, 8)).toBeGreaterThan(runnersFor(28, 12));
    expect(runnersFor(28, 12)).toBeGreaterThan(0);
    expect([runnersFor(28, 2), runnersFor(0, 8)]).toEqual([0, 0]);
  });

  it('get ahead beside the street, never through walls, and are gone at night', () => {
    const peds = new PlayerAndPeds(world), runners = new Runners(world, peds);
    peds.solid = (x, z, r) => fleet.keepOff(x, z, r);
    Object.assign(peds.state, { x: far.x, z: far.z });
    const step = (hour: number) => {
      runners.update(STEP, hour);
      drive();
      peds.updatePedestrians(STEP, null, () => undefined, () => undefined);
    };
    step(8);
    expect(runners.list.length).toBe(runnersFor(28, 8));
    const way = new Map<object, { m: number; t: number; x: number; z: number }>();
    const cars = fleet.vehicles.filter((v) => v.aiRoad && !v.parked && !v.ridden), driven = new Map<Vehicle, number>();
    fleet.people = runners.list;
    let out = 0;
    for (let t = 0; t < 90; t += STEP) {
      step(8);
      for (const v of cars) driven.set(v, (driven.get(v) ?? 0) + Math.abs(v.speed) * STEP);
      for (const p of runners.list) {
        const w = way.get(p) ?? { m: 0, t: 0, x: p.x, z: p.z };
        w.m += Math.hypot(p.x - w.x, p.z - w.z);
        w.t += STEP;
        [w.x, w.z] = [p.x, p.z];
        way.set(p, w);
        if (world.index.buildingAt(p.x, p.z, 0)) out++;
      }
    }
    expect(out).toBe(0);
    const speeds = [...way.values()].filter((w) => w.t > 20).map((w) => w.m / w.t);
    expect(speeds.length).toBeGreaterThan(1);
    for (const v of speeds) expect(v).toBeGreaterThan(1.8);
    // Nobody has to crawl behind them
    for (const [v, m] of driven) expect(m, v.spec.kind).toBeGreaterThan(150);
    // After dark those in sight finish their round; with nobody looking they are gone at once
    Object.assign(peds.state, { x: -600, z: 40 });
    for (let t = 0; t < 20; t += STEP) step(23);
    expect(runners.list).toHaveLength(0);
  }, 60_000);
});
