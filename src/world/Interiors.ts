import * as THREE from 'three';
import type { GajaryMapData } from '../types';
import type { AddWall } from './Fences';
import { pointInPolygon } from './Footprint';
import { buildChurchInterior } from './ChurchInterior';
import { Kit, type Place } from './Kit';
import { buildSchool } from './School';
import { buildShops, type ShopPlan } from './Shops';
import { buildFlat } from './Flat';
import type { TownPlaces } from './places/Rooms';
import type { VenuePlan } from './places/Venue';
import { buildVenues, type BarPlan, type BarberPlan, type HomePlan } from './Venues';

type Pt = [number, number];

/** Raised floor: a rectangle whose height goes from its front (+Z) edge to its back, in steps if wanted. */
/**
 * An underground car park. Everything in the game is reckoned on one plain, so it does not lie under the building but far outside the map; a ramp at the street and one inside belong together, and
 * the picture is dark for the moment in between.
 */
export interface Cellar {
  id: string;
  sk: string;
  en: string;
  pts: [number, number][];
  /** The ramp at the street: the middle of its mouth, `yaw` looks out of it. */
  gate: { x: number; z: number; yaw: number };
  /** The same at the lower end of the ramp; `yaw` looks into the car park. */
  foot: { x: number; z: number; yaw: number };
  /** Places for cars. */
  stalls: { x: number; z: number; yaw: number }[];
}

export interface Platform {
  x: number;
  z: number;
  yaw: number;
  hw: number;
  hd: number;
  y0: number;
  y1: number;
  steps?: number;
  /** A storey over another one, or a moving staircase: it only carries whoever is already about as high. */
  deck?: boolean;
}

/** A moving staircase: whoever stands on it is carried along `yaw` by `pace` metres a second. */
export interface Belt { x: number; z: number; yaw: number; hw: number; hd: number; pace: number }

export interface Room {
  id: string;
  sk: string;
  en: string;
  pts: Pt[];
  /** Height of the ceiling, for the camera. */
  top: number;
}

/** Buildings whose walls are drawn here, with real openings, instead of by the map builder. */
export const ENTERABLE = {
  hall: 69871494, farewell: 7000002366, pub: 7000001441, stand: 69872391, shed: 69872333, coop: 69871708, coopEast: 69871937,
  school: 69871633, schoolLobby: 7000001888, schoolLink: 7000001890, gymChanging: 7000001887, gym: 69871189,
  schoolSouth: 69870351, schoolSouthDoor: 7000001885, schoolWalk: 7000001891, canteen: 1459934438,
  cermak: 69871118, cermakTerrace: 7000001719, kino: 904706064, home: 771889647, church: 69870508, barber: 69872383,
} as const;
export const ENTERABLE_IDS = new Set<number>(Object.values(ENTERABLE));

export interface Opening {
  /** Middle, measured along the wall from its first corner. */
  at: number;
  w: number;
  y0: number;
  y1: number;
  /** A way through; `glass` doors and windows are see-through. */
  door?: boolean;
  frame?: number;
}

/** A door from outside into a house, with a free place before and behind it. */
export interface Door {
  out: { x: number; z: number };
  inn: { x: number; z: number };
  /** Way one looks when going in. */
  yaw: number;
}

/** Doors in the walls built since `buildInteriors` began. */
let doors: Door[] = [];

const WHITE = 0xf3f2ee, STEEL = 0xb9bdc1, PARQUET = 0xb08251;

/**
 * One wall between two world points: outside skin, inside skin, openings with frames and glass.
 * `out` is the outside colour, `inn` the inside one; the inside lies to the right of a → b.
 */
