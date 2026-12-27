import type { Feast } from '../Calendar';
import { Scene, type FeastHost } from '../feasts/Scene';

export interface DailyHost extends FeastHost {
  /** The player drinks something this strong. */
  drink(strong: number): void;
}

/** Something that goes on in the village on ordinary days too: who is there comes and goes by the clock and not by the calendar. */
export abstract class DailyScene extends Scene<null> {
  constructor(protected readonly host: DailyHost, middle: { x: number; z: number }, reach = 95) {
    super(host, null, middle, reach);
  }

  /** Are they there at this hour? `feast`: what is being celebrated at the moment. */
  public abstract due(hour: number, feast: Feast | null): boolean;

  /** How far away the player is. */
  public away(me: { x: number; z: number }): number {
    return Math.hypot(this.middle.x - me.x, this.middle.z - me.z);
  }
}
