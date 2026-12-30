/** Paint on walls, without any drawing. Words, distances and seconds are invented. */

/** Middle of a tag on its wall, the way the wall faces, and what is on it. */
export interface Tag { x: number; y: number; z: number; yaw: number; what: string; colour: number }

/** Metres: width and height of a tag, how near one has to stand, and how high the middle of it is. */
export const SIZE = { w: 1.9, h: 0.95 }, NEAR = 2.6, HIGH = 1.35;
/** Kept at most: over the oldest one somebody has painted. */
export const MOST = 60;
/** Seconds of spraying, and seconds a witness needs for the telephone. */
export const SPRAYING = 2.6, DIALS = 3.4;
export const COLOURS = [0xe0322e, 0xf2c21a, 0x2f9e44, 0x1c7ed6, 0xe64980, 0xf8f9fa, 0x15181b] as const;
/** Slovak also for whoever plays in English: it stays on the wall. */
export const WORDS = ['GAJARY', 'GAJARANE', 'ZÁHORÁCI', 'BURČIAK!', 'NEČUMTE', 'TU BOL NIKTO', 'AJ TAK VYHRÁME'] as const;
export const PICTURES = ['crown', 'heart', 'beer', 'pig'] as const;
export const LONGEST = 14;

/** The player's own words: letters, digits and a few signs. */
export const tidyWords = (s: string): string => s.normalize('NFC').replace(/[^\p{L}\p{N} !?.+\-♥]/gu, '').replace(/\s+/g, ' ').trim().toUpperCase().slice(0, LONGEST).trim();

const isPicture = (s: string): boolean => (PICTURES as readonly string[]).includes(s);
/** Pictures by their name, words with a sign before them. */
export const wordsOf = (what: string): string | null => (what.startsWith('=') ? what.slice(1) : null);

export const writeTags = (tags: readonly Tag[]): string => tags.slice(-MOST).map((t) => [t.x.toFixed(2), t.y.toFixed(2), t.z.toFixed(2), t.yaw.toFixed(3), t.colour, encodeURIComponent(t.what)].join('/')).join(',');

export function readTags(text: string): Tag[] {
  return text.split(',').flatMap((t): Tag[] => {
    const v = t.split('/');
    if (v.length !== 6) return [];
    const [x, y, z, yaw, colour] = v.slice(0, 5).map(Number);
    let what: string;
    try {
      what = decodeURIComponent(v[5]);
    } catch {
      return [];
    }
    const words = wordsOf(what);
    if (v.slice(0, 5).includes('') || ![x, y, z, yaw].every(Number.isFinite) || !COLOURS[colour] || (words === null ? !isPicture(what) : !words || tidyWords(words) !== words)) return [];
    return [{ x, y, z, yaw, colour, what }];
  }).slice(-MOST);
}

type Pt = readonly [number, number];
export interface Spot { x: number; z: number; yaw: number }

/**
 * The place on the walls of a building somebody looks at: `outline` its corners, `yaw` where they look. The tag keeps off the corners; walls too short for it, too far
 * away or seen from the side are none. `yaw` of the answer points away from the wall.
 */
export function wallAt(me: { x: number; z: number }, yaw: number, outline: readonly Pt[]): (Spot & { away: number }) | null {
  let best: (Spot & { away: number }) | null = null;
  const lx = Math.sin(yaw), lz = Math.cos(yaw);
  for (let i = 0; i < outline.length; i++) {
    const [ax, az] = outline[i], [bx, bz] = outline[(i + 1) % outline.length], len = Math.hypot(bx - ax, bz - az);
    if (len < SIZE.w + 0.2) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len;
    let nx = -uz, nz = ux, d = (me.x - ax) * nx + (me.z - az) * nz;
    if (d < 0) [nx, nz, d] = [-nx, -nz, -d];
    const facing = -(lx * nx + lz * nz);
    if (d > NEAR || facing < 0.45) continue;
    // Where the eyes meet the wall
    const on = (me.x - ax) * ux + (me.z - az) * uz + ((lx * ux + lz * uz) / facing) * d, half = SIZE.w / 2 + 0.08;
    if (on < -0.4 || on > len + 0.4 || (best && best.away < d)) continue;
    const at = Math.max(half, Math.min(len - half, on));
    best = { x: ax + ux * at, z: az + uz * at, yaw: Math.atan2(nx, nz), away: d };
  }
  return best;
}

/** Can somebody at `from`, looking along `yaw`, see what goes on at `to`? `clear`: nothing solid between two places. Closer than 4 m one hears the can. */
export function sees(from: { x: number; z: number; yaw: number }, to: { x: number; z: number }, dark: number, clear: (a: { x: number; z: number }, b: { x: number; z: number }) => boolean): boolean {
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz), far = 24 - 12 * dark;
  if (d > far) return false;
  const off = Math.atan2(dx, dz) - from.yaw;
  if (d > 4 && Math.cos(off) < 0.15) return false;
  return clear(from, to);
}
