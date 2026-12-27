/**
 * Two plots on the farmland behind Na Riadku, by the track of the farm. That there are fields is measured (OpenStreetMap, orthophoto); size and place of these two
 * plots, what grows on them and what is paid for it are invented.
 */
export type Work = 'plough' | 'sow' | 'grow' | 'reap';
export interface Plot { id: string; x: number; z: number; /** +X of the plot runs along the furrows. */ yaw: number }

/** Along the service road of the farm, which runs from east to west here. */
export const PLOTS: Plot[] = [{ id: 'A', x: -375, z: -806, yaw: 0.21 }, { id: 'B', x: -441, z: -793, yaw: 0.21 }];
/** Strips of `CELL` metres: this many along a furrow, and this many side by side. */
export const CELL = 4, ALONG = 13, ACROSS = 8;
export const LENGTH = ALONG * CELL, WIDTH = ACROSS * CELL;
/** Hours from sowing until the corn is ripe, and the part of a plot that has to be done. */
export const RIPE = 14, ENOUGH = 0.92;
export const PAY: Record<Work, number> = { plough: 80, sow: 80, grow: 0, reap: 320 };

/** In the frame of the plot, from its middle. */
export const toPlot = (p: Plot, x: number, z: number): { a: number; b: number } => {
  const dx = x - p.x, dz = z - p.z, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  return { a: dx * c - dz * s, b: dx * s + dz * c };
};
export const fromPlot = (p: Plot, a: number, b: number): { x: number; z: number } => {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  return { x: p.x + a * c + b * s, z: p.z - a * s + b * c };
};

/** One plot through the year: plough, sow, wait, reap, and from the beginning. */
export class PlotState {
  public work: Work = 'plough';
  /** Strips done in this round of work. */
  public readonly done = new Uint8Array(ALONG * ACROSS);
  /** Game time of sowing in hours. */
  private sown = 0;

  constructor(public readonly plot: Plot) {}

  public get share(): number {
    return this.done.reduce((n, v) => n + v, 0) / this.done.length;
  }

  /** 0 just sown … 1 ripe. */
  public growth(now: number): number {
    return this.work === 'grow' ? Math.max(0, Math.min(1, (now - this.sown) / RIPE)) : this.work === 'reap' ? 1 : 0;
  }

  /** What is pulled over the plot is at this place. Tells whether a new strip was done, and which work was finished by it. */
  public drive(x: number, z: number, now: number): { strip: number; finished: Work | null } | null {
    if (this.work === 'grow') return null;
    const { a, b } = toPlot(this.plot, x, z), i = Math.floor(a / CELL + ALONG / 2), k = Math.floor(b / CELL + ACROSS / 2);
    if (i < 0 || k < 0 || i >= ALONG || k >= ACROSS) return null;
    const strip = k * ALONG + i;
    if (this.done[strip]) return null;
    this.done[strip] = 1;
    if (this.share < ENOUGH) return { strip, finished: null };
    const finished = this.work;
    this.work = finished === 'plough' ? 'sow' : finished === 'sow' ? 'grow' : 'plough';
    if (finished === 'sow') this.sown = now;
    this.done.fill(0);
    return { strip, finished };
  }

  /** `true` in the moment the corn is ripe. */
  public tick(now: number): boolean {
    if (this.work !== 'grow' || this.growth(now) < 1) return false;
    this.work = 'reap';
    return true;
  }
}
