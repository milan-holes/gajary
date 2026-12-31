import { ENTERABLE, chair, partition, type Opening, type Platform, type Room } from './Interiors';
import type { Kit, Place } from './Kit';
import type { Look } from '../entities/Humanoid';
import type { AddWall } from './Fences';
import { lettering } from './Lettering';
import { FLOOR, FRONT, SOUTH, buildFuco } from './Fuco';
import { Fitter, RED, STEEL, openHouse, type Site } from './Shell';

type Spot = { x: number; z: number };

/** What the house in Pivovar costs. The price is invented. */
export const HOUSE = 1200;

/** What is sold at a counter, see BarRules.ts. */
export type Dish = 'beer' | 'wine' | 'spirit' | 'kofola' | 'sausage' | 'pizza' | 'coffee' | 'icecream' | 'soup' | 'schnitzel' | 'cheese' | 'hotdog';

export type PubGame = 'faraon' | 'sach' | 'sipky' | 'oko';

/** The barber shop: the chairs in front of the mirrors and the place on the bench, with the ways one looks there. */
export interface BarberPlan {
  chairs: [Spot, Spot];
  yaw: number;
  bench: Spot & { yaw: number };
}

/** Counter of a pub or restaurant: one stands at a spot and gets what is served there. */
export interface BarPlan {
  /** The room it is in. */
  id: string;
  spots: (Spot & { dish: Dish })[];
  keeper: Spot & { y: number; yaw: number };
  /** How the keeper looks and greets, if not like a landlord. */
  look?: Partial<Look>;
  hello?: [sk: string, en: string];
  /** Tables where something is played: where one sits down, and who already sits there. */
  games: (Spot & { id: PubGame; regulars: (Spot & { y: number; yaw: number; stands?: boolean })[] })[];
}

/** The house that is for sale: where things in it are. */
export interface HomePlan {
  /** The room. */
  id: string;
  price: number;
  /** Board in front of the house until somebody buys it. */
  board: Spot & { yaw: number };
  door: Spot & { yaw: number };
  /** Feet of the sleeper, and where one stands beside the bed. */
  bed: Spot & { y: number; yaw: number; up: Spot };
  fridge: Spot;
  sofa: Spot & { y: number; yaw: number; up: Spot };
  /** Middle of the screen, `w` by `h` metres, looking along `yaw`. */
  tv: Spot & { y: number; yaw: number; w: number; h: number };
  /** A home upstairs: where one goes in from the street and where one stands behind one's own door. */
  way?: { street: Spot & { yaw: number }; hall: Spot & { yaw: number } };
  /** Window panes that show the light outside, `w` by `h` metres. */
  panes?: (Spot & { y: number; yaw: number; w: number; h: number })[];
}

const WOOD = 0x7a4f2d, TOP = 0xa4703f;

/** Wooden table with a chair on either side, `turn`ed so that they stand along X or along Z. */
function table(g: Place, fit: Fitter, x: number, z: number, along: 'x' | 'z'): void {
  const [w, d] = along === 'x' ? [0.75, 1] : [1.2, 0.8];
  g.box(w, 0.05, d, x, 0.72, z, TOP).box(along === 'x' ? 0.12 : 0.5, 0.72, along === 'x' ? 0.5 : 0.12, x, 0, z, WOOD);
  fit.solid(x, z, w - 0.1, d - 0.1, 0.8);
  if (along === 'x') for (const s of [-1, 1]) chair(g, x + s * 0.68, z, -s * Math.PI / 2, TOP, WOOD);
  else for (const s of [-1, 1]) for (const e of [-0.3, 0.3]) chair(g, x + e, z + s * 0.72, s > 0 ? Math.PI : 0, TOP, WOOD);
}

/** Middle of the board above the floor and the line in front of it, as the World Darts Federation has them. */
const DARTS = { bull: 1.73, line: 2.37 };

/** Board on a wall that looks along −X, with its twenty fields. */
function dartboard(inn: Kit, g: Place, x: number, y: number, z: number): void {
  g.box(0.03, 0.62, 0.62, x + 0.005, y - 0.31, z, 0x3c2a1c);
  const n = 20, turn = Math.PI / n, at = (r: number, a: number, out: number) => g.p(x - out, y + Math.cos(a) * r, z + Math.sin(a) * r);
  const ring = (r0: number, r1: number, colour: (i: number) => number, out: number) => {
    for (let i = 0; i < n; i++) {
      const a = (2 * i - 1) * turn, b = (2 * i + 1) * turn;
      inn.quad(at(r0, a, out), at(r1, a, out), at(r1, b, out), at(r0, b, out), colour(i));
    }
  };
  ring(0, 0.2255, () => 0x141414, 0.03);
  ring(0.0159, 0.17, (i) => (i % 2 ? 0xe6d3a3 : 0x1f1d1b), 0.032);
  for (const [r0, r1] of [[0.099, 0.107], [0.162, 0.17]]) ring(r0, r1, (i) => (i % 2 ? 0x1f7a45 : 0xb3262b), 0.034);
  ring(0, 0.0159, () => 0x1f7a45, 0.034);
  ring(0, 0.0064, () => 0xb3262b, 0.036);
}

