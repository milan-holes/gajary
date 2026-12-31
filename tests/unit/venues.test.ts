import { beforeAll, describe, expect, it } from 'vitest';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { MENU, morning } from '../../src/gameplay/BarRules';
import { Drinking, FLOORED, TIPSY } from '../../src/gameplay/Drinking';
import { STATIONS, long, onAir } from '../../src/gameplay/Shows';
import { alongBench } from '../../src/entities/Drunks';
import { BLACKOUT_BENCH, TRAVEL } from '../../src/towns/gajary';
import { BLOCK } from '../../src/world/Flat';
import { ENTERABLE } from '../../src/world/Interiors';
import { map, reachable, village } from './map';

describe('pub, pizzeria and the house for sale', () => {
  let world: GajaryWorld, near: (p: { x: number; z: number }) => boolean;
  beforeAll(async () => {
    ({ world } = await village());
    const onFoot = reachable(world, 0.38, 0.3);
    near = ({ x, z }) => [-0.4, 0, 0.4].some((a) => [-0.4, 0, 0.4].some((c) => onFoot(x + a, z + c)));
  }, 180_000);

  it('one walks in from the street and gets to everything the counters sell', () => {
    expect(world.bars.map((b) => b.id)).toEqual(['cermak', 'kino']);
    for (const b of world.bars) for (const s of b.spots) {
      expect(world.roomAt(s.x, s.z)?.id, b.id).toBe(b.id);
      expect(near(s), `${b.id}: ${s.dish}`).toBe(true);
    }
    expect(world.bars[0].spots.map((s) => s.dish)).toEqual(expect.arrayContaining(['beer', 'wine', 'spirit', 'kofola']));
  });

  it('one enters U Čermáka from Hlavná, through the terrace, and not from Záhorácka', () => {
    const doors = world.doors.filter((d) => world.roomAt(d.inn.x, d.inn.z)?.id === 'cermak');
    expect(doors).toHaveLength(1);
    expect(world.roomAt(doors[0].out.x, doors[0].out.z)?.id).toBe('cermakTerrace');
    const pub = TRAVEL.find((t) => t.id === 'cermak')!;
    expect(near(pub)).toBe(true);
    expect(world.index.nearestRoad(pub.x, pub.z, 30, (r) => r.name !== '')!.road.name).toBe('Hlavná');
    expect(map.buildings.find((b) => b.id === ENTERABLE.cermak)).toMatchObject({ street: 'Hlavná', num: '54', reg: '383' });
  });

  it('bed, refrigerator, sofa and the board of the house can be reached', () => {
    const h = world.home!;
    for (const p of [h.board, h.door, h.bed.up, h.fridge, h.sofa.up]) expect(near(p)).toBe(true);
    for (const p of [h.bed.up, h.fridge, h.sofa.up, h.tv]) expect(world.roomAt(p.x, p.z)?.id).toBe('home');
    // From the sofa one looks at the screen, and the screen at the sofa
    const dx = h.tv.x - h.sofa.x, dz = h.tv.z - h.sofa.z, d = Math.hypot(dx, dz);
    expect((Math.sin(h.sofa.yaw) * dx + Math.cos(h.sofa.yaw) * dz) / d).toBeGreaterThan(0.98);
    expect((Math.sin(h.tv.yaw) * dx + Math.cos(h.tv.yaw) * dz) / d).toBeLessThan(-0.98);
  });

  it('the flat lies behind the third row of windows of the block, and nobody walks into it through the wall', () => {
    const h = world.flat!, way = h.way!, block = map.buildings.find((b) => b.id === BLOCK)!;
    for (const p of [h.board, way.street]) {
      expect(near(p)).toBe(true);
      expect(world.roomAt(p.x, p.z)).toBeNull();
    }
    for (const p of [way.hall, h.bed.up, h.fridge, h.sofa.up]) {
      expect(near(p)).toBe(false);
      expect(world.roomAt(p.x, p.z)?.id).toBe('flat');
      expect(world.resolveCircleCollision(p.x, p.z, 0.38, 6).hit).toBe(false);
    }
    const floor = world.floorHeight(way.hall.x, way.hall.z), storey = block.h / block.storeys!;
    expect(floor).toBeGreaterThan(storey * 2);
    expect(floor + 2.5).toBeLessThan(storey * 3);
    for (const p of h.panes!) expect(Math.hypot(p.x - way.street.x, p.z - way.street.z)).toBeLessThan(7);
    // From the door one gets to bed, table and window without leaving the flat
    const seen = new Set<string>(), queue = [[way.hall.x, way.hall.z]], got = (p: { x: number; z: number }) => [...seen].some((k) => { const [x, z] = k.split(',').map(Number); return Math.hypot(x / 4 - p.x, z / 4 - p.z) < 0.5; });
    while (queue.length) {
      const [x, z] = queue.pop()!, k = `${Math.round(x * 4)},${Math.round(z * 4)}`;
      if (seen.has(k) || world.resolveCircleCollision(x, z, 0.36, floor).hit) continue;
      seen.add(k);
      expect(world.roomAt(x, z)?.id).toBe('flat');
      for (const [a, b] of [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]]) queue.push([x + a, z + b]);
    }
    for (const p of [h.bed.up, h.fridge, h.sofa.up]) expect(got(p)).toBe(true);
  });

  it('whoever wakes up in front of the church lies on a bench that really stands there, nobody else does, and gets off it onto free ground', () => {
    const { x, z } = BLACKOUT_BENCH, { up } = alongBench(world.index, [x, z]);
    expect(world.mapData.benches).toContainEqual([x, z]);
    for (const b of world.beds) expect(Math.hypot(b.x - x, b.z - z)).toBeGreaterThan(2);
    expect(near(up)).toBe(true);
    expect(world.resolveCircleCollision(up.x, up.z, 0.38).hit).toBe(false);
  });
});

