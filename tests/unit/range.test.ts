import { beforeAll, describe, expect, it } from 'vitest';
import { GUNS, points, prize, readBest, wander, writeBest } from '../../src/gameplay/RangeRules';
import { Range, type RangeHost } from '../../src/gameplay/Range';
import type { PlayerAndPeds } from '../../src/entities/PlayerAndPeds';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { insideWorld } from '../../src/world/Bounds';
import * as THREE from 'three';
import { CARD, LINE, RANGE, RING, ROWS, SIDE, STANDS } from '../../src/world/ShootingRange';
import { setSettings, settings } from '../../src/settings';
import { reachable, village } from './map';

describe('rules of the shooting range', () => {
  it('count rings, the better one when the hole touches the line', () => {
    expect([0, 0.9, 1.1, 5.1, 9.9].map((r) => points(r * RING, 0, 0))).toEqual([10, 10, 9, 5, 1]);
    expect(points(1.1 * RING, 0)).toBe(10);
    expect(points(0.4, 0)).toBe(0);
  });
  it('pay for a good series only', () => expect([100, 88, 72, 50].map((n) => prize(n, GUNS[0]))).toEqual([60, 30, 10, 0]));
  it('let the hand calm down while the breath is held, but not for ever', () => {
    const wide = (held: number | null) => Math.max(...Array.from({ length: 400 }, (_, i) => Math.hypot(...Object.values(wander(GUNS[0], i * 0.05, held)))));
    expect(wide(1)).toBeLessThan(wide(null) * 0.4);
    expect(wide(8)).toBeGreaterThan(wide(null));
  });
  it('remember the best results and survive nonsense', () => {
    expect(readBest(writeBest({ pistol: 87, rifle: 44 }))).toEqual({ pistol: 87, rifle: 44 });
    expect(readBest('pistol:9999,x:3,rifle:-1,,')).toEqual({ pistol: 100 });
  });
});

describe('the range in the village', () => {
  let world: GajaryWorld;
  beforeAll(async () => void ({ world } = await village()), 60_000);

  it('stands where the club says it does', () => {
    const { lat, lon } = world.toLatLon(RANGE.x, RANGE.z), metres = Math.hypot((lat - 48.4677292) * 111320, (lon - 16.9614092) * 111320 * 0.663);
    expect(metres).toBeLessThan(40);
    expect(insideWorld(world.mapData.meta, RANGE.x, RANGE.z)).toBe(true);
  });
  it('has its lanes free of trees, roads and houses, and banks round them', () => {
    const at = (x: number, z: number) => { const p = world.range!.at(x, 0, z); return [p.x, p.z] as const; };
    for (let x = -20; x <= 20; x += 5) for (let z = 2; z < 104; z += 4) {
      const [wx, wz] = at(x, z);
      expect(world.index.buildingAt(wx, wz)).toBeFalsy();
      expect(world.mapData.trees!.some((t) => Math.hypot(t[0] - wx, t[1] - wz) < t[2]), `${x}, ${z}`).toBe(false);
      expect(world.hill(wx, wz), `${x}, ${z}`).toBeLessThan(0.9);
    }
    expect(world.hill(...at(0, 121))).toBeGreaterThan(4);
    for (const e of [27.4, -24.4]) expect(world.hill(...at(e, 60))).toBeGreaterThan(2);
  });
  it('lets nobody walk from the stands into the line of fire, and everybody from the yard to the stands', () => {
    const { stands } = world.range!, foot = reachable(world, 0.38, 0.3, [2769, -104], { minX: 2660, maxX: 2830, minZ: -275, maxZ: -80 });
    for (const s of stands) expect(foot(s.x, s.z), String(s.no)).toBe(true);
    for (let x = -21; x <= 21; x += 0.5) {
      const p = world.range!.at(x, 0, -0.3);
      expect(world.resolveCircleCollision(p.x, p.z, 0.3).hit, String(x)).toBe(true);
    }
  });
  it('leaves nothing standing between the gun and its target', () => {
    const { range } = world;
    for (const stand of [0, 13, range!.stands.length - 1]) for (const d of [25, 50, 100] as const) {
      range!.clear(stand, d);
      const from = range!.at(STANDS[stand], 1.5, LINE + 0.95), to = range!.at(STANDS[stand] - SIDE[d], CARD.y, ROWS[d]), way = to.clone().sub(from), far = way.length();
      const hit = new THREE.Raycaster(from, way.normalize()).intersectObjects(range!.targets)[0];
      expect(Math.abs(hit.distance - far), `${stand}, ${d} m`).toBeLessThan(0.05);
    }
    range!.clear(null, 25);
  });
  it('sells a series, counts the shots and gives the money for a good one', () => {
    setSettings({ bestShots: '' });
    const s = world.range!.stands[2], peds = { state: { yaw: 0 } } as unknown as PlayerAndPeds, told: string[] = [];
    const host: RangeHost = { cash: 20, drunk: 0, place: () => undefined, banner: (t) => told.push(t), sound: () => undefined, shot: () => undefined, track: () => undefined };
    const range = new Range(world, peds, host, () => 0.5);
    expect(range.prompt(s.x, s.z)?.use).toBe('target');
    expect(range.use(s.x, s.z)).toBe(true);
    range.choose(2);
    expect(range.gun.id).toBe('smallbore');
    range.use(s.x, s.z);
    expect([host.cash, range.aiming]).toEqual([15, true]);
    const far = Math.hypot(range.eye!.from.x - range.eye!.to.x, range.eye!.from.z - range.eye!.to.z);
    expect(far).toBeGreaterThan(ROWS[50]);
    const aim = range as unknown as { aim: { x: number; y: number }; phase: string; loading: number };
    for (let i = 0; i < range.gun.shots; i++) {
      aim.loading = 0;
      aim.aim = { x: 0, y: 0 };
      const p = range.point;
      aim.aim = { x: -p.x, y: -p.y };
      expect(range.shoot()).toBe(true);
    }
    expect(aim.phase).toBe('over');
    expect((range as unknown as { holes: { points: number }[] }).holes.reduce((n, h) => n + h.points, 0)).toBeGreaterThan(95);
    (range as unknown as { finish(): void }).finish();
    expect(host.cash).toBe(75);
    expect(readBest(settings.bestShots).smallbore).toBeGreaterThan(95);
    expect(told).toHaveLength(1);
    host.cash = 1;
    range.use(s.x, s.z);
    expect(range.aiming).toBe(false);
  });
});
