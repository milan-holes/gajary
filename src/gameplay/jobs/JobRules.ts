/** Numbers of the two jobs, all invented. */

/** Pizza: a moped with this many boxes, how far customers live, how long a pizza stays hot. */
export const PIZZAS = 3, NEAR = 130, FAR = 850;
/** Seconds in which a pizza for somebody `metres` away goes cold. */
export const coolsIn = (metres: number): number => 45 + metres / 5.5;
/** What the customer pays the messenger. `heat` 0 … 1. */
export function tip(heat: number, metres: number): number {
  const way = 14 + metres / 45;
  return Math.round(heat > 0.6 ? way * 2 : heat > 0.25 ? way * 1.4 : heat > 0 ? way : way * 0.4);
}

/** Refuse: bins of one round, euros for each and for the whole round. */
export const ROUND = 10, PER_BIN = 16, ROUND_BONUS = 90;
/** Bins stand outside on this day of the week (see LeagueRules.WEEKDAYS) and between these hours. The real days are not known: a guess. */
export const BIN_DAY = 5, BIN_HOURS = { from: 5, to: 13 };
/** Seconds the lift needs: up, shake, down. */
export const LIFT = 3;
/** How far the bin is up, 0 … 1, and how it shakes, `t` seconds after it was hooked in. */
export function liftAt(t: number): { up: number; shake: number } {
  const ease = (k: number) => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); };
  return { up: t < 1.6 ? ease(t / 1) : 1 - ease((t - 1.9) / 1), shake: t > 0.9 && t < 1.9 ? Math.sin(t * 34) * 0.06 : 0 };
}

interface P { x: number; z: number }
/** A walk along `most` places, always to the nearest that is left. */
export function chain<T extends P>(from: P, all: readonly T[], most: number, reach = 160): T[] {
  const left = new Set(all), out: T[] = [];
  let at = from;
  while (out.length < most) {
    let best: T | null = null, d = out.length ? reach : Infinity;
    for (const p of left) {
      const away = Math.hypot(p.x - at.x, p.z - at.z);
      if (away < d) [best, d] = [p, away];
    }
    if (!best) break;
    left.delete(best);
    out.push(best);
    at = best;
  }
  return out;
}