/** Counter along X with a board on top. */
function counter(g: Place, fit: Fitter, x0: number, x1: number, z: number, front: number): void {
  const m = (x0 + x1) / 2, l = x1 - x0;
  g.box(l, 1.08, 0.6, m, 0, z, front).box(l + 0.1, 0.06, 0.78, m, 1.08, z, 0x9a6a3c);
  for (let x = x0 + 0.3; x < x1; x += 0.6) g.box(0.5, 0.7, 0.03, x, 0.2, z + 0.31, 0x8a5730);
  fit.solid(m, z, l + 0.1, 0.75, 1.14);
}

const tap = (g: Place, x: number, z: number) => g.cyl(0.05, 0.05, 0.36, x, 1.14, z, 0xc9a449, 8).box(0.05, 0.05, 0.2, x, 1.42, z - 0.1, 0x2b2d31).box(0.24, 0.03, 0.2, x, 1.14, z - 0.12, STEEL);

function lampOver(g: Place, x: number, z: number, y: number, shade: number): void {
  g.cyl(0.02, 0.02, 0.7, x, y - 0.7, z, 0x2b2d31, 4).cyl(0.26, 0.08, 0.2, x, y - 0.9, z, shade, 10).ball(0.08, x, y - 0.9, z, 0xfff0c0);
}

/**
 * Way into the pub from Hlavná: the annex on its south side, open to the street between timber posts, with tables, and paved ground before it. In the frame of the
 * pub its outline goes from x 7.9 (wall of the house) to 13.84 and from z -2.8 to 8.5; +X looks on Hlavná. Outline, height and red gabled roof are measured, the
 * covered terrace, the paving and a table with a round shade at the corner are seen in the aerial photo of 2020-08-22. Posts, boards, furniture and sign are a guess.
 */
function terrace(site: Site, g: Place, yaw: number, h: number): void {
  const { addWall, signs } = site, [x0, x1, z0, z1] = [7.95, 13.84, -2.8, 8.5], way = 5.3, edge = x1 - 0.14;
  const solid = (a: [number, number], b: [number, number], top: number) => { const [p, q] = [g.p(a[0], 0, a[1]), g.p(b[0], 0, b[1])]; addWall(p[0], p[2], q[0], q[2], 0.16, top); };
  g.box(x1 - x0, 0.12, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2, 0xa9a297).box(4.4, 0.07, 10.6, x1 + 2.2, 0, 2.9, 0xb5afa4);
  // Boards under the roof, beams, posts
  g.box(x1 - x0, 0.04, z1 - z0, (x0 + x1) / 2, h - 0.06, (z0 + z1) / 2, 0xb98a5a).box(0.16, 0.2, z1 - z0, edge, h - 0.26, (z0 + z1) / 2, WOOD);
  for (const z of [z0 + 0.1, 1, way - 1.1, way + 1.1, z1 - 0.1]) {
    g.box(0.16, h - 0.1, 0.16, edge, 0.1, z, WOOD);
    solid([edge - 0.08, z], [edge + 0.08, z], 9);
  }
  for (const z of [z0 + 0.1, z1 - 0.1]) g.box(0.16, h - 0.1, 0.16, x0 + 0.1, 0.1, z, WOOD);
  // Boards breast-high, with the way in opposite the door
  const rail = (a: [number, number], b: [number, number]) => {
    const [w, d] = [Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])], [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (const y of [0.2, 0.44, 0.68]) g.box(Math.max(w, 0.04), 0.2, Math.max(d, 0.04), x, y, z, 0x8a5d3a);
    g.box(Math.max(w, 0.14), 0.05, Math.max(d, 0.14), x, 0.92, z, WOOD);
    solid(a, b, 0.97);
  };
  rail([edge, z0 + 0.1], [edge, way - 1.1]);
  rail([edge, way + 1.1], [edge, z1 - 0.1]);
  for (const z of [z0 + 0.1, z1 - 0.1]) rail([x0, z], [edge, z]);
  const seat = (x: number, z: number, y: number) => {
    g.box(1.5, 0.05, 0.8, x, y + 0.72, z, TOP).box(0.1, 0.72, 0.6, x - 0.55, y, z, WOOD).box(0.1, 0.72, 0.6, x + 0.55, y, z, WOOD);
    for (const s of [-1, 1]) g.box(1.5, 0.05, 0.3, x, y + 0.44, z + s * 0.68, TOP).box(0.08, 0.44, 0.24, x - 0.55, y, z + s * 0.68, WOOD).box(0.08, 0.44, 0.24, x + 0.55, y, z + s * 0.68, WOOD);
    solid([x - 0.7, z], [x + 0.7, z], 0.78);
  };
  for (const z of [-1.3, 1.6, 7.35]) seat(10.9, z, 0.12);
  // Table with a round shade in the forecourt, at the corner to Záhorácka
  seat(16.4, 7, 0.07);
  g.cyl(0.03, 0.03, 2.3, 16.4, 0.07, 7, 0xd9d6cc, 6).cyl(1.45, 0.05, 0.42, 16.4, 2.1, 7, 0x2f6b3f, 12);
  g.box(0.1, 0.9, 4.7, x1 + 0.42, h - 0.28, way - 2, 0x4e2120);
  lettering(signs, g, ['HOSTINEC U ČERMÁKA'], 4.6, 0.8, x1 + 0.49, h - 0.23, way - 2, '#6e2b2a', '#f2efe9', Math.PI / 2);
  const board = g.p(x1 + 0.3, 0, way + 1.7);
  const menu = site.out.at(board[0], board[2], yaw + Math.PI / 2 - 0.25);
  menu.box(0.62, 1, 0.05, 0, 0.1, 0, WOOD);
  lettering(signs, menu, ['PIVO'], 0.52, 0.3, 0, 0.7, 0.04, '#26302a', '#f4f1e6');
}

