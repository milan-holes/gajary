import { tidyName } from '../names.ts';

/**
 * What players' browsers and the server say to each other, as JSON over one WebSocket. Used by both sides, so it must not touch the page.
 * The server passes on where people are and what they do; the village itself (traffic, villagers, money) is each player's own.
 */
export const PROTOCOL = 1;
export const PATH = '/online';
/** Milliseconds between two reports of one's own place. */
export const EVERY = 100;
/** People further away than this are only reported once a second, for the map. */
export const NEAR = 350;

export const MOVE_NAMES = ['jab', 'cross', 'hook', 'uppercut', 'kick'] as const;
export type MoveName = (typeof MOVE_NAMES)[number];

/** How somebody is on the way. */
export const Mode = { foot: 0, vehicle: 1, bus: 2, seated: 3, water: 4, lying: 5 } as const;
export type ModeNumber = (typeof Mode)[keyof typeof Mode];

export interface Person {
  id: number;
  name: string;
  hero: string;
  /** Takes part in fights between players. */
  pvp: boolean;
}

export interface Place {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  mode: ModeNumber;
  /** Kind and colour of the vehicle. */
  car: string;
  colour: number;
}

/** Id and place in one row: x, y, z, yaw, speed, mode, car, colour. */
export type Row = [number, number, number, number, number, number, number, string, number];

export type FromPlayer =
  | { t: 'hello'; v: number; name: string; hero: string; secret: string; pvp: boolean }
  | { t: 'me'; at: number[]; car: string }
  | { t: 'act'; move: MoveName }
  | { t: 'hit'; to: number; move: MoveName }
  /** Knocked out by somebody. */
  | { t: 'out'; by: number }
  | { t: 'say'; n: number }
  | { t: 'pvp'; on: boolean }
  /** Remove everything the server knows about this player. */
  | { t: 'forget' };

export type Goodbye = 'version' | 'full' | 'banned' | 'elsewhere' | 'kicked' | 'idle' | 'flood' | 'forgotten' | 'closing';

export type FromServer =
  | { t: 'welcome'; id: number; name: string; online: number; people: Person[] }
  | { t: 'join'; who: Person; online: number }
  | { t: 'change'; who: Person }
  | { t: 'leave'; id: number; online: number }
  | { t: 'at'; rows: Row[] }
  | { t: 'act'; id: number; move: MoveName }
  | { t: 'struck'; id: number; by: number; move: MoveName }
  | { t: 'out'; id: number; by: number }
  | { t: 'say'; id: number; n: number }
  | { t: 'bye'; why: Goodbye };

export interface Stats {
  online: number;
  /** Players the server has ever known. */
  players: number;
  /** Most at the same time since the server was started. */
  peak: number;
}

/** Quick phrases instead of free chat: nobody has to moderate them. Slovak, English. */
export const PHRASES: readonly [string, string][] = [
  ['Ahoj!', 'Hello!'], ['Poď so mnou!', 'Come with me!'], ['Ideme na pivo? 🍺', 'Beer? 🍺'], ['Dáme preteky! 🚜', 'Let us race! 🚜'], ['Dobrý úder!', 'Good punch!'], ['Prepáč!', 'Sorry!'],
];

const num = (v: unknown, min: number, max: number): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : null);
const isMove = (v: unknown): v is MoveName => (MOVE_NAMES as readonly unknown[]).includes(v);
const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;

/** Read one message of a player. Anything that is not exactly as it should be is `null`. */
export function readPlayer(raw: string): FromPlayer | null {
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (typeof m !== 'object' || m === null) return null;
  switch (m.t) {
    case 'hello': {
      if (typeof m.name !== 'string' || typeof m.hero !== 'string' || typeof m.secret !== 'string' || !/^[0-9a-f]{32,64}$/.test(m.secret)) return null;
      const name = tidyName(m.name);
      return name ? { t: 'hello', v: Number(m.v), name, hero: /^[a-z-]{1,20}$/.test(m.hero) ? m.hero : 'driver', secret: m.secret, pvp: m.pvp === true } : null;
    }
    case 'me': {
      const { at, car } = m;
      if (!Array.isArray(at) || at.length !== 7 || typeof car !== 'string' || !/^[a-z]{0,12}$/.test(car)) return null;
      // Wide enough for the land down to the Morava, which ends at x = -4960
      const limits = [[-5200, 3000], [-5, 60], [-3000, 3000], [-1000, 1000], [-20, 90], [0, 5], [0, 0xffffff]];
      const list = at.map((v, i) => num(v, limits[i][0], limits[i][1]));
      return list.includes(null) ? null : { t: 'me', at: list as number[], car };
    }
    case 'act': return isMove(m.move) ? { t: 'act', move: m.move } : null;
    case 'hit': return isMove(m.move) && isId(m.to) ? { t: 'hit', to: m.to, move: m.move } : null;
    case 'out': return isId(m.by) ? { t: 'out', by: m.by } : null;
    case 'say': return Number.isInteger(m.n) && (m.n as number) >= 0 && (m.n as number) < PHRASES.length ? { t: 'say', n: m.n as number } : null;
    case 'pvp': return { t: 'pvp', on: m.on === true };
    case 'forget': return { t: 'forget' };
    default: return null;
  }
}

const round = (v: number, k: number): number => Math.round(v * k) / k;

/** One's own place, short enough to be sent ten times a second. */
export const packPlace = (p: Place): FromPlayer => ({ t: 'me', at: [round(p.x, 100), round(p.y, 100), round(p.z, 100), round(Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw)), 1000), round(p.speed, 10), p.mode, p.colour], car: p.car });

export const toRow = (id: number, m: { at: number[]; car: string }): Row => [id, m.at[0], m.at[1], m.at[2], m.at[3], m.at[4], m.at[5], m.car, m.at[6]];
export const fromRow = (r: Row): Place => ({ x: r[1], y: r[2], z: r[3], yaw: r[4], speed: r[5], mode: r[6] as ModeNumber, car: r[7], colour: r[8] });
