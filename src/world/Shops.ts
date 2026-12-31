import type * as THREE from 'three';
import type { GajaryMapData } from '../types';
import type { Look } from '../entities/Humanoid';
import type { AddWall } from './Fences';
import { ENTERABLE, partition, type Opening, type Room } from './Interiors';
import type { Kit, Place } from './Kit';
import { lettering } from './Lettering';
import { RED, STEEL, openHouse, type Fitter, type Side } from './Shell';

type Lamp = { x: number; y: number; z: number };

/** What can be taken from a shelf, in the shops of ShopRules.ts. */
export type Ware = 'roll' | 'apples' | 'kofola' | 'wafer' | 'sausage' | 'baguette' | 'coffee' | 'milk' | 'beans';

export interface ShopPlan {
  /** The room it fills. */
  id: string;
  /** Where one stands to pay. */
  till: { x: number; z: number };
  clerk: { x: number; y: number; z: number; yaw: number };
  spots: { x: number; z: number; ware: Ware }[];
  look?: Partial<Look>;
}

/** Openings of the front of a shop, in metres from the middle of its bounding box, as the photographs show them. */
const FRONT = {
  /** Hlavná: a window or door every 3.2 m. The left door leads to the butcher, the right one to the groceries. */
  coop: [-16, -12.8, -9.6, -6.4, 0, 3.2, 6.4, 12.8, 16].map((x): [number, number] => [x, 2.4]),
  coopDoors: [-3.2, 9.6],
  /** Záhradná: three windows, white double door, two shop windows. */
  east: [[-8.15, 2.3], [-5.17, 2.3], [-1.39, 2.9], [5.37, 1.9], [7.95, 1.5]] as [number, number][],
  eastDoor: 1.99,
};

/**
 * Both COOP Jednota shops and the butcher U Býka. Outline, height, windows and doors are measured or read from pictures; no picture of the inside could be
 * looked at, so rooms and furniture are a guess after shops of this kind.
 */
