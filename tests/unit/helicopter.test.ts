import { describe, expect, it } from 'vitest';
import { FLIGHT, type Air } from '../../src/entities/Helicopter';
import { VehicleSystem, type Vehicle } from '../../src/entities/VehicleSystem';
import { beyond, pack, unpack } from '../../src/gameplay/Travel';
import { createTextureBundle } from '../../src/textures';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { townOnce } from './town-checks';

interface Cabin { throttle?: number; steer?: number; lift?: number }

async function airport(): Promise<{ vs: VehicleSystem; v: Vehicle; world: GajaryWorld; hits: number[]; fly: (sec: number, c?: Cabin) => void }> {
  const world = await townOnce('trnavka'), vs = new VehicleSystem(world, createTextureBundle()), v = vs.vehicles.find((q) => q.rotor)!, hits: number[] = [];
  const fly = (sec: number, c: Cabin = {}) => {
    for (let t = 0; t < sec; t += 1 / 30) vs.update(1 / 30, t, { throttle: 0, steer: 0, handbrake: false, ...c }, { x: v.x, z: v.z }, 0, (n) => hits.push(n));
  };
  return { vs, v, world, hits, fly };
}
const board = (v: Vehicle) => Object.assign(v, { isPlayer: true, parked: false });

describe('the helicopter at the airport', () => {
  it('stands alone on free ground, for anyone to take', async () => {
    const { vs, v, world } = await airport();
    expect(vs.vehicles.filter((q) => q.rotor)).toHaveLength(1);
    expect(v.parked).toBe(true);
    // The rotor is ten metres across
    expect(world.resolveCircleCollision(v.x, v.z, 5.2).hit).toBe(false);
    expect(vs.findNearestVehicle(v.x + 3, v.z, 6)).toBe(v);
  }, 60000);

  it('climbs only once the rotor is up to speed, and not for ever', async () => {
    const { v, fly } = await airport();
    board(v);
    fly(FLIGHT.spool * 0.6, { lift: 1 });
    expect(v.y).toBe(0);
    fly(FLIGHT.spool, { lift: 1 });
    expect(v.y).toBeGreaterThan(1);
    fly(40, { lift: 1 });
    expect(v.y).toBeGreaterThan(FLIGHT.ceiling - 15);
    expect(v.y).toBeLessThanOrEqual(FLIGHT.ceiling + 1);
  }, 60000);

  it('goes ahead, turns, hangs in the air and comes down softly without a scratch', async () => {
    const { vs, v, fly, hits } = await airport(), from = { x: v.x, z: v.z, yaw: v.yaw };
    board(v);
    fly(9, { lift: 1 });
    fly(4, { throttle: 1 });
    expect(Math.hypot(v.x - from.x, v.z - from.z)).toBeGreaterThan(70);
    expect(v.speed).toBeGreaterThan(30);
    fly(1, { throttle: 1, steer: 1 });
    expect(v.yaw).toBeGreaterThan(from.yaw + 0.5);
    fly(9);
    const y = v.y;
    fly(3);
    expect(Math.abs(v.y - y)).toBeLessThan(0.5);
    expect(Math.abs(v.speed)).toBeLessThan(0.5);
    expect(vs.airborne(v)).toBe(true);
    fly(25, { lift: -0.6 });
    expect(vs.airborne(v)).toBe(false);
    expect(v.y).toBe(0);
    expect(v.hp).toBe(v.spec.maxHp);
    expect(hits).toEqual([]);
  }, 60000);

  it('does not fly through houses, and stands on their roofs', async () => {
    const { vs, v, world, fly, hits } = await airport(), b = world.mapData.buildings.find((q) => q.id === 51741306) ?? world.mapData.buildings.find((q) => q.h > 12 && q.area > 900 && q.roof === 'flat')!;
    board(v);
    fly(5);
    Object.assign(v, { x: b.cx, z: b.cz, y: b.h + 12, speed: 0, vy: 0 });
    fly(20, { lift: -0.5 });
    const roof = world.index.buildingAt(v.x, v.z, 0);
    if (roof) expect(v.y).toBeGreaterThanOrEqual(roof.h);
    expect(vs.airborne(v)).toBe(roof !== null);
    // At a wall: it bounces, and never ends up inside
    Object.assign(v, { x: 20486, z: 33108, y: 6, yaw: -2.4, speed: 30, vy: 0, hp: v.spec.maxHp });
    for (let i = 0; i < 90; i++) {
      fly(1 / 30, { throttle: 1 });
      const in_ = world.index.buildingAt(v.x, v.z, 0);
      if (in_) expect(v.y).toBeGreaterThan(in_.h - 0.7);
    }
    expect(hits.length).toBeGreaterThan(0);
    expect(v.hp).toBeLessThan(v.spec.maxHp);
    expect(v.hp).toBeGreaterThan(0);
  }, 60000);

  it('only goes down once it is nearly done for, and is mended while nobody looks', async () => {
    const { vs, v, fly } = await airport();
    board(v);
    fly(5);
    Object.assign(v, { y: 50, hp: 10 });
    fly(3, { lift: 1 });
    expect(v.y).toBeLessThan(47);
    fly(30);
    expect(v.y).toBe(0);
    vs.park(v);
    for (let i = 0; i < 5; i++) vs.update(1 / 30, i, null, { x: v.x + 400, z: v.z }, 0, () => undefined);
    expect(v.hp).toBe(v.spec.maxHp);
    expect(v.rotor!.spool).toBeLessThan(1);
  }, 60000);

  it('flies on into the next borough, and nowhere where there is no map', () => {
    expect(beyond(19827, 34620, 'trnavka')).toBe('vrakuna');
    expect(beyond(17580, 33000, 'trnavka')).toBe('nove-mesto');
    expect(beyond(20820, 32500, 'trnavka')).toBeNull();
    const box = new Map<string, string>(), store = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) };
    const air = { x: 19827, y: 60, z: 34620, yaw: 0 };
    pack({ from: 'trnavka', to: 'vrakuna', way: 'air', hour: 12, hp: 100, wanted: 3, air }, store);
    expect(unpack('vrakuna', store)).toMatchObject({ air, wanted: 3 });
  });
});

it('a bridge above is a ceiling', async () => {
  const { fly } = await import('../../src/entities/Helicopter'), { v } = await airport();
  const air: Air = { roof: () => 0, ground: () => 0, cover: () => 9, wall: () => null };
  Object.assign(v, { y: 2, speed: 0, vy: 0 });
  v.rotor!.spool = 1;
  for (let i = 0; i < 200; i++) fly(v, 1 / 30, { throttle: 0, steer: 0, lift: 1 }, air);
  expect(v.y).toBeLessThanOrEqual(9 - v.spec.height + 0.01);
}, 60000);
