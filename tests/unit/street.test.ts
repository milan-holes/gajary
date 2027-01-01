import { beforeEach, beforeAll, describe, expect, it } from 'vitest';
import { BusLine } from '../../src/entities/BusLine';
import { seatOf } from '../../src/entities/Drivers';
import { makeOf } from '../../src/entities/FarmTractor';
import { ARREST, PlayerAndPeds } from '../../src/entities/PlayerAndPeds';
import { VehicleSystem, type Vehicle } from '../../src/entities/VehicleSystem';
import { Police } from '../../src/gameplay/Police';
import { settings } from '../../src/settings';
import { createTextureBundle } from '../../src/textures';
import { CANAL_HALF } from '../../src/world/Lakes';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { village } from './map';

let world: GajaryWorld, fleet: VehicleSystem, bus: BusLine, people: PlayerAndPeds;
const STEP = 1 / 30;
let time = 0;
const drive = (player: { x: number; z: number }, wanted = 0, controls: Parameters<VehicleSystem['update']>[2] = null) => fleet.update(STEP, (time += STEP), controls, player, wanted, () => undefined);

beforeAll(async () => {
  ({ world } = await village());
  settings.people = 0;
  fleet = new VehicleSystem(world, createTextureBundle());
  bus = new BusLine(world, fleet);
  people = new PlayerAndPeds(world);
  people.solid = (x, z, r) => fleet.keepOff(x, z, r);
}, 90_000);

/** Does a point lie inside the bodywork? */
const inside = (v: Vehicle, x: number, z: number, less = 0) => {
  const dx = x - v.x, dz = z - v.z, s = Math.sin(v.yaw), c = Math.cos(v.yaw);
  return Math.abs(dx * s + dz * c) < v.spec.length / 2 - less && Math.abs(dx * c - dz * s) < v.spec.width / 2 - less;
};

describe('the vehicles as they stand', () => {
  it('the fire engine touches neither wall nor road', () => {
    const v = fleet.vehicles.find((q) => q.spec.kind === 'firetruck')!, s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    for (let a = -v.spec.length / 2; a <= v.spec.length / 2; a += 0.3) for (const b of [-1, 0, 1]) {
      const x = v.x + s * a + (c * b * v.spec.width) / 2, z = v.z + c * a - (s * b * v.spec.width) / 2;
      expect(world.resolveCircleCollision(x, z, 0.2).hit, `${a.toFixed(1)}, ${b}`).toBe(false);
    }
    expect(world.index.nearestRoad(v.x, v.z, 30, (r) => r.name === 'Gráfova')).not.toBeNull();
  });

  it('there is a red Zetor and a blue New Holland, and drivers have a seat under every roof', () => {
    const makes = fleet.vehicles.filter((v) => v.spec.kind === 'tractor').map((v) => makeOf(v.coat!));
    expect(new Set(makes)).toEqual(new Set(['zetor', 'newholland']));
    for (const v of fleet.vehicles) {
      const seat = seatOf(v);
      if (!seat) continue;
      expect(Math.abs(seat.x), v.spec.kind).toBeLessThan(v.spec.width / 2 - 0.2);
      expect(Math.abs(seat.z), v.spec.kind).toBeLessThan(v.spec.length / 2);
    }
    expect(fleet.vehicles.some((v) => v.spec.kind === 'bus' && seatOf(v)!.wheel)).toBe(true);
  });
});

describe('cars are solid', () => {
  it('nobody walks through one, from whichever side', () => {
    const car = fleet.vehicles.find((v) => v.parked && v.spec.kind === 'octavia')!;
    Object.assign(car, { x: -52, z: 50, yaw: 0.7 });
    drive({ x: -52, z: 50 });
    for (let a = 0; a < 6.3; a += 0.4) {
      Object.assign(people.state, { x: -52 + Math.sin(a) * 4, z: 50 + Math.cos(a) * 4, y: 0 });
      for (let t = 0; t < 1.5; t += STEP) {
        people.updatePlayerOnFoot(STEP, 0, 1, false, false, a + Math.PI);
        expect(inside(car, people.state.x, people.state.z), `from ${a.toFixed(1)}`).toBe(false);
      }
    }
  });

  it('a motorbike does not get through one either', () => {
    const car = fleet.vehicles.find((v) => v.parked && v.spec.kind === 'octavia')!, bike = fleet.spawnVehicle('jawa', -52, 42, 0, 0xff0000, '');
    Object.assign(car, { x: -52, z: 50, yaw: Math.PI / 2 });
    Object.assign(bike, { isPlayer: true, parked: false, mounted: 5 });
    for (let t = 0; t < 3; t += STEP) {
      drive(bike, 0, { throttle: 1, steer: 0, handbrake: false });
      expect(inside(car, bike.x, bike.z)).toBe(false);
    }
    expect(bike.speed).toBeLessThan(6);
    fleet.remove(bike);
  });
});

