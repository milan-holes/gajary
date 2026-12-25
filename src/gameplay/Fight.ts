/** Rules of a fist fight, free of any drawing so that they can be tested. */
export type Mood = 'calm' | 'angry' | 'asleep';

export type Move = 'jab' | 'cross' | 'hook' | 'uppercut' | 'kick';

export interface MoveSpec {
  /** Metres between two people at which it still lands. */
  reach: number;
  damage: number;
  /** Seconds the whole movement takes. */
  time: number;
  /** Seconds after which fist or foot arrives. Until then the other one can step away. */
  lands: number;
  /** Speed the other one is pushed back with, metres per second. */
  push: number;
  /** Breath it costs, of 100. */
  effort: number;
  /** Metres between the two at which fist or foot touches. Whoever strikes from further away steps in while the blow is on its way. */
  touch: number;
}

/** The four punches follow each other as long as one keeps hitting; together they put a fresh person down. */
export const MOVES: Record<Move, MoveSpec> = {
  jab: { reach: 1.65, damage: 16, time: 0.42, lands: 0.17, push: 1.6, effort: 7, touch: 0.86 },
  cross: { reach: 1.7, damage: 22, time: 0.5, lands: 0.2, push: 2.3, effort: 9, touch: 0.86 },
  hook: { reach: 1.5, damage: 28, time: 0.56, lands: 0.24, push: 2.8, effort: 12, touch: 0.72 },
  uppercut: { reach: 1.45, damage: 36, time: 0.62, lands: 0.27, push: 3.6, effort: 16, touch: 0.66 },
  kick: { reach: 2.05, damage: 30, time: 0.72, lands: 0.3, push: 5, effort: 20, touch: 1.08 },
};
const COMBO: Move[] = ['jab', 'cross', 'hook', 'uppercut'];

/** Fastest step into a blow, metres per second: a step back in time still helps. */
const LUNGE = 5.2;

/** Speed towards the other one, `d` metres away, with `left` seconds until the blow arrives. */
export const stepIn = (move: Move, d: number, left: number): number => Math.max(-1, Math.min(LUNGE, (d - MOVES[move].touch) / Math.max(0.05, left)));

/** How long somebody reels from a blow. */
export const reel = (move: Move): number => (move === 'uppercut' || move === 'kick' ? 0.62 : 0.44);

/** Half of the angle in front of the striker. */
const AIM = 1.05;
/** A pause longer than this starts the combination again. */
const CHAIN = 0.95;
/** Raised arms leave this share of a punch through. A kick goes through them. */
export const BLOCKED = 0.3;

export interface Fighter {
  x: number;
  z: number;
  yaw: number;
  hp: number;
  mood: Mood;
  /** Seconds of anger left. */
  temper: number;
  /** Seconds until the next blow can be started. */
  cooldown: number;
  /** Seconds left lying on the ground. */
  knockedDown: number;
  /** Seconds left bent over after a hit. */
  stagger: number;
  /** Seconds left with the arms up in front of the face. */
  guard: number;
  /** The blow on its way, and the seconds until it arrives. */
  move: Move | null;
  wind: number;
  /** Seconds left of stepping back out of reach. */
  retreat: number;
  /** Way round the other one: -1 or 1. */
  side: number;
}

export const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Does a blow struck from here in this direction land on that point? */
export function lands(from: { x: number; z: number; yaw: number }, to: { x: number; z: number }, reach = MOVES.jab.reach): boolean {
  const dx = to.x - from.x, dz = to.z - from.z;
  const d = Math.hypot(dx, dz);
  return d < 0.35 || (d <= reach && Math.abs(turnTo(from.yaw, Math.atan2(dx, dz))) <= AIM);
}

/** The person a blow lands on: the nearest one in front who is still on their feet. */
export function target<T extends { x: number; z: number; knockedDown?: number }>(from: { x: number; z: number; yaw: number }, people: Iterable<T>, reach?: number): T | null {
  let best: T | null = null, near = Infinity;
  for (const p of people) {
    if ((p.knockedDown ?? 0) > 0 || !lands(from, p, reach)) continue;
    const d = Math.hypot(p.x - from.x, p.z - from.z);
    if (d < near) [best, near] = [p, d];
  }
  return best;
}

