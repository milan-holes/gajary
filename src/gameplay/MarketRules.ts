import { feastOn, type FeastId } from './Calendar';

/** Small market by the community hall. That there sometimes is one comes from the user; days, hours, stalls, goods and prices are invented. */
export const MARKET = { x: 57.4, z: 5, yaw: 1.4, from: 8, to: 13 };

/** Mornings on which nothing else needs the park. */
const DAYS: FeastId[] = ['maj', 'hody', 'halloween', 'basa'];
export const marketDay = (day: number): boolean => DAYS.includes(feastOn(day).id);
export const marketOpen = (day: number, hour: number): boolean => marketDay(day) && hour >= MARKET.from && hour < MARKET.to;

export interface Good { sk: string; en: string; price: number; hp: number; icon: string; colour: number; size: number }
export interface Stall { sign: string; roof: [number, number]; goods: Good[] }

export const STALLS: Stall[] = [
  { sign: 'OVOCIE', roof: [0xc8352c, 0xf4f1e8], goods: [
    { sk: 'Jablká', en: 'Apples', price: 2, hp: 12, icon: '🍎', colour: 0xc8352c, size: 0.075 }, { sk: 'Hrozno', en: 'Grapes', price: 3, hp: 14, icon: '🍇', colour: 0x5a2f6a, size: 0.05 }, { sk: 'Slivky', en: 'Plums', price: 2, hp: 10, icon: '🟣', colour: 0x3f3f7a, size: 0.055 },
  ] },
  { sign: 'ZELENINA', roof: [0x3f7a3a, 0xf4f1e8], goods: [
    { sk: 'Paradajky', en: 'Tomatoes', price: 2, hp: 12, icon: '🍅', colour: 0xd8402c, size: 0.075 }, { sk: 'Papriky', en: 'Peppers', price: 2, hp: 12, icon: '🫑', colour: 0xe8c83a, size: 0.08 }, { sk: 'Uhorky', en: 'Cucumbers', price: 1, hp: 8, icon: '🥒', colour: 0x4f8a3c, size: 0.065 },
  ] },
  { sign: 'ZEMIAKY • CIBUĽA', roof: [0xd9a441, 0xf4f1e8], goods: [
    { sk: 'Zemiaky', en: 'Potatoes', price: 2, hp: 15, icon: '🥔', colour: 0xb08a55, size: 0.085 }, { sk: 'Cesnak', en: 'Garlic', price: 2, hp: 9, icon: '🧄', colour: 0xeee6d6, size: 0.055 }, { sk: 'Špargľa', en: 'Asparagus', price: 4, hp: 20, icon: '🌱', colour: 0xdfe3b8, size: 0.05 },
  ] },
  { sign: 'MED • VAJCIA', roof: [0x2f62a8, 0xf4f1e8], goods: [
    { sk: 'Med', en: 'Honey', price: 6, hp: 30, icon: '🍯', colour: 0xd98a1c, size: 0.08 }, { sk: 'Domáce vajcia', en: 'Farm eggs', price: 3, hp: 18, icon: '🥚', colour: 0xe0b48a, size: 0.05 }, { sk: 'Tekvica', en: 'Pumpkin', price: 3, hp: 16, icon: '🎃', colour: 0xe07a2c, size: 0.15 },
  ] },
];

/** Metres from one stall to the next, and between two crates. */
const STEP = 4.6, CRATE = 0.85;

/** From the middle of the row, `a` metres along it and `b` towards the lane. */
export const place = (a: number, b: number): { x: number; z: number } => ({ x: MARKET.x + Math.cos(MARKET.yaw) * a + Math.sin(MARKET.yaw) * b, z: MARKET.z - Math.sin(MARKET.yaw) * a + Math.cos(MARKET.yaw) * b });
export const stallAt = (i: number): number => (i - (STALLS.length - 1) / 2) * STEP;
/** Where one stands to buy it. */
export const goodAt = (i: number, k: number): { x: number; z: number } => place(stallAt(i) + (k - 1) * CRATE, 1.25);
export { CRATE };
