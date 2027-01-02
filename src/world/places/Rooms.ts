import * as THREE from 'three';
import type { BuildingData, GajaryMapData } from '../../types';
import type { AddWall } from '../Fences';
import type { Belt, Cellar, Platform, Room } from '../Interiors';
import type { Kit, Place } from '../Kit';
import type { ShopPlan } from '../Shops';
import type { BarPlan } from '../Venues';
import type { VenuePlan } from './Venue';
import { Decor } from './Decor';

export type Pt = [number, number];

/** A way in through one side of a room: metres from the door along that side, and how far a porch before it reaches. */
export interface Way { side: 'front' | 'left' | 'right' | 'back'; at: number; w?: number; porch?: number }

/**
 * A room inside a house of the map. The house stays as the map builder draws it; the room is cut out of its solid block, and one walks in through glass doors in a
 * wall. Frame of a room: origin in the middle of its first door on the inner side of the wall, +X to the right for whoever stands outside and looks at the door, +Z out of the house.
 */
export interface RoomPlan {
  sk: string;
  en: string;
  /** House in whose wall the first door is, and a point near that door. */
  b: number;
  door: Pt;
  w?: number;
  porch?: number;
  x0: number;
  x1: number;
  deep: number;
  /** Height of the ceiling over the floor. */
  top: number;
  /** Floor over the ground. A room upstairs has no door to the street: one comes by lift (`VenuePlan`). */
  y?: number;
  more?: Way[];
  /** How thick the outer wall is; more than a metre makes a passage, as under a church tower. */
  thick?: number;
  /** Wooden doors standing open instead of glass ones. */
  oak?: boolean;
  wall?: number;
  floor?: number;
  ceiling?: number;
  /** Colour of the door frames. */
  frame?: number;
}

/** What the builder of a place gets: where to draw, and the lists it adds to. */
export interface PlaceSite {
  map: GajaryMapData;
  out: Kit;
  inn: Kit;
  addWall: AddWall;
  /** Boards with writing and other things with a picture of their own. */
  signs: THREE.Group;
  platforms: Platform[];
  lamps: { x: number; y: number; z: number }[];
  rooms: Room[];
  shops: ShopPlan[];
  bars: BarPlan[];
  venues: VenuePlan[];
  cellars: Cellar[];
  belts: Belt[];
  /** Height over the plain of the topmost bridge, 0 where there is none. */
  deck: (x: number, z: number) => number;
}

/** The places of one town that can be entered. */
export interface TownPlaces {
  rooms: Record<string, RoomPlan>;
  /** Buildings that are no solid block and whose walls are drawn by `build`: stands, roofs on posts. */
  open: ReadonlySet<number>;
  /** Those of them of which the map builder draws nothing at all, not even the roof. */
  bare?: ReadonlySet<number>;
  /** Points of the map whose sign is made here. */
  signed?: ReadonlySet<string>;
  /** Halls and shops whose walls have no rows of windows, and colours that were seen or are those of the firm. */
  skins?: Record<number, { wall?: number; roof?: number; blank?: boolean }>;
  build(site: PlaceSite): void;
}

/** Thickness of an outer wall, and height of a ground floor over the street. */
const WALL = 0.35, FLOOR = 0.15;

/** Where the first door of a room is: a point on the inner side of the wall, and the way the wall looks. */
export function doorOf(b: Pick<BuildingData, 'pts'>, [x, z]: Pt, thick = WALL): { x: number; z: number; yaw: number } {
  let best = { d: Infinity, x, z, nx: 0, nz: 1 }, signed = 0;
  b.pts.forEach((p, i) => {
    const q = b.pts[(i + 1) % b.pts.length], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
    signed += p[0] * q[1] - q[0] * p[1];
    const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (l * l))), px = p[0] + dx * t, pz = p[1] + dz * t, d = Math.hypot(px - x, pz - z);
    if (d < best.d) best = { d, x: px, z: pz, nx: dz / l, nz: -dx / l };
  });
  const s = signed > 0 ? 1 : -1, [nx, nz] = [best.nx * s, best.nz * s];
  return { x: best.x - nx * thick, z: best.z - nz * thick, yaw: Math.atan2(nx, nz) };
}

const ways = (r: RoomPlan): Way[] => [...(r.y ? [] : [{ side: 'front', at: 0, w: r.w, porch: r.porch } as Way]), ...(r.more ?? [])];

/** Outline of a room with the ways through the walls, in its own frame. */
export function outline(r: RoomPlan): Pt[] {
  const out: Pt[] = [], D = -r.deep;
  /** One side from `a` to `b`, seen from inside with the wall ahead: `put(s, o)` is the point `s` along it and `o` out of it. */
  const run = (side: Way['side'], a: number, b: number, put: (s: number, o: number) => Pt) => {
    const up = b > a ? 1 : -1;
    out.push(put(a, 0));
    for (const w of ways(r).filter((q) => q.side === side).sort((p, q) => (p.at - q.at) * up)) {
      const half = (w.w ?? 2) / 2, o = (r.thick ?? WALL) + (w.porch ?? 1.2);
      out.push(put(w.at - half * up, 0), put(w.at - half * up, o), put(w.at + half * up, o), put(w.at + half * up, 0));
    }
  };
  run('front', r.x0, r.x1, (s, o) => [s, o]);
  run('right', 0, D, (s, o) => [r.x1 + o, s]);
  run('back', r.x1, r.x0, (s, o) => [s, D - o]);
  run('left', D, 0, (s, o) => [r.x0 - o, s]);
  return out;
}

