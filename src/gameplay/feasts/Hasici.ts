import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { tr } from '../../i18n';
import type { Hint } from '../../ui/Icons';
import { Kit } from '../../world/Kit';
import { FEASTS } from '../Calendar';
import { ATTACK, TEAMS } from '../fire/FireRules';
import { onTrack, TRACK } from '../fire/FireTrack';
import { beerTable, bunting } from './Props';
import { Scene, type Actor, type FeastHost } from './Scene';

/** The day of the contest: the village stands along the track. The attack itself belongs to `FireTrack`, which is there every day. */
export class Hasici extends Scene {
  private speaker: Actor | null = null;

  constructor(host: FeastHost) {
    super(host, FEASTS.find((f) => f.id === 'hasici')!, onTrack(20, 0), 120);
    const kit = new Kit(), posts = [-1, 9, 19, 29, 39].map((s) => onTrack(s, -4.6));
    posts.forEach((p, i) => {
      kit.at(p.x, p.z, 0).cyl(0.04, 0.04, 2.6, 0, 0, 0, 0xb4bac0, 6);
      if (i) bunting(kit, [posts[i - 1].x, 2.5, posts[i - 1].z], [p.x, 2.5, p.z]);
    });
    const t = onTrack(-5.5, 1.5);
    beerTable(kit, t.x, t.z, TRACK.yaw);
    this.group.add(kit.build(1, true));
  }

  protected people(): void {
    const put = (n: number, s: number, a: number, act: Actor['act'], more = {}) => {
      const p = onTrack(s, a), to = onTrack(s + 6, 0);
      return this.actor(new Humanoid({ ...villagerLook(n), ...more }), p.x, p.z, Math.atan2(to.x - p.x, to.z - p.z), act);
    };
    this.speaker = put(920, 3, -3.6, 'chat', { top: 0x1d2b4d, accent: 0xf4f1e8, hairStyle: 'cap', girth: 1.2 });
    [8, 12.5, 14, 18, 23, 24.5, 28, 33, 37].forEach((s, i) => put(923 + i * 3, s, -5.4 - (i % 3) * 0.5, i % 3 === 0 ? 'clap' : i % 3 === 1 ? 'cheer' : 'chat'));
    // The other teams, each in its own colour
    [0x8a2f2f, 0x2c7a44, 0x6a5a2c].forEach((top, k) => [0, 1].forEach((q) => put(960 + k * 5 + q * 2, -4 - k * 1.4, -2.2 + k * 2 + q, q ? 'stand' : 'sip', { top, accent: 0xf4f1e8, sleeves: 'short' })));
  }

  protected step(): void {
    if (!this.cast.length) this.speaker = null;
  }

  public prompt(): Hint | null {
    return null;
  }

  public use(): boolean {
    return false;
  }

  protected lines(): { who: Actor; text: string }[] {
    const s = this.speaker;
    if (!s) return [];
    return [
      { who: s, text: tr(`Čas na porazenie: ${TEAMS[0].time} sekundy, ${TEAMS[0].sk}!`, `Time to beat: ${TEAMS[0].time} seconds, ${TEAMS[0].en.toLowerCase()}!`) }, { who: this.cast[2], text: tr('Prúdnicu drž, nie telefón!', 'Hold the nozzle, not the phone!') },
      { who: s, text: tr(`Od pumpy po čiaru je to ${ATTACK.line} metrov. Pre niekoho aj viac.`, `From the pump to the line it is ${ATTACK.line} metres. For some it is more.`) }, { who: this.cast[5], text: tr('Za nás sa hasilo vedrami a bolo to!', 'We used to do it with buckets, and it worked!') },
      { who: s, text: tr('Upozorňujeme veteránov, že voda je na hasenie, nie do vína.', 'We remind the veterans that the water is for the fire, not for the wine.') }, { who: this.cast[11], text: tr('My sa neponáhľame. My sme tu na atmosféru.', 'We are in no hurry. We are here for the atmosphere.') },
    ].filter((l) => l.who);
  }
}
