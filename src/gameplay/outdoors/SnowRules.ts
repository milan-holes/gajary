/** Snowballs and snowmen, without any drawing. All numbers are chosen for play. */

/** So much of the ground has to be white. */
export const ENOUGH = 0.35;
/** Balls one scrapes together at once, metres per second they leave the hand with, and how far help with aiming reaches. */
export const HANDFUL = 6, SPEED = 17, AIM = { far: 24, wide: 0.3 };
const GRAVITY = 9.8;

export interface Ball { x: number; y: number; z: number; vx: number; vy: number; vz: number }

/** A step through the air. */
export function fly(b: Ball, dt: number): void {
  b.x += b.vx * dt;
  b.y += b.vy * dt - 0.5 * GRAVITY * dt * dt;
  b.z += b.vz * dt;
  b.vy -= GRAVITY * dt;
}

/** Speed that takes a ball from one place to the other: the flat one of the two arcs. */
export function lob(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, speed = SPEED): Ball {
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz) || 0.01, t = d / speed;
  return { ...from, vx: (dx / d) * speed, vz: (dz / d) * speed, vy: (to.y - from.y) / t + 0.5 * GRAVITY * t };
}

/** The one in front of the thrower who stands closest to the line of sight. */
export function aimAt<T extends { x: number; z: number }>(me: { x: number; z: number }, yaw: number, all: Iterable<T>): T | null {
  let best = AIM.wide, found: T | null = null;
  for (const p of all) {
    const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz);
    if (d < 0.8 || d > AIM.far) continue;
    const off = Math.atan2(dx, dz) - yaw, a = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) + d * 0.004;
    if (a < best) [best, found] = [a, p];
  }
  return found;
}

/** Steps of a snowman: three balls, then the face, then pot and broom. */
export const STAGES = 5;
export interface Snowman { x: number; z: number; yaw: number; stage: number; n: number }
const MOST = 8;

export const writeMen = (list: readonly Snowman[]): string => list.slice(-MOST).map((m) => [m.x.toFixed(1), m.z.toFixed(1), m.yaw.toFixed(2), m.stage, m.n].join('/')).join(',');
export function readMen(text: string): Snowman[] {
  return text.split(',').flatMap((t): Snowman[] => {
    const v = t.split('/').map(Number);
    if (v.length !== 5 || !v.every(Number.isFinite)) return [];
    const [x, z, yaw, stage, n] = v;
    return [{ x, z, yaw, stage: Math.max(1, Math.min(STAGES, Math.round(stage))), n: Math.abs(Math.round(n)) }];
  }).slice(-MOST);
}