const turned = (o: { x: number; z: number; yaw: number }, [x, z]: Pt): Pt => [o.x + x * Math.cos(o.yaw) + z * Math.sin(o.yaw), o.z - x * Math.sin(o.yaw) + z * Math.cos(o.yaw)];

/** Every room of a town as a hole in whatever stands there. */
export function holesOf(places: TownPlaces | undefined, buildings: readonly BuildingData[]): Pt[][] {
  return Object.values(places?.rooms ?? {}).flatMap((r) => {
    const b = buildings.find((q) => q.id === r.b);
    if (!b) return [];
    const o = doorOf(b, r.door, r.thick);
    return [outline(r).map((p) => turned(o, p))];
  });
}

/** How high the room over a point on the ground floor reaches, or 0. */
export function headroom(places: TownPlaces | undefined, buildings: readonly BuildingData[]): (x: number, z: number) => number {
  const all = Object.values(places?.rooms ?? {}).filter((r) => !r.y).flatMap((r) => {
    const b = buildings.find((q) => q.id === r.b);
    return b ? [{ r, o: doorOf(b, r.door, r.thick) }] : [];
  });
  return (x, z) => {
    for (const { r, o } of all) {
      const dx = x - o.x, dz = z - o.z, c = Math.cos(o.yaw), s = Math.sin(o.yaw), u = dx * c - dz * s, v = dx * s + dz * c;
      if (u > r.x0 && u < r.x1 && v < 0 && v > -r.deep) return FLOOR + r.top + 0.1;
    }
    return 0;
  };
}

/** Those of the holes that touch a house. */
export function within(holes: readonly Pt[][], x0: number, z0: number, x1: number, z1: number): Pt[][] | undefined {
  const own = holes.filter((h) => Math.max(...h.map((p) => p[0])) > x0 && Math.min(...h.map((p) => p[0])) < x1 && Math.max(...h.map((p) => p[1])) > z0 && Math.min(...h.map((p) => p[1])) < z1);
  return own.length ? own : undefined;
}

/** Glass sliding doors in a wall, `z` metres before it: one walks through them. */
export function glassDoors(g: Place, x: number, z: number, w: number, h: number, frame: number, glass: number): void {
  g.box(w + 0.16, h + 0.1, 0.03, x, 0, z, frame).box(w, h, 0.05, x, 0, z, glass);
  for (const s of [-1, 0, 1]) g.box(0.07, h, 0.07, x + s * (w / 2 - (s ? 0.035 : 0)), 0, z, frame);
  g.box(w, 0.09, 0.07, x, h - 0.09, z, frame).box(w, 0.22, 0.07, x, 0, z, frame).box(0.03, 0.5, 0.11, x - 0.12, 0.85, z, 0xd9dcde).box(0.03, 0.5, 0.11, x + 0.12, 0.85, z, 0xd9dcde);
}