export function buildShops(map: GajaryMapData, out: Kit, inn: Kit, addWall: AddWall, lamps: Lamp[], signs: THREE.Group): { rooms: Room[]; shops: ShopPlan[] } {
  const rooms: Room[] = [], shops: ShopPlan[] = [];
  const site = { map, out, inn, addWall, signs };
  const open = (id: number, looksAt: { x: number; z: number }, F: number, skin: { out: number; inn: number; plinth: number }, C: number, front: Opening[], side: Side) => openHouse(site, id, looksAt, F, skin, C, front, side);
  /** Joints of the floor tiles. */
  const tiles = (g: Place, x0: number, x1: number, z0: number, z1: number) => {
    for (let x = x0; x < x1; x += 1.2) g.flat([[x, z0], [x + 0.015, z0], [x + 0.015, z1], [x, z1]], 0.006, 0x958f83);
    for (let z = z0; z < z1; z += 1.2) g.flat([[x0, z], [x1, z], [x1, z + 0.015], [x0, z + 0.015]], 0.006, 0x958f83);
  };
  const staffDoor = (g: Place, x: number, z: number) => g.box(1, 2.1, 0.05, x, 0, z, 0x8f959a).box(0.12, 0.04, 0.08, x + 0.36, 1, z + 0.04, 0x3a3f44);
  const lamp = (fit: Fitter, x: number, z: number, y: number) => lamps.push({ ...fit.at(x, z), y });

  const WINDOW = { y0: 1.05, y1: 2.75 };
  const main = open(ENTERABLE.coop, { x: 97, z: 84 }, 0.3, { out: 0xefe3ce, inn: 0xf4f1ea, plinth: 0x7c6a5a }, 3.4, [
    ...FRONT.coop.map(([at, w]): Opening => ({ at, w, ...WINDOW })), ...FRONT.coopDoors.map((at): Opening => ({ at, w: 1.8, y0: 0, y1: 2.7, door: true })),
  ], { y0: 1.2, y1: 2.8, no: [7, 12] });
  if (main) {
    const { g, up, fit, world, yaw } = main, F = 0.3;
    const W = 0xf1eee6;
    // Butcher and store are walled off from the sales room; what lies behind stays closed
    partition(inn, up, addWall, [-1.5, -2.4], [-1.5, 8.8], 3.1, W);
    partition(inn, up, addWall, [-1.5, -2.4], [19.3, -2.4], 3.1, W);
    partition(inn, up, addWall, [-11.3, 2.6], [-1.5, 2.6], 3.1, 0xcfdfe4);
    partition(inn, up, addWall, [-11.3, 2.6], [-11.3, 9], 3.1, 0xcfdfe4);
    // Blinds in the windows of the closed part
    for (const x of [-16, -12.8]) g.box(2.5, 1.8, 0.03, x, 1, 9.62, 0xd9d5c8);
    tiles(up, -1.4, 20.2, -2.3, 9.6);
    tiles(up, -11.2, -1.6, 2.7, 8.6);
    up.box(20.6, 0.45, 0.02, 8.9, 2.65, -2.3, RED).box(0.02, 0.45, 11, -1.4, 2.65, 3.1, RED);
    for (let i = 0; i < 7; i++) fit.gondola(0.9 + i * 2.2, -0.5, 3.4, 3 + i * 11);
    fit.fridge(-1.3, 8, -2.3, 5);
    fit.bread(12, 18.6, -2.3);
    staffDoor(up, 10, -2.3);
    fit.produce(17.7, 3.2, 4);
    fit.produce(17.7, 6, 4);
    fit.till(5.4, 5.9, 1);
    fit.till(2.4, 5.9, 2);
    // Crates of beer by the wall, baskets by the door
    for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) up.box(0.4, 0.29, 0.38, -1.15, k * 0.3, 4.6 + i * 0.42, [0x2f6b3f, 0x8a2f2a, 0xd9b04c][(i + k) % 3]);
    fit.solid(-1.15, 5.45, 0.42, 2.2, 0.9);
    for (let k = 0; k < 7; k++) up.box(0.42, 0.06, 0.3, 12, 0.1 + k * 0.07, 9.2, RED);
    fit.solid(12, 9.2, 0.45, 0.35, 0.6);
    fit.sign('NÁPOJE • MLIEČNE VÝROBKY', 4.2, 3.4, 2.35, -1.5);
    fit.sign('PEČIVO', 1.7, 15.3, 2.35, -1.5);
    fit.sign('OVOCIE • ZELENINA', 3, 17.7, 2.4, 4.6, '#4f8a3c');
    lettering(signs, up, ['ĎAKUJEME ZA NÁKUP'], 2.4, 0.3, 9.6, 2.55, 9.55, '#c82829', '#ffffff', Math.PI, true);
    for (const x of [1.5, 5.5, 9.5, 13.5, 17.5]) for (const z of [0.4, 6]) fit.light(x, 3.02, z);
    lamp(fit, 4, 3, 3);
    lamp(fit, 14, 3, 3);
    // Groceries
    const clerk = fit.at(6.15, 6.5);
    shops.push({
      id: 'coop', till: fit.at(4.5, 6.3), clerk: { ...clerk, y: F, yaw: yaw - Math.PI / 2 },
      spots: [{ ...fit.at(15.3, -1.2), ware: 'roll' }, { ...fit.at(17.7, 4.6), ware: 'apples' }, { ...fit.at(3.4, -1.1), ware: 'kofola' }, { ...fit.at(8.6, 1.4), ware: 'wafer' }],
    });
    // Butcher U Býka
    fit.counter(-9.6, -3.2, 5);
    for (let i = 0; i < 9; i++) up.bar([-9.4 + i * 0.6, 2.1, 2.85], [-9.4 + i * 0.6, 1.55, 2.85], 0.05, i % 2 ? 0x8a3326 : 0xa85a40, 6);
    up.bar([-9.8, 2.12, 2.85], [-4.2, 2.12, 2.85], 0.02, STEEL);
    fit.sign('U BÝKA', 1.8, -6.4, 2.4, 2.75, '#c4232b');
    staffDoor(up, -2.6, 2.7);
    for (const x of [-8.5, -4.5]) fit.light(x, 3.02, 6);
    lamp(fit, -6, 6.5, 3);
    shops.push({ id: 'butcher', till: fit.at(-5.6, 6.1), clerk: { ...fit.at(-5.6, 3.9), y: F, yaw }, spots: [{ ...fit.at(-7.8, 6.1), ware: 'sausage' }] });
    rooms.push({ id: 'butcher', sk: 'Mäsiarstvo U Býka', en: 'Butcher U Býka', pts: [world(-11.3, 2.6), world(-1.5, 2.6), world(-1.5, 8.94), world(-11.3, 8.94)], top: 3.35 });
    rooms.push({ id: 'coop', sk: 'COOP Jednota', en: 'COOP Jednota', pts: main.b.pts, top: 3.35 });
  }

  const east = open(ENTERABLE.coopEast, { x: 444, z: -150 }, 0.12, { out: 0xf3f2ee, inn: 0xf4f3ef, plinth: 0x9a5a44 }, 3.3, [
    ...FRONT.east.map(([at, w]): Opening => ({ at, w, y0: 1.07, y1: 2.42 })), { at: FRONT.eastDoor, w: 1.5, y0: 0, y1: 2.35, door: true },
  ], { y0: 1.3, y1: 2.4 });
  if (east) {
    const { up, fit, yaw } = east, F = 0.12;
    partition(inn, up, addWall, [-9.7, -1.4], [9.7, -1.4], 3.18, 0xf1eee6);
    tiles(up, -9.7, 9.7, -1.3, 7.4);
    up.box(19.2, 0.4, 0.02, 0, 2.7, -1.3, RED);
    for (let i = 0; i < 5; i++) fit.gondola(-7.4 + i * 2.2, 0.8, 3.2, 40 + i * 9);
    fit.fridge(-9.5, -2.5, -1.3, 21);
    fit.bread(1.2, 6, -1.3);
    staffDoor(up, 7.6, -1.3);
    fit.produce(6.8, 2.6, 4);
    fit.till(-1.4, 5.4, 1);
    for (let k = 0; k < 6; k++) up.box(0.42, 0.06, 0.3, 4.2, 0.1 + k * 0.07, 7, RED);
    fit.solid(4.2, 7, 0.45, 0.35, 0.5);
    fit.sign('NÁPOJE • MLIEČNE VÝROBKY', 3.8, -6, 2.3, -0.5);
    fit.sign('PEČIVO', 1.7, 3.6, 2.3, -0.5);
    for (const x of [-7, -2, 3, 7.5]) fit.light(x, 3.1, 3);
    lamp(fit, -5, 3, 2.9);
    lamp(fit, 5, 3, 2.9);
    shops.push({
      id: 'coopEast', till: fit.at(-2.3, 5.8), clerk: { ...fit.at(-0.65, 6), y: F, yaw: yaw - Math.PI / 2 },
      spots: [{ ...fit.at(3.6, -0.2), ware: 'roll' }, { ...fit.at(6.8, 1.4), ware: 'apples' }, { ...fit.at(-6, -0.1), ware: 'kofola' }, { ...fit.at(0.1, 2), ware: 'wafer' }],
    });
    rooms.push({ id: 'coopEast', sk: 'COOP Jednota, Záhradná', en: 'COOP Jednota, Záhradná', pts: east.b.pts, top: 3.2 });
  }
  return { rooms, shops };
}