export function wall(out: Kit, inn: Kit, addWall: AddWall, a: Pt, b: Pt, h: number, colours: { out: number; inn: number; plinth?: number }, openings: Opening[] = [], innTop = h, thick = 0.3): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
  // Inward normal
  const nx = -dz, nz = dx;
  const at = (l: number, y: number, o: number) => [a[0] + dx * l + nx * o, y, a[1] + dz * l + nz * o];
  const skin = (l0: number, l1: number, y0: number, y1: number) => {
    if (l1 - l0 < 0.01 || y1 - y0 < 0.01) return;
    if (colours.plinth !== undefined && y0 < 0.45 && y1 > 0.45) {
      out.quad(at(l0, y0, 0), at(l1, y0, 0), at(l1, 0.45, 0), at(l0, 0.45, 0), colours.plinth);
      out.quad(at(l0, 0.45, 0), at(l1, 0.45, 0), at(l1, y1, 0), at(l0, y1, 0), colours.out);
    } else out.quad(at(l0, y0, 0), at(l1, y0, 0), at(l1, y1, 0), at(l0, y1, 0), colours.out);
    const top = Math.min(y1, innTop);
    if (top > y0) inn.quad(at(l1, y0, thick), at(l0, y0, thick), at(l0, top, thick), at(l1, top, thick), colours.inn);
  };
  const solid = (l0: number, l1: number) => {
    if (l1 - l0 < 0.05) return;
    const [p, q] = [at(l0, 0, thick / 2), at(l1, 0, thick / 2)];
    addWall(p[0], p[2], q[0], q[2], thick, 9);
  };
  const cuts = [...new Set([0, len, ...openings.flatMap((o) => [Math.max(0, o.at - o.w / 2), Math.min(len, o.at + o.w / 2)])])].sort((p, q) => p - q);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [l0, l1] = [cuts[i], cuts[i + 1]];
    const here = openings.filter((o) => o.at - o.w / 2 <= l0 + 1e-6 && o.at + o.w / 2 >= l1 - 1e-6).sort((p, q) => p.y0 - q.y0);
    let y = 0;
    for (const o of here) {
      skin(l0, l1, y, o.y0);
      y = o.y1;
    }
    skin(l0, l1, y, h);
  }
  let from = 0;
  for (const o of openings.filter((d) => d.door).sort((p, q) => p.at - q.at)) {
    solid(from, o.at - o.w / 2);
    from = o.at + o.w / 2;
  }
  solid(from, len);
  for (const o of openings) if (o.door) {
    const [p, q] = [at(o.at, 0, -1.1), at(o.at, 0, thick + 1.1)];
    doors.push({ out: { x: p[0], z: p[2] }, inn: { x: q[0], z: q[2] }, yaw: Math.atan2(nx, nz) });
  }
  for (const o of openings) {
    const [l0, l1] = [o.at - o.w / 2, o.at + o.w / 2];
    const f = o.frame ?? WHITE;
    // Reveals
    for (const l of [l0, l1]) inn.quad(at(l, o.y0, 0), at(l, o.y0, thick), at(l, o.y1, thick), at(l, o.y1, 0), WHITE);
    inn.quad(at(l0, o.y1, 0), at(l1, o.y1, 0), at(l1, o.y1, thick), at(l0, o.y1, thick), WHITE);
    if (!o.door) inn.quad(at(l0, o.y0, 0), at(l1, o.y0, 0), at(l1, o.y0, thick), at(l0, o.y0, thick), WHITE);
    const bar = (m0: number, m1: number, y0: number, y1: number) => {
      out.quad(at(m0, y0, 0.08), at(m1, y0, 0.08), at(m1, y1, 0.08), at(m0, y1, 0.08), f);
      inn.quad(at(m1, y0, 0.12), at(m0, y0, 0.12), at(m0, y1, 0.12), at(m1, y1, 0.12), f);
    };
    if (o.door) {
      // Leaves stand open against the inside wall; the frame stays
      bar(l0, l0 + 0.07, o.y0, o.y1);
      bar(l1 - 0.07, l1, o.y0, o.y1);
      bar(l0, l1, o.y1 - 0.08, o.y1);
      const leaf = Math.min(1.1, o.w > 1.3 ? o.w / 2 : o.w) - 0.04;
      for (const [s, l] of o.w > 1.3 ? [[-1, l0], [1, l1]] : [[-1, l0]]) {
        const m = [at(l + s * 0.04, 0, thick + 0.02), at(l + s * (leaf * 0.35), 0, thick + leaf * 0.9)];
        const P = (k: number, y: number) => [m[k][0], y, m[k][2]];
        inn.quad(P(0, o.y0 + 0.05), P(1, o.y0 + 0.05), P(1, o.y0 + 0.9), P(0, o.y0 + 0.9), f);
        inn.quad(P(0, o.y1 - 0.2), P(1, o.y1 - 0.2), P(1, o.y1 - 0.08), P(0, o.y1 - 0.08), f);
        inn.pane(P(0, o.y0 + 0.9), P(1, o.y0 + 0.9), P(1, o.y1 - 0.2), P(0, o.y1 - 0.2), 0xb8c8d0);
      }
      continue;
    }
    bar(l0, l1, o.y0, o.y0 + 0.07);
    bar(l0, l1, o.y1 - 0.07, o.y1);
    const n = Math.max(1, Math.round(o.w / 0.95));
    for (let k = 0; k <= n; k++) {
      const m = l0 + ((l1 - l0 - 0.07) * k) / n;
      bar(m, m + 0.07, o.y0, o.y1);
    }
    out.pane(at(l0, o.y0, 0.1), at(l1, o.y0, 0.1), at(l1, o.y1, 0.1), at(l0, o.y1, 0.1), 0x8fa8b6);
    out.quad(at(l0 - 0.08, o.y0 - 0.04, -0.09), at(l1 + 0.08, o.y0 - 0.04, -0.09), at(l1 + 0.08, o.y0, 0), at(l0 - 0.08, o.y0, 0), 0xc9c5bb);
  }
}

/** Thin inner wall seen from both sides, in a local frame. */
export function partition(k: Kit, g: Place, addWall: AddWall, a: Pt, b: Pt, h: number, col: number, door?: { at: number; w: number }): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const at = (l: number): Pt => [a[0] + ((b[0] - a[0]) * l) / len, a[1] + ((b[1] - a[1]) * l) / len];
  const ry = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  const piece = (l0: number, l1: number, y0: number, y1: number) => {
    const m = at((l0 + l1) / 2);
    g.box(l1 - l0, y1 - y0, 0.16, m[0], y0, m[1], col, 0, ry);
    if (y0 > 0) return;
    const [p, q] = [g.p(at(l0)[0], 0, at(l0)[1]), g.p(at(l1)[0], 0, at(l1)[1])];
    addWall(p[0], p[2], q[0], q[2], 0.16, 9);
  };
  if (!door) return piece(0, len, 0, h);
  piece(0, door.at - door.w / 2, 0, h);
  piece(door.at + door.w / 2, len, 0, h);
  piece(door.at - door.w / 2, door.at + door.w / 2, 2.1, h);
  void k;
}

/** Flat floor or ceiling over a polygon of world points. */
export function plate(k: Kit, pts: Pt[], y: number, col: number): void {
  k.at(0, 0, 0).flat(pts, y, col);
}

export function chair(g: Place, x: number, z: number, ry: number, seat: number, legs = 0x5b4632): void {
  const [c, s] = [Math.cos(ry), Math.sin(ry)];
  const at = (u: number, v: number): Pt => [x + u * c + v * s, z - u * s + v * c];
  const b = at(0, -0.2);
  g.box(0.42, 0.05, 0.42, x, 0.44, z, seat, 0, ry).box(0.42, 0.42, 0.04, b[0], 0.52, b[1], seat, 0, ry);
  for (const [u, v] of [[-0.18, 0.18], [0.18, 0.18], [-0.18, -0.18], [0.18, -0.18]]) g.box(0.035, 0.44, 0.035, ...((p: Pt): [number, number, number] => [p[0], 0, p[1]])(at(u, v)), legs, 0, ry);
}

/** Solid furniture: a box that also stops people. */
export function block(g: Place, addWall: AddWall, w: number, h: number, d: number, x: number, z: number, col: number, top = h): void {
  g.box(w, h, d, x, 0, z, col);
  const long = w >= d;
  const [p, q] = long ? [g.p(x - w / 2, 0, z), g.p(x + w / 2, 0, z)] : [g.p(x, 0, z - d / 2), g.p(x, 0, z + d / 2)];
  addWall(p[0], p[2], q[0], q[2], long ? d : w, top);
}

/**
 * Rooms that can be walked into. Outlines, heights, doors and windows follow the survey and the municipal
 * photographs where those show them. What is known from inside: the hall has a stage where balls are held, a kitchen
 * renovated in grey tiles and steel, and the village library; how they lie inside the walls is a reconstruction.
 */
