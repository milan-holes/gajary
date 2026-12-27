import { PITCH } from '../world/Stadium';

/** Rules and tactics of the match, in pitch metres: `along` towards the goal the home team attacks, `across` towards the touchlines. */
export interface Spot {
  along: number;
  across: number;
}

export type Side = 0 | 1;

/** Home attacks towards +along, the guests towards -along. */
export const dir = (side: Side): 1 | -1 => (side === 0 ? 1 : -1);

export const MATCH_SECONDS = 180;

/** Places in the home half; the guests stand mirrored. The first is the goalkeeper; at home the player takes the last one. */
export const FORMATION: Spot[] = [
  { along: -48.6, across: 0 }, { along: -30, across: -13 }, { along: -30, across: 13 }, { along: -14, across: 0 }, { along: -5, across: 17 }, { along: -5, across: -12 },
];

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Where someone without the ball should stand: the whole team shifts with the ball. */
export function station(index: number, side: Side, ball: Spot): Spot {
  const f = FORMATION[index], d = dir(side);
  if (index === 0) return { along: f.along * d, across: clamp(ball.across * 0.22, -3, 3) };
  return {
    along: clamp((f.along + 15) * d + ball.along * 0.72, -PITCH.halfLength + 6, PITCH.halfLength - 6),
    across: clamp(f.across * d * 1.15 + ball.across * 0.35, -PITCH.halfWidth + 2, PITCH.halfWidth - 2),
  };
}

/** The ball left the pitch without a goal: from where and by whom it is brought back. */
export function restart(ball: Spot, lastTouch: Side): { at: Spot; side: Side; kind: 'throw' | 'corner' | 'goalkick' } | null {
  const overEnd = Math.abs(ball.along) > PITCH.halfLength + 0.15, overSide = Math.abs(ball.across) > PITCH.halfWidth + 0.15;
  if (!overEnd && !overSide) return null;
  const other: Side = lastTouch === 0 ? 1 : 0;
  if (!overEnd) return { kind: 'throw', side: other, at: { along: clamp(ball.along, -PITCH.halfLength + 1, PITCH.halfLength - 1), across: Math.sign(ball.across) * (PITCH.halfWidth - 0.6) } };
  const end = Math.sign(ball.along);
  /** The team defending the goal line the ball crossed. */
  const defends: Side = end > 0 ? 1 : 0;
  if (lastTouch === defends) return { kind: 'corner', side: other, at: { along: end * (PITCH.halfLength - 0.7), across: Math.sign(ball.across || 1) * (PITCH.halfWidth - 0.7) } };
  return { kind: 'goalkick', side: defends, at: { along: end * (PITCH.halfLength - 5.5), across: Math.sign(ball.across || 1) * 6 } };
}

/** Metres a pass along the ground and one through the air are meant for. */
export const SHORT = [3, 27] as const, LONG = [17, 62] as const;

/** Speed and rise of a ball that comes down after `d` metres. */
export function highBall(d: number): { power: number; lift: number } {
  const seconds = 0.85 + d * 0.022;
  return { power: d / seconds, lift: (9.8 * seconds) / 2 };
}

/** What a sliding player meets with the foot `at`: the ball first is fair, and whoever had it goes over the leg; the man first is a foul. */
export function slideMeets(at: Spot, ball: Spot, height: number, foes: Spot[]): { what: 'ball' | 'foul' | null; foe: number } {
  const gap = (f: Spot) => Math.hypot(f.along - at.along, f.across - at.across);
  const near = (reach: number) => foes.reduce((n, f, i) => (gap(f) < (n < 0 ? reach : gap(foes[n])) ? i : n), -1);
  if (height < 0.8 && Math.hypot(ball.along - at.along, ball.across - at.across) < 1.25) return { what: 'ball', foe: near(1.7) };
  const foe = near(0.8);
  return { what: foe >= 0 ? 'foul' : null, foe };
}

/** The mate a pass should go to: forward, in the direction looked at, and not covered by an opponent. -1 if there is none. */
export function bestPass(from: Spot, aim: Spot | null, mates: Spot[], foes: Spot[], side: Side, reach: readonly [number, number] = [5, 45]): number {
  const high = reach === LONG;
  let best = -1, top = -Infinity;
  mates.forEach((m, i) => {
    const dx = m.along - from.along, dz = m.across - from.across, d = Math.hypot(dx, dz);
    if (d < reach[0] || d > reach[1]) return;
    let score = (dx * dir(side)) / 12 - Math.abs(d - 16) / 22;
    if (aim) {
      const facing = (dx * aim.along + dz * aim.across) / d;
      if (facing < 0.35) return;
      score = facing * 5 - (high ? Math.abs(d - 32) : d) / 30;
    }
    for (const f of foes) {
      const t = clamp(((f.along - from.along) * dx + (f.across - from.across) * dz) / (d * d), 0, 1);
      // A high ball flies over everybody but those who stand by the receiver
      if (high && t < 0.8) continue;
      if (Math.hypot(f.along - from.along - dx * t, f.across - from.across - dz * t) < 2.2) score -= 1.4;
    }
    if (score > top) [best, top] = [i, score];
  });
  return best;
}

export const reward = (home: number, guests: number): number => (home > guests ? 300 : home === guests ? 100 : 0);
