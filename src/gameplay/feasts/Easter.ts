import { gendered } from '../../entities/Characters';
import { basket, inKroj, whip } from '../../entities/Kroj';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { tr } from '../../i18n';
import type { Hint } from '../../ui/Icons';
import { FEASTS } from '../Calendar';
import { Scene, type Actor, type FeastHost } from './Scene';

/** Euros in small coins per house, and for having called at all of them. */
const COINS = 5, ALL = 60;

export interface Call { x: number; z: number; yaw: number; done: boolean; fun: number; boys: Actor[]; girl: Actor | null; mother: Actor | null }

/** Houses with a front door on the street, not further than this from the community hall and not next to each other. */
export function pickHouses(doors: { x: number; z: number; gate: boolean }[], from: { x: number; z: number }, n = 5, apart = 26, reach = 190): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (const d of [...doors].filter((q) => !q.gate).sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))) {
    if (out.length === n || Math.hypot(d.x - from.x, d.z - from.z) > reach) break;
    if (out.every((o) => Math.hypot(o.x - d.x, o.z - d.z) > apart)) out.push(d);
  }
  return out;
}

/** Easter Monday: boys with willow whips go from house to house. Everything is done gently and ends with painted eggs. */
export class Easter extends Scene {
  public readonly calls: Call[];

  constructor(host: FeastHost) {
    super(host, FEASTS.find((f) => f.id === 'sibacka')!, { x: 40, z: -60 }, 200);
    const { world } = host;
    this.calls = pickHouses(world.bells, this.feast).flatMap((d) => {
      const road = world.index.nearestRoad(d.x, d.z, 40, (r) => Boolean(r.name));
      if (!road) return [];
      const yaw = Math.atan2(road.x - d.x, road.z - d.z), at = { x: d.x + Math.sin(yaw) * 1.9, z: d.z + Math.cos(yaw) * 1.9 };
      return world.resolveCircleCollision(at.x, at.z, 0.5).hit ? [] : [{ ...at, yaw, done: false, fun: 0, boys: [], girl: null, mother: null }];
    });
  }

  public get visited(): number {
    return this.calls.filter((c) => c.done).length;
  }

  protected people(): void {
    this.calls.forEach((c, i) => {
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), at = (left: number, on: number) => ({ x: c.x + k * left + s * on, z: c.z - s * left + k * on });
      const g = at(0.45, -0.1), m = at(-0.75, -0.35), eggs = basket();
      c.girl = this.actor(inKroj(i * 3 + 1, true), g.x, g.z, c.yaw);
      const mother = new Humanoid({ ...villagerLook(i * 2 + 41), hairStyle: 'scarf', accent: 0xb23a3a, lower: 'skirt', girth: 1.15 });
      mother.attach('foreL', eggs);
      c.mother = this.actor(mother, m.x, m.z, c.yaw, 'chat');
      c.boys = [-0.7, 0.35, 1.35].map((left, n) => {
        const p = at(left, 1.35 + (n % 2) * 0.35), boy = inKroj(i * 3 + n, false, n > 0);
        boy.attach('foreR', whip(n === 0));
        return this.actor(boy, p.x, p.z, c.yaw + Math.PI, 'swish');
      });
    });
  }

  protected step(dt: number): void {
    for (const c of this.calls) {
      c.fun = Math.max(0, c.fun - dt);
      if (!c.girl) continue;
      c.girl.act = c.fun > 0 ? 'cheer' : 'clap';
      if (!this.cast.includes(c.girl)) Object.assign(c, { girl: null, mother: null, boys: [] });
    }
  }

  private at(x: number, z: number): Call | null {
    // After a brawl there is nobody at the door until they dare to come out again
    return this.calls.find((c) => Math.hypot(c.x - x, c.z - z) < 3.6 && !c.girl?.away) ?? null;
  }

  public prompt(x: number, z: number): Hint | null {
    const c = this.at(x, z);
    if (!c) return null;
    return { use: 'egg', text: c.done ? `${tr('Tu si už bol', 'You have been here')} (${this.visited}/${this.calls.length})` : gendered(tr('Povedať vinš a šibať', 'Say the rhyme and whip'), tr('Nechať sa vyšibať', 'Let them whip you')) };
  }

  public use(x: number, z: number): boolean {
    const c = this.at(x, z);
    if (!c) return false;
    if (c.done) return true;
    c.done = true;
    c.fun = 4;
    this.host.sound('swish');
    const boy = c.boys[0], girl = c.girl;
    // An old rhyme known all over Slovakia
    if (boy) this.say(boy, tr('Šibi-ryby, mastné ryby, kus koláča od korbáča!', 'Whip, whip, greasy fish, a piece of cake from the whip!'));
    const n = this.visited, of = this.calls.length;
    this.host.earn(COINS);
    if (gendered('m', 'f') === 'f') {
      this.host.sound('splash');
      this.host.heal(100);
      this.host.banner(tr('OBLIATA A VYŠIBANÁ!', 'DOUSED AND WHIPPED!'), tr(`Budeš zdravá celý rok • + €${COINS} • ${n}/${of}`, `You will be healthy all year • + €${COINS} • ${n}/${of}`), 2800);
    } else {
      if (girl) window.setTimeout(() => this.cast.includes(girl) && this.say(girl, tr('Jaj, to štípe! Na, tu máš vajíčko!', 'Ouch, that stings! Here, have an egg!')), 2600);
      this.host.banner(tr('MAĽOVANÉ VAJCE 🥚', 'A PAINTED EGG 🥚'), `${n}/${of} • + €${COINS}`, 2400);
    }
    if (n === of) {
      this.host.earn(ALL);
      this.host.sound('done');
      this.host.banner(tr('PLNÝ KOŠÍK VAJEC!', 'A BASKET FULL OF EGGS!'), tr(`Všetky domy obídené • + €${ALL}`, `You have called at every house • + €${ALL}`), 4200);
    }
    return true;
  }

  protected lines(): { who: Actor; text: string }[] {
    return this.calls.flatMap((c) => [
      ...(c.boys[0] && !c.done ? [{ who: c.boys[0], text: tr('Šibi-ryby, mastné ryby, kus koláča od korbáča!', 'Whip, whip, greasy fish, a piece of cake from the whip!') }] : []),
      ...(c.mother ? [{ who: c.mother, text: tr('Chlapci, poďte si po koláč a vajíčka!', 'Boys, come and get some cake and eggs!') }] : []),
    ]);
  }

  public close(): void {
    super.close();
    for (const c of this.calls) Object.assign(c, { done: false, fun: 0, boys: [], girl: null, mother: null });
  }
}
