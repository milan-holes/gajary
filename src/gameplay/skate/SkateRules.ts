/** What one can stand on: a skateboard, or roller skates. */
export type Gear = 'board' | 'rollers';

/**
 * How they roll. The speeds are what people do on asphalt (observed: about 25 and 35 km/h at a push). Jumps are three times as high as real ones and gravity
 * is a little stronger, so that there is time for tricks: it is a game after the pattern of Tony Hawk's.
 */
export const ROLL: Record<Gear, { easy: number; fast: number; push: number; turn: number; spin: number }> = {
  board: { easy: 6.6, fast: 9.6, push: 3.6, turn: 2.5, spin: 5.4 },
  rollers: { easy: 7.8, fast: 11.4, push: 4.6, turn: 3, spin: 5.8 },
};
const GRAVITY = 15, POP = { low: 3.9, high: 7.2, charge: 0.55 };
/** Off the asphalt the small wheels hardly roll. */
const ROUGH = 2.4;

/** Something with a long edge to slide along: a pipe, a bench, a low garden wall. `y` is its top. */
export interface Edge { ax: number; az: number; bx: number; bz: number; y: number }

export interface Ground {
  floor(x: number, z: number): number;
  rough(x: number, z: number): boolean;
  walls(x: number, z: number, y: number): { x: number; z: number; hit: boolean; nx: number; nz: number };
  /** The edge closest to a place, whose top is about as high as `y`; not `but`. */
  edge(x: number, z: number, y: number, but?: Edge): Edge | null;
}

/** `turn` is positive to the left, `push` forwards. `flip` and `edge` are true in the moment the key goes down, the others while it is held. */
export interface Pad { turn: number; push: number; fast: boolean; crouch: boolean; flip: boolean; grab: boolean; edge: boolean }
export const IDLE: Pad = { turn: 0, push: 0, fast: false, crouch: false, flip: false, grab: false, edge: false };

type Way = 'none' | 'left' | 'right' | 'up' | 'down';
/** Name, points, and seconds a flip takes. How far board or body turn meanwhile: about the length, about the height, over the front. */
export interface Trick { name: string; points: number; time: number; roll?: number; yaw?: number; pitch?: number }

export const FLIPS: Record<Gear, Record<Way, Trick>> = {
  board: {
    none: { name: 'Kickflip', points: 100, time: 0.42, roll: 1 },
    left: { name: 'Heelflip', points: 100, time: 0.42, roll: -1 },
    right: { name: 'Varial Flip', points: 150, time: 0.48, roll: 1, yaw: 0.5 },
    up: { name: 'Impossible', points: 200, time: 0.52, pitch: 1 },
    down: { name: '360 Shove-it', points: 150, time: 0.46, yaw: 1 },
  },
  rollers: {
    none: { name: 'Backflip', points: 250, time: 0.68, pitch: -1 },
    left: { name: 'Misty Flip', points: 300, time: 0.72, pitch: 1, yaw: 0.5 },
    right: { name: 'Flatspin', points: 300, time: 0.72, roll: 1, yaw: 0.5 },
    up: { name: 'Frontflip', points: 250, time: 0.68, pitch: 1 },
    down: { name: 'Backflip', points: 250, time: 0.68, pitch: -1 },
  },
};
export const GRABS: Record<Gear, Record<Way, string>> = {
  board: { none: 'Indy', left: 'Melon', right: 'Stalefish', up: 'Nosegrab', down: 'Tailgrab' },
  rollers: { none: 'Safety Grab', left: 'Mute Grab', right: 'Liu Kang', up: 'Rocket Grab', down: 'Stale Grab' },
};
const SLIDES: Record<Gear, Record<'level' | 'up' | 'down' | 'across', string>> = {
  board: { level: '50-50', up: 'Nosegrind', down: '5-0', across: 'Boardslide' },
  rollers: { level: 'Soul Grind', up: 'Frontside', down: 'Mizou', across: 'Backslide' },
};

