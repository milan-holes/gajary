/** Rules of the wedding, without a picture. Customs are common ones of Slovak villages; whether and how Gajary keeps them is not known to us. Sums are invented. */

/** Money for letting the wedding party through: ask for more as often as you dare. */
export class Ransom {
  public offer = 10;
  public asked = 0;
  private readonly patience: number;

  constructor(random: () => number = Math.random) {
    this.patience = 2 + Math.floor(random() * 4);
  }

  /** False once they have had enough and simply drive round. */
  public more(): boolean {
    if (this.asked++ >= this.patience) return false;
    this.offer = Math.round((this.offer * 1.5) / 5) * 5;
    return true;
  }
}

/** Kidnappers of the bride: seconds between two, how many, how fast, and how many have to be stopped for the reward. */
export const KIDNAP = { every: 5.5, count: 6, pace: 3, stop: 5, ransom: 30 };
/** Metres the uncle has to be walked, and how fast he goes. */
export const UNCLE = { far: 11, pace: 1.05 };

export const ACTS = ['rope', 'guard', 'dance', 'uncle', 'brawl', 'over'] as const;
export type WeddingAct = (typeof ACTS)[number];
export const after = (a: WeddingAct): WeddingAct => ACTS[Math.min(ACTS.length - 1, ACTS.indexOf(a) + 1)];
