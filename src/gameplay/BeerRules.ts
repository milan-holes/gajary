/** Rules of "Last beer standing", the drinking contest in the pub. Free of any drawing so that they can be tested. */
export type Glass = 'beer' | 'wine';

/** Gulps to a glass, and spills one can afford over the whole contest. */
export const GULPS = 3;
export const LIVES = 3;
/** Seconds to make up one's mind for a gulp. */
export const PATIENCE = 5;
const PAUSE = 1.6;
export const ENTRY = 10;

export interface Drinker {
  /** Glasses they can take before sliding under the table. */
  holds: number;
  out: boolean;
  /** Round in which they gave up. */
  round: number;
}

export type BeerEvent = 'gulp' | 'spill' | 'glass' | 'dropout' | 'won' | 'lost' | null;

/** Every third glass is wine from Záhorie. */
export const served = (round: number): Glass => (round % 3 === 0 ? 'wine' : 'beer');

/**
 * Round after round everybody empties a glass. The hand trembles: a marker swings to and fro, and a gulp only goes down while it is within the
 * mark. It swings faster and the mark gets narrower with every glass. The last one sitting upright wins.
 */
export class BeerContest {
  public round = 1;
  public gulps = 0;
  public lives = LIVES;
  /** Where the marker is, -1 … 1. */
  public mark = 0;
  public over: 'won' | 'lost' | null = null;
  /** Seconds left before the next glass is served; nothing can be done meanwhile. */
  public pause = PAUSE;
  /** Seconds since the last gulp. */
  public waited = 0;
  public readonly others: Drinker[];
  private phase = 0;

  constructor(others = 3, rand: () => number = Math.random) {
    // One weak, one good, and one the whole pub is afraid of
    this.others = Array.from({ length: others }, (_, i) => ({ holds: 2 + i * 2 + Math.floor(rand() * 2), out: false, round: 0 }));
  }

  public get glass(): Glass {
    return served(this.round);
  }

  /** Half of the width in which a gulp goes down. */
  public get zone(): number {
    return Math.max(0.11, 0.34 - this.round * 0.026 - (this.glass === 'wine' ? 0.03 : 0));
  }

  /** Glasses the player has emptied. */
  public get emptied(): number {
    return this.round - 1;
  }

  /** Place at the end, 1 is the winner. */
  public get place(): number {
    return this.over === 'won' ? 1 : 1 + this.others.filter((o) => !o.out).length;
  }

  public get prize(): number {
    return this.over === 'won' ? 300 : this.over === 'lost' && this.place === 2 ? 60 : 0;
  }

  /** The player tries to take a gulp. */
  public gulp(): BeerEvent {
    if (this.over || this.pause > 0) return null;
    this.waited = 0;
    if (Math.abs(this.mark) > this.zone) return this.spill();
    this.gulps++;
    if (this.gulps < GULPS) return 'gulp';
    return this.finishGlass();
  }

  public update(dt: number): BeerEvent {
    if (this.over) return null;
    if (this.pause > 0) {
      this.pause -= dt;
      return null;
    }
    const speed = 1.7 + this.round * 0.26;
    this.phase += dt * speed;
    this.mark = Math.sin(this.phase) * 0.82 + Math.sin(this.phase * 2.3 + this.round) * 0.18;
    this.waited += dt;
    if (this.waited < PATIENCE) return null;
    this.waited = 0;
    return this.spill();
  }

  private spill(): BeerEvent {
    this.lives--;
    if (this.lives > 0) return 'spill';
    this.over = 'lost';
    return 'lost';
  }

  private finishGlass(): BeerEvent {
    let dropped = false;
    for (const o of this.others) {
      if (o.out || this.round < o.holds) continue;
      o.out = dropped = true;
      o.round = this.round;
    }
    this.round++;
    this.gulps = 0;
    this.pause = PAUSE;
    if (this.others.every((o) => o.out)) {
      this.over = 'won';
      return 'won';
    }
    return dropped ? 'dropout' : 'glass';
  }
}
