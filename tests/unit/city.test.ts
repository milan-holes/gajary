import { planRoadBlocks, SETBACK } from '../../src/world/RoadBlocks';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Trains } from '../../src/entities/Trains';
import { distance, pack, unpack, type Trip } from '../../src/gameplay/Travel';
import { TOWNS, type TownId } from '../../src/towns';
import type { BuildingData, TerrainData } from '../../src/types';
import { groups } from '../../src/ui/Cities';
import { Land, cutUp } from '../../src/world/Land';
import { boxOf, Skyline } from '../../src/world/Skyline';
import { place } from './map';

const nothing = () => undefined;
/** Sixty by sixty metres of hills. */
const hills = (): TerrainData => {
  const nx = 7, nz = 7, h = Array.from({ length: nx * nz }, (_, i) => Math.round((Math.sin(i * 1.7) + 1.2) * 900));
  return { x0: 100, z0: 200, step: 10, nx, nz, low: 130, h };
};

describe('hills', () => {
  it('between its points the land is made of two flat triangles to a square, and has no steps', () => {
    const d = hills(), land = new Land(d);
    for (let j = 0; j < d.nz - 1; j++) for (let i = 0; i < d.nx - 1; i++) expect(land.at(100 + i * 10, 200 + j * 10)).toBeCloseTo(d.h[j * d.nx + i] / 100, 1);
    // The middle of the edge from north-east to south-west lies between its two ends
    expect(land.at(105, 205)).toBeCloseTo((d.h[1] + d.h[d.nx]) / 200, 3);
    for (let x = 100; x < 159; x += 0.37) expect(Math.abs(land.at(x + 0.01, 231.3) - land.at(x, 231.3))).toBeLessThan(0.05);
  });

  it('a street is cut where the land bends, so that it lies on the ground everywhere', () => {
    const d = hills(), land = new Land(d), flat = new THREE.BufferGeometry();
    flat.setAttribute('position', new THREE.Float32BufferAttribute([103, 0.1, 204, 103, 0.1, 208, 156, 0.1, 251, 156, 0.1, 251, 153, 0.1, 255, 103, 0.1, 208], 3));
    const p = cutUp(flat, new THREE.Matrix4(), d).attributes.position, area = (g: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => { let a = 0; for (let t = 0; t < g.count; t += 3) a += Math.abs((g.getX(t + 1) - g.getX(t)) * (g.getZ(t + 2) - g.getZ(t)) - (g.getX(t + 2) - g.getX(t)) * (g.getZ(t + 1) - g.getZ(t))) / 2; return a; };
    expect(p.count).toBeGreaterThan(30);
    expect(area(p)).toBeCloseTo(area(flat.attributes.position), 1);
    for (let t = 0; t < p.count; t += 3) {
      const [x, z, y] = [0, 1, 2].reduce(([a, b, c], k) => [a + p.getX(t + k) / 3, b + p.getZ(t + k) / 3, c + land.at(p.getX(t + k), p.getZ(t + k)) / 3], [0, 0, 0]);
      expect(y).toBeCloseTo(land.at(x, z), 2);
    }
  });

  it('builders level the ground, and a bridge stays as high as its bank', () => {
    const d = hills();
    d.h.fill(1000);
    d.h[3 * d.nx + 3] = 200;
    expect(new Land(d).at(130, 230)).toBeCloseTo(2, 1);
    expect(new Land(d, [{ x: 130, z: 230, r: 5, y: 7 }]).at(133, 228)).toBeCloseTo(7, 1);
    // The bed of a water is no building ground
    expect(new Land(d, [{ x: 130, z: 230, r: 5, y: 7 }], [], [2]).at(130, 230)).toBeCloseTo(2, 1);
    expect(new Land(d, [], [{ pts: [[101, 230], [159, 230]], half: 4 }]).at(130, 230)).toBeCloseTo(10, 1);
  });

  it('the eye is lifted with the ground it stands on', () => {
    const d = hills(), land = new Land(d), camera = new THREE.PerspectiveCamera();
    camera.position.set(125, 1.7, 225);
    camera.lookAt(125, 1.7, 215);
    land.raise(camera, 5);
    expect(camera.matrixWorld.elements[13]).toBeCloseTo(1.7 + land.at(125, 225), 2);
    const seen = new THREE.Vector3(125, 1.7 + land.at(125, 220), 220).applyMatrix4(camera.matrixWorldInverse);
    expect(seen.y).toBeCloseTo(0, 2);
  });
});

describe('the far side of a city', () => {
  const house = { id: 7, cx: 20, cz: 10, area: 200, h: 12, wall: '#ffffff', pts: [[10, 5], [30, 5], [30, 15], [10, 15]] } as unknown as BuildingData;

  it('a box stands for a house, as large and in the same place', () => {
    expect(boxOf(house)).toMatchObject({ x: expect.closeTo(20, 5) as number, z: expect.closeTo(10, 5) as number, w: expect.closeTo(20, 5) as number, d: expect.closeTo(10, 5) as number });
  });

  it('it goes as soon as the house itself is built, and comes back with it', () => {
    const line = new Skyline([house], [[500, 500, 0, 10, 10, 30, 4]]), m = new THREE.Matrix4(), wide = (i: number) => { line.mesh.getMatrixAt(i, m); return m.getMaxScaleOnAxis(); };
    expect(line.mesh.count).toBe(2);
    expect(wide(0)).toBeCloseTo(20, 3);
    line.update(() => true);
    expect(wide(0)).toBe(0);
    expect(wide(1)).toBeGreaterThan(9);
    line.update(() => false);
    expect(wide(0)).toBeCloseTo(20, 3);
  });
});

describe('old town', () => {
  it('one walks through St Michael’s Gate', async () => {
    const w = await place('stare-mesto');
    for (let t = -5; t <= 5; t += 0.25) expect(w.resolveCircleCollision(13490.49 + Math.sin(-0.33) * t, 35795.44 + Math.cos(-0.33) * t, 0.3, 0).hit, `${t}`).toBe(false);
  }, 60000);
});

describe('from city to city', () => {
  it('the list has every place once, and the boroughs of Bratislava together', () => {
    const all = groups();
    expect(all.flatMap((g) => g.towns.map((t) => t.id)).sort()).toEqual(Object.keys(TOWNS).sort());
    expect(all.find((g) => g.city === 'Bratislava')!.towns.map((t) => t.id)).toEqual(['zahorska-bystrica', 'lamac', 'devinska-nova-ves', 'devin', 'karlova-ves', 'koliba', 'nove-mesto', 'ruzinov', 'trnavka', 'raca', 'vajnory', 'vrakuna', 'podunajske-biskupice', 'stare-mesto', 'petrzalka', 'jarovce', 'rusovce', 'cunovo']);
    for (const t of Object.values(TOWNS)) for (const o of Object.values(TOWNS)) if (t !== o) expect(distance(t.id, o.id), `${t.id} → ${o.id}`).toBeGreaterThan(0);
  });

  it('whoever crosses a river with two bridges comes out on the same one', () => {
    const kept = new Map<string, string>(), store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
    const trip: Trip = { from: 'petrzalka', to: 'stare-mesto', way: 'road', hour: 10, hp: 100, wanted: 0, gate: { x: 15073, z: 36573 } };
    pack(trip, store);
    expect(unpack('stare-mesto', store)).toEqual(trip);
  });

  it('trains link Malacky and the main station, in both directions, Lamač with both, and the two halves of Nové Mesto with the main station, and Petržalka with Rusovce', async () => {
    for (const [id, other, km] of [['malacky', 'stare-mesto', 35], ['stare-mesto', 'malacky', 35], ['lamac', 'malacky', 28], ['koliba', 'raca', 5], ['raca', 'stare-mesto', 10], ['devinska-nova-ves', 'malacky', 23], ['devinska-nova-ves', 'stare-mesto', 13], ['lamac', 'stare-mesto', 8], ['stare-mesto', 'koliba', 5], ['koliba', 'stare-mesto', 5], ['nove-mesto', 'stare-mesto', 7], ['nove-mesto', 'vrakuna', 6], ['vrakuna', 'stare-mesto', 13], ['vrakuna', 'podunajske-biskupice', 2], ['podunajske-biskupice', 'stare-mesto', 15], ['petrzalka', 'rusovce', 10], ['rusovce', 'petrzalka', 10]] as [TownId, TownId, number][]) {
      const w = await place(id), away: string[] = [], t = new Trains(w, { hit: nothing, horn: nothing, clack: nothing, chime: nothing, edge: nothing, away: (to, km) => away.push(`${to} ${km}`) });
      expect(t.tracks).toHaveLength(2);
      for (const k of t.tracks) {
        expect(k.length, `${id} → ${k.to}`).toBeGreaterThan(1200);
        // No jump along the rails, and no turning back
        for (let i = 2; i < k.pts.length; i++) {
          const [a, b, c] = [k.pts[i - 2], k.pts[i - 1], k.pts[i]], turn = Math.atan2(b[0] - a[0], b[1] - a[1]) - Math.atan2(c[0] - b[0], c[1] - b[1]);
          expect(Math.cos(turn), `${id} → ${k.to} at ${b.join(',')}`).toBeGreaterThan(0.6);
        }
      }
      // Whoever boarded at the stop between the two comes in on the same line
      if (id === 'malacky' || other === 'malacky' && id !== 'lamac') expect(new Trains(w, { hit: nothing, horn: nothing, clack: nothing, chime: nothing, edge: nothing, away: nothing }).arrive('lamac')).toBe(true);
      expect(t.arrive(other)).toBe(true);
      const far = { x: 0, y: 0, z: 0 }, wait = (until: () => boolean) => { let n = 0; while (!until() && n++ < 6000) t.update(0.1, far, false); return n < 6000; };
      expect(wait(() => t.on!.wait > 0)).toBe(true);
      const out = t.leave()!;
      expect(out, id).not.toBeNull();
      expect(w.onDeck(out.x, out.z), `platform in ${id}`).toBe(true);
      // And back with the next one on the other track
      expect(wait(() => t.list.some((q) => q.wait > 0 && t.tracks[q.track].town === other))).toBe(true);
      const train = t.list.find((q) => q.wait > 0 && t.tracks[q.track].town === other)!, car = train.cars[1], door = [2.3, -2.3, 3, -3].map((s) => ({ x: car.x + Math.cos(car.yaw) * s, z: car.z - Math.sin(car.yaw) * s })).find((p) => w.onDeck(p.x, p.z))!;
      expect(door, id).toBeDefined();
      expect(t.enter(door.x, door.z)).not.toBeNull();
      expect(wait(() => away.length > 0)).toBe(true);
      expect(away[0]).toBe(`${other} ${km}`);
    }
  }, 120000);
});

describe('the single track to Dunajská Streda', () => {
  it('never has two trains on it at a time', async () => {
    const host = { hit: nothing, horn: nothing, clack: nothing, chime: nothing, edge: nothing, away: nothing }, t = new Trains(await place('vrakuna'), host), far = { x: 0, y: 0, z: 0 }, ways = new Set<number>();
    expect(t.single).toBe(true);
    for (let i = 0; i < 9000; i++) {
      t.update(0.1, far, false);
      expect(t.list.length).toBeLessThan(2);
      t.list.forEach((q) => ways.add(q.track));
    }
    expect([...ways].sort()).toEqual([0, 1]);
    expect(new Trains(await place('nove-mesto'), host).single).toBe(false);
  }, 60000);
});

describe('the dam of Čunovo', () => {
  it('holds the Danube back: the reservoir lies metres above the arms below, each level, and the wild water runs down between them', async () => {
    const w = await place('cunovo'), top = (x: number, z: number) => w.land!.at(x, z) + w.mapData.terrain!.low;
    // Published: reservoir 131.1 m, at least 5.1 m above the Mošon arm
    for (const [x, z] of [[22650, 48080], [22560, 48000], [22400, 48100]]) expect(top(x, z), `reservoir at ${x},${z}`).toBeCloseTo(131.1, 1);
    for (const [x, z] of [[22400, 48800], [22340, 48740]]) expect(top(x, z), `below the dam at ${x},${z}`).toBeLessThan(126.01);
    for (const [x, z] of [[22650, 48080], [22400, 48800]]) expect(w.lakes.depth(x, z)).toBeGreaterThan(1);
    const wild = w.lakes.waters.find((q) => q.name === 'Areál vodných športov')!;
    expect(w.lakes.level(wild)).toBe(false);
    expect(w.lakes.still(wild)).toBe(false);
    const run = wild.pts.map(([x, z]) => top(x, z));
    expect(Math.max(...run) - Math.min(...run)).toBeGreaterThan(3);
  }, 60000);
});

describe('towers and what stands at their feet', () => {
  const LOW: [TownId, string, number, number][] = [
    // The deck of the exhibition grounds beside its tower, malls and terraces under blocks: each used to be as high as the tower it touches
    ['petrzalka', 'deck of Incheba', 9000003221527, 6],
  ];
  const TALL: [TownId, string, number, number, number][] = [
    // Published heights in metres, with what the survey from the air and the count of floors may be off
    ['stare-mesto', 'Eurovea Tower', 14996, 36386, 168], ['stare-mesto', 'Nivy Tower', 15204, 35677, 125], ['stare-mesto', 'Old Town Hall', 13620, 35960, 38.7], ['petrzalka', 'Aupark Tower', 13402, 37016, 96],
    ['koliba', 'television tower', 12603, 31626, 194], ['koliba', 'Manhattan', 14972, 33294, 86], ['koliba', 'Hviezda', 15120, 33249, 82], ['nove-mesto', 'Tri veže', 15956, 33825, 74],
  ];

  it.each(LOW)('%s: %s is low', async (id, _, b, h) => {
    expect((await place(id)).mapData.buildings.find((q) => q.id === b)!.h).toBeLessThan(h);
  }, 60000);

  it.each(TALL)('%s: %s is as high as published', async (id, _, x, z, h) => {
    const near = (await place(id)).mapData.buildings.filter((b) => Math.hypot(b.cx - x, b.cz - z) < 45).map((b) => b.h);
    expect(Math.min(...near.map((v) => Math.abs(v - h)))).toBeLessThan(h * 0.06);
  }, 60000);

  it('nothing as broad as a shopping centre is as high as a tower', async () => {
    for (const id of ['stare-mesto', 'petrzalka', 'karlova-ves', 'koliba', 'nove-mesto', 'lamac', 'ruzinov', 'trnavka', 'raca', 'vajnory', 'vrakuna', 'podunajske-biskupice', 'devin', 'devinska-nova-ves', 'jarovce', 'rusovce', 'cunovo'] as TownId[]) {
      const wrong = (await place(id)).mapData.buildings.filter((b) => b.area > 5000 && b.h > 45 && !(b.id in TOWNS[id].landmarks));
      expect(wrong.map((b) => b.id), id).toEqual([]);
    }
  }, 120000);
});

it('the end of a street keeps its distance from the edge, also where the map has the street in pieces', () => {
  const road = (pts: [number, number][]) => ({ id: 1, name: 'Dlhá', type: 'tertiary', drivable: true, width: 7, pts });
  const meta = { bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 } };
  const [end] = planRoadBlocks({ roads: [road([[0, -140], [0, -99.5]]), road([[0, -99.5], [1, -40]]), road([[0, -99.5], [60, -99]])], meta } as unknown as Parameters<typeof planRoadBlocks>[0]);
  expect(end.z).toBeCloseTo(-100 + SETBACK, 0);
});