export function buildInteriors(map: GajaryMapData, addWall: AddWall, lamps: { x: number; y: number; z: number }[], places?: TownPlaces, deck: (x: number, z: number) => number = () => 0): {cellars: Cellar[]; belts: Belt[]; venues: VenuePlan[]; kits: { kit: Kit; near: boolean }[]; rooms: Room[]; platforms: Platform[]; pub: PubPlan | null; doors: Door[]; shops: ShopPlan[]; bars: BarPlan[]; home: HomePlan | null; flat: HomePlan | null; barber: BarberPlan | null; signs: THREE.Group } {
  doors = [];
  const signs = new THREE.Group();
  const out = new Kit(), inn = new Kit(true);
  const rooms: Room[] = [], platforms: Platform[] = [], cellars: Cellar[] = [], belts: Belt[] = [];
  const outline = (id: number): Pt[] | null => map.buildings.find((b) => b.id === id)?.pts ?? null;

  const hall = outline(ENTERABLE.hall);
  if (hall) {
    const [SE, NE, NW, SW] = hall;
    buildHall(out, inn, addWall, platforms, lamps, NW, NE, SE, SW);
    rooms.push({ id: 'hall', sk: 'Spoločenský dom Gajary', en: 'Gajary Community Hall', pts: hall, top: 6.2 });
  }
  const farewell = outline(ENTERABLE.farewell);
  if (farewell) {
    buildFarewell(out, inn, addWall, lamps, farewell);
    rooms.push({ id: 'farewell', sk: 'Dom smútku', en: 'Funeral Hall', pts: farewell, top: 5.6 });
  }
  const pub = outline(ENTERABLE.pub);
  let plan: PubPlan | null = null;
  if (pub) {
    plan = buildPub(out, inn, addWall, lamps, pub);
    rooms.push({ id: 'pub', sk: 'Pohostinstvo Matelko', en: 'Matelko Pub', pts: pub, top: 3.1 });
  }
  const stand = outline(ENTERABLE.stand);
  if (stand) rooms.push({ id: 'stand', sk: 'Tribúna ŠK Gajary', en: 'ŠK Gajary grandstand', pts: stand, top: 4.95 });
  const shed = outline(ENTERABLE.shed);
  if (shed) rooms.push({ id: 'shed', sk: 'Prístrešok ŠK Gajary', en: 'ŠK Gajary shed', pts: shed, top: 3.9 });
  rooms.push(...buildSchool(out, inn, addWall, lamps, outline));
  const { rooms: shopRooms, shops } = buildShops(map, out, inn, addWall, lamps, signs);
  const venues = buildVenues({ map, out, inn, addWall, signs }, lamps, platforms);
  rooms.push(...shopRooms, ...venues.rooms);
  const flat = buildFlat(map, inn, addWall, platforms, lamps, signs);
  if (flat) rooms.push(flat.room);
  const church = buildChurchInterior(map, inn, addWall, platforms, lamps, signs);
  if (church) {
    rooms.push(church.room);
    doors.push(church.door);
  }
  const bars = venues.bars, own: VenuePlan[] = [];
  places?.build({ map, out, inn, addWall, signs, platforms, lamps, rooms, shops, bars, venues: own, deck, cellars, belts });
  return { cellars, belts, venues: own, kits: [{ kit: out, near: false }, { kit: inn, near: true }], rooms, platforms, pub: plan, doors, shops, bars, home: venues.home, flat: flat?.plan ?? null, barber: venues.barber, signs };
}

