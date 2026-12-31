import { describe, expect, it } from 'vitest';
import { Buses } from '../../src/entities/BusLine';
import { Trains } from '../../src/entities/Trains';
import { VehicleSystem } from '../../src/entities/VehicleSystem';
import { distance, pack, townAt, unpack, type Trip } from '../../src/gameplay/Travel';
import { createTextureBundle } from '../../src/textures';
import { TOWNS, type TownId } from '../../src/towns';
import { place, village } from './map';

const nothing = () => undefined;

describe('places of the game', () => {
  it('every road that leads on leads back', () => {
    for (const t of Object.values(TOWNS)) for (const l of t.links) {
      const back = TOWNS[l.to].links.find((q) => q.to === t.id);
      expect(back, `${l.to} → ${t.id}`).toBeDefined();
      expect(back!.km).toBe(l.km);
    }
    expect(distance('gajary', 'malacky')).toBeGreaterThan(5);
    expect(distance('gajary', 'gajary')).toBe(0);
  });

  it('a point says which place it is in', () => {
    for (const t of Object.values(TOWNS)) for (const p of [...t.spawns, ...t.travel]) expect(townAt(p.x, p.z), `${t.id} ${p.id}`).toBe(t.id);
  });

  it('what the player takes along arrives once, and only there', () => {
    const kept = new Map<string, string>(), store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
    const trip: Trip = { from: 'gajary', to: 'kostoliste', way: 'road', hour: 9.5, hp: 70, wanted: 2, car: { kind: 'octavia', colour: 0xff0000, plate: 'MA-1', hp: 90, speed: 10 } };
    pack(trip, store);
    expect(unpack('kostoliste', store)).toEqual(trip);
    expect(unpack('kostoliste', store)).toBeNull();
    pack(trip, store);
    expect(unpack('malacky', store)).toBeNull();
    store.setItem('gta-gajary-trip', '{broken');
    expect(unpack('kostoliste', store)).toBeNull();
  });

  it('bus 260 leaves Gajary where the road to Kostolište leaves the map', async () => {
    const { world } = await village();
    expect(world.exits.map((e) => e.link.to)).toEqual(['kostoliste']);
    const { lines: [line] } = new Buses(world, new VehicleSystem(world, createTextureBundle()));
    expect(line.enter('kostoliste')).not.toBeNull();
    expect(line.enter('malacky')).toBeNull();
  }, 60000);
});

describe.each(['kostoliste', 'jakubov', 'malacky'] as TownId[])('%s', (id) => {
  const town = TOWNS[id], built = place(id);

  it('is the map its description belongs to', async () => {
    const { bounds: b } = (await built).mapData.meta;
    expect((await built).town).toBe(town);
    expect([b.minX, b.minZ, b.maxX, b.maxZ]).toEqual(town.area);
  }, 60000);

  it('one arrives, wakes up and meets people on free ground', async () => {
    const w = await built, inside = [...town.spawns, ...town.travel, ...town.hubs, town.clinic, ...town.zones].filter((p) => w.resolveCircleCollision(p.x, p.z, 0.45).hit);
    expect(inside).toEqual([]);
  }, 60000);

  it('every road to a neighbour is open, all the others end at the police', async () => {
    const w = await built;
    expect(w.exits.map((e) => e.link.to).sort()).toEqual(town.links.map((l) => l.to).sort());
    for (const e of w.exits) {
      const at = (d: number) => [e.x + Math.sin(e.yaw) * d, e.z + Math.cos(e.yaw) * d] as const;
      for (let d = 20; d > -11; d -= 0.5) expect(w.resolveCircleCollision(...at(d), 1).hit, `${e.link.to} at ${d}`).toBe(false);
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
    for (let i = 0; i < 6000 && edges < 1; i++) line.update(0.1, me, v, { arrive: (_, s) => seen.add(`${s.name} ${s.out}`), edge: () => edges++, horn: nothing });
    expect(edges).toBe(1);
    expect(seen.size).toBeGreaterThanOrEqual(line.stops.filter((s) => s.out === line.stops[0].out).length);
  }, 60000);
});

describe('railway of Malacky', () => {
  const built = place('malacky');

  it('trains stop beside a platform, take the player along and bring them back', async () => {
    const w = await built, edges: string[] = [], hits: object[] = [];
    const t = new Trains(w, { hit: (f) => hits.push(f), horn: nothing, clack: nothing, chime: nothing, edge: (to) => edges.push(to) });
    const far = { x: 0, y: 0, z: 0 }, wait = (until: () => boolean) => { let n = 0; while (!until() && n++ < 6000) t.update(0.1, far, false); return n < 6000; };
    expect(wait(() => t.list.some((q) => q.wait > 0))).toBe(true);
    const train = t.list.find((q) => q.wait > 0)!, car = train.cars[1], door = [1, -1].map((s) => ({ x: car.x + Math.cos(car.yaw) * 2.3 * s, z: car.z - Math.sin(car.yaw) * 2.3 * s })).find((p) => w.onDeck(p.x, p.z))!;
    expect(door).toBeDefined();
    expect(t.prompt(door.x, door.z)?.use).toBe('train');
    expect(t.keepOff(car.x + 0.5, car.z, 0.36)).not.toBeNull();
    const to = t.enter(door.x, door.z);
    expect(wait(() => edges.length > 0)).toBe(true);
    expect(edges).toEqual([to]);
    expect(wait(() => t.on!.wait > 0)).toBe(true);
    const out = t.leave()!;
    expect(w.onDeck(out.x, out.z)).toBe(true);
    // Whoever stands on the track is hit, whoever stands on the platform is not
    const me = { ...door, y: 0.4 };
    for (let i = 0; i < 3000; i++) t.update(0.1, me, true);
    expect(hits).toHaveLength(0);
    const [track] = t.tracks, k = track.pts.findIndex((p) => p[1] > 2600), on = { x: track.pts[k][0], y: 0, z: track.pts[k][1] };
    for (let i = 0; i < 3000 && !hits.length; i++) t.update(0.1, on, true);
    expect(hits.length).toBeGreaterThan(0);
  }, 60000);

  it('the main road crosses the tracks on a bridge high enough for a train', async () => {
    const w = await built;
    expect(w.groundUnder(7351, 3200)).toBeGreaterThan(6);
    expect(w.groundUnder(7090, 3197)).toBeLessThan(0.3);
    // Nothing jumps along the carriageway
    const pts = w.mapData.roads.find((r) => r.id === 727695423)!.pts;
    let last = 0;
    pts.forEach((p, i) => { if (i) for (let k = 0; k <= 20; k++) {
      const q = pts[i - 1], d = Math.hypot(p[0] - q[0], p[1] - q[1]) / 20, y = w.groundUnder(q[0] + ((p[0] - q[0]) * k) / 20, q[1] + ((p[1] - q[1]) * k) / 20);
      expect(Math.abs(y - last), `${i} ${k} ${y} ${last}`).toBeLessThan(d * 0.13 + 0.04);
      last = y;
    } });
  }, 60000);
});
