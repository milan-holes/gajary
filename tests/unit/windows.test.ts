import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { addBuilding, closestOnSegment, pointInPolygon, splitWalls, wallSide, type BuildingBuckets, type HouseFront } from '../../src/world/Footprint';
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

describe('walls beside a neighbour', () => {
  const square: [number, number][] = [[0, 0], [0, 10], [10, 10], [10, 0]];

  it('are cut where the neighbour begins, so that only the free part has windows', () => {
    // A neighbour covers the first 6 m of one wall
    const cut = splitWalls(square, (x, z) => x > 10 && z > 4), side = cut.filter((w) => w.side === 2);
    expect(cut).toHaveLength(5);
    expect(side[1].from).toBeCloseTo(6, 0);
    expect(splitWalls(square, () => false)).toHaveLength(4);
    // Touching a corner, or a gap too narrow for a door, changes nothing
    expect(splitWalls(square, (x, z) => x > 10 && z > 9.7)).toHaveLength(4);
    expect(splitWalls(square, (x, z) => x > 10 && z > 0.8)).toHaveLength(4);
  });

  it('hide next to no window, and sheds have a door one can get to', async () => {
    const { world } = await village();
    let sheds = 0, buried = 0, panes = 0;
    const without: string[] = [], blocked: string[] = [];
    for (const b of map.buildings) {
      if (b.blank || ['church', 'bastion'].includes(b.kind) || HERO_BUILDING_IDS.has(b.id) || OWN_FRONT_IDS.has(b.id) || ENTERABLE_IDS.has(b.id)) continue;
      const other = (x: number, z: number): boolean => { const o = world.index.buildingAt(x, z); return o !== null && o.id !== b.id; };
      const doors: [number, number][] = [];
      const ahead = (x: number, z: number, dx: number, dz: number, far: number): [number, number] => {
        const l = Math.hypot(dx, dz) || 1, s = pointInPolygon(x - (dz / l) * 0.3, z + (dx / l) * 0.3, b.pts) ? -far : far;
        return [x - (dz / l) * s, z + (dx / l) * s];
      };
      const none = { quad: () => {}, tri: () => {}, box: () => {} };
      const walls = { ...none, quad: (p: number[], q: number[], _r: number[], _s: number[], u: number) => {
        const n = Math.max(1, Math.round(u));
        for (let k = 0; p[1] < 2.5 && k < n; k++) {
          const t = (k + 0.5) / n;
          panes++;
          if (other(...ahead(p[0] + (q[0] - p[0]) * t, p[2] + (q[2] - p[2]) * t, q[0] - p[0], q[2] - p[2], 0.4))) buried++;
        }
      } };
      const dark = { ...none, quad: (p: number[], q: number[], r: number[]) => {
        const wide = Math.hypot(p[0] - q[0], p[2] - q[2]);
        if (p[1] < 0.1 && r[1] > 1.6 && wide > 0.7 && wide < 3.2) doors.push(ahead((p[0] + q[0]) / 2, (p[2] + q[2]) / 2, q[0] - p[0], q[2] - p[2], 0.95));
      } };
      const out = { ...{ plain: none, roof: none, flatRoof: none, addresses: none }, dark, walls: new Proxy({}, { get: () => walls }), addressUV: new Map(), fronts: [] } as unknown as BuildingBuckets;
      addBuilding(b, world.index.nearestRoad(b.cx, b.cz, 60, (r) => r.name !== ''), out, other, false, false, null, (x, z) => world.index.fenceNear(x, z, 0.35));
      if (b.kind !== 'shed' || b.area < 12 || b.h < 2.2) continue;
      sheds++;
      if (!doors.length) without.push(`${b.id}`);
      else if (doors.every(([x, z]) => world.resolveCircleCollision(x, z, 0.3).hit)) blocked.push(`${b.id}`);
    }
    // Before the check of 2026-12-27: 134 doors led into a wall or a fence, and 416 walls were judged by their middle alone
    expect(buried / panes).toBeLessThan(0.002);
    expect(sheds).toBeGreaterThan(1500);
    expect(without.length, without.join(' ')).toBeLessThan(8);
    expect(blocked.length, blocked.join(' ')).toBeLessThan(60);
  }, 60_000);
});