/** Take a blow. Whoever has no strength left falls down and gets up again later, sobered. */
export function takeHit(f: Fighter, damage: number, move: Move = 'jab', down = 7): 'hit' | 'blocked' | 'down' {
  const blocked = f.guard > 0 && f.stagger <= 0 && move !== 'kick';
  f.hp -= damage * (blocked ? BLOCKED : 1);
  if (blocked && f.hp > 0) return 'blocked';
  f.stagger = reel(move);
  // Whoever is hit does not finish their own blow
  f.move = null;
  f.wind = f.guard = 0;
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

/** The player's own arms: which punch comes next, how much breath is left, and when the blow arrives. */
export class Arms {
  /** 0 … 100. Out of breath one hits slowly and softly. */
  public breath = 100;
  public move: Move | null = null;
  /** Seconds since the current blow began. */
  public t = 0;
  private step = 0;
  private rest = 99;
  private arrived = true;
  /** Pressed a little too early: struck as soon as the arm is free. */
  private wish: 'punch' | 'kick' | null = null;

  public get busy(): boolean {
    return this.move !== null;
  }

  /** How long the current blow takes; tired arms are slower. */
  public get time(): number {
    return this.move ? MOVES[this.move].time * (this.breath < 15 ? 1.45 : 1) : 0;
  }

  /** Begin a blow. False while the last one is still on its way. */
  public strike(what: 'punch' | 'kick'): boolean {
    if (this.move) {
      if (this.t > this.time * 0.45) this.wish = what;
      return false;
    }
    this.step = what === 'kick' ? 0 : this.rest < CHAIN ? this.step : 0;
    this.move = what === 'kick' ? 'kick' : COMBO[this.step];
    if (what === 'punch') this.step = (this.step + 1) % COMBO.length;
    this.t = 0;
    this.arrived = false;
    return true;
  }

  /** Damage of the current blow. */
  public get damage(): number {
    return this.move ? MOVES[this.move].damage * (this.breath < 15 ? 0.5 : 1) : 0;
  }

  /** Nothing was hit: the next punch is the first one again. */
  public missed(): void {
    this.step = 0;
  }

  public stop(): void {
    this.move = this.wish = null;
    this.step = 0;
  }

  /** Seconds until the current blow arrives, 0 once it has. */
  public get left(): number {
    return this.move && !this.arrived ? Math.max(0, (MOVES[this.move].lands * this.time) / MOVES[this.move].time - this.t) : 0;
  }

  /** `true` in the moment the blow arrives. */
  public update(dt: number): boolean {
    this.rest += dt;
    if (!this.move) {
      if (this.rest > 0.7) this.breath = Math.min(100, this.breath + dt * 24);
      return false;
    }
    this.t += dt;
    const spec = MOVES[this.move], slow = this.time / spec.time;
    const now = !this.arrived && this.t >= spec.lands * slow;
    if (now) {
      this.arrived = true;
      this.breath = Math.max(0, this.breath - spec.effort);
      return true;
    }
    if (this.t >= this.time) {
      this.move = null;
      this.rest = 0;
      const { wish } = this;
      this.wish = null;
      if (wish) this.strike(wish);
    }
    return false;
  }
}

export interface Pursuit {
  /** Metres per second towards the other one; negative is backwards. */
  speed: number;
  /** Metres per second to the side. */
  aside: number;
  /** The blow that has just arrived where the other one stands. */
  strike: Move | null;
  gaveUp: boolean;
}

/**
 * What an angry person does next: come closer, circle, raise the arms, step back, or strike when near enough. A blow can be seen coming.
 * `turn`: may attack now; the others wait until one of them is done. They give up when their temper cools or the other one is far away.
 */
export function pursue(f: Fighter, foe: { x: number; z: number; striking?: boolean }, dt: number, pace: number, turn = true, rand: () => number = Math.random): Pursuit {
  const next: Pursuit = { speed: 0, aside: 0, strike: null, gaveUp: false };
  f.temper -= dt;
  f.cooldown = Math.max(0, f.cooldown - dt);
  f.guard = Math.max(0, f.guard - dt);
  f.retreat = Math.max(0, f.retreat - dt);
  const dx = foe.x - f.x, dz = foe.z - f.z, d = Math.hypot(dx, dz);
  if (f.temper <= 0 || d > 34) {
    f.mood = 'calm';
    f.temper = f.guard = f.wind = 0;
    f.move = null;
    return { ...next, gaveUp: true };
  }
  // In the middle of a blow one can hardly turn: a step aside is worth it
  f.yaw += turnTo(f.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * (f.move ? 2 : 7));
  if (f.stagger > 0) return next;
  if (f.move) {
    f.wind -= dt;
    // Weight back first, then the step in
    if (f.wind > 0) return { ...next, speed: f.wind < MOVES[f.move].lands ? stepIn(f.move, d, f.wind) : 0 };
    if (lands(f, foe, MOVES[f.move].reach)) next.strike = f.move;
    f.move = null;
    f.cooldown = 0.7 + rand() * 0.9;
    if (rand() < 0.6) f.retreat = 0.4;
    return next;
  }
  if (f.retreat > 0 && d < 3) return { ...next, speed: -1.8 };
  const keep = turn ? 1.35 : 2.7;
  if (d > keep + 0.15) return { ...next, speed: d > keep + 1.2 ? pace : Math.min(pace, 2.2) };
  // The other one swings: arms up, if they are quick enough
  if (foe.striking && f.guard <= 0 && rand() < dt * 5) f.guard = 0.5;
  if (rand() < dt * 0.6) f.side = -f.side;
  if (!turn || f.cooldown > 0 || f.guard > 0 || pace === 0) return { ...next, aside: pace ? f.side * 0.9 : 0, speed: d < keep - 0.45 ? -1.1 : 0 };
  const r = rand();
  f.move = r < 0.4 ? 'jab' : r < 0.7 ? 'cross' : r < 0.86 ? 'hook' : 'kick';
  // Slower than the player: this is what one can see and dodge
  f.wind = MOVES[f.move].lands + 0.2;
  return next;
}
