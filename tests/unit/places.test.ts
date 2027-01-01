import { describe, expect, it } from 'vitest';
import { marker, ZONE } from '../../src/gameplay/daily/PlaceScene';
import { TOWNS, type TownId } from '../../src/towns';
import { closestOnSegment, pointInPolygon } from '../../src/world/Footprint';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { doorOf } from '../../src/world/places/Rooms';
import { place } from './map';

const built = new Map<string, Promise<GajaryWorld>>();
/** Each place is built once for all of these. */
const townOnce = (id: string): Promise<GajaryWorld> => built.get(id) ?? built.set(id, place(id)).get(id)!;

/** Everywhere somebody on foot gets to from a point, on a grid of a third of a metre, within `reach` metres. */
function walkFrom(world: GajaryWorld, x: number, z: number, reach: number): (x: number, z: number, r: number) => boolean {
  const STEP = 0.3, seen = new Map<string, boolean>(), key = (i: number, k: number) => `${i},${k}`, queue: [number, number][] = [[0, 0]];
  seen.set(key(0, 0), true);
  while (queue.length) {
    const [i, k] = queue.pop()!;
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [a, b] = [i + di, k + dk], id = key(a, b);
      if (seen.has(id) || Math.hypot(a, b) * STEP > reach) continue;
      const px = x + a * STEP, pz = z + b * STEP, free = !world.resolveCircleCollision(px, pz, 0.26, world.floorHeight(px, pz)).hit;
      seen.set(id, free);
      if (free) queue.push([a, b]);
    }
  }
  return (px, pz, r) => [...seen].some(([id, free]) => {
    if (!free) return false;
    const [i, k] = id.split(',').map(Number);
    return Math.hypot(x + i * STEP - px, z + k * STEP - pz) < r;
  });
}

