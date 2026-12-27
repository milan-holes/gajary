import type { GajaryMapData } from '../types';
import type { AddWall } from './Fences';
import { closestOnSegment, pointInPolygon } from './Footprint';
import type { HouseFront, MapIndex } from './Footprint';
import type { Kit, Place, Plant } from './Kit';
import { bench } from './Cemetery';
import type { Bell } from '../gameplay/Doorbells';

type Pt = [number, number];

/** Same numbers for the same house every time. */
export const hash = (id: number, n: number): number => {
  let h = Math.imul((id % 2147483647) ^ (n * 374761393), 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const POT = [0xa85a3a, 0x8f4a30, 0xd9d4c8, 0x4f5458, 0x6d7a80];
const FLOWER: Plant[] = ['red', 'pink', 'red', 'white', 'yellow', 'red'];

/**
 * What people put in front of their houses: window boxes, pots, door mats, letterboxes, flower strips, benches,
 * bins, satellite dishes. Which house has what is made up (always the same per house); it only goes where the
 * survey leaves room between the wall and the pavement.
 */
/** Fronts a street photo shows without flowers and other extras: Mládežnícka 23. */
const UNADORNED = new Set([309097108]);

export function decorateHouses(fronts: HouseFront[], kit: Kit, free: (x: number, z: number, r: number) => boolean): { x: number; z: number; yaw: number }[] {
  const benches: { x: number; z: number; yaw: number }[] = [];
  for (const f of fronts) {
    if (UNADORNED.has(f.id)) continue;
    const id = f.id;
    const yaw = Math.atan2(f.nx, f.nz);
    // Local frame: middle of the wall, X along it, Z away from the house
    const g = kit.at(f.x, f.z, yaw);
    const open = (x: number, z: number, r: number) => { const p = g.p(x, 0, z); return free(p[0], p[2], r); };
    const half = f.len / 2;
    const door = f.door;
    const clear = (x: number, w: number) => (door === null || Math.abs(x - door) > w + 0.75) && !f.gates.some(([p, q]) => x + w > p - 0.2 && x - w < q + 0.2);

    if (f.bays && hash(id, 1) < 0.34) {
      const kind = FLOWER[Math.floor(hash(id, 2) * FLOWER.length)];
      const box = hash(id, 3) < 0.5 ? 0x7a4a2c : 0xe9e5da;
      for (const [x, wide] of f.low) {
        if (!clear(x, wide / 2)) continue;
        const w = wide * 0.88;
        g.box(w, 0.15, 0.17, x, f.sill - 0.13, 0.13, box);
        for (let k = 0; k < Math.round(w / 0.42); k++) g.plant(kind, x - w / 2 + 0.21 + k * 0.42, f.sill - 0.05, 0.14, 0.46, 0.34, 0.1 + k, 0.92 + hash(id, 20 + k) * 0.1, true);
      }
    }
    if (door !== null) {
      if (hash(id, 4) < 0.62 && open(door, 1.05, 0.3)) g.box(0.72, 0.025, 0.45, door, 0.105, 1.08, [0x5a4632, 0x3d4a3c, 0x55585c][id % 3]);
      if (hash(id, 5) < 0.36) {
        for (const s of hash(id, 6) < 0.5 ? [-1, 1] : [1]) {
          const x = door + s * 1.02;
          if (Math.abs(x) > half || !open(x, 0.38, 0.22)) continue;
          const c = POT[Math.floor(hash(id, 7) * POT.length)];
          g.cyl(0.13, 0.19, 0.34, x, 0, 0.36, c, 9);
          if (hash(id, 8) < 0.45) g.ball(0.24, x, 0.58, 0.36, 0x3d5a2c, 1.25);
          else g.plant(FLOWER[(id + 1) % 6], x, 0.28, 0.36, 0.56, 0.52, id);
        }
      }
      // Letterbox and lamp beside the door
      const side = id % 2 ? 1 : -1;
      if (hash(id, 9) < 0.6) g.box(0.3, 0.34, 0.1, door - side * 0.86, 1.2, 0.07, [0x2f5d3a, 0x8c2a28, 0x33373b, 0xb9bdc1][id % 4]).box(0.24, 0.03, 0.02, door - side * 0.86, 1.45, 0.125, 0x14171a);
      if (hash(id, 10) < 0.7) g.box(0.1, 0.18, 0.14, door + side * 0.76, 2.02, 0.09, 0x2b2e31).ball(0.07, door + side * 0.76, 1.97, 0.12, 0xf3ecd6, 1, 6);
    }
    if (hash(id, 11) < 0.16) {
      // Satellite dish under the eaves
      const x = (id % 2 ? 1 : -1) * (half - 0.45), y = f.h - 0.62;
      if (f.h > 2.9) {
        g.bar([x, y - 0.16, 0], [x, y, 0.3], 0.02, 0x8d9296, 4);
        g.cyl(0.02, 0.33, 0.12, x, y - 0.05, 0.34, 0xd9dbd8, 10);
      }
    }
    // Strip of flowers or roses along the wall
    if (hash(id, 12) < 0.4) {
      const kinds: Plant[] = hash(id, 13) < 0.3 ? ['rose', 'lavender'] : hash(id, 13) < 0.6 ? ['yellow', 'red', 'pink'] : hash(id, 13) < 0.8 ? ['shrub', 'grass'] : ['pink', 'white', 'lavender'];
      for (let x = -half + 0.5; x < half - 0.4; x += 1) {
        if (!clear(x, 0.5) || !open(x, 0.52, 0.36)) continue;
        g.box(1, 0.09, 0.62, x, 0, 0.35, 0x5b4633);
        g.box(1, 0.13, 0.06, x, 0, 0.68, 0xaaa69c);
        for (const o of [-0.25, 0.25]) {
          const k = kinds[Math.floor(hash(id, 30 + Math.round((x + o) * 4) + 50) * kinds.length)];
          const s = k === 'rose' || k === 'shrub' ? 0.72 : 0.5;
          g.plant(k, x + o, 0.06, 0.34 + hash(id, 60 + Math.round(x * 3)) * 0.1, s, s, x + o + id, 0.9 + hash(id, 80 + Math.round(x + o)) * 0.15);
        }
      }
    } else if (hash(id, 14) < 0.18) {
      const x = (door !== null && door > 0 ? -1 : 1) * half * 0.45;
      if (clear(x, 0.9) && open(x, 0.55, 0.38) && open(x - 0.7, 0.55, 0.3) && open(x + 0.7, 0.55, 0.3)) {
        const p = g.p(x, 0, 0.42);
        bench(kit, p[0], p[2], yaw);
        benches.push({ x: p[0], z: p[2], yaw });
      }
    }
    // Household bins at the end of the front
    if (hash(id, 15) < 0.14) {
      const s = door !== null && door > 0 ? -1 : 1;
      const colours = [0x2d3135, 0xd9b32a, 0x2f5fa3];
      for (let i = 0; i < 1 + Math.floor(hash(id, 16) * 2.6); i++) {
        const x = s * (half - 0.4 - i * 0.68);
        if (Math.abs(x) > half || !clear(x, 0.3) || !open(x, 0.62, 0.3)) break;
        bin(g, x, 0.45, colours[i]);
      }
    }
  }
  return benches;
}

/** A bell push beside every front door. That there is one is certain; its place and look are a guess. */
export function hangBells(fronts: HouseFront[], kit: Kit): Bell[] {
  const out: Bell[] = [];
  for (const { id, x, z, nx, nz, door, doorY } of fronts) {
    if (door === null) continue;
    const at = door + (id % 2 ? 1 : -1) * 0.66;
    const g = kit.at(x, z, Math.atan2(nx, nz));
    g.box(0.09, 0.14, 0.03, at, doorY + 1.2, 0.015, 0xe8e4d8).box(0.04, 0.04, 0.02, at, doorY + 1.25, 0.035, 0x8a2f2a);
    const p = g.p(at, 0, 0.35);
    out.push({ x: p[0], z: p[2], y: doorY + 1.9, gate: false, away: id % 2 ? -1 : 1 });
  }
  return out;
}

/** Wheeled 120-litre bin. */
function bin(g: Place, x: number, z: number, col: number): void {
  g.box(0.46, 0.8, 0.48, x, 0.1, z, col).box(0.5, 0.07, 0.56, x, 0.9, z + 0.01, col, 0.06);
  for (const s of [-0.2, 0.2]) g.box(0.05, 0.18, 0.18, x + s, 0, z - 0.2, 0x17191b);
}

/** Planted beds: outlines from the orthophoto, planting after the municipal photographs. */
export function plantBeds(map: GajaryMapData, kit: Kit): void {
  const g = kit.at(0, 0, 0);
  (map.beds ?? []).forEach((bed, n) => {
    const { pts, kind } = bed;
    // Fine gravel between the perennials, a flush edge: no high kerb on any picture
    const gravel = kind === 'perennials';
    g.flat(pts, gravel ? 0.09 : 0.17, kind === 'mulch' ? 0x5e4026 : gravel ? 0xa3927c : 0x54422f);
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      g.box(len + 0.08, gravel ? 0.11 : 0.24, 0.09, (a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, 0xc2beb4, 0, -Math.atan2(b[1] - a[1], b[0] - a[0]));
    });
    const step = kind === 'mulch' ? 1 : kind === 'shrubs' || kind === 'juniper' ? 0.8 : gravel ? 0.9 : 0.62;
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    const kinds: Plant[] = kind === 'flowers' ? ['red', 'yellow', 'red', 'white', 'pink'] : kind === 'juniper' ? ['shrub'] : kind === 'shrubs' ? ['shrub', 'rose', 'shrub'] : kind === 'mulch' ? ['lavender', 'grass', 'shrub'] : ['lavender', 'grass', 'pink', 'yellow', 'grass', 'white'];
    let i = 0;
    for (let x = Math.min(...xs); x < Math.max(...xs); x += step) for (let z = Math.min(...zs); z < Math.max(...zs); z += step) {
      i++;
      const px = x + (hash(n, i) - 0.5) * step * 0.7, pz = z + (hash(n, i + 5000) - 0.5) * step * 0.7;
      if (!pointInPolygon(px, pz, pts) || pts.some((p, k) => closestOnSegment(px, pz, p, pts[(k + 1) % pts.length]).d < 0.22)) continue;
      // Drifts of one kind, not confetti
      const k = kinds[Math.floor((Math.sin(px * 0.9 + n) + Math.cos(pz * 0.8) + 2) * 0.249 * kinds.length)];
      const s = k === 'shrub' || k === 'rose' ? 0.95 : k === 'grass' ? (gravel ? 0.6 : 0.9) : gravel ? 0.42 : 0.62;
      g.plant(k, px, gravel ? 0.07 : 0.14, pz, s * (0.85 + hash(n, i + 9) * 0.3), s * (0.8 + hash(n, i + 7) * 0.3), i, 0.88 + hash(n, i + 3) * 0.16);
    }
  });
}

/** Statue, church column and cemetery cross that stand where the map data puts them. */
export function buildMonuments(map: GajaryMapData, kit: Kit, addWall: AddWall): void {
  const stone = 0xcfc8b8, dark = 0xa9a294;
  for (const [x, z, yaw, kind] of map.props ?? []) {
    if (kind !== 'statue' && kind !== 'column' && kind !== 'cross') continue;
    const g = kit.at(x, z, yaw);
    const w = kind === 'cross' ? 1.4 : 1.8;
    g.box(w + 0.5, 0.2, w + 0.5, 0, 0, 0, dark).box(w, 0.25, w, 0, 0.2, 0, stone);
    if (kind === 'cross') {
      g.box(0.8, 0.9, 0.7, 0, 0.45, 0, stone).box(0.26, 2.9, 0.22, 0, 1.35, 0, stone).box(1.4, 0.26, 0.22, 0, 3.2, 0, stone).box(0.14, 0.9, 0.08, 0, 2.7, 0.14, 0xc8a85a).box(0.8, 0.1, 0.06, 0, 3.3, 0.14, 0xc8a85a);
    } else {
      const top = kind === 'column' ? 3.6 : 1.7;
      g.box(1, 1.05, 1, 0, 0.45, 0, stone).box(1.2, 0.14, 1.2, 0, 1.5, 0, dark);
      if (kind === 'column') g.cyl(0.3, 0.24, 1.9, 0, 1.64, 0, stone, 12).box(0.72, 0.16, 0.72, 0, 3.5, 0, dark);
      // Robed figure
      g.cyl(0.32, 0.2, 1.05, 0, top, 0, stone, 10).cyl(0.22, 0.26, 0.42, 0, top + 1, 0, stone, 10).ball(0.13, 0, top + 1.58, 0, stone, 1.2, 8);
      g.bar([-0.24, top + 1.32, 0], [-0.12, top + 0.95, 0.26], 0.07, stone).bar([0.24, top + 1.32, 0], [0.1, top + 1.02, 0.28], 0.07, stone);
    }
    const [a, b] = [g.p(-w / 2, 0, 0), g.p(w / 2, 0, 0)];
    addWall(a[0], a[2], b[0], b[2], w, 4);
    for (let i = 0; i < 4; i++) g.plant(i % 2 ? 'red' : 'white', (i - 1.5) * 0.4, 0.42, w / 2 - 0.08, 0.4, 0.34, i);
  }
}

/** Bins and an occasional planter beside the park benches. */
export function dressBenches(map: GajaryMapData, index: MapIndex, kit: Kit, free: (x: number, z: number, r: number) => boolean): void {
  map.benches.forEach(([x, z], i) => {
    const path = index.nearestRoad(x, z, 25, () => true);
    const yaw = path ? Math.atan2(path.x - x, path.z - z) : 0;
    const g = kit.at(x, z, yaw);
    for (const s of [1.35, -1.35]) {
      const p = g.p(s, 0, -0.05);
      if (!free(p[0], p[2], 0.3)) continue;
      g.cyl(0.035, 0.035, 0.95, s, 0, -0.18, 0x33363a, 6).cyl(0.17, 0.19, 0.5, s, 0.36, 0, 0x3d5a45, 10).cyl(0.2, 0.2, 0.04, s, 0.84, 0, 0x2b2e31, 10);
      if (i % 3 === 0) {
        const q = g.p(-s * 1.15, 0, 0);
        if (free(q[0], q[2], 0.45)) g.box(0.8, 0.45, 0.5, -s * 1.15, 0, 0, 0xb6b2a8).plant('red', -s * 1.15 - 0.18, 0.4, 0, 0.5, 0.45, i).plant('yellow', -s * 1.15 + 0.2, 0.4, 0, 0.5, 0.42, i + 1);
      }
      break;
    }
  });
}

/** Garden of the kindergarten: what stands where is seen from above (positions within half a metre), which toy exactly it is is a guess. */
export const GARDEN = { tower: { x: -231, z: 41.4, yaw: 0.66 }, sand: { x: -235.8, z: 40.1, r: 1.5 } } as const;

export function buildKindergarten(kit: Kit, addWall: AddWall): void {
  const [RED, BLUE, YELLOW, WOOD, WHITE] = [0xd8372f, 0x2f62a8, 0xf2c230, 0x9a6b42, 0xf1f0ea], { tower, sand } = GARDEN;
  // Little house with a slide, both under red
  const t = kit.at(tower.x, tower.z, tower.yaw);
  for (const x of [-0.55, 0.55]) for (const z of [-0.55, 0.55]) t.cyl(0.045, 0.045, 2, x, 0, z, YELLOW, 6);
  t.box(1.2, 0.07, 1.2, 0, 0.8, 0, WOOD).box(1.2, 0.42, 0.04, 0, 0.9, -0.56, BLUE).box(0.04, 0.42, 1.2, -0.56, 0.9, 0, BLUE);
  for (const s of [-1, 1]) t.box(0.98, 0.05, 1.5, s * 0.38, 2.15, 0, RED, 0, 0).box(0.05, 0.3, 1.5, s * 0.85, 1.9, 0, RED);
  for (let i = 0; i < 7; i++) t.box(0.3, 0.04, 0.5, 0.75 + i * 0.27, 0.78 - i * 0.1, 0, RED).box(0.3, 0.14, 0.04, 0.75 + i * 0.27, 0.8 - i * 0.1, 0.26, RED).box(0.3, 0.14, 0.04, 0.75 + i * 0.27, 0.8 - i * 0.1, -0.26, RED);
  for (let i = 0; i < 3; i++) t.box(0.7, 0.05, 0.16, 0, 0.2 + i * 0.22, 1.05 - i * 0.18, WOOD);
  const [a, b] = [t.p(-0.6, 0, 0), t.p(0.6, 0, 0)];
  addWall(a[0], a[2], b[0], b[2], 1.1, 2);
  // Round sandpit
  const s = kit.at(sand.x, sand.z, 0);
  s.flat(Array.from({ length: 20 }, (_, i): Pt => [Math.cos(i * 0.314) * sand.r, -Math.sin(i * 0.314) * sand.r]), 0.12, 0xdcc79a);
  for (let i = 0; i < 12; i++) s.box(0.8, 0.22, 0.16, Math.cos(i * 0.5236) * sand.r, 0, Math.sin(i * 0.5236) * sand.r, i % 2 ? WHITE : 0x8fb7d6, 0, -i * 0.5236 + Math.PI / 2);
  for (const [x, z, c] of [[0.3, 0.5, RED], [-0.6, -0.2, BLUE], [0.5, -0.6, YELLOW]]) s.cyl(0.09, 0.07, 0.15, x, 0.12, z, c, 8);
  // Two toadstools to sit under, and benches along the lawn
  for (const [x, z] of [[-271.7, 54], [-272, 61.3]]) {
    const g = kit.at(x, z, 0);
    g.cyl(0.13, 0.17, 1.1, 0, 0, 0, WHITE, 8).cyl(1, 0.35, 0.5, 0, 1.1, 0, RED, 12).cyl(0.45, 0.45, 0.35, 0, 0, 0, WOOD, 10);
    for (let i = 0; i < 6; i++) g.box(0.17, 0.05, 0.17, Math.cos(i * 1.047) * 0.68, 1.33, Math.sin(i * 1.047) * 0.68, WHITE);
  }
  for (const [x, z, yaw] of [[-234.9, 47, 0.7], [-228.7, 48.1, 0.5], [-270.3, 42.9, 0.7], [-275.6, 47.5, -0.8], [-245.8, 31.8, 0.9]]) {
    const g = kit.at(x, z, yaw);
    g.box(0.3, 0.05, 1.9, 0, 0.36, 0, WOOD);
    for (const e of [-0.7, 0.7]) g.box(0.24, 0.36, 0.08, 0, 0, e, 0x8d9296);
  }
}

/** The playground south of the Spoločenský dom. Ground areas and frames are placed from the orthophoto. */
export function buildPlayground(kit: Kit, addWall: AddWall): void {
  const yaw = -0.242;
  const w = kit.at(0, 0, 0);
  const disc = (x: number, z: number, r: number, y: number, c: number) => w.flat(Array.from({ length: 20 }, (_, i): Pt => [x + Math.cos(i * 0.314) * r, z + Math.sin(i * 0.314) * r]), y, c);
  // Rubber safety surface with a round pad, sand under the tower
  w.flat([[73.6, -3.2], [78.4, -5.2], [89, -3], [88.4, 7.6], [80, 9.2], [73.6, 7]], 0.1, 0xa2523f);
  disc(75.5, 3, 2.5, 0.106, 0x4b7a52);
  w.flat([[90.6, -0.6], [103.4, 2.4], [101.4, 10.4], [89, 7.4]], 0.1, 0xd9c69a);
  disc(112, 8, 4.3, 0.1, 0xd9c69a);
  const post = (g: Place, x: number, z: number, h: number, c: number) => {
    g.cyl(0.055, 0.055, h, x, 0, z, c, 6);
    const p = g.p(x, 0, z);
    addWall(p[0] - 0.05, p[2], p[0] + 0.05, p[2], 0.1, h);
  };
  const [BLUE, RED, YELLOW, WOOD] = [0x2f62a8, 0xd8372f, 0xf2c230, 0x9a6b42];
  // Tower with a slide and a climbing net
  const t = kit.at(97, 5, yaw);
  for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) post(t, x, z, 2.9, WOOD);
  t.box(1.7, 0.08, 1.7, 0, 1.35, 0, WOOD).box(1.7, 0.5, 0.05, 0, 1.5, -0.82, RED);
  for (const s of [-1, 1]) t.box(1.15, 0.06, 2.1, s * 0.5, 3, 0, BLUE, 0, 0).box(0.05, 0.4, 2.1, s * 1.05, 2.75, 0, BLUE);
  t.bar([0.95, 1.4, 0], [3.4, 0.35, 0], 0.03, 0xb9bdc1).box(0.02, 0.02, 0.02, 0, 0, 0, YELLOW);
  for (let i = 0; i < 8; i++) t.box(0.34, 0.04, 0.55, 1.05 + i * 0.31, 1.32 - i * 0.135, 0, 0xd9dcde).box(0.34, 0.16, 0.04, 1.05 + i * 0.31, 1.34 - i * 0.135, 0.29, YELLOW).box(0.34, 0.16, 0.04, 1.05 + i * 0.31, 1.34 - i * 0.135, -0.29, YELLOW);
  for (let i = 0; i < 5; i++) t.bar([-0.75 + i * 0.37, 0, 1.7], [-0.75 + i * 0.37, 1.4, 0.85], 0.018, 0x33363a, 4).bar([-0.8, 0.25 + i * 0.26, 1.55 - i * 0.16], [0.8, 0.25 + i * 0.26, 1.55 - i * 0.16], 0.018, 0x33363a, 4);
  // Swings on a six-sided frame
  const s = kit.at(112, 8, yaw);
  const hex = Array.from({ length: 6 }, (_, i): Pt => [Math.cos(i * 1.047) * 2.9, Math.sin(i * 1.047) * 2.9]);
  hex.forEach(([x, z], i) => {
    const [x2, z2] = hex[(i + 1) % 6];
    post(s, x, z, 2.4, BLUE);
    s.bar([x, 2.38, z], [x2, 2.38, z2], 0.05, YELLOW);
    if (i % 2) return;
    const [mx, mz] = [(x + x2) / 2, (z + z2) / 2];
    const [ux, uz] = [(x2 - x) / 2.9, (z2 - z) / 2.9];
    for (const e of [-0.24, 0.24]) s.bar([mx + ux * e, 2.36, mz + uz * e], [mx + ux * e, 0.5, mz + uz * e], 0.012, 0x55595d, 3);
    s.box(0.54, 0.05, 0.22, mx, 0.46, mz, 0x202326, 0, -Math.atan2(uz, ux));
  });
  // Seesaws, spring riders and a small climbing arch on the rubber
  for (const [x, z, a] of [[83, -1.6, 0.3], [85.6, 5.4, -0.5]]) {
    const g = kit.at(x, z, a);
    g.box(0.24, 0.45, 0.24, 0, 0, 0, BLUE).box(2.7, 0.08, 0.2, 0, 0.45, 0, YELLOW);
    for (const e of [-1.15, 1.15]) g.box(0.3, 0.05, 0.3, e, 0.54, 0, RED).bar([e * 0.8, 0.53, -0.14], [e * 0.8, 0.8, -0.14], 0.015, 0x33363a, 4).bar([e * 0.8, 0.53, 0.14], [e * 0.8, 0.8, 0.14], 0.015, 0x33363a, 4);
  }
  for (const [x, z, c] of [[78.6, -1.4, RED], [79.6, 1, YELLOW]]) {
    const g = kit.at(x, z, yaw + 1);
    g.cyl(0.1, 0.1, 0.4, 0, 0, 0, 0x55595d, 7).box(0.24, 0.34, 0.8, 0, 0.4, 0, c).box(0.2, 0.36, 0.24, 0, 0.7, 0.38, c).bar([-0.24, 0.86, 0.28], [0.24, 0.86, 0.28], 0.018, 0x33363a, 4);
  }
  const arch = kit.at(81, 5.4, yaw);
  for (let i = 0; i < 8; i++) {
    const at = (k: number): number[] => [Math.cos((k / 8) * Math.PI) * 1.4, Math.sin((k / 8) * Math.PI) * 1.5, 0];
    const [p, q] = [at(i), at(i + 1)];
    for (const z of [-0.45, 0.45]) arch.bar([p[0], p[1], z], [q[0], q[1], z], 0.03, RED, 5);
    if (i) arch.bar([p[0], p[1], -0.45], [p[0], p[1], 0.45], 0.022, YELLOW, 4);
  }
}

