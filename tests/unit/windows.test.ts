import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { addBuilding, closestOnSegment, wallSide, type BuildingBuckets, type HouseFront } from '../../src/world/Footprint';
import { ENTERABLE_IDS } from '../../src/world/Interiors';
import { HERO_BUILDING_IDS, OWN_FRONT_IDS, ownFrontOf } from '../../src/world/HeroLandmarks';
import type { BuildingData } from '../../src/types';
import { map, village } from './map';

/** Puts one building up without drawing it and counts the walls with windows and the glass set into plain walls. */
function windowsOf(b: BuildingData, occupied: (x: number, z: number) => boolean, front: { x: number; z: number } | null): { walls: number; panes: number; doors: number; fronts: HouseFront[] } {
  const seen = { walls: 0, panes: 0, doors: 0, fronts: [] as HouseFront[] };
  // Every front door has its step or steps
  const step = (...a: unknown[]) => { if ((a[8] as THREE.Color).getHex() === 0xaaa59b) seen.doors++; };
  const bucket = (hit: (colour?: THREE.Color) => void) => ({ quad: (...a: unknown[]) => hit(a[7] as THREE.Color), box: step, tri: () => {} });
  const none = bucket(() => {}), walls = bucket(() => seen.walls++);
  const out = {
    walls: new Proxy({}, { get: () => walls }), plain: none, roof: none, flatRoof: none, addresses: none, addressUV: new Map(), fronts: seen.fronts,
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

describe('ways in', () => {
  const ways = map.buildings.flatMap((b) => (b.ways ?? []).map(([side, at, width, kind]) => {
    const p = b.pts[side], q = b.pts[(side + 1) % b.pts.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return { b, side, at, width, kind, len, ahead: ((s: number) => [((q[1] - p[1]) / len) * s, (-(q[0] - p[0]) / len) * s])(b.pts.reduce((a, c, i) => { const d = b.pts[(i + 1) % b.pts.length]; return a + c[0] * d[1] - d[0] * c[1]; }, 0) > 0 ? 1 : -1), x: p[0] + ((q[0] - p[0]) * at) / len, z: p[1] + ((q[1] - p[1]) * at) / len };
  }));

  it('garages and gates through houses fit into a wall that looks on a street', () => {
    expect(ways.filter((w) => w.kind === 'garage').length).toBeGreaterThan(60);
    expect(ways.filter((w) => w.kind === 'gate').length).toBeGreaterThan(45);
    for (const w of ways) {
      expect(w.b.front, `${w.b.id}`).toContain(w.side);
      expect(w.at - w.width / 2, `${w.b.id}`).toBeGreaterThanOrEqual(0);
      expect(w.at + w.width / 2, `${w.b.id}`).toBeLessThanOrEqual(w.len);
    }
  });

  it('no street fence runs along the front of a house or right before a garage', () => {
    const shut = ways.filter((w) => w.kind !== 'door' && [0.5, 0.8, 1.1, 1.4, 1.7].some((o) => map.plotFences!.some((f) => f.front && f.gate === undefined && f.pts.slice(1).some((p, i) => closestOnSegment(w.x + w.ahead[0] * o, w.z + w.ahead[1] * o, f.pts[i], p).d < 0.2))));
    expect(shut.map((w) => `${w.b.id} ${w.b.street} ${w.b.num}`)).toEqual([]);
  });

  it('every house has windows towards its street, and a door or a gate', async () => {
    const { world } = await village();
    const blind: string[] = [], shut: string[] = [];
    let onStreet = 0;
    for (const b of map.buildings) {
      if (b.kind !== 'house' || !b.num || b.blank || b.door === 0 || OWN_FRONT_IDS.has(b.id) || HERO_BUILDING_IDS.has(b.id) || ENTERABLE_IDS.has(b.id)) continue;
      const other = (x: number, z: number): boolean => { const o = world.index.buildingAt(x, z); return o !== null && o.id !== b.id; };
      const seen = windowsOf(b, other, world.index.nearestRoad(b.cx, b.cz, 60, (r) => r.name !== ''));
      const name = `${b.id} ${b.street} ${b.num}`;
      if (seen.fronts.length && seen.fronts.every((f) => !f.low.length && !f.upper.length)) blind.push(name);
      if (!seen.doors && !b.ways?.length) shut.push(name);
      if (seen.fronts.some((f) => f.door !== null)) onStreet++;
    }
    expect(blind).toEqual([]);
    // A handful stand walled in by their own annexes, where one goes in
    expect(shut.length, shut.join(', ')).toBeLessThan(6);
    // Seen in the pictures: the way in is through the yard, a door on the street is rare
    expect(onStreet).toBeLessThan(140);
  }, 60_000);

  it('Mládežnícka has the garages the aerial photo shows', () => {
    // Beside 11, 29, 35 and 37, 1, and at the north end of 28
    for (const id of [7000001268, 7000001259, 7000002473, 69872313, 7000001190, 7000001211]) expect(ways.some((w) => w.b.id === id && w.kind === 'garage'), `${id}`).toBe(true);
    expect(map.buildings.find((b) => b.street === 'Mládežnícka' && b.num === '4')!.ways).toBeUndefined();
  });
});