describe('the bus', () => {
  it('stops for whoever stands in front of it, waits, and drives on once the way is free', () => {
    const v = fleet.vehicles.find((o) => o.onLine)!, hooks = { horn: () => undefined, arrive: () => undefined, edge: () => undefined };
    const run = (seconds: number, person: { x: number; z: number } | null, watch?: () => void) => {
      for (let t = 0; t < seconds; t += STEP) {
        fleet.people = person ? [person] : [];
        bus.update(STEP, { x: 0, z: 900 }, null, hooks);
        watch?.();
      }
    };
    // Under way, at speed
    for (let i = 0; i < 60 && v.speed < 9; i++) run(0.5, null);
    expect(v.speed).toBeGreaterThan(8);
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw), me = { x: v.x + s * 30, z: v.z + c * 30 };
    run(14, me, () => expect(inside(v, me.x, me.z)).toBe(false));
    expect(v.speed).toBe(0);
    expect(Math.hypot(v.x - me.x, v.z - me.z)).toBeLessThan(12);
    run(6, null);
    expect(v.speed).toBeGreaterThan(2);
  });

  it('so do cars', () => {
    const car = fleet.vehicles.find((v) => v.aiRoad && !v.spec.bike && v.spec.length < 5)!;
    for (let i = 0; i < 300 && !(i > 60 && car.speed > 6); i++) drive(car);
    const me = { x: car.x + Math.sin(car.yaw) * 13, z: car.z + Math.cos(car.yaw) * 13 };
    for (let t = 0; t < 5; t += STEP) {
      fleet.people = [me];
      drive(me);
      expect(inside(car, me.x, me.z)).toBe(false);
    }
    fleet.people = [];
  });
});

describe('water', () => {
  it('canals lie open between the roads, and their banks stop everybody but the player', () => {
    expect(world.lakes.canals.length).toBeGreaterThan(20);
    let open = 0, held = 0;
    for (const [a, b] of world.lakes.canals) {
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 6 || world.lakes.under(x, z)) continue;
      expect(world.lakes.depth(x, z)).toBeGreaterThan(0.6);
      const nx = (b[1] - a[1]) / len, nz = -(b[0] - a[0]) / len;
      open++;
      if (world.resolveCircleCollision(x + nx * CANAL_HALF, z + nz * CANAL_HALF, 0.5).hit) held++;
      expect(world.lakes.depth(x + nx * 3, z + nz * 3)).toBeLessThan(0.7);
    }
    expect(held / open).toBeGreaterThan(0.95);
  });

  it('nobody rides over it: bicycle and car go down, and the bridges carry them', () => {
    const [a, b] = world.lakes.canals.find(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 25)!;
    const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2;
    for (const kind of ['bicycle', 'octavia'] as const) {
      const v = fleet.spawnVehicle(kind, x - Math.sin(yaw) * 7, z - Math.cos(yaw) * 7, yaw, 0xffffff, '');
      Object.assign(v, { isPlayer: true, parked: false, mounted: 5, speed: 8 });
      let wet: Vehicle | null = null;
      fleet.onSink = (q) => (wet = q);
      for (let t = 0; t < 4 && !wet; t += STEP) drive(v, 0, { throttle: 1, steer: 0, handbrake: false });
      expect(wet, kind).toBe(v);
      v.isPlayer = false;
      for (let t = 0; t < 4; t += STEP) drive(v);
      expect(v.sink).toBeGreaterThan(0.7);
      expect(fleet.findNearestVehicle(v.x, v.z, 0.5)).not.toBe(v);
      fleet.remove(v);
    }
  });
});

