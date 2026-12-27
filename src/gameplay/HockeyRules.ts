import { GOAL, type Rink } from '../world/Ice';

/** Hockey on a frozen pond, without drawing. Places in metres: `along` towards the goal the home team attacks, `across` to the side. */
export interface At { along: number; across: number }
export type Team = 0 | 1;
/** Home attacks towards +along. */
export const way = (t: Team): 1 | -1 => (t === 0 ? 1 : -1);

/** Length of a game with the player, and between two teams on their own. */
export const PERIOD = 150;
/** Keeper, back, two forwards. At home the player takes the last place. */
export const LINEUP: readonly At[] = [{ along: -0.97, across: 0 }, { along: -0.5, across: 0.35 }, { along: -0.2, across: -0.45 }, { along: -0.08, across: 0.1 }];

export const prize = (home: number, guests: number): number => (home > guests ? 200 : home === guests ? 80 : 0);

/** Seconds of holding the button for the hardest shot; speeds in m/s. A guess: half of what grown-ups reach, or the rink would be too small. */
export const DRAW = 0.7;
export const shotSpeed = (held: number): number => 11 + 13 * Math.min(1, Math.max(0, held / DRAW));

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Where somebody without the puck waits: the team moves with it. */
export function post(i: number, t: Team, puck: At, r: Rink): At {
  const goal = r.halfLength - GOAL.line, d = way(t), l = LINEUP[i];
  if (i === 0) {
    // Between the puck and the middle of the goal, half a step in front of the line
    const dx = puck.along + d * goal, dz = puck.across, n = Math.hypot(dx, dz) || 1;
    return { along: -d * goal + (dx / n) * 0.75, across: clamp((dz / n) * 1.1, -0.75, 0.75) };
  }
  return { along: clamp(l.along * d * goal * 0.8 + puck.along * 0.62, -goal + 2, goal - 2), across: clamp(l.across * d * r.halfWidth * 1.2 + puck.across * 0.3, -r.halfWidth + 1, r.halfWidth - 1) };
}

/** The puck: slides far, comes back from the snow at the edge, and goes into the goal only from the front. */
export class Puck implements At {
  public along = 0;
  public across = 0;
  public va = 0;
  public vc = 0;

  constructor(private readonly rink: Rink) {}

  public place(along: number, across: number): void {
    Object.assign(this, { along, across, va: 0, vc: 0 });
  }

  public get speed(): number {
    return Math.hypot(this.va, this.vc);
  }

  /** Returns the end at which a goal has been scored: +1 is the goal the home team attacks. */
  public slide(dt: number): 1 | -1 | null {
    const { halfLength: L, halfWidth: W } = this.rink, line = L - GOAL.line, w = GOAL.width / 2;
    const n = Math.max(1, Math.ceil((this.speed * dt) / 0.15)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const was = { along: this.along, across: this.across };
      this.along += this.va * h;
      this.across += this.vc * h;
      const end = this.along > 0 ? 1 : -1, deep = Math.abs(this.along) - line, before = Math.abs(was.along) - line;
      if (deep > 0 && deep < 1.05 && Math.abs(this.across) < w) {
        if (before <= 0) return end;
        // Against the net from behind or from the side
        [this.along, this.across] = [was.along, was.across];
        if (before >= 1.05) this.va *= -0.35;
        else this.vc *= -0.35;
      }
      if (Math.abs(this.along) > L - 0.4) {
        this.along = Math.sign(this.along) * (L - 0.4);
        this.va *= -0.6;
      }
      if (Math.abs(this.across) > W - 0.4) {
        this.across = Math.sign(this.across) * (W - 0.4);
        this.vc *= -0.6;
      }
    }
    const k = Math.exp(-dt * 0.22);
    this.va *= k;
    this.vc *= k;
    return null;
  }
}

/** Speeds on skates, m/s: at ease and flat out, and how quickly one gets there or comes to rest without pushing (share per second). */
export const SKATE = { easy: 7.6, fast: 11.5, push: 1.9, glide: 0.75 };

/** The velocity a moment later: skates carry on for a while whatever the legs want. */
export function glide(v: { x: number; z: number }, want: { x: number; z: number }, dt: number): { x: number; z: number } {
  const moving = Math.hypot(want.x, want.z) > 0.1, k = Math.min(1, dt * (moving ? SKATE.push : SKATE.glide));
  return { x: v.x + (want.x - v.x) * k, z: v.z + (want.z - v.z) * k };
}
