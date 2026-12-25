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

export type Phase = 'idle' | 'cast' | 'wait' | 'bite' | 'landing';

/** Seconds in which the bite must be answered. */
export const BITE = 1.6;
const CAST = 0.7, LANDING = 2.6;

export class Fishing {
  public phase: Phase = 'idle';
  /** Where the float lies. */
  public at = { x: 0, z: 0 };
  /** What hangs on the line while it is being landed. */
  public prey: Catch | null = null;
  public caught = 0;
  /** Heaviest fish so far, in kilograms. */
  public best = 0;
  /** Seconds left of the current phase. */
  public left = 0;

  constructor(private readonly rand: () => number = Math.random) {}

  public get active(): boolean {
    return this.phase !== 'idle';
  }

  public cast(x: number, z: number): void {
    this.at = { x, z };
    this.prey = null;
    this.phase = 'cast';
    this.left = CAST;
  }

  public stop(): void {
    this.phase = 'idle';
    this.prey = null;
  }

  /** Pull the rod: a fish when it bites, otherwise the line comes in empty. */
  public pull(): Catch | null {
    if (this.phase === 'landing') return null;
    if (this.phase !== 'bite') {
      this.stop();
      return null;
    }
    let pick = this.rand() * SPECIES.reduce((n, s) => n + s.chance, 0);
    const species = SPECIES.find((s) => (pick -= s.chance) < 0) ?? SPECIES[0];
    // Small ones are common, big ones rare
    const kg = Math.round((species.min + (species.max - species.min) * this.rand() ** 2.6) * 100) / 100;
    this.prey = { species, kg, euros: Math.round(kg * species.price) };
    if (species.price) {
      this.caught++;
      this.best = Math.max(this.best, kg);
    }
    this.phase = 'landing';
    this.left = LANDING;
    return this.prey;
  }

  public update(dt: number): 'splash' | 'bite' | 'lost' | 'done' | null {
    if (this.phase === 'idle') return null;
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
}