const way = (p: Pad): Way => (Math.abs(p.push) >= Math.abs(p.turn) ? (p.push > 0.5 ? 'up' : p.push < -0.5 ? 'down' : 'none') : p.turn > 0.5 ? 'left' : p.turn < -0.5 ? 'right' : 'none');
const near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export type SkateEvent = { kind: 'pop' | 'land' | 'grind' | 'trick' | 'bail' | 'push' } | { kind: 'combo'; points: number; names: string[] };

/** Somebody on a board or on roller skates: how they roll, fly and slide, and what it is worth. Knows nothing of pictures, keys or the village. */
export class Rider {
  public x = 0;
  public y = 0;
  public z = 0;
  /** Where the wheels go, and how fast. */
  public heading = 0;
  public v = 0;
  public vy = 0;
  public air = false;
  /** Radians the body has turned since taking off. */
  public turned = 0;
  /** Rolling backwards, the other foot in front. */
  public fakie = false;
  public charge = 0;
  public flip: { trick: Trick; k: number } | null = null;
  public grab: string | null = null;
  public rail: { edge: Edge; s: number; dir: 1 | -1; across: boolean } | null = null;
  public manual = false;
  /** −1 … 1; beyond that the rider goes down. */
  public lean = 0;
  /** Seconds left on the ground after a fall. */
  public down = 0;
  /** 0 … 1 while the foot pushes. */
  public stride = 0;
  private leaning = 0;
  private held = 0;
  private wanted = 0;
  private climb = 0;
  private airtime = 0;
  private sloppy = false;
  private combo: { name: string; points: number }[] = [];
  private open: { name: string; points: number } | null = null;
  private readonly out: SkateEvent[] = [];

  constructor(public readonly gear: Gear, private readonly ground: Ground, private readonly rnd: () => number = Math.random) {}

  public place(x: number, z: number, heading: number): void {
    Object.assign(this, { x, z, heading, y: this.ground.floor(x, z), v: 0, vy: 0, air: false, turned: 0, rail: null, manual: false, flip: null, grab: null, down: 0, charge: 0, climb: 0, stride: 0 });
    this.drop();
  }

  /** Which way the body faces. */
  public get yaw(): number {
    return this.heading + this.turned + (this.fakie ? Math.PI : 0);
  }

  /** Seconds since the wheels left the ground. */
  public get airborneFor(): number {
    return this.airtime;
  }

  /** Points and names of the tricks since the wheels last rolled along. */
  public get running(): { points: number; times: number; names: string[] } {
    const all = this.open ? [...this.combo, this.open] : this.combo;
    return { points: Math.round(all.reduce((s, t) => s + t.points, 0)), times: all.length, names: all.map((t) => t.name) };
  }

  public get balancing(): boolean {
    return this.manual || this.rail !== null;
  }

  public update(dt: number, pad: Pad): SkateEvent[] {
    this.out.length = 0;
    // Small steps: nobody may fall through a ramp when the picture stutters
    const n = Math.max(1, Math.ceil(dt * 90));
    for (let i = 0; i < n; i++) this.step(dt / n, i ? { ...pad, flip: false, edge: false } : pad);
    return [...this.out];
  }

  private step(dt: number, p: Pad): void {
    if (this.down > 0) {
      this.down = Math.max(0, this.down - dt);
      return;
    }
    this.wanted = p.edge ? 0.5 : Math.max(0, this.wanted - dt);
    if (p.crouch) this.charge = Math.min(1, this.charge + dt / POP.charge);
    if (this.rail) this.slide(dt, p);
    else if (this.air) this.fly(dt, p);
    else this.roll(dt, p);
    if (!p.crouch) this.charge = 0;
  }

