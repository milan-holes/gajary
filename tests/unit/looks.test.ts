import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { addBuilding, floorPlan, MeshBucket, wallBuckets } from '../../src/world/Footprint';
import { ACCENT_STEP, ACCENTS } from '../../src/textures';
import * as THREE from 'three';
import type { BuildingData, GajaryMapData } from '../../src/types';

const map = (id: string) => JSON.parse(readFileSync(`public/data/${id}-map.json`, 'utf8')) as GajaryMapData;
const block = (more: Partial<BuildingData>): BuildingData => ({ id: 5, name: '', street: '', num: '', wall: '#dddddd', roof: 'flat', roofColor: '#777777', kind: 'apartments', h: 24, cx: 15, cz: 6, area: 360, pts: [[0, 0], [30, 0], [30, 12], [0, 12]], ...more });
const used = (b: BuildingData): string[] => {
  const walls = wallBuckets(), rest = { plain: new MeshBucket(), roof: new MeshBucket(), flatRoof: new MeshBucket(), dark: new MeshBucket(), addresses: new MeshBucket() };
  addBuilding(b, { x: 15, z: -8 }, { walls, ...rest, addressUV: new Map() });
  return Object.entries(walls).filter(([, w]) => w.count > 0).map(([k]) => k).sort();
};

describe('walls of towns', () => {
  it('a prefabricated block has loggias along its length and only windows at its ends', () => {
    expect(used(block({}))).toEqual(['loggia', 'wideWhite']);
  });
  it('a low block and a town house with tall floors have none', () => {
    expect(used(block({ h: 11.6 }))).toEqual(['wideWhite']);
    expect(used(block({ h: 20, storeys: 5 }))).toEqual(['doubleWhite']);
  });
  it('what was seen on a building wins', () => {
    for (const facade of ['glass', 'grid', 'bands'] as const) expect(used(block({ kind: 'commercial', facade }))).toEqual([facade]);
  });
});

describe('looks worked out by scripts/place_looks.py', () => {
  const towns = { 'stare-mesto': map('stare-mesto'), petrzalka: map('petrzalka') };
  it('towers of offices are of glass, and none of the walls is as loud as the word for its colour', () => {
    for (const m of Object.values(towns)) {
      const offices = m.buildings.filter((b) => (b.kind === 'commercial' || b.kind === 'municipal') && b.h >= 45 && b.name !== 'UFO' && b.name !== 'Slovenský rozhlas');
      expect(offices.length).toBeGreaterThan(10);
      for (const b of offices) expect(b.facade, String(b.id)).toBeDefined();
      expect(m.buildings.filter((b) => ['#008000', '#808000', '#000080'].includes(b.wall))).toEqual([]);
    }
  });
  it('floors are as high as floors are', () => {
    for (const m of Object.values(towns)) for (const b of m.buildings) {
      if (!b.storeys) continue;
      const { tile } = floorPlan(b);
      expect(tile, `${b.id}: ${b.h} m, ${b.storeys} floors`).toBeGreaterThan(b.storeys > 1 ? 2.35 : 2);
      expect(tile, `${b.id}: ${b.h} m, ${b.storeys} floors`).toBeLessThan(6.5);
    }
  });
  it('the hall of the main station is low, and the inn by the bridge has one floor', () => {
    const find = (m: GajaryMapData, id: number) => m.buildings.find((b) => b.id === id)!;
    expect(find(towns['stare-mesto'], 78147458)).toMatchObject({ h: 9, storeys: 2, facade: 'bands' });
    expect(find(towns.petrzalka, 27280677)).toMatchObject({ storeys: 1, roof: 'hip' });
  });
});

