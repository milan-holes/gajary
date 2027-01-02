import { describe, expect, it } from 'vitest';
import { Buses } from '../../src/entities/BusLine';
import { VehicleSystem } from '../../src/entities/VehicleSystem';
import { createTextureBundle } from '../../src/textures';
import { TOWNS, type TownId } from '../../src/towns';
import { closestOnSegment, pointInPolygon } from '../../src/world/Footprint';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { doorOf } from '../../src/world/places/Rooms';
import { place } from './map';

const nothing = () => undefined;
const built = new Map<string, Promise<GajaryWorld>>();
/** Each place is built once for all of these. */
export const townOnce = (id: string): Promise<GajaryWorld> => built.get(id) ?? built.set(id, place(id)).get(id)!;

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

/** What has to be true of every place. The boroughs of Bratislava have a file of their own each, so that their big maps are checked side by side. */
export function checkTown(ids: TownId[]): void {
  describe.each(ids)('%s', (id) => {
    const town = TOWNS[id], built = townOnce(id);

    it('is the map its description belongs to', async () => {
      const { bounds: b } = (await built).mapData.meta;
      expect((await built).town).toBe(town);
      expect([b.minX, b.minZ, b.maxX, b.maxZ]).toEqual(town.area);
    }, 60000);

    it('one arrives, wakes up and meets people on free ground', async () => {
      const w = await built, inside = [...town.spawns, ...town.travel, ...town.hubs, town.clinic, ...town.zones].filter((p) => w.resolveCircleCollision(p.x, p.z, 0.45).hit);
      expect(inside).toEqual([]);
    }, 60000);

    it('most houses have a measured height, and none an impossible one', async () => {
      const { buildings } = (await built).mapData, houses = buildings.filter((b) => b.kind === 'house' && b.num);
      // The boroughs of a city consist of blocks of flats
      expect(houses.length).toBeGreaterThan(town.city ? 100 : 500);
      expect(houses.filter((b) => b.heightSource === 'lidar').length / houses.length).toBeGreaterThan(0.75);
      expect(houses.filter((b) => !(b.id in town.landmarks) && (b.h < 1.8 || b.h > 22)).map((b) => b.num)).toEqual([]);
      expect(new Set(buildings.map((b) => b.id)).size).toBe(buildings.length);
      for (const l of Object.keys(town.landmarks)) expect(buildings.some((b) => b.id === +l), l).toBe(true);
      // Street-by-street sanity checks: no collapsed wide buildings, no narrow residential streets, no case-duplicate street names
      const collapsed = buildings.filter((b) => b.kind !== 'shed' && b.area > 120 && b.h <= 2.0 && (b.wings?.some((w) => w[8] >= 3.5) ?? false));
      expect(collapsed.map((b) => b.id)).toEqual([]);
      const roads = (await built).mapData.roads;
      const narrow = roads.filter((r) => r.drivable && (r.type === 'residential' || r.type === 'living_street') && r.width < 3.5);
      expect(narrow.map((r) => r.name)).toEqual([]);
      const names = [...new Set(roads.map((r) => r.name).filter(Boolean))];
      expect(new Set(names.map((n) => n.toLowerCase())).size).toBe(names.length);
    }, 60000);

    it('gardens are fenced, streets and the grounds of the landmarks are not', async () => {
      const { mapData: m } = await built, fences = m.plotFences!, near = (x: number, z: number) => (r: { pts: [number, number][] }) => r.pts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 15);
      expect(fences.length).toBeGreaterThan(town.city ? 1000 : 2000);
      const roads = m.roads.filter((r) => r.drivable && r.name), cross = (a: number[], b: number[], c: number[], d: number[]) => {
        const side = (p: number[], q: number[], r: number[]) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
        return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
      };
      const cells = new Map<string, [number[], number[]][]>(), key = (x: number, z: number) => `${Math.floor(x / 40)},${Math.floor(z / 40)}`;
      for (const r of roads) for (let i = 1; i < r.pts.length; i++) {
        const [a, b] = [r.pts[i - 1], r.pts[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 15) || 1;
        for (let k = 0; k <= n; k++) for (const dx of [-20, 20]) for (const dz of [-20, 20]) {
          const c = key(a[0] + ((b[0] - a[0]) * k) / n + dx, a[1] + ((b[1] - a[1]) * k) / n + dz), l = cells.get(c) ?? [];
          if (l[l.length - 1]?.[0] !== a) l.push([a, b]);
          cells.set(c, l);
        }
      }
      const over = fences.filter((f) => f.pts.some((q, i) => i > 0 && (cells.get(key(q[0], q[1])) ?? []).some(([a, b]) => cross(f.pts[i - 1], q, a, b))));
      expect(over.map((f) => f.pts[0])).toEqual([]);
      for (const l of Object.keys(town.landmarks)) {
        const b = m.buildings.find((q) => q.id === +l)!;
        expect(fences.filter((f) => f.front && near(b.cx, b.cz)(f)).length, b.name).toBe(0);
      }
    }, 60000);

    it('every road to a neighbour is open, all the others end at the police', async () => {
      const w = await built;
      expect(w.exits.map((e) => e.link.to).sort()).toEqual(town.links.map((l) => l.to).sort());
      for (const e of w.exits) {
        const at = (d: number) => [e.x + Math.sin(e.yaw) * d, e.z + Math.cos(e.yaw) * d] as const;
        // Some roads leave the map on a bridge
        let y = w.decks.at(...at(20), e.y + 2);
        for (let d = 20; d > -11; d -= 0.5) {
          y = w.decks.at(...at(d), y);
          expect(w.resolveCircleCollision(...at(d), 1, y).hit, `${e.link.to} at ${d}`).toBe(false);
        }
        expect(w.exitAt(...at(-9))).toBe(e);
        expect(w.exitAt(...at(3))).toBeNull();
      }
      expect(w.roadBlocks.length).toBeGreaterThan(5);
    }, 60000);

    it('buses come from the neighbours and stop at real stops', async () => {
      const w = await built, buses = new Buses(w, new VehicleSystem(w, createTextureBundle()));
      for (const l of w.mapData.lines!) for (const from of [l.from, l.to].filter(Boolean)) {
        const v = buses.enter(from as TownId, l.no)!;
        expect(v, `${l.no} from ${from}`).not.toBeNull();
        expect(w.exits.some((e) => e.link.to === from && Math.hypot(e.x - v.x, e.z - v.z) < 45), `${l.no} from ${from}`).toBe(true);
      }
      for (const s of buses.stops) expect(w.mapData.busStops.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 25), s.name).toBe(true);
      // A bus goes all the way round
      const [line] = buses.lines, seen = new Set<string>(), me = { x: line.stops[0].x, z: line.stops[0].z }, v = line.enter((w.mapData.lines![0].from || w.mapData.lines![0].to) as TownId)!;
      let edges = 0;
      for (let i = 0; i < 18000 && edges < 1; i++) line.update(0.2, me, v, { arrive: (_, s) => seen.add(`${s.name} ${s.out}`), edge: () => edges++, horn: nothing });
      expect(edges).toBe(1);
      expect(seen.size).toBeGreaterThanOrEqual(line.stops.filter((s) => s.out === line.stops[0].out).length);
    }, 60000);
  });
}