/** Bed, table, kitchen, sofa and television of a home seven metres wide and ten deep, in its own frame with the living room towards +Z. */
export function furnish(inn: Kit, g: Place, fit: Fitter, addWall: AddWall, yaw: number, F: number, C: number, tint: { rug: number; sofa: number; back: number; blanket: number }): Pick<HomePlan, 'bed' | 'fridge' | 'sofa' | 'tv'> {
  partition(inn, g, addWall, [-3.5, -1.25], [3.5, -1.25], C, 0xf1eadb, { at: 5.75, w: 1.1 });
  // Television on its cabinet at the left wall; the screen itself is drawn by Home.ts
  g.box(0.45, 0.5, 1.7, -3.2, 0, 2.2, WOOD).box(0.07, 0.82, 1.42, -3.3, 0.62, 2.2, 0x15171a);
  fit.solid(-3.2, 2.2, 0.45, 1.7, 1.4);
  // Sofa facing it, low table, rug
  g.flat([[-2.6, 1], [0.4, 1], [0.4, 3.4], [-2.6, 3.4]], 0.012, tint.rug).flat([[-2.45, 1.15], [0.25, 1.15], [0.25, 3.25], [-2.45, 3.25]], 0.016, 0xd8c8a4);
  g.box(0.85, 0.42, 2, 0.45, 0.04, 2.2, tint.sofa).box(0.22, 0.85, 2, 0.8, 0.04, 2.2, tint.back).box(0.85, 0.6, 0.18, 0.45, 0.04, 1.2, tint.back).box(0.85, 0.6, 0.18, 0.45, 0.04, 3.2, tint.back);
  g.box(0.12, 0.34, 0.4, 0.62, 0.46, 1.6, 0xe9c46a, 0, 0.2);
  fit.solid(0.5, 2.2, 0.8, 2.15, 0.9);
  g.box(0.5, 0.05, 0.9, -1.15, 0.36, 2.2, TOP).box(0.08, 0.36, 0.6, -1.15, 0, 2.2, WOOD).box(0.05, 0.02, 0.17, -1.1, 0.41, 2, 0x1c1d20);
  fit.solid(-1.15, 2.2, 0.4, 0.8, 0.42);
  // Kitchen under the window, refrigerator beside it
  g.box(0.6, 0.86, 1.3, 3.15, 0, 3.05, 0xf4f3ef).box(0.64, 0.05, 1.32, 3.13, 0.86, 3.05, 0x6d5a48).box(0.4, 0.02, 0.45, 3.15, 0.91, 3.35, 0x1c1d20).box(0.36, 0.03, 0.42, 3.15, 0.9, 2.75, STEEL);
  for (const z of [2.75, 3.38]) g.box(0.02, 0.7, 0.56, 2.84, 0.1, z, 0xe2ddd0);
  g.box(0.62, 1.75, 0.65, 3.13, 0, 1.75, 0xf7f8f8).box(0.02, 0.02, 0.62, 2.81, 1.15, 1.75, 0x9aa0a4).box(0.03, 0.35, 0.03, 2.8, 1.2, 1.5, 0x9aa0a4);
  fit.solid(3.15, 2.55, 0.62, 2.3, 1.7);
  // Table to eat at
  table(g, fit, -2.3, -0.2, 'x');
  g.cyl(0.12, 0.09, 0.06, -2.3, 0.77, -0.2, 0xf4f1e8, 10).ball(0.05, -2.34, 0.85, -0.2, 0xc8352c, 1, 6).ball(0.05, -2.25, 0.85, -0.16, 0xe8c83a, 1, 6);
  // Bedroom: bed with its head at the left wall, wardrobe, bedside table with a lamp
  g.box(2.1, 0.32, 1.7, -2.35, 0.08, -3.3, WOOD).box(2, 0.18, 1.6, -2.33, 0.38, -3.3, 0xf4f1ea).box(0.08, 1, 1.75, -3.42, 0, -3.3, WOOD).box(1.35, 0.06, 1.66, -1.95, 0.54, -3.3, tint.blanket);
  for (const z of [-3.72, -2.88]) g.box(0.42, 0.12, 0.62, -3.05, 0.56, z, 0xffffff);
  fit.solid(-2.35, -3.3, 2.1, 1.7, 0.6);
  g.box(1.7, 2.1, 0.55, 0.9, 0, -4.75, 0x8a5b36).box(0.02, 2, 0.02, 0.9, 0.05, -4.46, 0x4a3426).box(0.03, 0.2, 0.03, 0.82, 1, -4.46, STEEL).box(0.03, 0.2, 0.03, 0.98, 1, -4.46, STEEL);
  fit.solid(0.9, -4.75, 1.7, 0.55, 2.1);
  g.box(0.45, 0.5, 0.4, -3.2, 0, -4.55, WOOD).cyl(0.04, 0.04, 0.2, -3.2, 0.5, -4.55, 0xb9984f, 6).cyl(0.14, 0.08, 0.16, -3.2, 0.7, -4.55, 0xffe7b0, 8);
  fit.solid(-3.2, -4.55, 0.45, 0.4, 0.8);
  for (const z of [2.2, -3.2]) lampOver(g, 0, z, C, 0xe9c46a);
  return {
    bed: { ...fit.at(-1.45, -3.3), y: F + 0.62, yaw: yaw + Math.PI / 2, up: fit.at(-0.6, -3.3) },
    fridge: fit.at(2.35, 1.75), sofa: { ...fit.at(0.32, 2.2), y: F, yaw: yaw - Math.PI / 2, up: fit.at(-0.35, 3.75) },
    tv: { ...fit.at(-3.25, 2.2), y: F + 1.03, yaw: yaw + Math.PI / 2, w: 1.34, h: 0.754 },
  };
}

