import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { tr } from '../../i18n';
import type { Hint } from '../../ui/Icons';
import { LADDER } from '../duel/Fighters';
import type { Actor } from '../feasts/Scene';
import { DailyScene, type DailyHost } from './DailyScene';

/** On the terrace side of U Čermáka: a place invented for it. */
export const RING = { x: 378, z: 195.2 };

/** Two of those who fight "na férovku" stand by the pub with somebody who keeps the score, and wait for whoever dares. */
export class Challengers extends DailyScene {
  constructor(host: DailyHost) {
    super(host, RING, 90);
  }

  public due(hour: number): boolean {
    return hour >= 8 || hour < 1;
  }

  protected people(): void {
    const stand = (look: Humanoid, x: number, z: number, act: Actor['act']) => this.actor(look, RING.x + x, RING.z + z, Math.atan2(-x, -z), act);
    stand(new Humanoid(LADDER[2].look), -0.9, 0.3, 'chat');
    stand(new Humanoid(LADDER[4].look), 0.8, 0.5, 'stand');
    stand(new Humanoid(villagerLook(1733)), 0.1, -1.1, 'chat');
  }

  protected step(): void { /* They only stand there */ }

  private near(x: number, z: number): boolean {
    return Math.hypot(x - RING.x, z - RING.z) < 2.6;
  }

  public prompt(x: number, z: number): Hint | null {
    return this.near(x, z) ? { use: 'duel', text: tr('Vyzvať niekoho na férovku', 'Challenge somebody to a fair fight') } : null;
  }

  public use(x: number, z: number): boolean {
    if (!this.near(x, z)) return false;
    this.host.challenge();
    return true;
  }

  protected lines(): { who: Actor; text: string }[] {
    const [a, b, c] = this.cast;
    return [
      { who: a, text: tr('Kto si trúfne? Na férovku, jeden na jedného!', 'Who dares? A fair fight, one against one!') },
      { who: c, text: tr('Bado ešte nikdy neprehral.', 'Bado has never lost.') },
      { who: b, text: tr('Najprv poraz ostatných, potom príď za mnou.', 'Beat the others first, then come to me.') },
    ];
  }
}
