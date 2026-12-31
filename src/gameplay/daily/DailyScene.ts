import type { Feast } from '../Calendar';
import { Scene, type FeastHost } from '../feasts/Scene';

export interface DailyHost extends FeastHost {
  /** Game day, see Calendar.ts. */
  readonly day: number;
  /** Takes the money, if there is enough. */
  pay(euros: number): boolean;
  /** The police and everybody else forget. True if the police were looking for the player. */
  forgive(): boolean;
  track(event: string): void;
  /** Opens the wardrobe. */
  dress(): void;
  /** The next ride by train is paid. */
  ticket(): void;
  /** The scissors close. */
  snip(): void;
  /** One note of the organ in the church. */
  organ(semitone: number, away: number): void;
  /** Somebody wants to fight one against one. */
  challenge(): void;
  /** A child laughs, this many metres away. */
  giggle(away: number): void;
  /** The stand reacts. */
  crowd(what: 'goal' | 'groan' | 'clap', away: number): void;
  /** What happens on the pitch. */
  readonly match: { running: boolean; score: readonly [number, number] };
}

/** Something that goes on in the village on ordinary days too: who is there comes and goes by the clock and not by the calendar. */
export abstract class DailyScene extends Scene<null> {
  constructor(protected readonly host: DailyHost, middle: { x: number; z: number }, reach = 95) {
    super(host, null, middle, reach);
  }

  /** May they come and go before the eyes of the player? */
  public readonly sudden: boolean = false;

  /** Are they there at this hour? `feast`: what is being celebrated at the moment. */
  public abstract due(hour: number, feast: Feast | null): boolean;

  /** How far away the player is. */
  public away(me: { x: number; z: number }): number {
    return Math.hypot(this.middle.x - me.x, this.middle.z - me.z);
  }

  /** The police wait while the player is at it. */
  public get sanctuary(): boolean {
    return false;
  }
}