describe('blocks of Bratislava', () => {
  const buckets = (b: BuildingData, beside = 0) => {
    const walls = wallBuckets(), out = { walls, plain: new MeshBucket(), roof: new MeshBucket(), flatRoof: new MeshBucket(), dark: new MeshBucket(), addresses: new MeshBucket(), addressUV: new Map() };
    addBuilding(b, { x: 15, z: -8 }, out, (x) => beside > 0 && x > 30, false, false, undefined, undefined, undefined, undefined, (x) => (x > 30 ? beside : 0));
    return walls;
  };
  it('the narrow ends of a slab are blank where that is known', () => {
    expect(used(block({ ends: 0 }))).toEqual(['loggia']);
  });
  it('a tower has windows over its lower neighbour, and none behind one as tall', () => {
    const count = (beside: number) => buckets(block({}), beside).wideWhite.count;
    expect(count(0)).toBeGreaterThan(count(8));
    expect(count(8)).toBeGreaterThan(count(24));
  });
  it('the colour of the balconies is written in the texture coordinate of the loggias alone', () => {
    const b = block({ accent: 3 }), walls = buckets(b);
    const steps = (k: 'loggia' | 'wideWhite') => new Set(Array.from(walls[k].build(new THREE.MeshBasicMaterial({ map: new THREE.Texture() }))!.geometry.attributes.uv.array as ArrayLike<number>).filter((_, i) => i % 2 === 0).map((u) => Math.floor(u / ACCENT_STEP)));
    expect([...steps('loggia')]).toEqual([3]);
    expect([...steps('wideWhite')]).toEqual([0]);
  });
  it('Ružinov and Nové Mesto: one colour for the parts of a block, blank ends on slabs, and the colours known to the game', () => {
    for (const m of [map('ruzinov'), map('nove-mesto')]) {
      const flats = m.buildings.filter((b) => b.kind === 'apartments'), coloured = flats.filter((b) => b.accent);
      expect(coloured.length).toBeGreaterThan(200);
      expect(m.buildings.filter((b) => b.ends !== undefined).length).toBeGreaterThan(150);
      for (const b of coloured) expect(ACCENTS[b.accent!]).toBeDefined();
    }
  });
  it('the department store never finished is a bare frame', () => {
    expect(map('ruzinov').buildings.find((b) => b.id === 60896935)).toMatchObject({ facade: 'frame' });
    expect(used(block({ kind: 'commercial', facade: 'frame' }))).toEqual(['frame']);
  });
});

describe('heights the survey took from a chimney or an aerial', () => {
  const at = (id: string, n: number) => map(id).buildings.find((b) => b.id === n)!;
  it('houses seen with two floors have two, and no more wall than that', () => {
    for (const [id, n] of [['kostoliste', 315374331], ['kostoliste', 152781029], ['jakubov', 71729157], ['gajary', 69872249], ['raca', 481209953]] as const) {
      const b = at(id, n);
      expect(b.h, `${id} ${n}`).toBeLessThan(7.5);
      expect(floorPlan(b).storeys, `${id} ${n}`).toBe(2);
    }
  });
  it('no small house of the villages stands over 8.2 m alone under a flat roof', () => {
    for (const id of ['kostoliste', 'jakubov', 'marianka']) {
      const B = map(id).buildings, wrong = B.filter((b) => b.heightSource === 'lidar' && b.roof === 'flat' && !b.name && (b.kind === 'house' || b.kind === 'apartments') && b.h > 8.2 && b.area >= 60 && b.area < 230
        && !B.some((o) => o !== b && o.area > 60 && o.h > b.h - 2.5 && o.pts.some((p) => b.pts.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 14))));
      expect(wrong.map((b) => b.id)).toEqual([]);
    }
  });
  it('Pivovar 56 is a low house under a wide gable, and no wall in Karlova Ves is 98 m high', () => {
    expect(at('gajary', 69872334)).toMatchObject({ roof: 'gable', h: 3.2, storeys: 1 });
    expect(Math.max(...map('karlova-ves').buildings.map((b) => b.h))).toBeLessThan(75);
  });
  it('the fences of Gajary checked in Street View are still there', () => {
    expect(map('gajary').plotFences.filter((f) => f.front && f.kind).length).toBeGreaterThanOrEqual(24);
  });
  it('Stupava and Marianka: houses, blocks and the museum are as Street View showed them', () => {
    expect(at('stupava', 147542091)).toMatchObject({ h: 7, storeys: 2 });
    expect(at('stupava', 147539692)).toMatchObject({ h: 23.2, storeys: 8, accent: 1 });
    expect(at('stupava', 147539692).ends).toBeDefined();
    expect(at('stupava', 147542228)).toMatchObject({ storeys: 3, roof: 'hip' });
    expect(at('stupava', 147543319)).toMatchObject({ name: 'Múzeum Ferdiša Kostku', h: 4.2, storeys: 1, dormer: 1 });
    expect(at('stupava', 147538545).name).toBe('');
    expect(at('marianka', 135758746)).toMatchObject({ storeys: 2, roof: 'gable' });
    expect(at('marianka', 62086376)).toMatchObject({ storeys: 2, roof: 'hip' });
  });
});