describe('the map', () => {
  it('has no closed fence across a drivable lane and no garage that opens into a wall', async () => {
    const { world } = await village();
    const across: string[] = [], shut: string[] = [];
    for (const f of map.plotFences ?? []) {
      if (f.gate !== undefined) continue;
      let on = 0;
      for (let i = 0; i < f.pts.length - 1; i++) {
        const [a, b] = [f.pts[i], f.pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 0.5));
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
          if (world.index.nearestRoad(x, z, 8, (r) => r.drivable, -0.9)) on += l / n;
        }
      }
      if (on > 1.5) across.push(`${f.pts[0].join(',')}`);
    }
    for (const b of map.buildings) for (const [side, at, , kind] of b.ways ?? []) {
      if (kind === 'door') continue;
      const p = b.pts[side], q = b.pts[(side + 1) % b.pts.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), x = p[0] + ((q[0] - p[0]) * at) / l, z = p[1] + ((q[1] - p[1]) * at) / l;
      const s = pointInPolygon(x + ((q[1] - p[1]) / l) * 0.3, z - ((q[0] - p[0]) / l) * 0.3, b.pts) ? -1.8 : 1.8;
      if (map.buildings.some((o) => o !== b && pointInPolygon(x + ((q[1] - p[1]) / l) * s, z - ((q[0] - p[0]) / l) * s, o.pts))) shut.push(`${b.id}`);
    }
    expect(across).toEqual([]);
    expect(shut).toEqual([]);
  }, 60_000);
});

describe('windows measured in a street photo', () => {
  const house = (more: Partial<BuildingData>): BuildingData => ({ id: 7, name: '', street: '', num: '', wall: '#ffffff', roof: 'flat', roofColor: '#888888', kind: 'commercial', h: 12, storeys: 3, cx: 6, cz: 5, area: 120, pts: [[0, 0], [12, 0], [12, 10], [0, 10]], door: 0, ...more });
  /** Glass on the wall at z = 0: left, right, foot and top of each piece of a window wall. */
  function glass(b: BuildingData): number[][] {
    const found: number[][] = [], none = { quad: () => {}, box: () => {}, tri: () => {} };
    const walls = { ...none, quad: (...a: unknown[]) => { const [p, q, r] = a as number[][]; if (Math.abs(p[2]) < 0.1 && Math.abs(q[2]) < 0.1) found.push([Math.min(p[0], q[0]), Math.max(p[0], q[0]), p[1], r[1]]); } };
    addBuilding(b, null, { walls: new Proxy({}, { get: () => walls }), plain: none, dark: none, roof: none, flatRoof: none, addresses: none, addressUV: new Map(), fronts: [] } as unknown as BuildingBuckets, () => false, false, false, null);
    return found.sort((p, q) => p[0] - q[0]);
  }
  const windows: BuildingData['windows'] = [[0, 2, 1.4, 1.2, 1.6], [0, 9, 5, 2.4, 1.5]];

  it('stand where and as large as they were measured, and no others on that wall', () => {
    const [p, q, ...more] = glass(house({ windows }));
    [1.4, 2.6, 1.4, 3].forEach((v, k) => expect(p[k]).toBeCloseTo(v, 5));
    [7.8, 10.2, 5, 6.5].forEach((v, k) => expect(q[k]).toBeCloseTo(v, 5));
    expect(more).toEqual([]);
  });

  it('do not change places when the outline runs the other way round', () => {
    const b = house({ windows: windows.map(([, at, ...rest]) => [2, 12 - at, ...rest]) });
    b.pts.reverse();
    expect(glass(b).map(([l, r]) => (l + r) / 2).map((x) => Math.round(x * 10) / 10)).toEqual([2, 9]);
  });

  it('a wall seen without any stays blind, the others keep theirs', () => {
    expect(glass(house({ windows: [[0, 0, 0, 0, 0]] }))).toEqual([]);
    expect(glass(house({ windows: [[1, 0, 0, 0, 0]] })).length).toBeGreaterThan(0);
  });

  it('generated ones are never stretched over a wide bay', () => {
    // One bay of 4.6 m: the picture of a window keeps its 3.1 m
    for (const [l, r] of glass(house({ kind: 'clinic', pts: [[0, 0], [4.6, 0], [4.6, 10], [0, 10]] }))) expect(r - l).toBeLessThan(3.2);
  });
});
