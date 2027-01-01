import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { addBuilding, floorPlan, MeshBucket, wallBuckets } from '../../src/world/Footprint';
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
