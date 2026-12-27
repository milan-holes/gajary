import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { addBuilding, wallSide, type BuildingBuckets } from '../../src/world/Footprint';
import { ENTERABLE_IDS } from '../../src/world/Interiors';
import { HERO_BUILDING_IDS, OWN_FRONT_IDS, ownFrontOf } from '../../src/world/HeroLandmarks';
import type { BuildingData } from '../../src/types';
import { map, village } from './map';

/** Puts one building up without drawing it and counts the walls with windows and the glass set into plain walls. */
function windowsOf(b: BuildingData, occupied: (x: number, z: number) => boolean, front: { x: number; z: number } | null): { walls: number; panes: number } {
  const seen = { walls: 0, panes: 0 };
  const bucket = (hit: (colour?: THREE.Color) => void) => ({ quad: (...a: unknown[]) => hit(a[7] as THREE.Color), box: () => {}, tri: () => {} });
  const none = bucket(() => {}), walls = bucket(() => seen.walls++);
  const out = {
    walls: new Proxy({}, { get: () => walls }), plain: none, roof: none, flatRoof: none, addresses: none, addressUV: new Map(),
    dark: bucket((c) => { if (c && c.b > c.r && c.getHex() < 0x808080) seen.panes++; }),
  } as unknown as BuildingBuckets;
  addBuilding(b, front, out, occupied, OWN_FRONT_IDS.has(b.id), false, OWN_FRONT_IDS.has(b.id) ? ownFrontOf(map, b) : null);
  return seen;
}

describe('windows', () => {
  it('are in every building people live, shop or work in', async () => {
    const { world } = await village();
    const drawnElsewhere = (b: BuildingData): boolean => b.blank === 'all' || HERO_BUILDING_IDS.has(b.id) || b.id === 69871598 || ENTERABLE_IDS.has(b.id);
    const without = map.buildings.filter((b) => !['shed', 'industrial', 'bastion', 'church'].includes(b.kind) && !drawnElsewhere(b)).filter((b) => {
      const other = (x: number, z: number): boolean => { const o = world.index.buildingAt(x, z); return o !== null && o.id !== b.id; };
      // A few outlines are the middle of a longer house, walled in on every side
      const free = b.pts.some(([x1, z1], i) => {
        const [x2, z2] = b.pts[(i + 1) % b.pts.length], l = Math.hypot(x2 - x1, z2 - z1), [ox, oz] = [((z2 - z1) / l) * 0.45, ((x2 - x1) / l) * 0.45], [mx, mz] = [(x1 + x2) / 2, (z1 + z2) / 2];
        return l > 2.6 && !other(mx + ox, mz - oz) && !other(mx - ox, mz + oz);
      });
      return free && windowsOf(b, other, world.index.nearestRoad(b.cx, b.cz, 60, (r) => r.name !== '')).walls === 0;
    });
    expect(without.map((b) => `${b.id} ${b.street} ${b.num} ${b.area} m² ${b.h} m`)).toEqual([]);
  }, 60_000);

  it('stay out of the walls the street pictures show blind', () => {
    // Mládežnícka 23, Gagarinova 38 and Štefánikova 12 stand on the boundary to the next house
    for (const [street, num] of [['Mládežnícka', '23'], ['Gagarinova', '38'], ['Štefánikova', '12']]) {
      const b = map.buildings.find((q) => q.street === street && q.num === num)!;
      expect(b.pts.some((_, i) => wallSide(b, i) === 'cold'), `${street} ${num}`).toBe(true);
    }
  });
});