  private roll(dt: number, p: Pad): void {
    const g = ROLL[this.gear], { ground } = this;
    if (this.charge > 0 && !p.crouch) return this.pop();
    if (this.wanted > 0) {
      this.wanted = 0;
      // Onto an edge as low as a kerb without a jump, otherwise up on two wheels
      if (this.manual) this.endManual();
      else if (this.v > 1.5) this.startManual();
    }
    const rough = ground.rough(this.x, this.z), top = (rough ? ROUGH : p.fast ? g.fast : g.easy) * Math.min(1, Math.max(0, p.push));
    if (this.manual) {
      this.v = Math.max(0, this.v - 0.35 * dt);
      this.score(110 * dt);
      if (this.sway(dt, p.turn)) return this.bail();
      if (this.v < 1 || rough) this.endManual();
    } else {
      const turn = p.turn * g.turn * (1.15 - 0.45 * Math.min(1, this.v / g.fast)) * dt;
      this.heading += turn;
      if (p.push > 0.05 && this.v < top) {
        this.v = Math.min(top, this.v + g.push * (rough ? 0.6 : 1) * dt);
        const before = this.stride;
        this.stride = (this.stride + dt * (this.gear === 'board' ? 1.15 : 1.5)) % 1;
        if (this.stride < before) this.out.push({ kind: 'push' });
      } else this.stride = 0;
      if (p.push < -0.05) this.v = Math.max(0, this.v + p.push * 7.5 * dt);
      this.v = Math.max(0, this.v - (rough && this.v > ROUGH ? 9 : 0.32) * dt);
    }
    if (!this.go(dt)) return;
    const y = ground.floor(this.x, this.z), rise = y - this.y;
    if (rise < -0.12) {
      // Over the lip of a ramp, or off a step
      this.air = true;
      this.vy = Math.max(0, this.climb);
      this.takeOff();
      return;
    }
    this.climb += (rise / dt - this.climb) * Math.min(1, dt * 30);
    this.v = Math.max(0, this.v - (9.8 * rise) / Math.max(2.5, this.v));
    this.y = y;
  }

  /** One step along the way the wheels point. False if it ended in a wall. */
  private go(dt: number): boolean {
    const { ground } = this, s = Math.sin(this.heading), c = Math.cos(this.heading), to = ground.walls(this.x + s * this.v * dt, this.z + c * this.v * dt, this.y);
    const step = ground.floor(to.x, to.z) - this.y;
    if (step > 0.3) {
      if (this.v > 5.5) this.bail();
      else [this.v, this.vy] = [0, Math.min(0, this.vy)];
      return false;
    }
    [this.x, this.z] = [to.x, to.z];
    if (!to.hit) return true;
    const into = (s * to.nx + c * to.nz) * this.v;
    if (into >= 0) return true;
    if (into < -5.5) {
      this.bail();
      return false;
    }
    // Along the wall with what is left
    const [vx, vz] = [s * this.v - into * to.nx, c * this.v - into * to.nz], left = Math.hypot(vx, vz);
    this.v = left * 0.9;
    if (left > 0.4) this.heading = Math.atan2(vx, vz);
    return true;
  }

  private pop(): void {
    this.air = true;
    this.vy = POP.low + (POP.high - POP.low) * this.charge + Math.max(0, this.climb) * 0.7;
    this.charge = 0;
    this.takeOff();
    this.out.push({ kind: 'pop' });
  }

  private takeOff(): void {
    this.settle();
    this.manual = false;
    this.airtime = this.turned = this.climb = 0;
  }

