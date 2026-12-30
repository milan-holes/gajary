/** Rules of a fight "na férovku", seen from the side like in the old arcade games. No drawing here, so that they can be tested. */
export type Blow = 'jab' | 'cross' | 'hook' | 'kick' | 'uppercut' | 'sweep' | 'flying' | 'special';
export type Doing = 'free' | 'blow' | 'hurt' | 'blocked' | 'fall' | 'dazed' | 'won';

export interface BlowSpec {
  /** Seconds the whole movement takes, and after which it arrives. */
  time: number;
  hit: number;
  /** Metres between the two at which it still lands. */
  reach: number;
  damage: number;
  /** Seconds the other one reels. */
  stun: number;
  /** Metres per second the other one is pushed. */
  push: number;
  /** Lands on whoever stands, but goes over whoever ducks; `low`: can be jumped over and is not stopped by arms held up standing. */
  high?: boolean;
  low?: boolean;
  /** Puts the other one on the ground, thrown up at this speed. */
  throws?: number;
}

export const BLOWS: Record<Blow, BlowSpec> = {
  jab: { time: 0.3, hit: 0.11, reach: 1.25, damage: 5, stun: 0.34, push: 1, high: true },
  cross: { time: 0.34, hit: 0.13, reach: 1.3, damage: 6, stun: 0.38, push: 1.3, high: true },
  hook: { time: 0.48, hit: 0.18, reach: 1.25, damage: 9, stun: 0.46, push: 3.2, high: true },
  kick: { time: 0.56, hit: 0.23, reach: 1.6, damage: 9, stun: 0.42, push: 3.4 },
  uppercut: { time: 0.62, hit: 0.22, reach: 1.15, damage: 14, stun: 0.5, push: 2.2, throws: 4.4 },
  sweep: { time: 0.6, hit: 0.24, reach: 1.5, damage: 7, stun: 0.5, push: 1, low: true, throws: 1.6 },
  flying: { time: 0.5, hit: 0.12, reach: 1.45, damage: 11, stun: 0.5, push: 3.6 },
  special: { time: 0.85, hit: 0.34, reach: 1.7, damage: 22, stun: 0.6, push: 5, throws: 3.4 },
};
/** One punch after the other, as long as each of them lands. */
const CHAIN: Partial<Record<Blow, Blow>> = { jab: 'cross', cross: 'hook' };

/** Strength of a fresh fighter, seconds of a round, half the width of the arena, power a special blow takes, rounds to win. */
export const FULL = 100, ROUND = 60, EDGE = 4.2, POWER = 50, WINS = 2;
const [WALK, BACK, LEAP, GRAVITY, CLOSEST] = [2.5, 1.9, 5.3, 14, 0.62];
/** Arms held up let this share through; each further blow of one combination does less. */
const THROUGH = 0.18, FADE = 0.85;
/** Seconds on the ground, and of the chance for the last blow. */
const LYING = 1.05, FINISH = 4;

export interface Input {
  /** -1 left … 1 right. */
  x: number;
  jump: boolean;
  duck: boolean;
  block: boolean;
  /** Pressed just now. */
  press: 'punch' | 'kick' | 'special' | null;
}
export const IDLE: Input = { x: 0, jump: false, duck: false, block: false, press: null };

/** Stick or keys when the player sees through their own eyes: forward goes to the other one, wherever that is, and sideways ducks out of the way. */
export const throughEyes = (x: number, y: number, towards: number): Pick<Input, 'x' | 'duck'> => {
  const duck = Math.abs(x) > 0.5 && Math.abs(x) > Math.abs(y);
  return { duck, x: !duck && Math.abs(y) > 0.25 ? y * towards : 0 };
};

export interface Duelist {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  power: number;
  wins: number;
  doing: Doing;
  blow: Blow | null;
  /** Seconds since `doing` began. */
  t: number;
  stun: number;
  /** The blow has arrived or missed. */
  spent: boolean;
  landed: boolean;
  /** A punch pressed while the last one was still on its way. */
  next: boolean;
  duck: boolean;
  block: boolean;
  walk: number;
  /** Blows landed in a row, for the count on the screen. */
  combo: number;
  by: Blow;
}

