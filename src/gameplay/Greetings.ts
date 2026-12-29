import type { PlayerAndPeds } from '../entities/PlayerAndPeds';
import { settings } from '../settings';
import { greeting, rank } from './Standing';

/** Seconds between two people who say hello, and within how many metres they do. */
const EVERY = 9, REACH = 4.5;

/** People in the street greet the player the way the village thinks of them, and the way they are themselves. */
export class Greetings {
  private left = 4;

  constructor(private readonly peds: PlayerAndPeds) {}

  public update(dt: number, me: { x: number; z: number }, hour: number, mayor: boolean): void {
    this.left -= dt;
    if (this.left > 0) return;
    const p = this.peds.grownUpAt(me.x, me.z, REACH);
    if (!p || p.saying > 0) return;
    this.left = EVERY;
    // Somebody in a chat, or who has the player's ear already, does not say hello
    if (p.manner.chat || p.manner.ear > 0) return;
    const r = rank(settings.respect);
    // Those of whom the village thinks nothing in particular are greeted by each in their own way
    this.peds.greet(p, !mayor && (r === 'nobody' || r === 'decent') && Math.random() < 0.6 ? null : greeting(r, mayor, hour));
  }
}
