/** Rules of a fist fight, free of any drawing so that they can be tested. */
export type Mood = 'calm' | 'angry' | 'asleep';

export interface Fighter {
  x: number;
  z: number;
  yaw: number;
  hp: number;
  mood: Mood;
  /** Seconds of anger left. */
  temper: number;
  /** Seconds until the next punch can be thrown. */
  cooldown: number;
  /** Seconds left lying on the ground. */
  knockedDown: number;
  /** Seconds left bent over after a hit. */
  stagger: number;
}

export const FIST = {
  /** Metres between two people at which a punch still lands. */
  reach: 1.7,
  /** Half of the angle in front of the puncher. */
  aim: 1.05,
  damage: 34,
  every: 0.42,
  swing: 0.34,
};

export const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Does a punch thrown from here in this direction land on that point? */
export function lands(from: { x: number; z: number; yaw: number }, to: { x: number; z: number }, reach = FIST.reach): boolean {
  const dx = to.x - from.x, dz = to.z - from.z;
  const d = Math.hypot(dx, dz);
  return d < 0.35 || (d <= reach && Math.abs(turnTo(from.yaw, Math.atan2(dx, dz))) <= FIST.aim);
}

/** The person a punch lands on: the nearest one in front who is still on their feet. */
export function target<T extends Fighter>(from: { x: number; z: number; yaw: number }, people: Iterable<T>): T | null {
  let best: T | null = null, near = Infinity;
  for (const p of people) {
    if (p.knockedDown > 0 || !lands(from, p)) continue;
    const d = Math.hypot(p.x - from.x, p.z - from.z);
    if (d < near) [best, near] = [p, d];
  }
  return best;
}

/** Take a punch. Whoever has no strength left falls down and gets up again later, sobered. */
export function takeHit(f: Fighter, damage: number, down = 7): 'hit' | 'down' {
  f.hp -= damage;
  f.stagger = 0.35;
  if (f.hp > 0) return 'hit';
  f.knockedDown = down;
  f.hp = 100;
  f.mood = 'calm';
  f.temper = 0;
  return 'down';
}

export function anger(f: Fighter, seconds: number): void {
  f.mood = 'angry';
  f.temper = Math.max(f.temper, seconds);
}

/**
 * What an angry person does next: come closer, or punch when near enough. They give up when their temper cools or the other one is far away.
 */
export function pursue(f: Fighter, foe: { x: number; z: number }, dt: number, pace: number): { speed: number; strike: boolean; gaveUp: boolean } {
  f.temper -= dt;
  f.cooldown = Math.max(0, f.cooldown - dt);
  const dx = foe.x - f.x, dz = foe.z - f.z, d = Math.hypot(dx, dz);
  if (f.temper <= 0 || d > 34) {
    f.mood = 'calm';
    f.temper = 0;
    return { speed: 0, strike: false, gaveUp: true };
  }
  f.yaw += turnTo(f.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 7);
  if (f.stagger > 0) return { speed: 0, strike: false, gaveUp: false };
  if (d > FIST.reach * 0.8) return { speed: pace, strike: false, gaveUp: false };
  if (f.cooldown > 0) return { speed: 0, strike: false, gaveUp: false };
  f.cooldown = 1.15;
  return { speed: 0, strike: lands(f, foe), gaveUp: false };
}
