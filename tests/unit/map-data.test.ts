import { describe, expect, it } from 'vitest';
import { ENTERABLE } from '../../src/world/Interiors';
import { pointInPolygon } from '../../src/world/Footprint';
import { map } from './map';

/** All named streets of Gajary in OpenStreetMap (extract of 2026-12-22). */
const STREETS = [
  '1. mája', 'Gagarinova', 'Gráfova', 'Hlavná', 'Levárska', 'Mládežnícka', 'Na Riadku', 'Pivovar', 'Skuteckého', 'Továrenská', 'Záhorácka',
  'Záhradná', 'Športová', 'Štefánikova', 'Štúrova',
];

describe('map', () => {
  it('has all 15 streets', () => {
    expect([...new Set(map.roads.map((r) => r.name).filter(Boolean))].sort()).toEqual([...STREETS].sort());
  });

  it('has houses with a number in every street', () => {
    for (const s of STREETS) expect(map.buildings.filter((b) => b.street === s && b.num).length, s).toBeGreaterThan(5);
  });

  it('has sound outlines and heights', () => {
    expect(map.buildings.length).toBeGreaterThan(3500);
    expect(new Set(map.buildings.map((b) => b.id)).size).toBe(map.buildings.length);
    for (const b of map.buildings) {
      expect(b.pts.length, String(b.id)).toBeGreaterThanOrEqual(3);
      expect(b.pts.flat().every(Number.isFinite), String(b.id)).toBe(true);
      expect(b.h, String(b.id)).toBeGreaterThan(1);
      expect(b.h, String(b.id)).toBeLessThan(30);
      expect(b.wall, String(b.id)).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('has parking spaces instead of fences in the yard of the block of flats', () => {
    expect(map.stalls).toHaveLength(28);
    const yard = map.surfaces!.find((s) => s.kind === 'asphalt' && s.pts[0][0] === 67.9)!;
    for (const [a, , c] of map.stalls!) expect(Math.hypot(c[0] - a[0], c[1] - a[1])).toBeLessThan(7);
    for (const f of map.plotFences!) for (const [x, z] of f.pts) expect(pointInPolygon(x, z, yard.pts), `fence at ${x}, ${z}`).toBe(false);
  });

  it('has roads of at least two points with a width', () => {
    for (const r of map.roads) {
      expect(r.pts.length, String(r.id)).toBeGreaterThan(1);
      expect(r.width, String(r.id)).toBeGreaterThan(0.5);
    }
  });

  it('still has every building that can be entered, where the rooms are', () => {
    // Ids above 7 000 000 000 are given out by the builder and could move when the map is rebuilt
    const at: Record<keyof typeof ENTERABLE, [number, number]> = {
      hall: [86.5, -20], farewell: [262, -345], pub: [-48, -590], stand: [-100, -600], shed: [-115, -647], coop: [88, 64], coopEast: [445, -190],
      school: [180, 0], schoolLobby: [208, 0], schoolLink: [205, 5], gymChanging: [215, 15], gym: [235, 15],
      schoolSouth: [167, 41], schoolSouthDoor: [191, 48], schoolWalk: [198, 27], canteen: [144, 11],
      cermak: [385, 180], cermakTerrace: [385, 189], kino: [-68, -26], home: [-603, 19], church: [-0.7, 2.3], barber: [170, -45],
    };
    for (const [name, id] of Object.entries(ENTERABLE)) {
      const b = map.buildings.find((q) => q.id === id);
      expect(b, name).toBeDefined();
      const [x, z] = at[name as keyof typeof ENTERABLE];
      expect(Math.hypot(b!.cx - x, b!.cz - z), name).toBeLessThan(45);
    }
  });

  it('keeps the roofs of Mládežnícka that were read from the aerial photos', () => {
    const house = (num: string) => map.buildings.find((b) => b.street === 'Mládežnícka' && b.num === num)!;
    for (const num of ['7', '13', '15', '17', '32', '34']) expect(house(num).roof, num).toBe('gable');
    // 13, 15 and 17 have a second wing; 32 and 34 stand under one roof
    for (const num of ['13', '15', '17']) expect(house(num).wings, num).toHaveLength(2);
    expect(house('32').wings).toEqual(house('34').wings);
    // Beside 15 the lean-to is a building of its own
    const own = house('15');
    expect(map.buildings.some((b) => b.kind === 'shed' && b.roof === 'mono' && Math.hypot(b.cx - own.cx, b.cz - own.cz) < 14)).toBe(true);
  });

  it('shows Špek as ponds with bridges, not as a river', () => {
    const spek = map.spek!;
    expect(spek).toBeDefined();
    expect(spek.bridges.length).toBeGreaterThanOrEqual(3);
    const ponds = map.areas.filter((a) => a.kind === 'water' && a.pts.some(([x, z]) => Math.hypot(x + 120, z + 850) < 260));
    expect(ponds.length).toBeGreaterThanOrEqual(2);
    for (const t of map.trees!) expect(ponds.some((p) => pointInPolygon(t[0], t[1], p.pts)), `tree in the water at ${t[0]}, ${t[1]}`).toBe(false);
  });
});

describe('after the survey', () => {
  it('houses built since the laser survey stand, with a height and under ids of their own', () => {
    const added = map.buildings.filter((b) => b.source === 'orthophoto');
    expect(added.length).toBeGreaterThanOrEqual(26);
    for (const b of added) {
      expect(b.id).toBeGreaterThan(7100000000);
      expect(b.h, String(b.id)).toBeGreaterThan(2);
    }
    expect(new Set(map.buildings.map((b) => b.id)).size).toBe(map.buildings.length);
  });

  it('what was pulled down is gone: 1. mája 8A, the old Hlavná 67 yard, Pivovar 87', () => {
    for (const [x, z] of [[-47, -290.8], [-1009.8, 86.3], [742, 232.1], [298.6, 155]]) expect(map.buildings.filter((b) => pointInPolygon(x, z, b.pts)).map((b) => b.id), `${x}, ${z}`).toEqual([]);
  });

  it('the new streets are there and no house stands on them', () => {
    const roads = map.roads.filter((r) => r.id > 7200000000);
    expect(roads).toHaveLength(4);
    for (const r of roads) for (const [x, z] of r.pts.slice(1, -1)) expect(map.buildings.filter((b) => pointInPolygon(x, z, b.pts)).map((b) => b.id), `${x}, ${z}`).toEqual([]);
  });
});
