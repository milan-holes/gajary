/** What drink does to the player. Numbers are chosen for the game; they are not a guide to anything. */

/** What one glass adds to the level. */
export const BEER = 0.4;
export const WINE = 0.5;
/** Seconds after which one beer is gone again. */
const SOBER = 55;
/** From here on the picture swims. */
export const TIPSY = 0.7;
/** From here on the police mind if one drives. */
export const LIMIT = 0.4;
/** Nobody stays upright beyond this. */
export const FLOORED = 3.1;
/** From here on the next glass or two are the last. */
export const WARNING = 2.3;

export class Drinking {
  /** 0 sober; every beer adds `BEER`. */
  public level = 0;
  private time = 0;

  /** One more; food and soft drinks help a little (`amount` below 0). `true` when it was one too many: they fall asleep. */
  public drink(amount = BEER): boolean {
    this.level = Math.max(0, this.level + amount);
    return this.level >= FLOORED;
  }

  public update(dt: number): void {
    this.time += dt;
    this.level = Math.max(0, this.level - (BEER / SOBER) * dt);
  }

  public sober(): void {
    this.level = 0;
  }

  /** 0 … 1: how hard it is to walk and to steer straight. */
  public get wobble(): number {
    return Math.max(0, Math.min(1, (this.level - TIPSY * 0.6) / 1.9));
  }

  /** Pixels of blur over the picture. It comes and goes like waves; without motion for those who asked their device for less of it. */
  public blur(calm: boolean): number {
    if (this.level <= TIPSY) return 0;
    const most = Math.min(6.5, 0.8 + (this.level - TIPSY) * 2.9);
    return most * (calm ? 0.7 : 0.62 + 0.38 * Math.sin(this.time * 1.15) * Math.sin(this.time * 0.43 + 1));
  }

  /** How the camera sways: roll, and turns to the side and up, in radians. */
  public sway(calm: boolean): { roll: number; yaw: number; pitch: number } {
    const k = calm ? 0 : this.wobble;
    return { roll: Math.sin(this.time * 0.8) * 0.09 * k, yaw: Math.sin(this.time * 0.55 + 2) * 0.07 * k, pitch: Math.sin(this.time * 0.7 + 1) * 0.035 * k };
  }

  /** What the hands do to the wheel by themselves. */
  public get drift(): number {
    return (Math.sin(this.time * 0.9) * 0.45 + Math.sin(this.time * 2.1 + 1) * 0.2) * this.wobble;
  }
}
