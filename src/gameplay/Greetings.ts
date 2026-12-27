import type { PlayerAndPeds } from '../entities/PlayerAndPeds';
import { settings } from '../settings';
import { greeting, rank } from './Standing';

/** Seconds between two people who say hello, and within how many metres they do. */
const EVERY = 9, REACH = 4.5;

/** People in the street greet the player the way the village thinks of them. */
export class Greetings {
  private left = 4;

  constructor(private readonly peds: PlayerAndPeds) {}

  public update(dt: number, me: { x: number; z: number }, hour: number, mayor: boolean): void {
    this.left -= dt;
    if (this.left > 0) return;
    const p = this.peds.grownUpAt(me.x, me.z, REACH);
    if (!p || p.saying > 0) return;
    this.left = EVERY;
    this.peds.speak(p, greeting(rank(settings.respect), mayor, hour));
  }
}
