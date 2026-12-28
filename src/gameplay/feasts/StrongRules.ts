/** Strongman of Gajary: three disciplines, three rivals. Free of any drawing. The rivals and all numbers are invented. */
export type Discipline = 'truck' | 'hercules' | 'stones';
export const DISCIPLINES: Discipline[] = ['truck', 'hercules', 'stones'];

interface Rival { sk: string; en: string; truck: number; hercules: number; stones: number }
export const RIVALS: Rival[] = [
  { sk: 'Buldozér', en: 'The Bulldozer', truck: 18, hercules: 31, stones: 19 },
  { sk: 'Medveď od Moravy', en: 'The Bear of the Morava', truck: 23, hercules: 43, stones: 26 },
  { sk: 'Strýko Kladivo', en: 'Uncle Hammer', truck: 29, hercules: 24, stones: 15 },
];
/** Euros for the places in one discipline, once a feast, and for whoever wins all three together. */
export const PRIZES = [120, 60, 30, 0], CUP = 300;
export type Results = Partial<Record<Discipline, number | null>>;

/** Is `a` better than `b`? The pillars count the seconds one holds out, the rest the seconds one needs; `null` is somebody who gave up. */
export const better = (d: Discipline, a: number | null, b: number | null): boolean => a !== null && (b === null || (d === 'hercules' ? a > b : a < b));

/** Place of the player among the rivals, 1 to 4. */
export const placeOf = (d: Discipline, mine: number | null): number => 1 + RIVALS.filter((r) => better(d, r[d], mine)).length;

/** Points after everything the player has done so far: 4 for the first, 1 for the last, none for giving up. Best first. */
export function standings(mine: Results): { rival: Rival | null; points: number }[] {
  const table: { rival: Rival | null; points: number }[] = [null, ...RIVALS].map((rival) => ({ rival, points: 0 }));
  for (const d of DISCIPLINES) {
    if (mine[d] === undefined) continue;
    for (const row of table) {
      const own = row.rival ? row.rival[d] : mine[d];
      if (own !== null) row.points += 4 - table.filter((o) => o !== row && better(d, o.rival ? o.rival[d] : mine[d]!, own)).length;
    }
  }
  return table.sort((a, b) => b.points - a.points);
}

/** Between the pillars: they pull apart, and by turns one harder than the other. Lean against it, or the stronger one wins. */
export class Hold {
  public time = 0;
  /** -1 … 1: how far one is pulled over; to the left counts above 0. */
  public lean = 0;
  public grip = 1;
  public over = false;
  private v = 0;

  constructor(private readonly start = Math.random() * 6) {}

  /** `steer` counts to the left, -1 … 1. */
  public update(dt: number, steer: number): void {
    if (this.over) return;
    this.time += dt;
    const t = this.time + this.start, harder = 0.55 + this.time * 0.022;
    const pull = (Math.sin(t * 0.9) + 0.7 * Math.sin(t * 1.73 + 1)) * harder;
    this.v += (pull + this.lean * 1.4 + steer * 3.4 - this.v * 1.9) * dt;
    this.lean += this.v * dt;
    this.grip = Math.max(0, this.grip - (0.012 + 0.045 * Math.abs(this.lean)) * dt);
    if (Math.abs(this.lean) >= 1 || this.grip <= 0) this.over = true;
  }
}

export const STONES = [80, 100, 120, 140, 160];
/** Seconds a stone needs from the ground to its stand, and those lost when it slips. */
export const RAISE = 1.5, SLIP = 1.6;

/** Five stones of rising weight: press at the right moment. The needle runs to and fro, faster with every stone, and the green field shrinks. */
export class Stones {
  public time = 0;
  public done = 0;
  /** 0 … 1. */
  public needle = 0;
  /** Seconds of the stone on its way up, or of catching one's breath after it slipped; `null` while waiting for the press. */
  public busy: { up: boolean; t: number } | null = null;
  private phase = 0;

  public get field(): [number, number] {
    const w = 0.27 - this.done * 0.03;
    return [0.72 - w / 2, 0.72 + w / 2];
  }

  public get over(): boolean {
    return this.done >= STONES.length;
  }

  public update(dt: number): void {
    if (this.over) return;
    this.time += dt;
    if (this.busy) {
      this.busy.t += dt;
      if (this.busy.t < (this.busy.up ? RAISE : SLIP)) return;
      if (this.busy.up) this.done++;
      this.busy = null;
      this.phase = 0;
      this.needle = 0;
      return;
    }
    this.phase += dt * (0.55 + this.done * 0.08);
    this.needle = 0.5 - 0.5 * Math.cos(this.phase * Math.PI * 2);
  }

  /** `true` when the stone goes up, `false` when it slips, `null` when there is nothing to press for. */
  public press(): boolean | null {
    if (this.busy || this.over) return null;
    const [a, b] = this.field, up = this.needle >= a && this.needle <= b;
    this.busy = { up, t: 0 };
    return up;
  }
}