  private fly(dt: number, p: Pad): void {
    const { gear } = this;
    this.airtime += dt;
    this.vy -= GRAVITY * dt;
    if (p.turn) this.turned += p.turn * ROLL[gear].spin * dt;
    else {
      // Nobody steers: the body comes round to the nearest way it can land
      const off = Math.round(this.turned / Math.PI) * Math.PI - this.turned;
      this.turned += Math.sign(off) * Math.min(Math.abs(off), dt * 2.2);
    }
    if (this.flip) {
      this.flip.k += dt / this.flip.trick.time;
      if (this.flip.k >= 1) {
        this.add(this.flip.trick.name, this.flip.trick.points);
        this.flip = null;
      }
    } else if (p.flip && !this.grab) {
      this.flip = { trick: FLIPS[gear][way(p)], k: 0 };
      this.out.push({ kind: 'trick' });
    } else if (p.grab) {
      if (!this.grab) {
        this.grab = GRABS[gear][way(p)];
        this.open = { name: this.grab, points: 80 };
        this.out.push({ kind: 'trick' });
      } else this.score(260 * dt);
    }
    if (this.grab && !p.grab) {
      this.grab = null;
      this.settle();
    }
    if (this.wanted > 0 && !this.flip && this.vy < 3 && this.mount(p)) return;
    if (!this.go(dt)) return;
    this.y += this.vy * dt;
    const y = this.ground.floor(this.x, this.z);
    if (this.y <= y && this.vy <= 0) this.land(y);
  }

  private land(y: number): void {
    const half = Math.round(this.turned / Math.PI), off = Math.abs(this.turned - half * Math.PI);
    this.y = y;
    if ((this.flip && this.flip.k < 0.8) || off > 0.8) return this.bail();
    if (this.flip) this.add(this.flip.trick.name, this.flip.trick.points);
    if (this.grab) this.sloppy = true;
    this.settle();
    if (half) this.add(`${Math.abs(half) * 180}`, Math.abs(half) * (60 + Math.abs(half) * 40));
    else if (!this.combo.length && this.airtime > 0.45) this.add('Ollie', 20);
    if (half % 2) this.fakie = !this.fakie;
    Object.assign(this, { air: false, vy: 0, turned: 0, flip: null, grab: null, climb: 0 });
    this.out.push({ kind: 'land' });
    if (this.wanted > 0 && this.v > 1.5) {
      this.wanted = 0;
      this.startManual();
    } else this.bank();
  }

  /** Onto the edge beneath, if there is one and the way leads along it. */
  private mount(p: Pad): boolean {
    const e = this.ground.edge(this.x, this.z, this.y);
    if (!e) return false;
    const l = Math.hypot(e.bx - e.ax, e.bz - e.az), ux = (e.bx - e.ax) / l, uz = (e.bz - e.az) / l;
    const along = Math.sin(this.heading) * ux + Math.cos(this.heading) * uz, dir = along < 0 ? -1 : 1;
    if (Math.abs(along) < 0.45) return false;
    const s = Math.min(l, Math.max(0, (this.x - e.ax) * ux + (this.z - e.az) * uz)), across = Math.abs(near(this.turned * 2)) > 1.5 || Math.abs(along) < 0.86;
    this.settle();
    const half = Math.round(this.turned / Math.PI);
    if (half) this.add(`${Math.abs(half) * 180}`, Math.abs(half) * (60 + Math.abs(half) * 40));
    if (half % 2) this.fakie = !this.fakie;
    this.rail = { edge: e, s, dir, across };
    this.heading = Math.atan2(ux * dir, uz * dir);
    Object.assign(this, { air: false, vy: 0, turned: 0, grab: null, wanted: 0, v: Math.max(3.4, this.v), y: e.y });
    this.unsettle();
    this.open = { name: SLIDES[this.gear][across ? 'across' : p.push > 0.5 ? 'up' : p.push < -0.5 ? 'down' : 'level'], points: 100 };
    this.out.push({ kind: 'grind' });
    return true;
  }