export type Phase = 'ready' | 'fight' | 'finish' | 'over' | 'done';
export type Told =
  | { what: 'round'; n: number } | { what: 'fight' } | { what: 'finish'; who: number } | { what: 'swing'; who: number; blow: Blow }
  | { what: 'hit'; who: number; blow: Blow; combo: number; damage: number } | { what: 'block'; who: number } | { what: 'leap'; who: number }
  | { what: 'down'; who: number } | { what: 'won'; who: number; flawless: boolean; last: boolean; finished: boolean } | { what: 'draw' };

const fresh = (x: number, wins = 0, power = 0): Duelist => ({
  x, y: 0, vx: 0, vy: 0, hp: FULL, power, wins, doing: 'free', blow: null, t: 0, stun: 0, spent: false, landed: false, next: false, duck: false, block: false, walk: 0, combo: 0, by: 'jab',
});

export class Duel {
  public both: [Duelist, Duelist] = [fresh(-1.5), fresh(1.5)];
  public phase: Phase = 'ready';
  public round = 1;
  public left = ROUND;
  /** Seconds left of the phase. */
  public wait = 2.2;
  private told: Told[] = [{ what: 'round', n: 1 }];
  private finished = false;

  /** `strength`: what each of them does to the other, 1 is as in the table. */
  constructor(private readonly strength: [number, number] = [1, 1]) {}

  public get winner(): number | null {
    return this.phase === 'done' ? (this.both[0].wins >= WINS ? 0 : 1) : null;
  }

  /** One step; returns what has happened. */
  public step(dt: number, inputs: readonly [Input, Input]): Told[] {
    if (this.phase === 'ready' && (this.wait -= dt) <= 0) {
      this.phase = 'fight';
      this.told.push({ what: 'fight' });
    }
    for (const i of [0, 1] as const) this.move(i, this.phase === 'fight' || (this.phase === 'finish' && this.both[i].doing !== 'dazed') ? inputs[i] : IDLE, dt);
    this.apart();
    if (this.phase === 'fight') {
      if ((this.left -= dt) <= 0) this.timeUp();
    } else if (this.phase === 'finish') {
      if ((this.wait -= dt) <= 0) this.end(this.both[0].doing === 'dazed' ? 1 : 0);
    } else if (this.phase === 'over' && (this.wait -= dt) <= 0) this.nextRound();
    const out = this.told;
    this.told = [];
    return out;
  }

  private move(i: 0 | 1, input: Input, dt: number): void {
    const me = this.both[i], you = this.both[1 - i], towards = Math.sign(you.x - me.x) || 1;
    me.t += dt;
    if (me.y > 0 || me.vy > 0) {
      me.vy -= GRAVITY * dt;
      me.y = Math.max(0, me.y + me.vy * dt);
      if (me.y === 0) me.vy = 0;
    }
    const air = me.y > 0;
    me.x += me.vx * dt;
    if (!air) me.vx *= Math.max(0, 1 - dt * 7);
    me.walk = 0;
    me.duck = me.block = false;
    if (me.doing === 'blow') return this.strike(i, input, air);
    if (me.doing === 'hurt' || me.doing === 'blocked') {
      if (me.doing === 'blocked') me.block = true;
      if (me.t < me.stun) return;
      this.to(me, 'free');
      you.combo = 0;
    } else if (me.doing === 'fall') {
      if (air || me.t < LYING || me.hp <= 0) return;
      this.to(me, 'free');
      you.combo = 0;
    } else if (me.doing !== 'free') return;
    if (this.phase === 'ready' || this.phase === 'over') return;
    if (input.press === 'special' && me.power >= POWER && !air) {
      me.power -= POWER;
      me.vx = towards * 5.5;
      return this.swing(i, 'special');
    }
    if (input.press === 'punch' || input.press === 'kick') {
      const punch = input.press === 'punch';
      return this.swing(i, air ? 'flying' : input.duck ? (punch ? 'uppercut' : 'sweep') : punch ? 'jab' : 'kick');
    }
    if (air) return;
    me.duck = input.duck;
    // Arms up: with the button, or simply by stepping back while a blow is coming
    const coming = you.doing === 'blow' && !you.spent && Math.abs(you.x - me.x) < 2.4;
    me.block = input.block || (coming && input.x * towards < -0.3);
    if (input.jump) {
      Object.assign(me, { vy: LEAP, y: 0.001, vx: input.x * 2.7 });
      this.told.push({ what: 'leap', who: i });
      return;
    }
    if (me.block || me.duck || Math.abs(input.x) < 0.2) return;
    me.walk = input.x * (input.x * towards > 0 ? WALK : BACK);
    me.x += me.walk * dt;
  }