/** Spoločenský dom, Skuteckého 59. Local frame: X from the west gable eastwards, Z from the north side southwards. */
function buildHall(out: Kit, inn: Kit, addWall: AddWall, platforms: Platform[], lamps: { x: number; y: number; z: number }[], NW: Pt, NE: Pt, SE: Pt, SW: Pt): void {
  const L = Math.hypot(NE[0] - NW[0], NE[1] - NW[1]), W = Math.hypot(SW[0] - NW[0], SW[1] - NW[1]);
  const yaw = Math.atan2(-(NE[1] - NW[1]), NE[0] - NW[0]);
  const o = out.at(NW[0], NW[1], yaw), g = inn.at(NW[0], NW[1], yaw);
  const H = 8.1, C = 6.2, LOW = 3.1;
  // Outside after the photograph on gajary.sk/obecne-budovy and the orthophoto of 2025; measured in the photograph to about 0.2 m
  const YELLOW = 0xe8c876, CLAD = 0x8f3130, BAND = 1.25, RISE = 2.12;
  const skin = { out: 0xefe8cd, inn: 0xf0ead9, plinth: 0x9c9890 };
  const HIGH = Array.from({ length: 7 }, (_, i) => 10.15 + i * 2.17), GABLE = Array.from({ length: 6 }, (_, i) => 9.7 + i * 1.53);
  const tall = (at: number): Opening => ({ at, w: 1.1, y0: 2, y1: 5.8 });
  // North, along Skuteckého: on no picture; the hall gets its light from both sides, so the windows of the south side again (estimated)
  const north = HIGH.map(tall);
  wall(out, inn, addWall, NW, NE, H, skin, north, C);
  // East gable: stage door, its landing is seen from the air
  wall(out, inn, addWall, NE, SE, H, skin, [{ at: 4.6, w: 1.1, y0: 0, y1: 2.2, door: true, frame: 0x6b4630 }], C);
  // South: small kitchen door under a sheet canopy, seven tall windows
  const south = [{ at: L - 6.2, w: 1.1, y0: 0, y1: 2.3, door: true }, ...HIGH.map((x) => tall(L - x))];
  wall(out, inn, addWall, SE, SW, H, skin, south, C);
  // West gable towards the church: six windows above, six small ones below, the porch at the north corner
  const west = GABLE.flatMap((z): Opening[] => [{ at: W - z, w: 1.05, y0: 4.2, y1: 6.27 }, { at: W - z, w: 1.05, y0: 1.9, y1: 2.35 }]);
  wall(out, inn, addWall, SW, NW, H, skin, [...west, { at: W - 2.5, w: 1.9, y0: 0, y1: 2.4, door: true }], C);
  /** Strip on a wall from a to b, `off` in front of it. */
  const strip = (a: Pt, b: Pt, l0: number, l1: number, y: [number, number, number, number], col: number, off = 0.02) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    const p = (m: number, h: number) => [a[0] + dx * m + dz * off, h, a[1] + dz * m - dx * off];
    out.quad(p(l0, y[0]), p(l1, y[1]), p(l1, y[2]), p(l0, y[3]), col);
  };
  // Dark yellow band under the eaves, on the gables along the slope of the roof, with the red edge above it
  for (const [a, b] of [[NW, NE], [SE, SW]] as [Pt, Pt][]) strip(a, b, 0, L, [H - BAND, H - BAND, H, H], YELLOW);
  for (const [a, b] of [[SW, NW], [NE, SE]] as [Pt, Pt][]) {
    const m = W / 2, top = H + RISE;
    strip(a, b, 0, m, [H - BAND, top - BAND, top, H], YELLOW, 0.03);
    strip(a, b, m, W, [top - BAND, H - BAND, H, top], YELLOW, 0.03);
    strip(a, b, 0, m, [H - 0.12, top - 0.12, top + 0.1, H + 0.1], CLAD, 0.14);
    strip(a, b, m, W, [top - 0.12, H - 0.12, H + 0.1, top + 0.1], CLAD, 0.14);
  }
  // Painted surrounds
  const surround = (a: Pt, b: Pt, list: Opening[], w = 0.2) => {
    for (const { at, w: wide, y0, y1 } of list) {
      const l0 = at - wide / 2, l1 = at + wide / 2;
      strip(a, b, l0 - w, l0, [y0, y0, y1 + 0.12, y1 + 0.12], YELLOW);
      strip(a, b, l1, l1 + w, [y0, y0, y1 + 0.12, y1 + 0.12], YELLOW);
      strip(a, b, l0, l1, [y1, y1, y1 + 0.12, y1 + 0.12], YELLOW);
    }
  };
  surround(SW, NW, west);
  surround(SE, SW, south, 0.13);
  surround(NW, NE, north, 0.13);
  // Canopy of the kitchen door hangs on two rods
  o.box(2.1, 0.08, 1.1, 6.2, 2.62, W + 0.55, CLAD, 0.16).box(1.5, 0.16, 0.9, 6.2, 0, W + 0.5, 0xb6b2a8);
  for (const s of [-0.85, 0.85]) o.bar([6.2 + s, 3.7, W + 0.03], [6.2 + s, 2.62, W + 0.95], 0.02, CLAD);
  // Downpipe with a yellow foot, floodlight at the corner
  for (const [x, z] of [[0.18, W + 0.1], [L - 0.18, W + 0.1], [L - 0.18, -0.1]]) o.cyl(0.06, 0.06, H - 1.5, x, 1.4, z, 0xe9e7e0, 8).cyl(0.075, 0.075, 1.4, x, 0, z, YELLOW, 8);
  o.box(0.45, 0.16, 0.3, -0.25, 5.1, W - 0.1, 0xe9ebec, 0.3);
  // Aerial and vent on the roof, where the orthophoto has them
  o.cyl(0.03, 0.04, 2.9, 2, H + 1.7, 11.6, 0x8b8f92, 6).box(0.9, 0.03, 0.03, 2, H + 4.2, 11.6, 0x8b8f92).box(0.03, 0.03, 0.7, 2, H + 3.8, 11.6, 0x8b8f92);
  o.cyl(0.14, 0.14, 0.9, 30, H + 1.2, 13, 0x6f3a34, 8);
  // White canopy on the north side and the landing of the stage door, both seen from the air only: heights estimated
  o.box(3.2, 0.1, 1.1, 6.4, 2.7, -0.55, 0xe4e6e6).box(1.1, 2.15, 0.06, 6.4, 0.1, -0.02, 0xdfe1e0);
  for (const s of [-1.5, 1.5]) o.bar([6.4 + s, 3.4, -0.03], [6.4 + s, 2.75, -1], 0.02, STEEL);
  o.box(1.6, 0.16, 3.4, L + 0.85, 0, 4.6, 0xb6b2a8);

  // Porch at the north end of the west gable: small red gable roof, yellow band, recessed glass door, window in the side towards the south
  {
    const Q = (x: number, z: number): Pt => { const q = o.p(x, 0, z); return [q[0], q[2]]; };
    const D = -3, B = 5, eave = 3.7, apex = 5.15, m = B / 2;
    const [pa, pb, pc, pd] = [Q(0, B), Q(D, B), Q(D, 0), Q(0, 0)];
    const side: Opening[] = [{ at: 1.6, w: 0.9, y0: 0.9, y1: 2.5 }];
    wall(out, inn, addWall, pa, pb, eave, skin, side, 3.1, 0.2);
    wall(out, inn, addWall, pb, pc, eave, skin, [{ at: m, w: 2, y0: 0, y1: 2.6, door: true }], 3.1, 0.35);
    wall(out, inn, addWall, pc, pd, eave, skin, [], 3.1, 0.2);
    surround(pa, pb, side);
    surround(pb, pc, [{ at: m, w: 2, y0: 0, y1: 2.6 }], 0.24);
    strip(pa, pb, 0, -D, [eave - 0.6, eave - 0.6, eave, eave], YELLOW);
    strip(pc, pd, 0, -D, [eave - 0.6, eave - 0.6, eave, eave], YELLOW);
    strip(pb, pc, 0, m, [eave - 0.6, eave - 0.6, apex, eave], YELLOW);
    strip(pb, pc, m, B, [eave - 0.6, eave - 0.6, eave, apex], YELLOW);
    const slope = Math.hypot(m + 0.3, apex - eave), tilt = Math.atan2(apex - eave, m + 0.3);
    for (const s of [-1, 1]) o.box(-D + 0.35, 0.09, slope, D / 2 - 0.17, (apex + eave) / 2 - 0.06, m + (s * (m + 0.3)) / 2, CLAD, s * tilt);
    plate(inn, [Q(D + 0.3, 0.2), Q(0, 0.2), Q(0, B - 0.2), Q(D + 0.3, B - 0.2)], 0.12, 0xc9bda6);
    plate(inn, [Q(D + 0.3, 0.2), Q(0, 0.2), Q(0, B - 0.2), Q(D + 0.3, B - 0.2)], 3.05, 0xf1efe8);
    // Newer than the photograph: a red canopy beside the porch and the light ramp in front, from the orthophoto
    o.box(1.9, 0.08, 3.4, -1, 2.75, B + 1.75, CLAD, 0, 0);
    for (const z of [B + 0.3, B + 3.2]) o.cyl(0.04, 0.04, 2.75, -1.85, 0, z, STEEL, 8);
    o.box(1.9, 0.06, 7.6, D - 1.15, 0, 5, 0xc9c6bd);
    for (const x of [D - 0.3, D - 2]) {
      o.bar([x, 0.95, 4], [x, 0.95, 8.7], 0.025, STEEL).bar([x, 0.55, 4], [x, 0.55, 8.7], 0.02, STEEL);
      for (const z of [4, 5.6, 7.2, 8.7]) o.bar([x, 0, z], [x, 0.95, z], 0.022, STEEL);
    }
  }

  // Floors and ceilings
  const P = (x: number, z: number): Pt => { const q = g.p(x, 0, z); return [q[0], q[2]]; };
  const rect = (x0: number, z0: number, x1: number, z1: number): Pt[] => [P(x0, z0), P(x1, z0), P(x1, z1), P(x0, z1)];
  const X = 9.4, S = 27.4, T = 0.3;
  plate(inn, rect(X, T, S, W - T), 0.12, PARQUET);
  for (let x = X + 1.2; x < S; x += 1.2) g.flat([[x, T], [x + 0.02, T], [x + 0.02, W - T], [x, W - T]], 0.125, 0x8d6237);
  plate(inn, rect(T, T, X, 7), 0.12, 0xc9bda6);
  plate(inn, rect(T, 7, X, 12.6), 0.12, 0x9d7a55);
  plate(inn, rect(T, 12.6, X, W - T), 0.12, 0x7a5a48);
  plate(inn, rect(X, T, L - T, W - T), C, 0xf4f1e8);
  plate(inn, rect(T, T, X, W - T), LOW, 0xf1efe8);
  // Upper rooms behind the west gable stay closed
  partition(inn, g, addWall, [X, T], [X, W - T], C, 0xf0ead9, { at: 3.4, w: 1.9 });
  partition(inn, g, addWall, [T, 7], [X, 7], LOW, 0xe6e9e2, { at: 6.6, w: 1.1 });
  partition(inn, g, addWall, [T, 12.6], [X, 12.6], LOW, 0xe9ebec);

  // Foyer: coat racks, notice board, old photographs
  block(g, addWall, 3.4, 0.08, 0.35, 6.9, 0.62, 0x6b4630, 1.6);
  g.box(3.4, 0.06, 0.06, 6.9, 1.75, 0.5, 0x6b4630);
  for (let i = 0; i < 9; i++) g.box(0.22, 0.75, 0.1, 5.5 + i * 0.35, 0.95, 0.56, [0x39465c, 0x6f2f2f, 0x55613c, 0x2b2d31, 0x8a8378][i % 5]);
  g.box(0.06, 1.1, 1.9, 0.36, 1.1, 4.4, 0x5b4632).box(0.07, 0.95, 1.75, 0.37, 1.17, 4.4, 0xc9b48a);
  for (let i = 0; i < 4; i++) g.box(0.08, 0.32, 0.26, 0.38, 1.2 + (i % 2) * 0.45, 3.8 + i * 0.4, [0xf4f3ee, 0xf2df8a, 0xcfe3f2, 0xf0c5b8][i]);

  // Library
  for (let i = 0; i < 4; i++) {
    const x = 1.6 + i * 1.75;
    block(g, addWall, 1.5, 0.1, 0.34, x, 12.3, 0x8a6a45, 2.1);
    for (let r = 0; r < 5; r++) {
      g.box(1.5, 0.04, 0.32, x, 0.3 + r * 0.38, 12.3, 0x8a6a45);
      for (let k = 0; k < 17; k++) {
        const n = (i * 53 + r * 31 + k * 17) % 97;
        g.box(0.06, 0.2 + (n % 5) * 0.02, 0.2, x - 0.68 + k * 0.083, 0.34 + r * 0.38, 12.28, [0x7a2e2b, 0x27466b, 0x3f5d3b, 0xc9a14a, 0xe5dfd0, 0x5c3a5f, 0x8a4a22][n % 7]);
      }
    }
    for (const e of [-0.76, 0.76]) g.box(0.04, 2.1, 0.34, x + e, 0, 12.3, 0x7a5a38);
  }
  block(g, addWall, 1.6, 0.76, 0.8, 7.6, 9.4, 0xb08251);
  chair(g, 7.6, 10.2, Math.PI, 0x3b5b7c);
  for (const [x, z] of [[2, 9.4], [4.4, 9.4]]) {
    g.box(1.1, 0.05, 0.8, x, 0.7, z, 0xc79a63).box(0.1, 0.7, 0.1, x, 0, z, 0x5b4632);
    chair(g, x - 0.75, z, Math.PI / 2, 0x3b5b7c);
    chair(g, x + 0.75, z, -Math.PI / 2, 0x3b5b7c);
  }

  // Kitchen: light grey tiles, stainless steel, serving hatch towards the hall
  g.box(8.9, 1.9, 0.03, 4.85, 0.16, W - 0.33, 0xd2d5d7);
  block(g, addWall, 5.2, 0.9, 0.75, 5.9, W - 0.75, 0xc4c8cb);
  for (let i = 0; i < 4; i++) g.cyl(0.13, 0.13, 0.03, 4.3 + i * 0.5, 0.91, W - 0.75, 0x2b2d31, 10);
  g.cyl(0.2, 0.2, 0.3, 4.55, 0.94, W - 0.72, 0xdfe2e4, 12).box(2.2, 0.5, 0.8, 5, 2.1, W - 0.75, 0xaeb3b7);
  block(g, addWall, 0.75, 0.9, 4.2, 8.9, 16, 0xc4c8cb);
  block(g, addWall, 2.6, 0.9, 1, 4.6, 16, 0xcfd3d6);
  block(g, addWall, 0.8, 2, 0.75, 0.8, 13.4, 0xe6e9ea);
  block(g, addWall, 0.8, 2, 0.75, 1.7, 13.4, 0xdfe2e4);
  for (let i = 0; i < 12; i++) g.cyl(0.12, 0.12, 0.012 * (3 + (i % 4)), 3.6 + (i % 6) * 0.4, 0.91, 15.8 + Math.floor(i / 6) * 0.4, 0xf6f6f3, 10);
  partition(inn, g, addWall, [X, 12.6], [X, 12.7], LOW, 0xe9ebec);

  // Hall: round tables laid for a ball, chandeliers, curtains by the tall windows
  for (let i = 0; i < 4; i++) for (const z of [3.6, W - 3.6]) {
    const x = 12 + i * 3.8;
    g.cyl(0.78, 0.78, 0.04, x, 0.72, z, 0xfaf9f5, 16).cyl(0.76, 0.8, 0.34, x, 0.39, z, 0xf4f2ec, 16).cyl(0.06, 0.06, 0.4, x, 0, z, 0x4a4038, 6);
    g.cyl(0.05, 0.04, 0.18, x, 0.76, z, 0xe8e4da, 6).plant(i % 2 ? 'red' : 'pink', x, 0.86, z, 0.36, 0.34);
    const [p, q] = [g.p(x - 0.55, 0, z), g.p(x + 0.55, 0, z)];
    addWall(p[0], p[2], q[0], q[2], 1.1, 0.8);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      chair(g, x + Math.sin(a) * 1.15, z + Math.cos(a) * 1.15, a + Math.PI, 0x8c2f33);
    }
  }
  for (let i = 0; i < 3; i++) {
    const x = 13 + i * 5.6, c = g.p(x, 0, W / 2);
    g.cyl(0.02, 0.02, 1, x, C - 1, W / 2, 0xc8a85a, 5).cyl(0.75, 0.75, 0.05, x, C - 1.05, W / 2, 0xc8a85a, 14);
    for (let k = 0; k < 8; k++) g.ball(0.1, x + Math.cos(k * 0.785) * 0.72, C - 0.92, W / 2 + Math.sin(k * 0.785) * 0.72, 0xfff6d8, 1.2, 6);
    lamps.push({ x: c[0], y: 4.6, z: c[2] });
  }
  for (const z of [0.42, W - 0.42]) for (const m of HIGH) for (const e of [-0.72, 0.72]) g.box(0.3, 4.9, 0.1, m + e, 1, z, 0x8c2f33);
  // Wood panelling
  for (const z of [0.33, W - 0.33]) g.box(S - X, 0.9, 0.03, (S + X) / 2, 0.16, z, 0x9a6d40);

  // Stage with red curtains, backdrop and steps on both sides
  const st = 1.05;
  g.box(L - T - S, st, W - 2 * T, (L - T + S) / 2, 0, W / 2, 0x7d5230);
  g.flat([[S, T], [L - T, T], [L - T, W - T], [S, W - T]], st + 0.01, 0xa87b4a);
  const front: [Pt, Pt] = [P(S, 3), P(S, W - 3)];
  addWall(front[0][0], front[0][1], front[1][0], front[1][1], 0.2, st);
  const mid = g.p((S + L - T) / 2, 0, W / 2);
  platforms.push({ x: mid[0], z: mid[2], yaw, hw: (L - T - S) / 2, hd: W / 2 - T, y0: st, y1: st });
  for (const [z, s] of [[1.7, 1], [W - 1.7, -1]]) {
    for (let k = 0; k < 5; k++) g.box(0.3, (st * (k + 1)) / 5, 1.5, S - 1.35 + k * 0.3, 0, z, 0x8d6237);
    const c = g.p(S - 0.75, 0, z);
    platforms.push({ x: c[0], z: c[2], yaw: yaw - Math.PI / 2, hw: 0.8, hd: 0.75, y0: st / 5, y1: st, steps: 5 });
    void s;
  }
  for (const z of [1.6, W - 1.6]) for (let k = 0; k < 6; k++) g.box(0.24, C - st, 0.36, S + 0.35 + (k % 2) * 0.12, st, z + (k - 2.5) * 0.36, k % 2 ? 0x7d1f26 : 0x93262e);
  for (let k = 0; k < 46; k++) g.box(0.16, 0.8, 0.44, S + 0.3 + (k % 2) * 0.08, C - 0.8, T + 0.2 + k * 0.43, k % 2 ? 0x7d1f26 : 0x93262e);
  g.box(0.04, 3.6, W - 6, L - T - 0.06, st + 0.4, W / 2, 0x2f4d7a);
  // Municipal shield: green with a golden plough share and grapes simplified to plain shapes
  g.box(0.06, 1.5, 1.2, L - T - 0.1, st + 1.5, W / 2, 0xf4f2ec).box(0.08, 1.34, 1.04, L - T - 0.1, st + 1.58, W / 2, 0x2b6a3e).box(0.1, 0.16, 0.7, L - T - 0.1, st + 2.1, W / 2, 0xd9b04c).box(0.1, 0.7, 0.16, L - T - 0.1, st + 1.85, W / 2, 0xd9b04c);
  // Piano, loudspeakers, microphone
  g.box(0.7, 1.2, 1.5, L - 2, st, 4.4, 0x1c1a1a).box(0.3, 0.06, 1.4, L - 2.5, st + 0.72, 4.4, 0xf4f3ee);
  for (const z of [4, W - 4]) g.box(0.5, 1.3, 0.55, S + 1, st, z, 0x1d1f22);
  g.cyl(0.14, 0.14, 0.03, S + 1.3, st, W / 2, 0x26282b, 8).bar([S + 1.3, st, W / 2], [S + 1.3, st + 1.45, W / 2], 0.015, 0x26282b).ball(0.05, S + 1.3, st + 1.48, W / 2, 0x4d5054);
  // Ceiling lights of the low rooms
  for (const [x, z] of [[3, 3.6], [7, 3.6], [2.6, 9.8], [6.8, 9.8], [3, 16.4], [7, 16.4]]) g.box(1.2, 0.05, 0.3, x, LOW - 0.06, z, 0xffffff);
  const f = g.p(5, 0, 5);
  lamps.push({ x: f[0], y: 2.7, z: f[2] });
}

