import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TankBody } from '../../src/entities/Tank';
import { VehicleSystem, type Vehicle } from '../../src/entities/VehicleSystem';
import { Cannon, LIFT, SHELL, aim, flight } from '../../src/gameplay/Cannon';
import { createTextureBundle } from '../../src/textures';
import { map, village } from './map';

const still = { throttle: 0, steer: 0, handbrake: false };

async function fleet(): Promise<{ vs: VehicleSystem; tank: Vehicle; world: Awaited<ReturnType<typeof village>>['world'] }> {
  const { world } = await village();
  const vs = new VehicleSystem(world, createTextureBundle());
  return { vs, world, tank: vs.vehicles.find((v) => v.spec.kind === 'tank')! };
}
const body = () => new TankBody(new THREE.Group(), new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial(), 0);

describe('the tank', () => {
  it('stands free beside the bunker, once, and can be taken', async () => {
    const { vs, tank, world } = await fleet();
    expect(vs.vehicles.filter((v) => v.spec.kind === 'tank')).toHaveLength(1);
    const bunker = map.pois.find((p) => p.name.startsWith('Bunker LV/147'))!;
    expect(Math.hypot(tank.x - bunker.x, tank.z - bunker.z)).toBeLessThan(25);
    for (const f of [-1.6, 0, 1.6]) expect(world.resolveCircleCollision(tank.x + Math.sin(tank.yaw) * f, tank.z + Math.cos(tank.yaw) * f, 1).hit).toBe(false);
    expect(tank.parked).toBe(true);
    expect(vs.findNearestVehicle(tank.x + 2, tank.z, 6)).toBe(tank);
  }, 60_000);

  it('turns on the spot, which a car cannot', async () => {
    const { vs, tank } = await fleet();
    const turned = (v: Vehicle): number => {
      v.isPlayer = true;
      v.parked = false;
      const from = v.yaw;
      for (let i = 0; i < 30; i++) vs.update(1 / 30, i / 30, { ...still, steer: 1 }, { x: v.x, z: v.z }, 0, () => {});
      v.isPlayer = false;
      return Math.abs(v.yaw - from);
    };
    expect(turned(tank)).toBeGreaterThan(0.5);
    expect(turned(vs.spawnVehicle('octavia', tank.x + 8, tank.z + 9, 0, 0x3060a0, 'MA 123 AB'))).toBeLessThan(0.05);
  });

  it('turns its turret towards the look, the short way round and not at once', () => {
    const t = { yaw: 3, lift: 0 };
    aim(t, -3, 5, 0.1);
    // Past the half turn the angle starts again at the other end
    expect(Math.abs(t.yaw)).toBeGreaterThan(3);
    expect(Math.abs(t.yaw + 3)).toBeGreaterThan(0.05);
    for (let i = 0; i < 60; i++) aim(t, -3, 5, 0.1);
    expect(t.yaw).toBeCloseTo(-3);
    expect(t.lift).toBe(LIFT.max);
  });

  it('hits what the ring shows, and loads before it fires again', () => {
    const tank = { tank: body() } as unknown as Vehicle, hits: THREE.Vector3[] = [];
    const wall = (_x: number, y: number, z: number): boolean => y <= 0 || z > 60;
    const cannon = new Cannon({ solid: wall }, (at) => hits.push(at.clone()));
    for (const lift of [-0.1, 0, 0.03, 0.1]) {
      tank.tank!.lift = lift;
      tank.tank!.update(0, 0, 0, 0);
      const at = new THREE.Vector3(), along = new THREE.Vector3();
      tank.tank!.muzzle(at, along);
      const shown = flight(at, along, wall, new THREE.Vector3());
      hits.length = 0;
      expect(cannon.fire(tank)).toBe(true);
      expect(cannon.fire(tank)).toBe(false);
      for (let t = 0; t < SHELL.load + 0.2; t += 1 / 30) cannon.update(1 / 30, tank);
      expect(hits, `gun at ${lift}`).toHaveLength(1);
      expect(hits[0].distanceTo(shown), `gun at ${lift}`).toBeLessThan(2.5);
    }
  });

  it('burns out the car it hits, dents the one beside it, and leaves the next street alone', async () => {
    const { vs, tank } = await fleet();
    const put = (x: number): Vehicle => vs.spawnVehicle('octavia', tank.x + x, tank.z + 30, 0, 0x3060a0, 'MA 123 AB');
    const [hit, beside, far] = [put(0), put(4.5), put(25)];
    expect(vs.blast(hit.x, hit.z, SHELL.reach, tank)).toEqual(expect.arrayContaining([hit, beside]));
    expect(hit.wreck).toBeDefined();
    expect(vs.findNearestVehicle(hit.x, hit.z, 0.5)).not.toBe(hit);
    expect(beside.wreck).toBeUndefined();
    expect(beside.hp).toBeLessThan(hit.spec.maxHp);
    expect(far.hp).toBe(hit.spec.maxHp);
    // Up into the air, over, and down again on its roof
    let high = 0;
    for (let i = 0; i < 60; i++) {
      vs.update(1 / 30, i / 30, null, { x: hit.x + 20, z: hit.z }, 0, () => {});
      high = Math.max(high, hit.mesh.position.y);
    }
    expect(high).toBeGreaterThan(1.8);
    const box = new THREE.Box3().setFromObject(hit.mesh), floor = vs['world'].groundUnder(hit.x, hit.z);
    expect(Math.abs(box.min.y - floor)).toBeLessThan(0.3);
    expect(Math.hypot(hit.x - tank.x, hit.z - tank.z - 30)).toBeLessThan(2.5);
    expect(vs.wreckage.burning(hit)).toBe(true);
    // Towed away once nobody looks
    for (let i = 0; i < 70 * 10; i++) vs.update(0.1, i / 10, null, { x: hit.x + 400, z: hit.z }, 0, () => {});
    expect([hit.wreck, hit.hp]).toEqual([undefined, hit.spec.maxHp]);
    expect([hit.tossed, hit.wheels.every((w) => w.visible)]).toEqual([undefined, true]);
  });
});