/** Walls, floor, ceiling and doors of a room. Null if its house is not on the map. */
export function openRoom(site: PlaceSite, id: string, r: RoomPlan): Decor | null {
  const b = site.map.buildings.find((q) => q.id === r.b);
  if (!b) return null;
  const { inn, out, addWall } = site, T = r.thick ?? WALL, o = doorOf(b, r.door, T), F = r.y ?? FLOOR, D = -r.deep, g = inn.at(o.x, o.z, o.yaw, F), street = out.at(o.x, o.z, o.yaw);
  const wall = r.wall ?? 0xeceae2, frame = r.frame ?? 0x4d5358, m = (r.x0 + r.x1) / 2;
  const floor: Pt[] = [[r.x0, 0], [r.x1, 0], [r.x1, D], [r.x0, D]], tone = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();
  // Tiles of two shades, and walls painted darker as far as one leans against them: without them a room has no depth
  const [nw, nd] = [Math.round((r.x1 - r.x0) / 1.6), Math.round(r.deep / 1.6)], [tw, td] = [(r.x1 - r.x0) / nw, r.deep / nd], dark = tone(r.floor ?? 0xc4beb2, 0.84);
  for (let i = 0; i < nw; i++) for (let k = 0; k < nd; k++) if ((i + k) % 2) g.flat([[r.x0 + i * tw, -k * td], [r.x0 + (i + 1) * tw, -k * td], [r.x0 + (i + 1) * tw, -(k + 1) * td], [r.x0 + i * tw, -(k + 1) * td]], 0.002, dark);
  g.flat(floor, 0, tone(r.floor ?? 0xc4beb2, 0.92)).flat(floor, r.top, r.ceiling ?? 0xf1f0ec);
  const solid = (p: Pt, q: Pt) => { const [a, c] = [g.p(p[0], 0, p[1]), g.p(q[0], 0, q[1])]; addWall(a[0], a[2], c[0], c[2], 0.16, 9); };
  const side = (from: number, to: number, own: Way[], at: (s: number, o: number) => Pt, turn: number) => {
    const piece = (a: number, c: number, y0: number, y1: number) => {
      if (c - a < 0.03) return;
      const [px, pz] = at((a + c) / 2, 0.05);
      g.box(c - a, y1 - y0, 0.1, px, y0, pz, wall, 0, turn);
      if (y0 === 0) {
        const [qx, qz] = at((a + c) / 2, -0.005);
        g.box(c - a, 1.05, 0.03, qx, 0, qz, tone(wall, 0.72), 0, turn).box(c - a, 0.05, 0.06, qx, 1.05, qz, tone(wall, 0.55), 0, turn);
      }
      if (y0 === 0) solid(at(a, 0.08), at(c, 0.08));
    };
    let s = from;
    for (const w of own.sort((p, q) => p.at - q.at)) {
      const half = (w.w ?? 2) / 2, h = 2.35, [ix, iz] = at(w.at, 0), [ox, oz] = at(w.at, T + 0.05);
      piece(s, w.at - half, 0, r.top);
      piece(w.at - half, w.at + half, h, r.top);
      s = w.at + half;
      const [pi, po] = [g.p(ix, 0, iz), street.p(ox, 0, oz)];
      if (T > 1) {
        // Passage through the thick wall, with a floor to walk on
        const mid = at(w.at, T / 2), p = g.p(mid[0], 0, mid[1]), q = inn.at(p[0], p[2], o.yaw + turn, F);
        q.box(half * 2, 0.02, T, 0, -0.02, 0, r.floor ?? 0xc4beb2).box(half * 2, 0.02, T, 0, h, 0, wall);
        for (const e of [-1, 1]) q.box(0.04, h, T, e * half, 0, 0, wall);
        site.platforms.push({ x: p[0], z: p[2], yaw: o.yaw + turn, hw: half, hd: T / 2, y0: F, y1: F });
      }
      if (r.oak) {
        const q = out.at(po[0], po[2], o.yaw + turn);
        for (const e of [-1, 1]) q.box(0.09, h, half * 0.95, e * (half + 0.02), F, half * 0.5, 0x5a3a22).box(0.1, 0.12, half * 0.8, e * (half + 0.02), F + h * 0.7, half * 0.5, 0x2f2a26).box(0.16, h + F + 0.1, 0.1, e * (half + 0.08), 0, 0, 0xd9d3c4);
        q.box(half * 2, h, 0.02, 0, F, -0.02, 0x1c1713).box(half * 2 + 0.4, 0.16, 0.12, 0, h + F, 0, 0xd9d3c4).box(half * 2 + 0.8, F * 0.6, 1.1, 0, 0, 0.55, 0xa9a297);
        g.box(half * 2, h, 0.02, ix, 0, iz + 0.02, 0xe9f1f4);
        continue;
      }
      glassDoors(inn.at(pi[0], pi[2], o.yaw + turn, F), 0, 0.1, half * 2, h, frame, 0xb9d3de);
      glassDoors(out.at(po[0], po[2], o.yaw + turn), 0, 0, half * 2, h + F, frame, 0x35505e);
      out.at(po[0], po[2], o.yaw + turn).box(half * 2 + 0.8, F * 0.6, 1.1, 0, 0, 0.55, 0xa9a297);
    }
    piece(s, to, 0, r.top);
  };
  const of = (w: Way['side']) => ways(r).filter((q) => q.side === w);
  side(r.x0, r.x1, of('front'), (s, q) => [s, q], 0);
  side(r.x0, r.x1, of('back'), (s, q) => [s, D - q], Math.PI);
  side(D, 0, of('right'), (s, q) => [r.x1 + q, s], Math.PI / 2);
  side(D, 0, of('left'), (s, q) => [r.x0 - q, s], -Math.PI / 2);
  const middle = g.p(m, 0, D / 2), deco = new Decor(site, id, g, street, o.yaw, F, r);
  site.platforms.push({ x: middle[0], z: middle[2], yaw: o.yaw, hw: (r.x1 - r.x0) / 2, hd: r.deep / 2, y0: F, y1: F });
  site.rooms.push({ id, sk: r.sk, en: r.en, pts: floor.map((p) => turned(o, p)), top: F + r.top - 0.05 });
  // One lamp for every ten metres or so
  const [nx, nz] = [Math.max(1, Math.round((r.x1 - r.x0) / 13)), Math.max(1, Math.round(r.deep / 13))];
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const p = g.p(r.x0 + ((r.x1 - r.x0) * (i + 0.5)) / nx, 0, (D * (k + 0.5)) / nz);
    site.lamps.push({ x: p[0], z: p[2], y: F + Math.min(r.top - 0.3, 4.5) });
  }
  return deco;
}
