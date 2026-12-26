/** Rules of fishing, free of any drawing so that they can be tested. */
export interface Species {
  sk: string;
  en: string;
  /** Kilograms. */
  min: number;
  max: number;
  /** Share of all bites. */
  chance: number;
  /** Euros for a kilogram; 0 is thrown back. */
  price: number;
  colour: number;
}

/** Fish that live in ponds of this kind in Slovakia. What really swims in Habán and Špek is not known: a guess. */
export const SPECIES: Species[] = [
  { sk: 'Karas', en: 'Crucian carp', min: 0.2, max: 1.4, chance: 24, price: 12, colour: 0xb08a45 },
  { sk: 'Plotica', en: 'Roach', min: 0.1, max: 0.7, chance: 22, price: 14, colour: 0xa9b0b2 },
  { sk: 'Kapor', en: 'Carp', min: 1.2, max: 14, chance: 21, price: 9, colour: 0x8a6d3b },
  { sk: 'Ostriež', en: 'Perch', min: 0.15, max: 1.3, chance: 12, price: 20, colour: 0x6f7f45 },
  { sk: 'Lieň', en: 'Tench', min: 0.4, max: 2.6, chance: 8, price: 18, colour: 0x5a6238 },
  { sk: 'Šťuka', en: 'Pike', min: 1, max: 9, chance: 5, price: 22, colour: 0x66733f },
  { sk: 'Sumec', en: 'Wels catfish', min: 4, max: 42, chance: 2, price: 11, colour: 0x3f4038 },
  { sk: 'Stará čižma', en: 'An old boot', min: 0.8, max: 1.1, chance: 6, price: 0, colour: 0x2c2620 },
];

export interface Catch {
  species: Species;
  kg: number;
  euros: number;
}

export type Phase = 'idle' | 'cast' | 'wait' | 'bite' | 'fight' | 'landing';
export type FishingEvent = 'splash' | 'bite' | 'lost' | 'run' | 'snapped' | 'off' | 'caught' | 'done';

/** Seconds in which the bite must be answered. */
export const BITE = 1.6;
/** Tension above which the line gives way after `HOLDS` seconds; 0 is slack. */
export const LIMIT = 0.85;
export const CAST = 0.95, LANDING = 3.2;
const HOLDS = 0.7, SLACK = 3.5;
/** Seconds before the bite in which the fish already plays with the bait. */
const NIBBLE = 2.2;

/** Length in metres that belongs to a weight (Fulton's condition factor, usual textbook values). */
const PLUMP: Record<string, number> = { Karas: 2, Plotica: 1.3, Kapor: 1.7, Ostriež: 1.4, Lieň: 1.6, Šťuka: 0.8, Sumec: 0.75 };
export const lengthOf = (c: Catch): number => (c.species.price ? Math.cbrt((c.kg * 100000) / PLUMP[c.species.sk]) / 100 : 0.3);

/**
 * Casting, waiting, a bite, and then the fish has to be played: winding in brings it closer and strains the line, a run of the fish strains it much
 * more. Whoever winds against the run of a big one loses it, whoever leaves the line slack loses it as well. Speeds and forces are a guess.
 */
export class Fishing {
  public phase: Phase = 'idle';
  /** Where the float lies, or the fish on the hook. */
  public at = { x: 0, z: 0 };
  /** What hangs on the line. */
  public prey: Catch | null = null;
  public caught = 0;
  /** Heaviest fish so far, in kilograms. */
  public best = 0;
  /** Seconds left of the current phase. */
  public left = 0;
  /** 0 … about 1.2, see `LIMIT`. */
  public tension = 0;
  /** Metres of line out. */
  public far = 0;
  /** The fish pulls away. */
  public running = false;
  private from = { x: 0, z: 0 };
  private way = { x: 0, z: 1 };
  /** Metres from the angler at which the water ends. */
  private bank = 1.6;
  private strained = 0;
  private slack = 0;
  /** Seconds until it runs, or until it stops; and how tired it is, 0 … 1. */
  private turn = 0;
  private tired = 0;
  private swerve = 0;

  constructor(private readonly rand: () => number = Math.random, private readonly wet: (x: number, z: number) => boolean = () => true) {}

  public get active(): boolean {
    return this.phase !== 'idle';
  }

  /** How strong the fish is, 0.35 … 1. */
  private get power(): number {
    return this.prey ? Math.min(1, 0.25 + Math.cbrt(this.prey.kg) * 0.24) : 0;
  }

  /** The float twitches: something is at the bait, but it has not taken it yet. */
  public get nibbling(): boolean {
    return this.phase === 'wait' && this.left < NIBBLE && this.left % 0.9 < 0.4;
  }