  private to(d: Duelist, doing: Doing, stun = 0): void {
    Object.assign(d, { doing, t: 0, stun, blow: null, next: false });
  }

  private swing(i: 0 | 1, blow: Blow): void {
    Object.assign(this.both[i], { doing: 'blow', blow, t: 0, spent: false, landed: false, next: false });
    this.told.push({ what: 'swing', who: i, blow });
  }

  private strike(i: 0 | 1, input: Input, air: boolean): void {
    const me = this.both[i], blow = me.blow!, spec = BLOWS[blow];
    if (input.press === 'punch') me.next = true;
    if (!me.spent && me.t >= spec.hit) {
      // A kick in the air stays out until it lands or the ground comes
      if (this.lands(i, spec)) {
        me.spent = me.landed = true;
        this.hit(i, blow);
      } else if (blow !== 'flying' || !air) me.spent = true;
    }
    if (me.spent && me.landed && me.next && CHAIN[blow] && me.t > spec.hit + 0.06) {
      // A step after the one who is driven back
      me.vx = Math.sign(this.both[1 - i].x - me.x) * 2;
      return this.swing(i, CHAIN[blow]);
    }
    if (me.t >= spec.time && !(blow === 'flying' && air)) this.to(me, 'free');
  }

  private lands(i: 0 | 1, spec: BlowSpec): boolean {
    const me = this.both[i], you = this.both[1 - i];
    if (you.doing === 'fall' || you.doing === 'won') return false;
    if (Math.abs(you.x - me.x) > spec.reach || Math.abs(you.y - me.y) > 1.15) return false;
    if (spec.low && you.y > 0.25) return false;
    return !(spec.high && you.duck);
  }

  private hit(i: 0 | 1, blow: Blow): void {
    const me = this.both[i], you = this.both[1 - i], spec = BLOWS[blow], away = Math.sign(you.x - me.x) || 1, last = this.phase === 'finish';
    if (you.block && !last && you.y === 0 && !(spec.low && !you.duck)) {
      you.hp = Math.max(1, you.hp - spec.damage * THROUGH * this.strength[i]);
      you.power = Math.min(FULL, you.power + 4);
      you.vx = away * spec.push * 0.8;
      this.to(you, 'blocked', 0.22);
      this.told.push({ what: 'block', who: 1 - i });
      return;
    }
    me.combo++;
    const damage = spec.damage * FADE ** (me.combo - 1) * this.strength[i];
    you.hp = Math.max(0, you.hp - damage);
    you.by = blow;
    you.combo = 0;
    me.power = Math.min(FULL, me.power + damage * 1.1);
    you.power = Math.min(FULL, you.power + damage * 0.7);
    you.vx = away * spec.push;
    this.told.push({ what: 'hit', who: 1 - i, blow, combo: me.combo, damage });
    if (last) {
      this.finished = true;
      // The last blow sends the other one flying
      Object.assign(you, { vy: 7, y: 0.01, vx: away * 4.5, hp: 0 });
      this.to(you, 'fall');
      return this.end(i);
    }
    if (you.hp <= 0) {
      if (me.wins === WINS - 1) {
        // On the last legs: one more blow decides it in style
        Object.assign(you, { y: 0, vy: 0 });
        this.to(you, 'dazed');
        this.phase = 'finish';
        this.wait = FINISH;
        this.told.push({ what: 'finish', who: i });
        return;
      }
      Object.assign(you, { vy: Math.max(3, spec.throws ?? 0), y: 0.01 });
      this.to(you, 'fall');
      return this.end(i);
    }
    if (spec.throws || you.y > 0) {
      Object.assign(you, { vy: spec.throws ?? 2, y: Math.max(0.01, you.y) });
      this.to(you, 'fall');
      this.told.push({ what: 'down', who: 1 - i });
    } else this.to(you, 'hurt', spec.stun);
  }

  /** They do not stand in each other, nor outside the arena. */
  private apart(): void {
    const [a, b] = this.both, level = Math.abs(a.y - b.y) < 1 && a.doing !== 'fall' && b.doing !== 'fall';
    for (const d of this.both) d.x = Math.max(-EDGE, Math.min(EDGE, d.x));
    const gap = b.x - a.x, over = CLOSEST - Math.abs(gap);
    if (!level || over <= 0) return;
    const s = gap >= 0 ? 1 : -1;
    a.x = Math.max(-EDGE, Math.min(EDGE, a.x - (s * over) / 2));
    b.x = Math.max(-EDGE, Math.min(EDGE, a.x + s * CLOSEST));
    a.x = b.x - s * CLOSEST;
  }