describe('the menu', () => {
  it('beer blurs the picture first and knocks out later; a soft drink helps a little', () => {
    const d = new Drinking();
    let glasses = 0;
    while (!d.drink(MENU.beer.strong)) {
      glasses++;
      if (glasses === 2) expect(d.level).toBeGreaterThan(TIPSY);
    }
    expect(glasses).toBeGreaterThan(5);
    d.level = 1;
    d.drink(MENU.kofola.strong);
    expect(d.level).toBeLessThan(1);
    d.level = 0.05;
    expect(d.drink(MENU.pizza.strong)).toBe(false);
    expect(d.level).toBe(0);
    expect(FLOORED).toBeGreaterThan(TIPSY);
  });

  it('one gets up at seven, of the same day only after midnight', () => {
    expect(morning(22)).toBe(31);
    expect(morning(14)).toBe(31);
    expect(morning(2)).toBe(7);
  });
});

describe('television', () => {
  it('has the three stations, and every picture and title comes round', () => {
    expect(STATIONS.map((s) => s.name)).toEqual(['RTVS', 'MARKÍZA', 'JOJ']);
    expect(STATIONS[1].shows.map((s) => s.title)).toContain('FARMÁR HĽADÁ ŽENU');
    for (const s of STATIONS) {
      const all = s.shows.reduce((sum, w) => sum + long(w), 0), seen = new Set<string>();
      for (let t = 0; t < all; t += 0.5) { const a = onAir(s, t); seen.add(`${a.show.title} ${a.shot}`); }
      expect(seen.size).toBe(s.shows.reduce((sum, w) => sum + w.shots.length + 1, 0));
      expect(onAir(s, all + 1).show).toBe(s.shows[0]);
      for (const w of s.shows) for (const shot of w.shots) if (shot.says !== undefined) expect(shot.who?.[shot.says]).toBeDefined();
    }
  });
});

describe('the church', () => {
  it('can be walked from the portal to the altar, but not through the pews', async () => {
    const { world } = await village(), door = world.doors.find((d) => world.roomAt(d.inn.x, d.inn.z)?.id === 'church')!;
    const at = (d: number, side = 0) => ({ x: door.out.x + Math.sin(door.yaw) * d + Math.cos(door.yaw) * side, z: door.out.z + Math.cos(door.yaw) * d - Math.sin(door.yaw) * side });
    const free = (p: { x: number; z: number }) => !world.resolveCircleCollision(p.x, p.z, 0.38).hit;
    let y = world.floorHeight(at(0).x, at(0).z);
    // 1.6 m before the front, 8.3 m under the tower, 20 m of nave, then the steps
    for (let d = 0; d < 31; d += 0.1) {
      const p = at(d), floor = world.floorHeight(p.x, p.z);
      expect(free(p), `${d.toFixed(1)} m`).toBe(true);
      expect(Math.abs(floor - y), `step at ${d.toFixed(1)} m`).toBeLessThan(0.4);
      y = floor;
    }
    expect(free(at(20, 3))).toBe(false);
    expect(free(at(20, -3))).toBe(false);
  }, 60_000);
});