  /** `from`: where the angler stands. */
  public cast(x: number, z: number, from: { x: number; z: number } = { x, z: z - 8 }): void {
    this.at = { x, z };
    this.from = { x: from.x, z: from.z };
    this.far = Math.hypot(x - from.x, z - from.z);
    this.way = { x: (x - from.x) / this.far, z: (z - from.z) / this.far };
    this.bank = 1.2;
    while (this.bank < this.far - 1 && !this.wet(from.x + this.way.x * this.bank, from.z + this.way.z * this.bank)) this.bank += 0.2;
    this.prey = null;
    this.phase = 'cast';
    this.left = CAST;
    this.tension = 0;
  }

  public stop(): void {
    this.phase = 'idle';
    this.prey = null;
    this.tension = 0;
  }

  /** Strike: a fish hangs on the hook if it bites now, otherwise the line comes in empty. What it is shows only on the bank. */
  public pull(): Catch | null {
    if (this.phase === 'landing' || this.phase === 'fight') return null;
    if (this.phase !== 'bite') {
      this.stop();
      return null;
    }
    let pick = this.rand() * SPECIES.reduce((n, s) => n + s.chance, 0);
    const species = SPECIES.find((s) => (pick -= s.chance) < 0) ?? SPECIES[0];
    // Small ones are common, big ones rare
    const kg = Math.round((species.min + (species.max - species.min) * this.rand() ** 2.6) * 100) / 100;
    this.prey = { species, kg, euros: Math.round(kg * species.price) };
    this.phase = 'fight';
    this.left = 0;
    this.tension = 0.4;
    this.strained = this.slack = this.tired = this.swerve = 0;
    this.running = false;
    this.turn = 0.8;
    return this.prey;
  }

  /** `reeling`: the handle is being turned. */
  public update(dt: number, reeling = false): FishingEvent | null {
    if (this.phase === 'idle') return null;
    if (this.phase === 'fight') return this.play(dt, reeling);
    this.left -= dt;
    if (this.left > 0) return null;
    if (this.phase === 'cast' || this.phase === 'bite') {
      const lost = this.phase === 'bite';
      this.phase = 'wait';
      this.left = 3 + this.rand() * 8;
      return lost ? 'lost' : 'splash';
    }
    if (this.phase === 'wait') {
      this.phase = 'bite';
      this.left = BITE;
      return 'bite';
    }
    this.stop();
    return 'done';
  }

  private play(dt: number, reeling: boolean): FishingEvent | null {
    const { power } = this, fish = this.prey!.species.price > 0;
    let event: FishingEvent | null = null;
    this.turn -= dt;
    if (this.turn <= 0 && fish) {
      this.running = !this.running && this.rand() > this.tired * 0.7;
      // Tired ones run shorter and rest longer
      this.turn = this.running ? (0.7 + this.rand() * 1.5) * (1 - this.tired * 0.5) : 1.3 + this.rand() * 2 + this.tired;
      if (this.running) event = 'run';
    }
    this.tired = Math.min(1, this.tired + (dt * (this.running ? 0.09 : 0.03)) / power);
    // With a free reel even the biggest stays below `LIMIT`: whoever lets go in time can land any of them
    const force = this.running ? Math.min(LIMIT - 0.07, power * 0.9) : power * 0.3;
    this.tension += (force + (reeling ? 0.3 : 0) - this.tension) * Math.min(1, dt * 5);
    // Off the reel against the brake, or in with every turn of the handle
    const pace = this.running ? power * (reeling ? 0.3 : 1.9) : reeling ? power * 0.8 - 2 : 0;
    const far = this.far + pace * dt, side = Math.sin((this.swerve += dt * (this.running ? 1.9 : 0.6))) * Math.min(1.6, Math.max(0, far - this.bank) * 0.22) * (fish ? 1 : 0);
    const to = (d: number, off: number) => ({ x: this.from.x + this.way.x * d + this.way.z * off, z: this.from.z + this.way.z * d - this.way.x * off });
    // Neither onto the other bank nor onto this one
    if (pace <= 0 || this.wet(to(far + 0.6, 0).x, to(far + 0.6, 0).z)) this.far = far;
    const at = to(this.far, side);
    this.at = this.wet(at.x, at.z) ? at : to(this.far, 0);

    this.strained = this.tension > LIMIT ? this.strained + dt : 0;
    this.slack = reeling || this.running ? 0 : this.slack + dt;
    if (this.strained > HOLDS || (this.slack > SLACK && fish)) {
      event = this.strained > HOLDS ? 'snapped' : 'off';
      this.stop();
      return event;
    }
    if (this.far > this.bank) return event;
    if (fish) {
      this.caught++;
      this.best = Math.max(this.best, this.prey!.kg);
    }
    this.phase = 'landing';
    this.left = LANDING;
    this.tension = 0;
    return 'caught';
  }
}