  private slide(dt: number, p: Pad): void {
    const r = this.rail!, { edge: e } = r, l = Math.hypot(e.bx - e.ax, e.bz - e.az);
    this.v = Math.max(3, this.v - 0.5 * dt);
    r.s += r.dir * this.v * dt;
    this.score(170 * dt);
    const s = Math.min(l, Math.max(0, r.s));
    [this.x, this.z, this.y] = [e.ax + ((e.bx - e.ax) * s) / l, e.az + ((e.bz - e.az) * s) / l, e.y];
    if (this.charge > 0 && !p.crouch) {
      this.rail = null;
      return this.pop();
    }
    if (this.sway(dt, p.turn)) return this.bail();
    if (s === r.s) return;
    // The wall goes on behind a post, perhaps round a gentle bend
    const on = this.ground.edge(this.x + Math.sin(this.heading) * 0.3, this.z + Math.cos(this.heading) * 0.3, this.y, e);
    if (on) {
      const m = Math.hypot(on.bx - on.ax, on.bz - on.az), ux = (on.bx - on.ax) / m, uz = (on.bz - on.az) / m, along = Math.sin(this.heading) * ux + Math.cos(this.heading) * uz;
      if (Math.abs(along) > 0.88) {
        const dir = along < 0 ? -1 : 1;
        this.rail = { edge: on, s: Math.min(m, Math.max(0, (this.x - on.ax) * ux + (this.z - on.az) * uz)), dir, across: r.across };
        this.heading = Math.atan2(ux * dir, uz * dir);
        return;
      }
    }
    this.rail = null;
    this.air = true;
    this.vy = 1.4;
    this.takeOff();
  }

  private startManual(): void {
    this.manual = true;
    this.unsettle();
    this.open = { name: this.gear === 'board' ? 'Manual' : 'Wheeling', points: 60 };
  }

  private endManual(): void {
    this.manual = false;
    this.settle();
    this.bank();
  }

  private unsettle(): void {
    this.lean = 0;
    this.held = 0;
    this.leaning = (this.rnd() < 0.5 ? -1 : 1) * (0.25 + this.rnd() * 0.2);
  }

  /** The longer it lasts, the harder it gets. True if the balance is lost. */
  private sway(dt: number, turn: number): boolean {
    this.held += dt;
    this.leaning += (this.lean * (2.2 + this.held * 0.9) - turn * 5.5 + (this.rnd() - 0.5) * 2) * dt;
    this.leaning *= 1 - Math.min(1, dt * 0.9);
    this.lean += this.leaning * dt;
    return Math.abs(this.lean) > 1;
  }

  /** The same trick again within one series is worth less. */
  private add(name: string, points: number): void {
    this.combo.push({ name, points: points / (1 + this.combo.filter((t) => t.name === name).length) });
  }

  private score(points: number): void {
    if (this.open) this.open.points += points;
  }

  private settle(): void {
    if (this.open) this.add(this.open.name, this.open.points);
    this.open = null;
  }

  private bank(): void {
    const { points, times, names } = this.running;
    if (points) this.out.push({ kind: 'combo', points: Math.round((points * times * (this.sloppy ? 0.5 : 1)) / 5) * 5, names });
    this.drop();
  }

  private drop(): void {
    this.combo = [];
    this.open = null;
    this.sloppy = false;
  }

  public bail(): void {
    this.drop();
    Object.assign(this, { v: 0, vy: 0, air: false, rail: null, manual: false, flip: null, grab: null, turned: 0, charge: 0, lean: 0, down: 1.5, y: this.ground.floor(this.x, this.z) });
    this.out.push({ kind: 'bail' });
  }
}

/** A run lasts two minutes; what the score earns, once a run each, as in the games it is taken from. */
export const RUN = 120;
export const GOALS: readonly { score: number; euros: number; sk: string; en: string }[] = [
  { score: 1500, euros: 5, sk: 'Decká od obchodu prikývli', en: 'The kids by the shop nodded' },
  { score: 5000, euros: 10, sk: 'Pán farár sa zastavil pozerať', en: 'The priest stopped to watch' },
  { score: 15000, euros: 25, sk: 'O tomto bude hovoriť celá dedina', en: 'The whole village will talk about this' },
];
export const WORD = 'GAJARY';
export const WORD_EUROS = 15;
