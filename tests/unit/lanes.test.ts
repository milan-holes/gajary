import type * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { VehicleSystem, type Vehicle } from '../../src/entities/VehicleSystem';
import { createTextureBundle } from '../../src/textures';
import { pointInPolygon } from '../../src/world/Footprint';
import { ISLANDS } from '../../src/world/Islands';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { cellOf } from '../../src/world/StreetDetails';
import { village } from './map';

let world: GajaryWorld, fleet: VehicleSystem, walks = new Set<string>();

beforeAll(async () => {
  let built: THREE.Object3D;
  ({ world, built } = await village());
  built.traverse((o) => { if (o.userData.walks) walks = o.userData.walks as Set<string>; });
  fleet = new VehicleSystem(world, createTextureBundle());
}, 90_000);

const corners = (v: Vehicle): [number, number][] => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => {
  const s = Math.sin(v.yaw), c = Math.cos(v.yaw), l = (v.spec.length / 2) * a, w = (v.spec.width / 2) * b;
  return [v.x + s * l + c * w, v.z + c * l - s * w];
});
/** Metres beside the carriageway; negative on it. */
const beside = ([x, z]: [number, number]) => {
  const r = world.index.nearestRoad(x, z, 14, (q) => q.drivable);
  return r ? r.d - r.road.width / 2 : 14;
};
const onFoot = ([x, z]: [number, number]) => walks.has(cellOf(x, z)) || world.index.nearestRoad(x, z, 3, (r) => !r.drivable, 0) !== null;

describe('where cars are', () => {
  it('nobody has parked in a wall, in a park, on the pitch, and hardly anybody touches a pavement', () => {
    // The police at the roadblocks stand across on purpose
    const parked = fleet.vehicles.filter((v) => v.parked && !v.spec.boat && !v.spec.bike && !v.guard && !v.tank && v.spec.kind !== 'tractor');
    expect(parked.length).toBeGreaterThan(120);
    const places = (list: Vehicle[]) => list.map((v) => `${v.spec.kind} ${v.x.toFixed(0)}, ${v.z.toFixed(0)}`);
    expect(places(parked.filter((v) => corners(v).some(([x, z]) => world.resolveCircleCollision(x, z, 0.05).hit)))).toEqual([]);
    const green = world.mapData.areas.filter((a) => ['park', 'pitch_soccer', 'playground', 'cemetery', 'water'].includes(a.kind));
    expect(places(parked.filter((v) => green.some((a) => corners(v).some(([x, z]) => pointInPolygon(x, z, a.pts)))))).toEqual([]);
    expect(places(parked.filter((v) => corners(v).filter(onFoot).length > 0)).length).toBeLessThan(parked.length * 0.05);
  });

  it('the traffic stays on the street, also in the corners, and gets on', () => {
    const cars = fleet.vehicles.filter((v) => v.aiRoad && !v.spec.bike && !v.onLine), way = new Map(cars.map((v) => [v, 0]));
    let all = 0, off = 0, far = 0;
    for (let i = 0; i < 20 * 100; i++) {
      fleet.update(1 / 20, i / 20, null, { x: 24, z: 32 }, 0, () => undefined);
      for (const v of cars) {
        way.set(v, way.get(v)! + Math.abs(v.speed) / 20);
        if (i % 4) continue;
        const out = Math.max(...corners(v).map(beside));
        all++;
        if (out > 0.4) off++;
        if (out > 1.6) far++;
      }
    }
    expect(off / all).toBeLessThan(0.03);
    expect(far / all).toBeLessThan(0.002);
    for (const [v, m] of way) expect(m, v.spec.kind).toBeGreaterThan(300);
  }, 40_000);
});

describe('traffic island on Športová', () => {
  const island = ISLANDS[0], road = () => world.mapData.roads.find((r) => r.id === 726923056)!;

  it('has asphalt all round and nothing standing on it or on the carriageway', () => {
    const asphalt = world.mapData.surfaces!.filter((s) => s.kind === 'asphalt');
    for (const [x, z] of island.pts) expect(asphalt.some((s) => pointInPolygon(x, z, s.pts)), `${x} ${z}`).toBe(true);
    const widened = asphalt.find((s) => pointInPolygon(island.x, island.z, s.pts))!;
    for (const [x, z] of world.mapData.trees!) expect(pointInPolygon(x, z, widened.pts), `tree at ${x} ${z}`).toBe(false);
  });

  it.each([1, -1])('is passed on the right by cars, direction %i', (dir) => {
    const r = road(), last = r.pts.length - 1, from = dir > 0 ? last - 6 : last - 1;
    const [a, b] = [r.pts[from], r.pts[from + dir]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    fleet.vehicles.length = 0;
    const v = fleet.spawnVehicle('octavia', a[0] - uz * 1.6, a[1] + ux * 1.6, Math.atan2(ux, uz), 0xffffff, 'MA-000AA');
    Object.assign(v, { aiRoad: r, aiSegIdx: from, aiDir: dir });
    let beside = 0;
    for (let i = 0; i < 600 && v.aiRoad === r; i++) {
      (fleet as unknown as { updateTrafficAI(car: Vehicle, dt: number): void }).updateTrafficAI(v, 1 / 30);
      for (const c of corners(v)) expect(pointInPolygon(c[0], c[1], island.pts), `on the island at ${v.x.toFixed(1)} ${v.z.toFixed(1)}`).toBe(false);
      if (Math.hypot(v.x - island.x, v.z - island.z) < 6) beside++;
    }
    expect(beside).toBeGreaterThan(5);
  });
});