describe.each(['malacky', 'kostoliste', 'jakubov', 'stupava', 'marianka'] as TownId[])('places one can enter: %s', (id) => {
  it('every room lies in its house, its door opens to the street, and everything in it can be reached', async () => {
    const world = await townOnce(id), wrong: string[] = [], { places } = TOWNS[id];
    for (const [name, r] of Object.entries(places!.rooms)) {
      const b = world.mapData.buildings.find((q) => q.id === r.b);
      if (!b) { wrong.push(`${name}: no house`); continue; }
      const room = world.rooms.find((q) => q.id === name)!, o = doorOf(b, r.door, r.thick);
      // Along all four walls, not only in the corners: fronts bend. Roofs on posts are no house
      const houses = world.mapData.buildings.filter((q) => !places!.open.has(q.id) && Math.hypot(q.pts[0][0] - o.x, q.pts[0][1] - o.z) < 160);
      // A church is a landmark with a nave of its own, a little wider than the outline between the buttresses
      const m = [0, 1].map((a) => room.pts.reduce((t, p) => t + p[a], 0) / 4), give = r.oak ? 0.12 : 0;
      room.pts.forEach(([x, z], i) => {
        const [u, v] = room.pts[(i + 1) % 4];
        for (let k = 0; k < 40; k++) {
          const [ax, az] = [x + ((u - x) * k) / 40, z + ((v - z) * k) / 40], [px, pz] = [ax + (m[0] - ax) * give, az + (m[1] - az) * give];
          if (!houses.some((q) => pointInPolygon(px, pz, q.pts))) { wrong.push(`${name}: wall sticks out at ${px.toFixed(1)}, ${pz.toFixed(1)}`); break; }
        }
      });
      const at = (x: number, z: number) => ({ x: o.x + x * Math.cos(o.yaw) + z * Math.sin(o.yaw), z: o.z - x * Math.sin(o.yaw) + z * Math.cos(o.yaw) });
      const inside = at(0, -1.2), out = at(0, (r.thick ?? 0.35) + (r.porch ?? 1.2) + 0.6), size = Math.hypot(r.deep, r.x1 - r.x0) + 6;
      const start = r.y ? inside : out;
      if (world.resolveCircleCollision(start.x, start.z, 0.26, r.y ? r.y + 0.1 : 0).hit) wrong.push(`${name}: somebody at the door stands in a wall`);
      const reached = walkFrom(world, start.x, start.z, size);
      if (!reached(inside.x, inside.z, 0.5)) wrong.push(`${name}: the door is shut`);
      for (const e of world.venues.find((v) => v.id === name)!.errands) if (!reached(e.x, e.z, (e.r ?? 1.3) - 0.2)) wrong.push(`${name}: nobody gets to "${e.en}"`);
      for (const s of world.shops.filter((q) => q.id === name)) for (const [what, p] of [['till', s.till], ...s.spots.map((q) => [q.ware, q] as const)] as const) if (!reached(p.x, p.z, 1)) wrong.push(`${name}: nobody gets to the ${what}`);
      for (const s of world.bars.filter((q) => q.id === name)) for (const p of s.spots) if (!reached(p.x, p.z, 1)) wrong.push(`${name}: nobody gets to the ${p.dish}`);
    }
    for (const v of world.venues.filter((q) => q.outdoor)) for (const e of v.errands) if (world.resolveCircleCollision(e.x, e.z, 0.26, world.floorHeight(e.x, e.z)).hit) wrong.push(`${v.id}: "${e.en}" lies in a wall`);
    expect(wrong).toEqual([]);
  }, 40000);

  it('from every place on the list one can walk to a street', async () => {
    const world = await townOnce(id), town = TOWNS[id], shut: string[] = [], STEP = 0.45;
    for (const p of town.travel) {
      const roads = world.mapData.roads.filter((r) => r.drivable && r.name).flatMap((r) => r.pts.slice(1).map((b, i) => [r.pts[i], b] as const)).filter(([a]) => Math.hypot(a[0] - p.x, a[1] - p.z) < 400);
      const gates = world.mapData.plotFences!.filter((f) => f.gate && Math.hypot(f.pts[0][0] - p.x, f.pts[0][1] - p.z) < 60).map((f) => [f.pts[0], f.pts[f.pts.length - 1]] as const);
      const seen = new Set(['0,0']), queue: [number, number][] = [[0, 0]];
      let out = false;
      for (let n = 0; n < queue.length && !out; n++) for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = queue[n][0] + di, b = queue[n][1] + dk, x = p.x + a * STEP, z = p.z + b * STEP;
        if (seen.has(`${a},${b}`)) continue;
        seen.add(`${a},${b}`);
        if (world.resolveCircleCollision(x, z, 0.26, world.floorHeight(x, z)).hit) continue;
        queue.push([a, b]);
        // Gates of yards open for whoever comes up to them
        out ||= Math.hypot(a, b) * STEP > 150 || gates.some(([u, v]) => closestOnSegment(x, z, u, v).d < 0.9) || (a + b) % 4 === 0 && roads.some(([u, v]) => closestOnSegment(x, z, u, v).d < 2);
      }
      if (!out) shut.push(p.id);
    }
    expect(shut).toEqual([]);
  }, 60000);

  it('people stand in the place they belong to', async () => {
    const world = await townOnce(id), lost: string[] = [];
    for (const v of world.venues) {
      const room = world.rooms.find((r) => r.id === v.id);
      expect(v.people.length, v.id).toBeGreaterThan(v.id === 'suite' ? -1 : 0);
      if (room) for (const p of v.people) for (const t of p.move ? [0, 7, 19, 41] : [0]) {
        const at = p.move?.(t) ?? p;
        if (!pointInPolygon(at.x, at.z, room.pts)) lost.push(`${v.id} ${p.seed}`);
      }
    }
    expect(lost).toEqual([]);
  }, 40000);
});

it('the arena has ice all the year and nobody else has', async () => {
  const world = await townOnce('malacky'), [rink] = world.rinks;
  expect(world.icy(rink.x, rink.z)).toBe(true);
  expect(world.lakes.frozen).toBe(false);
  expect(world.icy(rink.x + 40, rink.z + 40)).toBe(false);
  expect(world.floorHeight(rink.x, rink.z)).toBeCloseTo(0.15, 1);
});

it('a well-timed press is possible and not a matter of course', () => {
  for (const done of [0, 5, 9]) {
    const hits = Array.from({ length: 400 }, (_, i) => Math.abs(marker(i / 100, done)) < ZONE).filter(Boolean).length / 400;
    expect(hits).toBeGreaterThan(0.12);
    expect(hits).toBeLessThan(0.45);
  }
});
