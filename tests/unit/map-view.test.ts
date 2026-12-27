import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { GajaryMapData } from '../../src/types';
import { MapView } from '../../src/ui/MapView';
import { Addresses } from '../../src/world/Addresses';
import { plateOf } from '../../src/world/Footprint';

const map = JSON.parse(readFileSync('public/data/gajary-map.json', 'utf8')) as GajaryMapData;

describe('big map', () => {
  it('keeps what lies under the finger while zooming, and stays inside the village', () => {
    const v = new MapView(map.meta.bounds), at = v.world(500, 260);
    v.zoomBy(3, 500, 260);
    expect(v.world(500, 260).x).toBeCloseTo(at.x, 3);
    expect(v.world(500, 260).z).toBeCloseTo(at.z, 3);
    expect(v.px(at.x)).toBeCloseTo(500, 3);
    v.pan(1e6, 1e6);
    expect(v.world(0, 0).x).toBeGreaterThan(map.meta.bounds.minX - 30);
    v.zoomBy(1e-6);
    expect(v.zoom).toBe(1);
    v.zoomBy(1e6);
    expect(v.scale).toBeCloseTo(9, 3);
  });
});

describe('addresses', () => {
  const a = new Addresses(map);

  it('gives every numbered house its number in the register too', () => {
    expect(a.list.length).toBeGreaterThan(1200);
    expect(a.list.filter((h) => !h.reg)).toHaveLength(0);
    const at = (id: number) => map.buildings.find((b) => b.id === id)!;
    expect(plateOf(at(69871118))).toBe('54/383');
    expect(plateOf(at(69871708))).toBe('799');
  });

  it('finds a house without accents, by its street or by the register', () => {
    expect(a.find('mladeznicka 30')[0]).toMatchObject({ street: 'Mládežnícka', num: '30' });
    expect(a.find('1. maja 5')[0]).toMatchObject({ street: '1. mája', num: '5' });
    expect(a.find('383')[0]).toMatchObject({ street: 'Záhorácka', num: '54' });
    expect(a.find('Štúrova').every((h) => h.street === 'Štúrova')).toBe(true);
    expect(a.find('neznáma 3')).toHaveLength(0);
    const house = a.find('mladeznicka 30')[0];
    expect(a.near(house.x + 3, house.z, 'Mládežnícka')).toBe(house);
  });
});
