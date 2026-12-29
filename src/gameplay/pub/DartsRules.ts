/** Radii of the rings in millimetres, as the World Darts Federation measures them: bull, outer bull, treble, double. */
export const RINGS = { bull: 6.35, outer: 15.9, treble: [99, 107], double: [162, 170], board: 225.5 } as const;
/** Clockwise from the top. */
export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export const START = 301;

export interface Hit { points: number; double: boolean; label: string }

/** What a dart is worth that lands `x` to the right and `y` above the middle, in millimetres. */
export function scoreAt(x: number, y: number): Hit {
  const r = Math.hypot(x, y);
  if (r <= RINGS.bull) return { points: 50, double: true, label: 'Bull' };
  if (r <= RINGS.outer) return { points: 25, double: false, label: '25' };
  if (r > RINGS.double[1]) return { points: 0, double: false, label: '–' };
  const n = ORDER[Math.floor(((Math.atan2(x, y) / (Math.PI * 2) + 1 + 1 / 40) % 1) * 20)];
  if (r >= RINGS.double[0]) return { points: n * 2, double: true, label: `D${n}` };
  if (r >= RINGS.treble[0] && r <= RINGS.treble[1]) return { points: n * 3, double: false, label: `T${n}` };
  return { points: n, double: false, label: String(n) };
}

/** Middle of a field: `ring` 1 is the large single one, 2 the double, 3 the treble. */
export function place(n: number, ring: 1 | 2 | 3): { x: number; y: number } {
  if (n === 25) return { x: 0, y: 0 };
  const a = (ORDER.indexOf(n) / 20) * Math.PI * 2, r = ring === 2 ? 166 : ring === 3 ? 103 : 134;
  return { x: Math.sin(a) * r, y: Math.cos(a) * r };
}

/** One leg of 301, straight in, double out. */
export interface Leg {
  /** What is left of everybody's 301. */
  left: number[];
  turn: number;
  /** Darts thrown in this visit, and what was left before it. */
  darts: Hit[];
  before: number;
  winner: number | null;
}
export const newLeg = (players: number): Leg => ({ left: Array.from({ length: players }, () => START), turn: 0, darts: [], before: START, winner: null });

/** A dart lands. Too many points, one left, or nothing left without a double: the visit does not count. */
export function throwDart(g: Leg, hit: Hit): 'on' | 'next' | 'bust' | 'won' {
  if (g.winner !== null) return 'on';
  const left = g.left[g.turn] - hit.points;
  g.darts.push(hit);
  if (left === 0 && hit.double) {
    g.left[g.turn] = 0;
    g.winner = g.turn;
    return 'won';
  }
  const bust = left < 2;
  g.left[g.turn] = bust ? g.before : left;
  return bust ? 'bust' : g.darts.length === 3 ? 'next' : 'on';
}

/** The next one steps up to the line. */
export function nextUp(g: Leg): void {
  g.turn = (g.turn + 1) % g.left.length;
  g.before = g.left[g.turn];
  g.darts = [];
}

/** Regulars. Invented, like their skill: how far off their darts land, in millimetres. */
export const RIVALS: readonly { name: string; spread: number; sk: string; en: string }[] = [
  { name: 'Vinco', spread: 42, sk: 'okuliare si zabudol v kostole', en: 'has left his glasses in the church' },
  { name: 'Rudo', spread: 25, sk: 'háže od kedy sa pamätá, čiže od pondelka', en: 'has been throwing for as long as he can remember, that is since Monday' },
  { name: 'Majster Pišta', spread: 14, sk: 'víťaz memoriálu z roku 1994, pohár nosí so sebou', en: 'won the memorial of 1994 and carries the cup about' },
];

/** What somebody with so much left goes for. Whoever cannot hit a treble does not try. */
export function aimFor(left: number, dartsLeft: number, spread: number): { x: number; y: number } {
  if (left <= 40 && left % 2 === 0) return place(left / 2, 2);
  if (left === 50 && dartsLeft === 1) return place(25, 1);
  if (left < 40) return place(left % 2 && left > 2 ? (left > 32 ? left - 32 : left > 16 ? left - 16 : 1) : 1, 1);
  if (left <= 60) return place(left - 40, 1);
  return spread > 30 ? { x: 0, y: 0 } : place(20, 3);
}

/** Two independent numbers around 0, most of them within 1. */
export function wobble(rnd: () => number): { x: number; y: number } {
  const r = Math.sqrt(-2 * Math.log(1 - rnd() * 0.9999)), a = rnd() * Math.PI * 2;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}

/** How far the hand sways, in millimetres: one beer calms it, the third one no longer. `held` is how long one has been aiming, in seconds. */
export function sway(drunk: number, held: number): number {
  const beer = drunk < 0.15 ? 1 : drunk < 0.7 ? 0.75 : 1 + (drunk - 0.7) * 2.6;
  return (9 + 15 * Math.exp(-held * 1.6) + Math.max(0, held - 4) * 3) * beer;
}
