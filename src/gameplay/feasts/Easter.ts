import { gendered } from '../../entities/Characters';
import type { Pedestrian } from '../../entities/PlayerAndPeds';
import { basket, inKroj, whip } from '../../entities/Kroj';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { tr } from '../../i18n';
import { touchOn } from '../../settings';
import type { Hint } from '../../ui/Icons';
import { FEASTS } from '../Calendar';
import { Scene, type Actor, type FeastHost } from './Scene';

/** Euros in small coins per house, and for having called at all of them. */
const COINS = 5, ALL = 60;
/** Swishes at one house before the mother says that it is enough, and seconds from one to the next. */
export const ENOUGH = 8, PAUSE = 0.55;

export interface Call { x: number; z: number; yaw: number; done: boolean; fun: number; /** Swishes of the player here. */ lashes: number; boys: Actor[]; girl: Actor | null; sister: Actor | null; mother: Actor | null }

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
  /** The player's own whip, plaited of willow, in the hand all through the morning. */
  private armed = false;
  /** Seconds by the houses until the player is told about the whip, once. */
  private tell = 4;
  private wait = 0;

  constructor(host: FeastHost) {
    super(host, FEASTS.find((f) => f.id === 'sibacka')!, { x: 40, z: -60 }, 200);
    const { world } = host;
    this.calls = pickHouses(world.bells, this.feast).flatMap((d) => {
      const road = world.index.nearestRoad(d.x, d.z, 40, (r) => Boolean(r.name));
      if (!road) return [];
      const yaw = Math.atan2(road.x - d.x, road.z - d.z), at = { x: d.x + Math.sin(yaw) * 1.9, z: d.z + Math.cos(yaw) * 1.9 };
      return world.resolveCircleCollision(at.x, at.z, 0.5).hit ? [] : [{ ...at, yaw, done: false, fun: 0, lashes: 0, boys: [], girl: null, sister: null, mother: null }];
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
      const s2 = at(1.35, -0.3);
      c.sister = this.actor(inKroj(i * 3 + 2, true), s2.x, s2.z, c.yaw);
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

  protected step(dt: number, _hour: number, me: { x: number; z: number }): void {
    this.wait = Math.max(0, this.wait - dt);
    const { peds } = this.host, close = this.calls.some((c) => c.girl && Math.hypot(c.x - me.x, c.z - me.z) < 32), free = !peds.state.inVehicle && !peds.swimming;
    if (free !== this.armed) this.arm(free);
    // Only once one has been there a moment: arriving, or waking at the health centre, has a message of its own
    if (close && free && this.tell > 0 && !this.visited && (this.tell -= dt) <= 0) this.host.banner(tr('MÁŠ KORBÁČ!', 'YOU HAVE A KORBÁČ!'), tr('Upletený z vŕbového prútia. Choď k dievčatám pred domom a šibaj!', 'Plaited of willow twigs. Go to the girls at the door and swish!'), 3600);
    for (const c of this.calls) {
      c.fun = Math.max(0, c.fun - dt);
      if (!c.girl) continue;
      for (const g of [c.girl, c.sister]) if (g) g.act = c.fun > 0 ? 'cheer' : 'clap';
      if (!this.cast.includes(c.girl)) Object.assign(c, { girl: null, sister: null, mother: null, boys: [] });
    }
  }

  private arm(on: boolean): void {
    this.armed = on;
    this.host.peds.hold(on ? whip() : null);
  }

  /** Somebody walking by, in front of the player. Children and whoever is angry are left alone. */
  private passerby(x: number, z: number, yaw: number): Pedestrian | null {
    let best = 2.6, found: Pedestrian | null = null;
    for (const p of this.host.peds.everybody()) {
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      if (p.child || p.role !== 'villager' || p.mood !== 'calm' || p.knockedDown > 0 || !p.mesh.visible || d >= best || (d > 0.6 && (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d < 0.4)) continue;
      [best, found] = [d, p];
    }
    return found;
  }

  /** The nearest girl in front of the player. With the whip in hand she comes before anybody else there: a fist is not what one came for. */
  private inReach(x: number, z: number, yaw: number): { call: Call; girl: Actor } | null {
    if (!this.armed) return null;
    let best = 2.9, found: { call: Call; girl: Actor } | null = null;
    for (const call of this.calls) for (const girl of [call.girl, call.sister]) {
      if (!girl || girl.away) continue;
      const dx = girl.x - x, dz = girl.z - z, d = Math.hypot(dx, dz);
      if (d >= best || (d > 0.6 && (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d < 0.4)) continue;
      [best, found] = [d, { call, girl }];
    }
    return found;
  }

  public swinging(): Hint | null {
    return this.armed && !this.fighting() ? { use: 'whip', text: tr('Šibať korbáčom', 'Swish the korbáč') } : null;
  }

  public swing(x: number, z: number, yaw: number): boolean {
    // On this morning nobody hits with the fist, unless somebody else has begun
    if (!this.armed || this.fighting()) return false;
    if (this.wait > 0) return true;
    const hit = this.inReach(x, z, yaw);
    if (hit) {
      this.lash(hit.call, hit.girl);
      return true;
    }
    const p = this.passerby(x, z, yaw);
    this.swish(p ? Math.atan2(p.x - x, p.z - z) : yaw);
    this.host.sound('swish');
    if (p) this.meet(p);
    return true;
  }

  /** Somebody is angry with the player, or another player stands before them: then fists are fists. */
  private fighting(): boolean {
    const { peds } = this.host;
    return peds.underAttack || peds.rivals.some((r) => Math.hypot(r.x - peds.state.x, r.z - peds.state.z) < 3);
  }

  /** The arm with the whip. */
  private swish(yaw: number): void {
    const { peds } = this.host;
    this.wait = PAUSE;
    let t = 0, last = -1;
    peds.state.yaw = yaw;
    peds.act = { left: PAUSE, walking: true, pose: (body, time) => {
      t += last < 0 ? 0 : (time - last) / PAUSE;
      last = time;
      body.swish(t);
    } };
  }

  /** Women thank for it with an egg, once each; men find it funny. Nobody is hurt or angry. */
  private meet(p: Pedestrian): void {
    const { peds } = this.host, n = this.met.size;
    this.host.sound('lash');
    p.yaw = Math.atan2(peds.state.x - p.x, peds.state.z - p.z);
    if (p.body.style.build === 'm') {
      peds.speak(p, [tr('Mňa nie! Choď za dievčatami!', 'Not me! Go and find the girls!'), tr('Pomýlil sa ti kalendár? Chlapi sa nešibú!', 'Mixed up your calendar? Men are not whipped!')][n % 2]);
      return;
    }
    this.host.sound('squeal');
    const first = !this.met.has(p);
    this.met.add(p);
    peds.speak(p, first ? [tr('Jáj! Budem zdravá celý rok! Tu máš vajíčko.', 'Ow! I shall be healthy all year! Here is an egg.'), tr('Ihíí! Konečne niekto! Na, koláč.', 'Eek! At last somebody! Here, some cake.')][n % 2]
      : tr('Už som vyšibaná dosť!', 'I have been whipped enough!'));
    if (!first) return;
    this.host.earn(1);
    this.host.banner(tr('MAĽOVANÉ VAJCE', 'A PAINTED EGG'), '+ €1', 1600);
  }

  /** Women in the street who have had theirs. */
  private readonly met = new Set<Pedestrian>();

  /** One swish at the skirt. Nobody is hurt, and nobody calls the police for it. */
  private lash(c: Call, girl: Actor): void {
    const { peds } = this.host, { x, z } = peds.state;
    this.swish(Math.atan2(girl.x - x, girl.z - z));
    if (c.lashes >= ENOUGH) {
      if (c.mother) this.say(c.mother, tr('No, už stačilo! Choďte aj k susedom!', 'Now, that is enough! Go and see the neighbours too!'));
      return;
    }
    c.lashes++;
    c.fun = 2.4;
    this.host.sound('lash');
    this.host.sound('squeal');
    const cries = [
      tr('Jáj! Ešte raz, nech som celý rok zdravá!', 'Ow! Once more, so that I stay healthy all year!'), tr('Ihíí! Veď ma nechytíš!', 'Eek! You will not catch me!'),
      tr('Au, to štípe! Hanbi sa!', 'Ouch, that stings! Shame on you!'), tr('Chachá, šibeš ako moja babka!', 'Haha, you swish like my grandma!'),
    ];
    this.say(girl, cries[(c.lashes + this.calls.indexOf(c)) % cries.length], 2.4);
    if (!c.done) this.thanks(c);
  }

  private at(x: number, z: number): Call | null {
    // After a brawl there is nobody at the door until they dare to come out again
    return this.calls.find((c) => Math.hypot(c.x - x, c.z - z) < 3.6 && !c.girl?.away) ?? null;
  }

  public prompt(x: number, z: number): Hint | null {
    const c = this.at(x, z);
    if (!c) return null;
    return { use: 'egg', text: c.done ? `${tr('Tu si už bol', 'You have been here')} (${this.visited}/${this.calls.length}) · ${touchOn() ? '{whip}' : '[Q]'} ${tr('Šibať', 'Swish')}` : gendered(tr('Povedať vinš a šibať', 'Say the rhyme and whip'), tr('Nechať sa vyšibať', 'Let them whip you')) };
  }

  public use(x: number, z: number): boolean {
    const c = this.at(x, z);
    if (!c) return false;
    if (c.done) return true;
    c.fun = 4;
    this.host.sound('swish');
    const boy = c.boys[0], girl = c.girl, male = gendered('m', 'f') === 'm';
    if (male && girl && this.wait <= 0) {
      this.lash(c, girl);
      if (boy) this.say(boy, tr('Šibi-ryby, mastné ryby, kus koláča od korbáča!', 'Whip, whip, greasy fish, a piece of cake from the whip!'));
      return true;
    }
    // An old rhyme known all over Slovakia
    if (boy) this.say(boy, tr('Šibi-ryby, mastné ryby, kus koláča od korbáča!', 'Whip, whip, greasy fish, a piece of cake from the whip!'));
    this.thanks(c, !male);
    return true;
  }

  /** Eggs and coins for the first swish at a house, by the player or, for a heroine who asked for it, at her. */
  private thanks(c: Call, doused = false): void {
    c.done = true;
    const { girl } = c, n = this.visited, of = this.calls.length;
    this.host.earn(COINS);
    if (doused) {
      this.host.sound('splash');
      this.host.heal(100);
      this.host.banner(tr('OBLIATA A VYŠIBANÁ!', 'DOUSED AND WHIPPED!'), tr(`Budeš zdravá celý rok • + €${COINS} • ${n}/${of}`, `You will be healthy all year • + €${COINS} • ${n}/${of}`), 2800);
    } else {
      if (girl) window.setTimeout(() => this.cast.includes(girl) && this.say(girl, tr('Jaj, to štípe! Na, tu máš vajíčko!', 'Ouch, that stings! Here, have an egg!')), 2600);
      this.host.banner(tr('MAĽOVANÉ VAJCE', 'A PAINTED EGG'), `${n}/${of} • + €${COINS}`, 2400);
    }
    if (n === of) {
      this.host.earn(ALL);
      this.host.sound('done');
      this.host.banner(tr('PLNÝ KOŠÍK VAJEC!', 'A BASKET FULL OF EGGS!'), tr(`Všetky domy obídené • + €${ALL}`, `You have called at every house • + €${ALL}`), 4200);
    }
  }

  protected lines(): { who: Actor; text: string }[] {
    return this.calls.flatMap((c) => [
      ...(c.boys[0] && !c.done ? [{ who: c.boys[0], text: tr('Šibi-ryby, mastné ryby, kus koláča od korbáča!', 'Whip, whip, greasy fish, a piece of cake from the whip!') }] : []),
      ...(c.mother ? [{ who: c.mother, text: tr('Chlapci, poďte si po koláč a vajíčka!', 'Boys, come and get some cake and eggs!') }] : []),
    ]);
  }

  public close(): void {
    if (this.armed) this.arm(false);
    super.close();
    this.met.clear();
    for (const c of this.calls) Object.assign(c, { done: false, fun: 0, lashes: 0, boys: [], girl: null, sister: null, mother: null });
  }
}
