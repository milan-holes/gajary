import { gendered } from '../../entities/Characters';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { jive } from '../../entities/Moves';
import { tr } from '../../i18n';
import { settings, touchOn } from '../../settings';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import { discoOn, type Feast } from '../Calendar';
import type { Dating } from '../dating/Dating';
import { charm, COURT, danced, invited, sweetheart, SWEETHEARTS, type Sweetheart } from '../dating/Sweethearts';
import { HallBand, hallOf } from '../feasts/Hall';
import type { Actor } from '../feasts/Scene';
import { Dance } from '../Knacks';
import { deed, rank } from '../Standing';
import { DailyScene, type DailyHost } from './DailyScene';

/** Evenings on which the hall or the place in front of it belongs to a feast. */
const TAKEN = ['ficak', 'basa', 'svadba', 'silvester', 'hody'];

/** Half the way from one partner to the other, hand in hand. */
const REACH = 0.44;

/** Dance in the community hall every evening that it is free. Invented; that there are dances in it is not. */
export class Zabava extends DailyScene {
  private readonly hall: ReturnType<typeof hallOf>;
  private readonly band: HallBand;
  private free4: { who: Sweetheart; a: Actor }[] = [];
  private dance: { who: Sweetheart; a: Actor; steps: Dance } | null = null;
  /** Dances so far this evening, who has had flowers, and whether the partner has treated. */
  private evening = { day: -1, dances: new Map<string, number>(), flowers: new Set<string>(), treat: false };

  constructor(host: DailyHost, private readonly dating: Dating) {
    super(host, hallOf(host.world).at(20, 10), 70);
    this.hall = hallOf(host.world);
    this.band = new HallBand(host, (...a) => this.actor(...a), (a, t) => this.instrument(a, t));
  }

  public due(hour: number, feast: Feast | null): boolean {
    return (hour >= 19 || hour < 1) && !(feast && TAKEN.includes(feast.id)) && !discoOn(this.host.day, hour);
  }