/** And of everything one can enter there. */
export function checkRooms(ids: TownId[]): void {
  describe.each(ids)('places one can enter: %s', (id) => {
    it('every room lies in its house, its door opens to the street, and everything in it can be reached', async () => {
      const world = await townOnce(id), wrong: string[] = [], { places } = TOWNS[id];
      for (const [name, r] of Object.entries(places!.rooms)) {
        const b = world.mapData.buildings.find((q) => q.id === r.b);
        if (!b) { wrong.push(`${name}: no house`); continue; }
        const room = world.rooms.find((q) => q.id === name)!, o = doorOf(b, r.door, r.thick);
        // Along all four walls, not only in the corners: fronts bend. Roofs on posts are no house
        const houses = world.mapData.buildings.filter((q) => !places!.open.has(q.id) && q.pts.some((p) => Math.hypot(p[0] - o.x, p[1] - o.z) < 120));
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
}

/** Cars at the kerb, shop windows, and the shopping centres with what is under them. Only the boroughs of Bratislava have these. */
export function checkCity(id: TownId, malls: string[]): void {
  describe(`${id} as a part of the city`, () => {
    const built = townOnce(id);

    it('cars stand at the kerb, not on pavements, in houses or in junctions', async () => {
      const w = await built, { bays } = w, { roads } = w.mapData, wrong: string[] = [];
      expect(bays.length).toBeGreaterThan(100);
      const near = new Map<string, typeof roads>(), key = (x: number, z: number) => `${Math.floor(x / 50)},${Math.floor(z / 50)}`;
      for (const r of roads) for (let i = 1; i < r.pts.length; i++) {
        const [a, b] = [r.pts[i - 1], r.pts[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 20) || 1;
        for (let k = 0; k <= n; k++) for (const u of [-25, 25]) for (const v of [-25, 25]) {
          const q = key(a[0] + ((b[0] - a[0]) * k) / n + u, a[1] + ((b[1] - a[1]) * k) / n + v), l = near.get(q);
          if (!l) near.set(q, [r]);
          else if (l[l.length - 1] !== r) l.push(r);
        }
      }
      for (const b of bays) {
        if (w.index.buildingAt(b.x, b.z, 0.5)) wrong.push(`in a house ${b.x.toFixed()},${b.z.toFixed()}`);
        for (const r of near.get(key(b.x, b.z)) ?? []) {
          const d = Math.min(...r.pts.slice(1).map((q, i) => { const c = closestOnSegment(b.x, b.z, r.pts[i], q); return Math.hypot(c.x - b.x, c.z - b.z); }));
          if (d < (r.drivable ? (b.on ? 1.5 : r.width / 2) : r.width / 2 + 0.5)) wrong.push(`on ${r.name || r.type} ${d.toFixed(1)}/${r.width} ${b.x.toFixed()},${b.z.toFixed()}`);
        }
      }
      expect(wrong).toEqual([]);
    }, 60000);

    it('shops have windows to the street, each on a wall of its own house', async () => {
      const fronts = (await built).mapData.buildings.filter((b) => b.shops?.length);
      expect(fronts.length).toBeGreaterThan(10);
      for (const b of fronts) for (const s of b.shops!) {
        const [p, q] = [b.pts[s.side], b.pts[(s.side + 1) % b.pts.length]];
        expect(s.from, `${b.id}`).toBeGreaterThanOrEqual(0);
        expect(s.to, `${b.id}`).toBeLessThanOrEqual(Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.01);
        expect(s.bays.length, `${b.id}`).toBeGreaterThan(0);
      }
    }, 60000);

    it('only what is close becomes a car, and what was taken does not come back', async () => {
      const w = await built, vs = new VehicleSystem(w, createTextureBundle()), b = w.bays[Math.floor(w.bays.length / 2)], idle = vs.vehicles.length;
      const look = (x: number, z: number) => { for (let i = 0; i < 40; i++) vs.update(1 / 30, i / 30, null, { x, z }, 0, nothing); };
      look(b.x, b.z);
      const standing = vs.vehicles.filter((v) => v.parked && Math.hypot(v.x - b.x, v.z - b.z) < 76);
      expect(standing.length).toBeGreaterThan(1);
      const [mine] = standing, from = { x: mine.x, z: mine.z };
      Object.assign(mine, { x: b.x + 2, z: b.z + 2, hp: 50 });
      look(b.x, b.z);
      look(b.x + 900, b.z);
      expect(vs.vehicles).toContain(mine);
      expect(vs.vehicles.length).toBeLessThan(idle + standing.length + 400);
      look(b.x, b.z);
      expect(vs.vehicles.filter((v) => Math.hypot(v.x - from.x, v.z - from.z) < 0.5)).toEqual([]);
    }, 60000);

    it.each(malls)('%s: escalators, two floors, and a car park below with room to drive', async (mall) => {
      const w = await built, room = w.rooms.find((r) => r.id === mall)!, c = w.cellars.find((q) => q.id.startsWith(mall))!;
      const mine = w.belts.filter((b) => w.roomAt(b.x, b.z) === room), tops: number[] = [];
      expect(mine).toHaveLength(2);
      for (const b of mine) {
        const s = Math.sin(b.yaw), k = Math.cos(b.yaw), deck = w.platforms.find((p) => p.deck && p.y0 !== p.y1 && Math.hypot(p.x - b.x, p.z - b.z) < 0.1)!, high = Math.max(deck.y0, deck.y1);
        // Somebody steps on at its start and only stands there
        let d = -b.hd + 0.15, y = w.floorHeight(b.x + s * d, b.z + k * d, 0.2);
        const from = y > 1 ? y : w.floorHeight(b.x + s * d, b.z + k * d, high);
        y = from > high - 0.6 ? from : y;
        const start = y;
        for (; d < b.hd + 0.3; d += b.pace / 30) y = w.floorHeight(b.x + s * d, b.z + k * d, y);
        expect(Math.abs(y - start), `${mall} ${start.toFixed(1)} → ${y.toFixed(1)}`).toBeGreaterThan(high - 1);
        tops.push(y);
      }
      // One goes up, the other down
      expect(Math.abs(tops[0] - tops[1])).toBeGreaterThan(3);
      // A car gets from the street to the ramp, and from the foot of it to every free place
      const way = (a: { x: number; z: number; yaw: number }, far: number) => [1.5, far / 2, far].every((d) => !w.resolveCircleCollision(a.x + Math.sin(a.yaw) * d, a.z + Math.cos(a.yaw) * d, 0.95).hit);
      expect(way(c.gate, 6), 'ramp').toBe(true);
      expect(way(c.foot, 12), 'foot').toBe(true);
      expect(w.cellarAt(c.foot.x + 5, c.foot.z)).toBe(c);
      expect(w.cellarAt(c.gate.x, c.gate.z)).toBeNull();
      expect(c.stalls.length).toBeGreaterThan(20);
      expect(c.stalls.filter((s) => w.resolveCircleCollision(s.x, s.z, 0.9).hit)).toEqual([]);
      const street = w.index.nearestRoad(c.gate.x, c.gate.z, 90, (r) => r.drivable);
      expect(street).toBeTruthy();
    }, 60000);
  });
}
