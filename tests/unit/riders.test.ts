import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { Humanoid, villagerLook } from '../../src/entities/Humanoid';
import { Riders, ridersFor } from '../../src/entities/Riders';
import { bikeModel } from '../../src/entities/VehicleModels';
import { VehicleSystem } from '../../src/entities/VehicleSystem';
import { settings } from '../../src/settings';
import { createTextureBundle } from '../../src/textures';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { village } from './map';

let world: GajaryWorld, fleet: VehicleSystem, riders: Riders;
const thrown: { x: number; z: number; robbed: boolean }[] = [];
// In the churchyard park, in nobody's way
const player = { x: 24, z: 32 };
let time = 0;

function pass(seconds: number, watch?: () => void): void {
  for (let t = 0; t < seconds; t += 1 / 20) {
    fleet.update(1 / 20, (time += 1 / 20), null, player, 0, () => undefined);
    riders.update(1 / 20, player, null, () => undefined);
    watch?.();
  }
}
const away = (o: { x: number; z: number }) => Math.hypot(o.x - player.x, o.z - player.z);

beforeAll(async () => {
  ({ world } = await village());
  settings.people = 28;
  fleet = new VehicleSystem(world, createTextureBundle());
  riders = new Riders(world, fleet, (_body, x, z, _yaw, robbed) => thrown.push({ x, z, robbed }));
}, 90_000);

describe('people on bicycles and scooters', () => {
  it('there are more of them in a lively village and none in an empty one', () => {
    expect(ridersFor(0)).toBe(0);
    expect(ridersFor(16)).toBeGreaterThan(3);
    expect(ridersFor(60)).toBe(12);
  });

  it('parked scooters stand in the village', () => {
    expect(fleet.vehicles.filter((v) => v.spec.kind === 'scooter' && v.parked).length).toBeGreaterThan(7);
  });

  it('they ride along the edge of the streets without getting stuck, and cars get past them', () => {
    pass(1);
    expect(riders.list).toHaveLength(ridersFor(28));
    expect(new Set(riders.list.map((r) => r.v.spec.kind))).toEqual(new Set(['bicycle', 'scooter']));
    const cars = fleet.vehicles.filter((v) => v.aiRoad && !v.ridden), way = new Map(cars.map((v) => [v, 0]));
    let rolling = 0, all = 0, off = 0, farthest = 0;
    pass(90, () => {
      for (const v of cars) way.set(v, way.get(v)! + Math.abs(v.speed) / 20);
      for (const { v } of riders.list) {
        all++;
        if (v.speed > 2) rolling++;
        const on = world.index.nearestRoad(v.x, v.z, 12, (r) => r.drivable);
        if (!on || on.d > on.road.width / 2 + 0.6) off++;
        farthest = Math.max(farthest, away(v));
      }
    });
    expect(farthest).toBeLessThan(200);
    expect(rolling / all).toBeGreaterThan(0.85);
    expect(off / all).toBeLessThan(0.03);
    for (const [v, m] of way) expect(m, `${v.spec.kind} at ${v.x.toFixed(0)}, ${v.z.toFixed(0)}`).toBeGreaterThan(200);
  }, 40_000);

  it('a stolen bicycle leaves its rider beside it, and someone else turns up out of sight', () => {
    const { v } = riders.list[0], n = riders.list.length;
    riders.rob(v);
    expect(thrown).toHaveLength(1);
    expect(thrown[0].robbed).toBe(true);
    expect(Math.hypot(thrown[0].x - v.x, thrown[0].z - v.z)).toBeLessThan(3);
    expect(v.ridden).toBe(false);
    fleet.park(v);
    const before = new Set(riders.list);
    pass(1);
    expect(riders.list).toHaveLength(n);
    expect(away(riders.list.find((r) => !before.has(r))!.v)).toBeGreaterThan(85);
  });

  it('a car knocks a rider off and the bicycle falls over', () => {
    const { v } = riders.list[0], car = fleet.vehicles.find((q) => q.spec.kind === 'octavia')!;
    Object.assign(car, { x: v.x, z: v.z, yaw: v.yaw + 1.5, speed: 12 });
    let hits = 0;
    riders.update(1 / 30, player, car, () => hits++);
    expect(hits).toBe(1);
    expect(thrown[thrown.length - 1].robbed).toBe(false);
    expect(v.parked).toBe(true);
    expect(v.mesh.rotation.z).toBeGreaterThan(1);
  });
});

describe('holding on', () => {
  const sizes = [1.6, 1.78, 1.9], kinds = ['scooter', 'bicycle', 'jawa', 'babetta'] as const;
  it.each(kinds.flatMap((kind) => sizes.map((height) => [kind, height] as const)))('%s: someone %s m tall has both hands on the bar', (kind, height) => {
    const body = new Humanoid({ ...villagerLook(0), height }), m = bikeModel(kind), frame = new THREE.Group();
    for (const turn of [0, 0.3]) {
      body.mount({ pose: kind === 'jawa' || kind === 'babetta' ? 'moto' : kind, saddle: m.saddle, seatZ: m.seatZ, grip: m.grip, crank: 0, steer: 0, turn, frame, pegs: m.pegs, speed: 6, mounted: 1 });
      body.root.updateMatrixWorld(true);
      // Points fixed to the bones: palm and ankle, measured from elbow and knee in the resting figure
      for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
        const palm = body.root.getObjectByName(`fore${side}`)!.localToWorld(new THREE.Vector3(sign * 0.014, -0.3, 0));
        const grip = new THREE.Vector3(sign * m.grip.x * Math.cos(turn), m.grip.y, m.seatZ + m.grip.ahead - sign * m.grip.x * Math.sin(turn));
        expect(palm.distanceTo(grip), `${side}, bar turned by ${turn}`).toBeLessThan(turn ? 0.13 : 0.075);
        if (kind !== 'scooter') {
          // Soles on the footrests, or on the pedals: one up, one down
          const foot = body.root.getObjectByName(`shin${side}`)!.localToWorld(new THREE.Vector3(0, -0.45, 0));
          const y = kind === 'bicycle' ? m.pegs.y + sign * 0.17 : m.pegs.y;
          // Somebody small only touches the lower pedal with the toes
          expect(Math.abs(foot.y - 0.05 * (height / 1.78) - y), `${side} foot`).toBeLessThan(kind === 'bicycle' && height < 1.7 ? 0.11 : 0.05);
          expect(Math.abs(foot.z - m.seatZ - m.pegs.z), `${side} foot`).toBeLessThan(0.12);
          continue;
        }
        const ankle = body.root.getObjectByName(`shin${side}`)!.localToWorld(new THREE.Vector3(0, -0.45, 0));
        expect(Math.abs(ankle.y - m.saddle - 0.05 * (height / 1.78)), 'foot on the deck').toBeLessThan(0.03);
        expect(Math.abs(ankle.x)).toBeLessThan(0.09);
      }
    }
  });
});