  protected people(): void {
    const { at, yaw } = this.hall, put = (body: Humanoid, x: number, z: number, turn: number, act: Actor['act']) => this.actor(body, at(x, z).x, at(x, z).z, yaw + turn, act, 0.12);
    this.free4 = SWEETHEARTS.map((who, i) => ({ who, a: put(new Humanoid(who.look), 13 + i * 3.7, i % 2 ? 13.6 : 6.4, i % 2 ? -Math.PI / 2 - 0.2 : Math.PI / 2, i % 2 ? 'clap' : 'stand') }));
    // Couples on the floor, and the one who only came for the beer
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) put(new Humanoid({ ...villagerLook(1200 + i * 4 + (s > 0 ? 1 : 0)), ...(s > 0 ? { build: 'f', lower: 'skirt', hairStyle: 'long', beard: false } : { build: 'm', lower: 'trousers', hairStyle: 'short' }) }), 22.5 + (i % 2) * 2.4, 8 + i * 2 + s * REACH, s > 0 ? Math.PI / 2 : -Math.PI / 2, 'stand').pose = (b) => b.take(jive(this.time, s < 0));
    put(new Humanoid({ ...villagerLook(1221), girth: 1.3 }), 11.4, 12.8, -0.8, 'sip');
    this.band.gather();
  }

  private today(): typeof this.evening {
    const { day } = this.dating.clock;
    if (this.evening.day !== day) this.evening = { day, dances: new Map(), flowers: new Set(), treat: false };
    return this.evening;
  }

  private near(x: number, z: number): { who: Sweetheart; a: Actor } | null {
    return this.free4.find(({ a }) => !a.away && Math.hypot(a.x - x, a.z - z) < 1.9) ?? null;
  }

  public prompt(x: number, z: number): Hint | null {
    const n = this.dance ? null : this.near(x, z);
    if (!n) return null;
    const { name } = n.who;
    return this.dating.bouquet ? { use: 'flower', text: tr(`${name}: podarovať kyticu`, `Give ${name} the bouquet`) } : { use: 'dance', text: tr(`${name}: vyzvať do tanca`, `Ask ${name} for a dance`) };
  }

  public use(x: number, z: number): boolean {
    if (this.dance) {
      this.leave();
      return true;
    }
    const n = this.near(x, z), t = this.today();
    if (!n) return false;
    const { who, a } = n, mine = settings.pair && settings.sweet === who.id;
    if (rank(settings.respect) === 'terror') this.say(a, tr('S tebou? Mama by ma zabila.', 'With you? Mum would kill me.'));
    else if (settings.pair && !mine) this.say(a, tr(`A čo na to ${sweetheart()?.name}? Celá sála sa pozerá!`, `And what does ${sweetheart()?.name} say to that? The whole hall is watching!`));
    else if (this.dating.bouquet) this.give(who, a);
    else if (mine && !t.treat) {
      t.treat = true;
      this.host.sound('kiss');
      this.host.heal(40);
      this.host.earn(COURT.pocket);
      this.host.banner(`${who.name}`, tr(`„Mama ti posiela koláče a toto na benzín.“ • {heart} + 40 • + €${COURT.pocket}`, `“Mum sends you cake, and this for petrol.” • {heart} + 40 • + €${COURT.pocket}`), 3600);
    } else if ((t.dances.get(who.id) ?? 0) >= COURT.dances) this.say(a, tr('Už nevládzem, nohy ma bolia. Zajtra?', 'I cannot any more, my feet hurt. Tomorrow?'));
    else {
      t.dances.set(who.id, (t.dances.get(who.id) ?? 0) + 1);
      this.dance = { who, a, steps: new Dance(who.tempo, 0.32, 14) };
      this.say(a, tr(...who.words[(t.dances.get(who.id)! - 1) % who.words.length]), 5);
      this.host.banner(tr('SMIEM PROSIŤ?', 'MAY I HAVE THIS DANCE?'), touchOn() ? tr('Skok do rytmu, keď je ručička v zelenom', 'Jump to the beat while the hand is in the green') : tr('[Space] do rytmu, keď je ručička v zelenom', '[Space] to the beat while the hand is in the green'), 2600);
    }
    return true;
  }

  private give(who: Sweetheart, a: Actor): void {
    const t = this.today();
    if (t.flowers.has(who.id)) return this.say(a, tr('Druhá za večer? Komu si to obtrhal záhradu?', 'A second one tonight? Whose garden was that?'));
    t.flowers.add(who.id);
    this.dating.bouquet = false;
    this.host.sound('kiss');
    this.win(who, COURT.bouquet, tr('Tie sú krásne! …Počkaj, nie sú to muškáty našej susedy?', 'They are beautiful! …Wait, are those not our neighbour’s geraniums?'), a);
  }

  /** Love grows, somebody else is hurt, and maybe one is asked home. */
  private win(who: Sweetheart, points: number, words: string, a: Actor): void {
    const jilted = charm(who.id, points);
    if (points > 0) deed('charm');
    this.say(a, words, 5);
    const love = Math.round(settings.love);
    if (invited(this.dating.clock.day)) {
      this.host.sound('done');
      return this.host.banner(tr('POZVANIE NA OBED!', 'ASKED HOME FOR LUNCH!'), tr(`Zajtra ${COURT.from}:00 – ${COURT.to}:00 u rodičov (${who.name}) — dvere budú na radare. Vyzuj sa!`, `Tomorrow ${COURT.from}:00 – ${COURT.to}:00 at ${who.name}’s parents — the door will be on the radar. Shoes off!`), 6000);
    }
    this.host.banner(`${who.name}: ${love} / 100`, jilted ? tr(`${jilted.name} sa pozerá od baru a nič nehovorí`, `${jilted.name} is watching from the bar and says nothing`) : points > 0 ? tr('Celá sála si šepká', 'The whole hall is whispering') : tr('To bola noha. Moja.', 'That was a foot. Mine.'), 3200);
  }

  public override heave(): void {
    const d = this.dance, good = d?.steps.press();
    if (!d || good === null || good === undefined) return;
    this.host.sound(good ? 'chime' : 'beep');
    if (!good) this.say(d.a, [tr('Au! Moja noha!', 'Ouch! My foot!'), tr('Ľavá! Druhá ľavá!', 'Left! The other left!'), tr('Počítaj: raz, dva…', 'Count: one, two…')][d.steps.beat % 3], 1.5);
  }

  protected step(dt: number, _hour: number, me: { x: number; z: number }): void {
    if (!this.cast.length) this.free4 = [];
    const stage = this.hall.at(28, 10);
    this.band.update(dt, Math.hypot(stage.x - me.x, stage.z - me.z), 'yamaha');
    const d = this.dance;
    if (!d) return;
    if (d.a.away) return this.leave();
    const c = this.hall.at(17.5, 10), a = this.time * 0.35;
    this.hold(c.x + Math.sin(a) * REACH, c.z + Math.cos(a) * REACH, a + Math.PI, (b) => b.take(jive(this.time, true)));
    Object.assign(d.a, { x: c.x - Math.sin(a) * REACH, z: c.z - Math.cos(a) * REACH, yaw: a, act: 'stand', pose: (b: Humanoid) => b.take(jive(this.time, false)) });
    if (!d.steps.update(dt)) return;
    const { grace } = d.steps, points = danced(grace);
    this.leave();
    this.win(d.who, points, grace > 0.75 ? tr(gendered('Kde si sa to naučil?!', 'Kde si sa to naučila?!'), 'Where did you learn that?!') : points > 0 ? tr('Nebolo to zlé. Na začiatočníka.', 'Not bad. For a beginner.') : tr('Sadnime si radšej.', 'Let us rather sit down.'), d.a);
  }

  /** Everybody back to where they stood. */
  public override leave(): void {
    const d = this.dance;
    if (!d) return;
    this.dance = null;
    this.free();
    const i = this.free4.findIndex((f) => f.a === d.a), p = this.hall.at(13 + i * 3.7, i % 2 ? 13.6 : 6.4);
    if (!d.a.away) Object.assign(d.a, { ...p, yaw: this.hall.yaw + (i % 2 ? -Math.PI / 2 : Math.PI / 2), act: 'stand', pose: undefined });
  }

  public override get busy(): boolean {
    return this.dance !== null;
  }

  public override get pressing(): Hint | null {
    return this.dance && { use: 'dance', text: tr('Krok', 'Step') };
  }

  public override panel(): PanelState | null {
    const d = this.dance;
    return d && { title: `${d.who.name}`, line: `${d.steps.hits} / ${d.steps.beats}`, note: tr('Do rytmu!', 'To the beat!'), gauge: d.steps.swing.gauge };
  }

  protected lines(): { who: Actor; text: string }[] {
    if (!this.free4.length || this.dance) return [];
    return [
      { who: this.free4[0].a, text: tr('Kto prinesie kyticu, má prvý tanec.', 'Whoever brings flowers gets the first dance.') }, { who: this.cast[this.free4.length + 6], text: tr('Ja netancujem. Ja podopieram stenu.', 'I do not dance. I hold up the wall.') },
      { who: this.free4[1].a, text: tr('Hrajte niečo rýchle!', 'Play something fast!') }, { who: this.free4[2].a, text: tr('Čardáš viem. Teda videl som ho.', 'I know the csardas. I mean, I have seen it.') },
    ].filter((l) => l.who);
  }
}