  private timeUp(): void {
    const [a, b] = this.both;
    this.left = 0;
    if (Math.abs(a.hp - b.hp) > 0.5) return this.end(a.hp > b.hp ? 0 : 1);
    this.told.push({ what: 'draw' });
    this.phase = 'over';
    this.wait = 2.6;
  }

  private end(i: 0 | 1): void {
    const me = this.both[i], you = this.both[1 - i];
    me.wins++;
    if (you.doing === 'dazed') this.to(you, 'fall');
    this.phase = 'over';
    this.wait = me.wins >= WINS ? 4.4 : 3;
    this.told.push({ what: 'won', who: i, flawless: me.hp >= FULL, last: me.wins >= WINS, finished: this.finished });
  }

  private nextRound(): void {
    const [a, b] = this.both;
    if (a.wins >= WINS || b.wins >= WINS) {
      this.phase = 'done';
      return;
    }
    this.both = [fresh(-1.5, a.wins, a.power), fresh(1.5, b.wins, b.power)];
    this.phase = 'ready';
    this.round++;
    this.left = ROUND;
    this.wait = 1.8;
    this.told.push({ what: 'round', n: this.round });
  }

  /** The one who has won throws the arms up once the blow is over. */
  public cheer(): void {
    if (this.phase !== 'over') return;
    for (const i of [0, 1] as const) {
      const d = this.both[i];
      if (d.doing === 'free' && this.both[1 - i].doing === 'fall') this.to(d, 'won');
    }
  }
}

/** Plays the other side. `skill` 0 … 1: how quickly it sees what is coming, how often it blocks and strings blows together. */
export class Rival {
  private wait = 0.4;
  private plan: Input = IDLE;
  private seen = false;

  constructor(private readonly skill: number, private readonly random: () => number = Math.random) {}

  public think(dt: number, me: Duelist, you: Duelist, phase: Phase): Input {
    const towards = Math.sign(you.x - me.x) || 1, gap = Math.abs(you.x - me.x), { skill } = this;
    const chance = (p: number) => this.random() < p;
    // Somebody strikes: seen once per blow, and either answered or not
    const coming = you.doing === 'blow' && !you.spent && gap < 2;
    if (coming && !this.seen) {
      this.seen = true;
      if (chance(0.12 + skill * 0.62)) {
        this.plan = { ...IDLE, block: true, duck: you.blow === 'sweep' };
        this.wait = 0.28;
        return this.plan;
      }
    } else if (!coming) this.seen = false;
    if ((this.wait -= dt) > 0) return { ...this.plan, press: null, jump: false };
    this.wait = (0.42 - skill * 0.27) * (0.7 + this.random() * 0.8);
    if (you.doing === 'fall') return (this.plan = { ...IDLE, x: gap < 1.6 ? -towards * 0.8 : 0 });
    if (phase === 'finish') return (this.plan = gap > 1.1 ? { ...IDLE, x: towards } : { ...IDLE, duck: true, press: 'punch' });
    if (gap > 2.6) return (this.plan = chance(0.12) ? { ...IDLE, x: towards, jump: true } : { ...IDLE, x: chance(0.15 - skill * 0.1) ? 0 : towards });
    if (me.power >= POWER && chance(0.25 + skill * 0.4)) return (this.plan = { ...IDLE, press: 'special' });
    if (you.y > 0.4 && gap < 1.5 && chance(skill)) return (this.plan = { ...IDLE, duck: true, press: 'punch' });
    if (gap > 1.5) return (this.plan = chance(0.18) ? { ...IDLE, press: 'kick' } : { ...IDLE, x: towards });
    // Close enough. The weak ones often stand there and think
    if (!chance(0.5 + skill * 0.45)) return (this.plan = { ...IDLE, x: chance(0.5) ? -towards : 0 });
    const r = this.random();
    if (me.landed || r < 0.5) return (this.plan = { ...IDLE, press: 'punch' });
    if (r < 0.72) return (this.plan = { ...IDLE, press: 'kick' });
    if (r < 0.86) return (this.plan = { ...IDLE, duck: true, press: 'kick' });
    return (this.plan = { ...IDLE, duck: true, press: 'punch' });
  }
}