/**
 * Pub U Čermáka, Pizzeria Kino and the house one can buy. Outlines and heights are measured; of the rooms inside no picture could be looked at, so everything in
 * them is invented after places of this kind. The house for sale really stands there, has no address in the register, and is not really for sale.
 */
export function buildVenues(site: Site, lamps: (Spot & { y: number })[], platforms: Platform[]): { rooms: Room[]; bars: BarPlan[]; home: HomePlan | null; barber: BarberPlan | null } {
  const rooms: Room[] = [], bars: BarPlan[] = [];
  const { inn, addWall, signs } = site;
  const lamp = (fit: Fitter, x: number, z: number, y: number) => lamps.push({ ...fit.at(x, z), y });
  const window = (at: number, w: number, y0: number, y1: number, frame?: number): Opening => ({ at, w, y0, y1, frame });

  const F = 0.15;
  // The front of the frame looks on Záhorácka and has windows only; one goes in from Hlavná, through the terrace on wall 6
  const cermak = openHouse(site, ENTERABLE.cermak, { x: 372, z: 176 }, F, { out: 0xf2efe9, inn: 0xe9dcc0, plinth: 0x6e2b2a }, 3.15,
    [-8, -4.7, -1, 2.9, 6].map((x) => window(x, 1.8, 1, 2.3, WOOD)), { y0: 1, y1: 2.3, no: [0, 1, 2, 11, 12, 13], own: { 6: [{ at: 3.5, w: 1.4, y0: 0, y1: 2.2, door: true, frame: WOOD }, window(6.9, 1.8, 1, 2.3, WOOD)] } }, 0x8a5d3a, 0xe8ddc6);
  if (cermak) {
    const { up: g, fit, yaw, b } = cermak, C = 3.15 - F;
    partition(inn, g, addWall, [3.88, -0.06], [7.75, -0.06], C, 0xe9dcc0);
    g.box(0.95, 2.05, 0.05, 6, 0, 0.05, WOOD);
    counter(g, fit, -3.4, 3.2, 1.6, 0x6b4224);
    tap(g, -2.7, 1.6);
    tap(g, -2.35, 1.6);
    for (let i = 0; i < 3; i++) g.cyl(0.16, 0.16, 0.34, -1.5 + i * 0.36, 1.14, 1.5, 0x8a5a2c, 9).cyl(0.165, 0.165, 0.04, -1.5 + i * 0.36, 1.28, 1.5, 0x3a3d40, 9);
    for (let i = 0; i < 6; i++) g.cyl(0.03, 0.03, 0.07, 0 + i * 0.1, 1.14, 1.75, 0xdfe8ea, 7);
    for (let i = 0; i < 4; i++) g.cyl(0.035, 0.03, 0.24, 1.3 + i * 0.12, 1.14, 1.45, 0x3a1f14, 7);
    g.cyl(0.13, 0.13, 0.26, 2.7, 1.14, 1.6, 0xcfdcc8, 10).cyl(0.135, 0.135, 0.03, 2.7, 1.4, 1.6, 0xc4232b, 10);
    // Shelves with bottles behind the counter
    g.box(6.6, 1.9, 0.05, 0, 1, 0.2, 0x5b3a22);
    for (let r = 0; r < 3; r++) {
      g.box(6.5, 0.04, 0.26, 0, 1.12 + r * 0.55, 0.34, WOOD);
      for (let k = 0; k < 28; k++) if ((k * 5 + r) % 7) g.cyl(0.035, 0.022, 0.26, -3.1 + k * 0.23, 1.16 + r * 0.55, 0.34, [0x3f6b3a, 0x8a5a22, 0xd8d6cc, 0x7a2e2b, 0xc9b46a][(k * 7 + r) % 5], 6);
    }
    for (const x of [-2.6, -1.1, 0.4, 1.9]) g.cyl(0.17, 0.17, 0.06, x + 0.75, 0.72, 2.35, 0x8c2f33, 9).cyl(0.03, 0.03, 0.72, x + 0.75, 0, 2.35, 0x3a3d40, 5);
    for (const [x, z] of [[-7.6, 4.6], [-7.6, 7.9], [-4.4, 6.9], [3, 7], [6, 3.6]]) table(g, fit, x, z, 'z');
    // Wood on the lower part of the walls, darts, antlers, cards on a table
    g.box(17.1, 0.9, 0.03, -1.2, 0, 9.24, WOOD);
    dartboard(inn, g, 7.58, DARTS.bull, 7.4);
    g.box(0.03, 0.02, 1.1, 7.57 - DARTS.line, 0.005, 7.4, 0xf0ead8);
    for (let i = 0; i < 5; i++) g.box(0.06, 0.01, 0.09, -7.9 + i * 0.11, 0.775, 4.5 + (i % 2) * 0.1, i % 2 ? 0xf6f3e8 : 0xb3202c, 0, i);
    // Chessboard on the table by the wall, a game under way
    g.box(0.42, 0.02, 0.42, 6, 0.77, 3.6, 0x5b3a22);
    for (let i = 0; i < 64; i++) if ((i + (i >> 3)) % 2) g.box(0.046, 0.003, 0.046, 5.825 + (i & 7) * 0.05, 0.79, 3.425 + (i >> 3) * 0.05, 0xe9d9b0);
    for (const [q, r, tall, white] of [[0, 0, 0.05, 1], [4, 0, 0.09, 1], [6, 1, 0.035, 1], [5, 1, 0.035, 1], [3, 3, 0.035, 1], [2, 2, 0.06, 1], [1, 1, 0.035, 1], [4, 7, 0.09, 0], [7, 7, 0.05, 0], [3, 4, 0.035, 0], [5, 5, 0.06, 0], [6, 6, 0.035, 0], [1, 6, 0.035, 0], [0, 6, 0.035, 0]])
      g.cyl(0.017, 0.008, tall, 5.825 + q * 0.05, 0.79, 3.425 + r * 0.05, white ? 0xf4ecd8 : 0x2b2320, 7);
    lettering(signs, g, ['NA SEKERU NENALIEVAME'], 2.6, 0.3, 0, 2.72, 0.5, '#5b3a22', '#f2d9a0', 0, true);
    for (const [x, z] of [[-7.6, 6.2], [-2.6, 4.6], [2.6, 4.6], [5.8, 5.4]]) lampOver(g, x, z, C, 0x6e2b2a);
    lamp(fit, -6, 6, 2.5);
    lamp(fit, 3, 4.5, 2.5);
    const at = (x: number, dish: Dish) => ({ ...fit.at(x, 2.55), dish });
    bars.push({ id: 'cermak', keeper: { ...fit.at(-0.4, 0.95), y: F, yaw }, spots: [at(-2.6, 'beer'), at(-1.2, 'wine'), at(0.2, 'spirit'), at(1.5, 'kofola'), at(2.8, 'sausage')], games: [
      { id: 'faraon', ...fit.at(-7.6, 5.75), regulars: [-0.3, 0.3].map((e) => ({ ...fit.at(-7.6 + e, 3.88), y: F, yaw })) },
      { id: 'sach', ...fit.at(6, 4.75), regulars: [{ ...fit.at(5.7, 2.88), y: F, yaw }] },
      { id: 'sipky', ...fit.at(7.35 - DARTS.line, 7.4), regulars: [{ ...fit.at(5.6, 8.65), y: F, yaw: yaw + 2.5, stands: true }] },
      { id: 'oko', ...fit.at(-4.4, 8.05), regulars: [-0.3, 0.3].map((e) => ({ ...fit.at(-4.4 + e, 6.18), y: F, yaw })) },
    ] });
    rooms.push({ id: 'cermak', sk: 'Hostinec U Čermáka', en: 'U Čermáka pub', pts: b.pts, top: 3.1 });
    const roof = site.map.buildings.find((q) => q.id === ENTERABLE.cermakTerrace);
    if (roof) {
      terrace(site, cermak.g, yaw, roof.h);
      rooms.push({ id: 'cermakTerrace', sk: 'Terasa U Čermáka', en: 'U Čermáka terrace', pts: roof.pts, top: roof.h });
    }
  }

  const kino = openHouse(site, ENTERABLE.kino, { x: -45, z: -21 }, F, { out: 0xb9ada0, inn: 0xf0e4cf, plinth: 0x9a5b45 }, 2.8,
    [...[-0.4, -0.26, -0.13, 0.13, 0.27, 0.41].map((k) => window(k * 18.73, 1.45, 1, 2.3)), { at: 0, w: 1.7, y0: 0, y1: 2.25, door: true }], { y0: 1.2, y1: 2.2, no: [1, 2, 3] }, 0x9c5a3e, 0xe9e2d2);
  if (kino) {
    const { up: g, fit, yaw, b } = kino, C = 2.8 - F;
    counter(g, fit, 1.6, 6.4, -1.45, 0x7c3a2a);
    // Pizza oven: brick dome with a fire in it
    g.box(1.7, 0.95, 1.5, 8.1, 0, -1.95, 0x9a5b45).ball(0.85, 8.1, 0.95, -1.95, 0xb87a5a, 0.95, 10).box(0.7, 0.42, 0.1, 8.1, 0.98, -1.16, 0x1c1512).ball(0.17, 8.05, 1.08, -1.14, 0xff8a2c, 1, 6).box(0.3, 1, 0.3, 8.1, 1.65, -2.1, 0x9a5b45);
    fit.solid(8.1, -1.95, 1.7, 1.5, 1.8);
    const pie = (x: number, z: number, y: number) => {
      g.cyl(0.19, 0.19, 0.02, x, y, z, 0xf4f1e8, 12).cyl(0.17, 0.17, 0.025, x, y + 0.02, z, 0xd99a4a, 12).cyl(0.145, 0.145, 0.01, x, y + 0.045, z, 0xc8402c, 12);
      for (let i = 0; i < 5; i++) g.cyl(0.03, 0.03, 0.008, x + Math.cos(i * 1.26) * 0.08, y + 0.055, z + Math.sin(i * 1.26) * 0.08, i % 2 ? 0xf6efd0 : 0x4f8a3c, 6);
    };
    for (const x of [2.1, 2.6]) pie(x, -1.4, 1.14);
    tap(g, 5.6, -1.45);
    for (let i = 0; i < 4; i++) g.cyl(0.035, 0.03, 0.24, 4 + i * 0.12, 1.14, -1.55, 0x3a1f14, 7);
    g.box(4.6, 0.04, 0.26, 4, 1.5, -2.62, WOOD);
    for (let k = 0; k < 18; k++) g.cyl(0.035, 0.022, 0.26, 1.9 + k * 0.25, 1.54, -2.62, [0x3f6b3a, 0x7a2e2b, 0xd8d6cc][k % 3], 6);
    for (const x of [-7.7, -5.2, -2.7]) for (const z of [-2.05, 2.05]) table(g, fit, x, z, 'x');
    for (const x of [3.6, 6.1, 8.3]) table(g, fit, x, 2.05, 'x');
    pie(-5.2, 2.05, 0.77);
    // Film posters without a film: reels and a strip, for the name of the house
    for (const [x, col] of [[-6.45, 0x2f4d6a], [-3.95, 0x7a2e2b]]) g.box(0.8, 1.15, 0.03, x, 1.1, -2.8, 0x1d1e20).box(0.7, 1.05, 0.04, x, 1.15, -2.8, col).cyl(0.2, 0.2, 0.02, x, 1.7, -2.76, 0xe9d9a8, 10);
    lettering(signs, g, ['PIZZERIA KINO'], 2.8, 0.34, 4, 2.1, -2.72, '#1d1e20', '#ffffff', 0, true);
    for (const x of [-6.4, -2.2, 2, 6]) lampOver(g, x, 0.3, C, RED);
    lamp(fit, -5, 0.3, 2.2);
    lamp(fit, 4, 0.3, 2.2);
    const at = (x: number, dish: Dish) => ({ ...fit.at(x, -0.55), dish });
    bars.push({ id: 'kino', keeper: { ...fit.at(4, -2.2), y: F, yaw }, spots: [at(2.4, 'pizza'), at(4.1, 'kofola'), at(5.7, 'beer')], games: [] });
    rooms.push({ id: 'kino', sk: 'Pizzeria Kino', en: 'Pizzeria Kino', pts: b.pts, top: 2.75 });
  }

  // Doors and windows as in the user's pictures of July 2026 (Fuco.ts); how the inside is laid out is invented
  let barber: BarberPlan | null = null;
  const B = FLOOR, half = 4.72, pane = (o: { at: number; w: number }, door: boolean): Opening => ({ at: half - o.at, w: o.w, y0: B, y1: FRONT.top, door, frame: 0xa3adb4 });
  const cuts = openHouse(site, ENTERABLE.barber, { x: 150, z: -50 }, B, { out: 0xf0eee4, inn: 0xe9e6de, plinth: 0x8d8c8a }, B + 2.75,
    [pane(FRONT.door, true), pane(FRONT.panes, false)], { y0: 1, y1: 2.2, no: [1, 2, 3, 4], own: { 0: SOUTH } }, 0xd9d6cd, 0xf1efe9);
  if (cuts) {
    // The room takes the front of the house; its frame is that of the furniture, from the wall with the mirrors (W) to the windows on Skuteckého (E)
    const { yaw, b } = cuts, C = 2.75, W = -6.45, E = -0.4, [ox, oz] = cuts.world(4.87, 2.34), g = inn.at(ox, oz, yaw, B), fit = new Fitter(g, B, addWall, signs), BLACK = 0x24262a, OAK = 0x9a6a3e;
    partition(inn, g, addWall, [W - 0.08, -4.15], [W - 0.08, 4.1], C, 0xe9e6de);
    partition(inn, g, addWall, [W - 0.1, -4.2], [E + 0.1, -4.2], C, 0xe9e6de);
    for (let i = 0; i < 11; i++) for (let k = 0; k < 15; k++) if ((i + k) % 2) g.flat([[W + i * 0.55, -4.1 + k * 0.55], [W + (i + 1) * 0.55, -4.1 + k * 0.55], [W + (i + 1) * 0.55, -4.1 + (k + 1) * 0.55], [W + i * 0.55, -4.1 + (k + 1) * 0.55]], 0.008, 0x3a3d42);
    // Mirrors with a shelf below, one for each chair
    g.box(0.03, 1.1, 5.6, W + 0.03, 0, -0.6, OAK);
    for (const z of [-2, 0.8]) {
      g.box(0.05, 1.3, 1.1, W + 0.05, 1.05, z, BLACK).box(0.06, 1.2, 1, W + 0.06, 1.1, z, 0xc6d6dc).box(0.34, 0.05, 1.5, W + 0.2, 0.86, z, OAK);
      for (const e of [-0.62, 0.62]) g.box(0.05, 1.2, 0.06, W + 0.08, 1.1, z + e, 0xfff3d2);
      for (let i = 0; i < 6; i++) g.cyl(0.03, 0.024, 0.16 + (i % 3) * 0.04, W + 0.16, 0.91, z - 0.5 + i * 0.13, [0x2f62a8, 0xd9a441, 0xf0efe9, 0x3f6b3a, 0x7a2e2b, 0x1d1e21][i], 8);
      g.box(0.05, 0.03, 0.2, W + 0.24, 0.91, z + 0.42, 0xc8443a);
      // The chair: foot, seat, back with a rest for the head, arms, footboard
      const x = W + 1.35;
      g.cyl(0.3, 0.26, 0.06, x, 0, z, 0xb9bdc1, 18).cyl(0.06, 0.06, 0.32, x, 0.06, z, 0xc9ced2, 10).box(0.52, 0.12, 0.52, x, 0.36, z, 0x7a2e2b).box(0.12, 0.62, 0.5, x + 0.31, 0.46, z, 0x7a2e2b, 0).box(0.1, 0.16, 0.28, x + 0.33, 1.1, z, 0x7a2e2b);
      for (const e of [-0.3, 0.3]) g.box(0.44, 0.05, 0.07, x + 0.02, 0.68, z + e, 0xb9bdc1).box(0.05, 0.24, 0.05, x - 0.14, 0.45, z + e, 0xb9bdc1);
      g.box(0.24, 0.04, 0.4, x - 0.42, 0.12, z, 0xb9bdc1);
      fit.solid(x + 0.3, z, 0.12, 0.5, 1.1);
    }
    // Hair on the floor, a broom
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.25 + (i % 7) * 0.09; g.box(0.05, 0.006, 0.02, W + 1.35 + Math.cos(a) * r, 0.01, -2 + Math.sin(a) * r, 0x4a3322, 0, a); }
    g.bar([W + 0.25, 0, -3.9], [W + 0.12, 1.4, -4.05], 0.013, OAK, 5).box(0.32, 0.12, 0.06, W + 0.28, 0, -3.88, 0x3f6b3a);
    // Bench for those who wait, magazines, coat hooks; till by the window
    g.box(0.5, 0.42, 2.4, E - 0.32, 0, -1.6, 0x3a3d42).box(0.52, 0.07, 2.4, E - 0.32, 0.4, -1.6, 0x5b3a22).box(0.1, 0.5, 2.4, E - 0.06, 0.47, -1.6, 0x5b3a22);
    fit.solid(E - 0.32, -1.6, 0.5, 2.4, 0.9);
    g.cyl(0.26, 0.26, 0.04, E - 1.1, 0.42, -3.2, OAK, 14).cyl(0.03, 0.03, 0.42, E - 1.1, 0, -3.2, BLACK);
    for (let i = 0; i < 4; i++) g.box(0.2, 0.012, 0.27, E - 1.1 + i * 0.01, 0.46 + i * 0.012, -3.2, [0xc8443a, 0xf2d34a, 0x3b6ea8, 0xf0efe9][i], 0, i * 0.35);
    g.box(1.3, 0.95, 0.5, W + 0.95, 0, 3.4, OAK).box(1.4, 0.05, 0.6, W + 0.95, 0.95, 3.4, BLACK).box(0.3, 0.24, 0.24, W + 1.2, 1, 3.4, 0x1d2024);
    fit.solid(W + 0.95, 3.4, 1.3, 0.5, 1);
    for (let r = 0; r < 3; r++) { g.box(1.9, 0.03, 0.2, -3, 1.1 + r * 0.42, -4.08, OAK); for (let i = 0; i < 12; i++) if ((i * 5 + r) % 6) g.cyl(0.035, 0.03, 0.17, -3.82 + i * 0.15, 1.13 + r * 0.42, -4.08, [0xd9a441, 0x1d1e21, 0xf0efe9, 0x7a2e2b][(i + r) % 4], 8); }
    lettering(signs, g, ['STRIH 10 €', 'BRADA 6 €', 'KLEBETY ZADARMO'], 1.5, 0.8, E - 0.03, 1.75, 1.2, '#24262a', '#f0e6d0', -Math.PI / 2, true);
    for (const x of [-5.1, -2.4]) for (const z of [-2, 1.6]) { g.box(0.14, 0.05, 1.6, x, C - 0.06, z, 0xffffff); }
    lamp(fit, -4.6, -1.8, 2.4);
    lamp(fit, -3.4, 1.8, 2.4);
    buildFuco(site.out, signs, addWall, platforms);
    platforms.push({ ...fit.at((W + E) / 2, 0), yaw, hw: 3.15, hd: 4.3, y0: B, y1: B });
    barber = { chairs: [fit.at(W + 1.35, -2), fit.at(W + 1.35, 0.8)], yaw: yaw - Math.PI / 2, bench: { ...fit.at(E - 0.4, -1), yaw: yaw - Math.PI / 2 } };
    rooms.push({ id: 'barber', sk: 'FUČO Barber Studio', en: 'FUČO Barber Studio', pts: b.pts, top: B + 2.75 });
  }

  let home: HomePlan | null = null;
  const house = openHouse(site, ENTERABLE.home, { x: -601.7, z: 37.6 }, F, { out: 0xe7e4d8, inn: 0xf1eadb, plinth: 0x8a8178 }, 2.75,
    [window(-1.5, 1.7, 0.95, 2.2), { at: 2.3, w: 1.28, y0: 0, y1: 2.15, door: true, frame: WOOD }], { y0: 1.05, y1: 2.15, no: [3] }, 0xb08251, 0xf4f1ea);
  if (house) {
    const { up: g, fit, yaw, b } = house;
    home = {
      id: 'home', price: HOUSE, board: { ...fit.at(0.4, 6.9), yaw }, door: { ...fit.at(2.3, 6.4), yaw: yaw + Math.PI },
      ...furnish(inn, g, fit, addWall, yaw, F, 2.75 - F, { rug: 0x8c3b3b, sofa: 0x44607a, back: 0x3b556d, blanket: 0x5c7f9a }),
    };
    for (const o of [2.2, -3.2]) lamp(fit, 0, o, 2.2);
    rooms.push({ id: 'home', sk: 'Tvoj dom na Pivovare', en: 'Your house in Pivovar', pts: b.pts, top: 2.7 });
  }
  return { rooms, bars, home, barber };
}