describe('an arrest', () => {
  const place = { x: -24, z: 38 };
  // An empty street: passing cars would push the patrol car away from its crew
  beforeEach(() => {
    const car = fleet.vehicles.find((v) => v.isPolice && !v.guard)!;
    for (const v of fleet.vehicles) if (v !== car && !v.guard) Object.assign(v, { aiRoad: undefined, speed: 0, x: v.x + (Math.hypot(v.x - place.x, v.z - place.z) < 60 ? 400 : 0) });
  });
  const suspect = () => ({ x: people.state.x, z: people.state.z, vehicle: null, free: true, within: true });
  const live = (police: Police, wanted: number, move: [number, number, boolean]) => {
    people.updatePlayerOnFoot(STEP, move[0], move[1], move[2], false, 0);
    drive(people.state, wanted);
    people.updatePedestrians(STEP, null, () => undefined, () => undefined);
    return police.update(STEP, wanted, suspect());
  };

  it('a patrol car alone does nothing; its officers get out, run, seize and handcuff', () => {
    const police = new Police(fleet, people), car = fleet.vehicles.find((v) => v.isPolice && !v.guard)!;
    Object.assign(people.state, { ...place, y: 0 });
    Object.assign(car, { x: place.x - 11, z: place.z + 2, yaw: 1.5, speed: 0, parked: false });
    const events: string[] = [];
    for (let t = 0; t < 12 && !events.includes('seized'); t += STEP) {
      const e = live(police, 1, [0, 0, false]);
      if (e) events.push(e);
    }
    expect(events).toEqual(['out', 'seized']);
    expect(people.officers.filter((p) => p.chase || p.post === null).length).toBeGreaterThanOrEqual(2);
    // An officer is at the player's back until the end
    for (let t = 0; t < ARREST.end + 0.2; t += STEP) live(police, 1, [0, 1, true]);
    expect(people.arrested).toBeGreaterThan(ARREST.end);
    const near = Math.min(...people.officers.map((p) => Math.hypot(p.x - people.state.x, p.z - people.state.z)));
    expect(near).toBeLessThan(0.8);
    police.clear();
    expect(people.arrested).toBeNull();
    expect(people.officers.every((p) => p.post !== null)).toBe(true);
    expect(car.crewOut).toBe(false);
  });

  it('without stars nobody gets out, and officers who are out go back', () => {
    const police = new Police(fleet, people), car = fleet.vehicles.find((v) => v.isPolice && !v.guard)!;
    Object.assign(people.state, { ...place, y: 0 });
    Object.assign(car, { x: place.x - 11, z: place.z + 2, yaw: 1.5, speed: 0, crewOut: false });
    for (let t = 0; t < 2; t += STEP) expect(live(police, 0, [0, 0, false])).toBeNull();
    Object.assign(car, { x: place.x - 11, z: place.z + 2, yaw: 1.5, speed: 0 });
    for (let t = 0; t < 1; t += STEP) live(police, 1, [0, 0, false]);
    expect(car.crewOut).toBe(true);
    for (let t = 0; t < 12 && car.crewOut; t += STEP) live(police, 0, [0, 0, false]);
    expect(car.crewOut).toBe(false);
    police.clear();
  });

  it('shaken off while the patrol car still brakes, nobody gets out and shouts any more', () => {
    const police = new Police(fleet, people), car = fleet.vehicles.find((v) => v.isPolice && !v.guard)!;
    Object.assign(people.state, { ...place, y: 0 });
    Object.assign(car, { x: place.x - 11, z: place.z + 2, yaw: 1.5, speed: 6, crewOut: false });
    expect(police.update(STEP, 1, suspect())).toBeNull();
    expect(car.crewOut).toBe(true);
    car.speed = 0;
    expect(police.update(STEP, 0, suspect())).toBeNull();
    expect(car.crewOut).toBe(false);
    police.clear();
  });

  it('officers the player runs over do not get up again: nobody chases any more, their car stays behind, and colleagues fetch it later', () => {
    const police = new Police(fleet, people), car = fleet.vehicles.find((v) => v.isPolice && !v.guard)!, down = people.onDown, called: unknown[] = [], hit: string[] = [];
    // Reinforcements may drive up at three stars: their crews stay in, this is about one car
    const rest = fleet.vehicles.filter((v) => v.isPolice && v !== car).map((v) => [v, v.crewOut] as const);
    for (const [v] of rest) v.crewOut = true;
    people.onDown = (p) => called.push(p);
    Object.assign(people.state, { ...place, y: 0 });
    Object.assign(car, { x: place.x - 13, z: place.z + 2, yaw: 1.5, speed: 0, crewOut: false });
    for (let t = 0; t < 1; t += STEP) live(police, 1, [0, 0, false]);
    const crew = people.officers.filter((p) => p.post === null);
    expect(crew).toHaveLength(2);
    // The player's car, felt by those two only
    const mine = { isPlayer: true, speed: 12, yaw: 0 } as Vehicle, { solid } = people;
    people.solid = (x, z) => (crew.some((p) => Math.hypot(p.x - x, p.z - z) < 0.3) ? { x, z, v: mine, nx: 1, nz: 0 } : null);
    people.state.inVehicle = true;
    people.updatePedestrians(STEP, { x: people.state.x, z: people.state.z, speed: 12 }, (p) => hit.push(p.role), () => undefined);
    people.solid = solid;
    people.state.inVehicle = false;
    expect(hit).toEqual(['officer', 'officer']);
    expect(called).toEqual(crew);
    const was = crew.map((p) => [p.x, p.z]);
    for (let t = 0; t < 14; t += STEP) expect(live(police, 3, [0, 0, false])).toBeNull();
    expect(crew.every((p) => p.lost && p.knockedDown > 0 && !p.gone)).toBe(true);
    crew.forEach((p, i) => expect(Math.hypot(p.x - was[i][0], p.z - was[i][1])).toBeLessThan(3));
    expect(police.hot(people.state.x, people.state.z)).toBe(false);
    expect(people.officers.some((p) => p.post === null)).toBe(false);
    expect(car.crewOut).toBe(true);
    // Far away: the car drives again, and the two are gone from the street
    people.state.x += 200;
    for (let t = 0; t < 3; t += STEP) live(police, 0, [0, 0, false]);
    expect(car.crewOut).toBe(false);
    expect(crew.every((p) => p.gone)).toBe(true);
    // The next ones out of a car are on their feet
    const next = people.patrol(0, place.x, place.z, 0);
    expect(next).toMatchObject({ lost: false, gone: false, knockedDown: 0 });
    people.dismiss(next);
    people.onDown = down;
    police.clear();
    for (const [v, out] of rest) v.crewOut = out;
  });
});