/** Dom smútku: high ceremony hall beside the cemetery gate. */
function buildFarewell(out: Kit, inn: Kit, addWall: AddWall, lamps: { x: number; y: number; z: number }[], [SW, SE, NE, NW]: Pt[]): void {
  // Local frame: X from the west wall to the entrance side, Z from the north end southwards
  const yaw = Math.atan2(-(NE[1] - NW[1]), NE[0] - NW[0]);
  const W = Math.hypot(NE[0] - NW[0], NE[1] - NW[1]), L = Math.hypot(SW[0] - NW[0], SW[1] - NW[1]);
  const g = inn.at(NW[0], NW[1], yaw), o = out.at(NW[0], NW[1], yaw);
  const H = 7.03, C = 5.6, skin = { out: 0xe0d8cc, inn: 0xece6da, plinth: 0x8d857a };
  const brown = 0x5a4334;
  wall(out, inn, addWall, NW, NE, H, skin, [], C);
  wall(out, inn, addWall, NE, SE, H, skin, [
    { at: 4.2, w: 2.4, y0: 0.6, y1: 4.6, frame: brown }, { at: L / 2, w: 2.2, y0: 0, y1: 2.5, door: true, frame: brown }, { at: L / 2, w: 2.2, y0: 2.6, y1: 4.6, frame: brown },
    { at: L - 4.2, w: 2.4, y0: 0.6, y1: 4.6, frame: brown },
  ], C);
  wall(out, inn, addWall, SE, SW, H, skin, [{ at: W / 2, w: 3, y0: 1, y1: 4.6, frame: brown }], C);
  wall(out, inn, addWall, SW, NW, H, skin, [], C);
  o.box(1.9, 0.16, 4, W + 0.95, 2.95, L / 2, 0x6e7172);
  for (const z of [-1.8, 1.8]) o.box(0.14, 2.95, 0.14, W + 1.7, 0, L / 2 + z, 0x5d6468);
  const T = 0.3, floor: Pt[] = [NW, NE, SE, SW];
  plate(inn, floor, 0.13, 0xb7b0a3);
  plate(inn, floor, C, 0xf3f0e9);
  g.flat([[W / 2 - 0.8, 3.8], [W / 2 + 0.8, 3.8], [W / 2 + 0.8, L - T], [W / 2 - 0.8, L - T]], 0.14, 0x6d2f32);
  // Bier on a low step, cross, candles, wreaths
  g.box(6.4, 0.18, 3, W / 2, 0, 1.9, 0x8d857a);
  block(g, addWall, 2.3, 0.75, 0.95, W / 2, 2, 0x4a3426);
  g.box(2.5, 0.1, 1.1, W / 2, 0.75, 2, 0xf4f1e8);
  g.box(0.16, 2.7, 0.08, W / 2, 1.9, T + 0.08, brown).box(1.4, 0.16, 0.08, W / 2, 3.7, T + 0.08, brown);
  g.box(7.6, 3.9, 0.05, W / 2, 0.6, T + 0.03, 0xcfc4ae);
  for (const s of [-1, 1]) {
    for (const x of [1.9, 2.6]) {
      g.cyl(0.13, 0.05, 0.05, W / 2 + s * x, 0.18, 2.9, 0xb9984f, 8).cyl(0.03, 0.03, 1, W / 2 + s * x, 0.2, 2.9, 0xb9984f, 6).cyl(0.04, 0.04, 0.26, W / 2 + s * x, 1.2, 2.9, 0xf7f3e2, 6).ball(0.035, W / 2 + s * x, 1.52, 2.9, 0xffcf62, 1.8, 5);
    }
    g.plant('shrub', W / 2 + s * 3.7, 0.18, 1.3, 1.1, 1.8).plant('white', W / 2 + s * 1.7, 0.18, 1.3, 0.8, 0.8).plant('white', W / 2 + s * 2.4, 0.18, 1.5, 0.8, 0.8);
  }
  // Pews and lectern
  for (let r = 0; r < 7; r++) for (const s of [-1, 1]) {
    const x = W / 2 + s * 2.75, z = 5.2 + r * 1.15;
    // Free way in from the entrance
    if (s > 0 && Math.abs(z - L / 2) < 1.4) continue;
    g.box(3.3, 0.05, 0.4, x, 0.42, z, 0x8a5b36).box(3.3, 0.5, 0.05, x, 0.5, z + 0.22, 0x8a5b36);
    for (const e of [-1.6, 0, 1.6]) g.box(0.06, 0.95, 0.46, x + e, 0, z + 0.03, 0x6e4628);
    const [p, q] = [g.p(x - 1.6, 0, z + 0.1), g.p(x + 1.6, 0, z + 0.1)];
    addWall(p[0], p[2], q[0], q[2], 0.4, 0.95);
  }
  g.box(0.6, 1.1, 0.4, W / 2 + 3.1, 0.1, 3.6, 0x8a5b36).box(0.7, 0.04, 0.5, W / 2 + 3.1, 1.2, 3.6, 0x8a5b36, 0.25);
  for (const z of [4, 9.5, 15]) {
    g.box(0.3, 0.06, 1.6, W / 2 - 2.4, C - 0.07, z, 0xffffff).box(0.3, 0.06, 1.6, W / 2 + 2.4, C - 0.07, z, 0xffffff);
    const c = g.p(W / 2, 0, z);
    lamps.push({ x: c[0], y: 4.4, z: c[2] });
  }
}