/**
 * The children's traffic ground in the kindergarten garden: little black streets with white edges, dashes, zebras and a roundabout.
 * The lines are traced from the orthophoto; the width (2.2 m) is measured there, the number of zebra stripes is estimated.
 */
export function buildTrafficGround(map: GajaryMapData, kit: Kit): void {
  if (!map.trafficGround) return;
  const { roads, ring: [rx, rz, r] } = map.trafficGround;
  const g = kit.at(0, 0, 0);
  const disc = (x: number, z: number, radius: number, y: number, c: number, n = 12) => g.flat(Array.from({ length: n }, (_, i): Pt => [x + Math.cos((i / n) * Math.PI * 2) * radius, z + Math.sin((i / n) * Math.PI * 2) * radius]), y, c);
  const strip = (a: Pt, b: Pt, half: number, y: number, c: number) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * half, nz = ((b[0] - a[0]) / l) * half;
    g.flat([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], y, c);
  };
  const [WHITE, BLACK] = [0xe9ebec, 0x34383c];
  for (const [half, y, c] of [[1.1, 0.1, WHITE], [0.98, 0.112, BLACK]]) {
    for (const line of roads) line.forEach((p, i) => { disc(p[0], p[1], half, y, c); if (i) strip(line[i - 1], p, half, y, c); });
    disc(rx, rz, r + half - 0.98, y, c, 24);
  }
  for (const line of roads) {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const at = (s: number): Pt => [a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l];
      for (let s = 0.4; s < l - 0.5; s += 1.3) strip(at(s), at(s + 0.6), 0.05, 0.12, WHITE);
      // Zebras on the two cross streets
      if (line.length > 2) continue;
      const n: Pt = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      for (const s of [2.2, l - 3.4]) for (let k = -2; k <= 2; k++) strip([at(s)[0] + n[0] * k * 0.4, at(s)[1] + n[1] * k * 0.4], [at(s + 1.3)[0] + n[0] * k * 0.4, at(s + 1.3)[1] + n[1] * k * 0.4], 0.1, 0.124, WHITE);
    }
  }
  disc(rx, rz, 1.35, 0.126, WHITE, 20);
  disc(rx, rz, 1.2, 0.132, 0x9c8d79, 20);
}