/** Matelko, the pub in the football club's building, with a window towards the pitch. */
/** Where things happen in the pub: the counter, and the four chairs of the table in the corner. */
export interface PubPlan {
  bar: { x: number; z: number };
  table: { x: number; z: number; top: number };
  seats: { x: number; z: number; yaw: number }[];
}

function buildPub(out: Kit, inn: Kit, addWall: AddWall, lamps: { x: number; y: number; z: number }[], pts: Pt[]): PubPlan {
  // Corners 0-1 lie on the pitch side; 2-3-4-5 step back towards the street
  const [a, b] = [pts[0], pts[1]];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  // Local frame: X along the pitch side, -Z into the building
  const g = inn.at(a[0], a[1], yaw), o = out.at(a[0], a[1], yaw);
  const H = 4.86, C = 3.1, skin = { out: 0xe1e3cf, inn: 0xe9dcc0, plinth: 0x7f7a70 };
  const wood = 0x7a4f2d;
  let signed = 0;
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; signed += p[0] * q[1] - q[0] * p[1]; });
  // wall() wants the inside on the right of travel
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    // The sides next to the stand and in the inner corner have no windows
    const holes: Opening[] = i === 0
      ? [{ at: 3, w: 1.9, y0: 0.95, y1: 2.35, frame: wood }, { at: len / 2 + 0.6, w: 1.2, y0: 0, y1: 2.15, door: true, frame: wood }, { at: len - 2.6, w: 1.9, y0: 0.95, y1: 2.35, frame: wood }]
      : i === 2 ? [{ at: l / 2, w: 1.4, y0: 1, y1: 2.3, frame: wood }] : [];
    if (signed > 0) wall(out, inn, addWall, p, q, H, skin, holes, C, 0.25);
    else wall(out, inn, addWall, q, p, H, skin, holes.map((h) => ({ ...h, at: l - h.at })), C, 0.25);
  });
  plate(inn, pts, 0.13, 0x8a5d3a);
  plate(inn, pts, C, 0xe8ddc6);
  const local = (p: Pt): Pt => { const dx = p[0] - a[0], dz = p[1] - a[1]; return [dx * Math.cos(yaw) - dz * Math.sin(yaw), dx * Math.sin(yaw) + dz * Math.cos(yaw)]; };
  const depth = Math.max(...pts.map((p) => -local(p)[1]));
  // Bar along the short wall next to the changing rooms
  const barX = len - 1.9;
  block(g, addWall, 0.7, 1.1, 5, barX - 0.6, -4.6, 0x6b4224);
  g.box(0.9, 0.06, 5.2, barX - 0.6, 1.1, -4.6, 0x9a6a3c);
  for (const z of [-3.6, -4]) g.cyl(0.05, 0.05, 0.35, barX - 0.6, 1.16, z, 0xc9a449, 8).box(0.05, 0.05, 0.2, barX - 0.72, 1.45, z, 0x2b2d31);
  for (let i = 0; i < 5; i++) g.cyl(0.035, 0.04, 0.14, barX - 0.75, 1.16, -5 - i * 0.22, 0xe2b04a, 7).cyl(0.041, 0.041, 0.03, barX - 0.75, 1.3, -5 - i * 0.22, 0xfdfbf2, 7);
  for (let r = 0; r < 3; r++) {
    g.box(0.28, 0.04, 4.6, len - 0.42, 1.1 + r * 0.42, -4.6, 0x6b4224);
    for (let k = 0; k < 20; k++) g.cyl(0.035, 0.025, 0.24, len - 0.42, 1.14 + r * 0.42, -2.5 - k * 0.22, [0x3f6b3a, 0x8a5a22, 0xd8d6cc, 0x7a2e2b][(k * 7 + r) % 4], 6);
  }
  for (const z of [-2.9, -3.8, -4.7, -5.6]) g.cyl(0.17, 0.17, 0.06, barX - 1.35, 0.72, z, 0x8c2f33, 9).cyl(0.03, 0.03, 0.72, barX - 1.35, 0, z, 0x3a3d40, 5);
  // Tables, dart board, scarves in club colours, cups, television
  for (const [x, z] of [[1.7, -2], [1.7, -5], [4.8, -2.1], [4.8, -5.6]]) {
    if (-z > depth - 1.2 || !inside(g, pts, x, z)) continue;
    g.box(1.3, 0.05, 0.8, x, 0.72, z, 0xa4703f).box(0.12, 0.72, 0.5, x, 0, z, wood);
    const [p, q] = [g.p(x - 0.55, 0, z), g.p(x + 0.55, 0, z)];
    addWall(p[0], p[2], q[0], q[2], 0.6, 0.8);
    for (const s of [-1, 1]) for (const e of [-0.32, 0.32]) chair(g, x + e, z + s * 0.72, s > 0 ? Math.PI : 0, 0xa4703f, wood);
    g.cyl(0.035, 0.04, 0.14, x + 0.2, 0.77, z, 0xe2b04a, 7);
  }
  for (let i = 0; i < 4; i++) g.box(0.02, 0.24, 1, 0.28, 2.2, -1.6 - i * 1.4, i % 2 ? 0x2f62a8 : 0xd8232a).box(0.022, 0.08, 1, 0.28, 2.28, -1.6 - i * 1.4, 0xf4f3ee);
  g.box(0.06, 0.62, 1.05, 0.3, 1.45, -3.6, 0x15171a);
  g.box(1.6, 0.04, 0.25, 4, 2.45, -0.4, wood);
  for (let i = 0; i < 5; i++) g.cyl(0.05, 0.02, 0.06, 3.4 + i * 0.3, 2.49, -0.4, 0xc9a449, 7).cyl(0.03, 0.09, 0.16 + (i % 3) * 0.05, 3.4 + i * 0.3, 2.55, -0.4, 0xd9b04c, 8);
  for (const [x, z] of [[3.2, -3.2], [7.5, -4]]) {
    g.cyl(0.02, 0.02, 0.7, x, C - 0.7, z, 0x2b2d31, 4).cyl(0.26, 0.08, 0.2, x, C - 0.9, z, 0x3f6b3a, 10).ball(0.08, x, C - 0.9, z, 0xfff0c0);
    const c = g.p(x, 0, z);
    lamps.push({ x: c[0], y: 2.4, z: c[2] });
  }
  // Floor of the terrace towards the pitch; its awning and rail are in Stadium.ts
  o.box(len, 0.14, 2.6, len / 2, 0, 1.3, 0xa9a69e);
  const at = (x: number, z: number) => { const p = g.p(x, 0, z); return { x: p[0], z: p[2] }; };
  const [tx, tz] = [4.8, -2.1];
  return {
    bar: at(barX - 1.5, -4.2),
    table: { ...at(tx, tz), top: 0.77 },
    seats: ([[-0.32, 1], [0.32, 1], [-0.32, -1], [0.32, -1]] as const).map(([e, s]) => ({ ...at(tx + e, tz + s * 0.72), yaw: yaw + (s > 0 ? Math.PI : 0) })),
  };
}

const inside = (g: Place, pts: Pt[], x: number, z: number): boolean => {
  const p = g.p(x, 0, z);
  return pointInPolygon(p[0], p[2], pts);
};
