import * as THREE from 'three';
import { gendered } from '../../entities/Characters';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { join, paint } from '../../entities/Shapes';
import { tr } from '../../i18n';
import { touchOn } from '../../settings';
import type { BuildingData } from '../../types';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import { churchFrame } from '../../world/ChurchInterior';
import { ENTERABLE } from '../../world/Interiors';
import type { Actor } from '../feasts/Scene';
import { isSunday } from '../league/LeagueRules';
import { absolved, sinned, type Deed } from '../Standing';
import { DailyScene, type DailyHost } from './DailyScene';
import { hem, MASS } from './Mass';

type Pt = [number, number];
/** What one owns up to, and what the priest says to it. */
type Sin = [sin: string, answer: string];

/** Sins told in one confession, seconds of prayer for each, and seconds until the priest answers. */
const TOLD = 3, PRAYER = 2.4, PAUSE = 1.9;
/** From when to when he can be found in the church. A **guess**, like the hour of the mass. */
const OPEN = { from: 7, to: 20 };

/** What the village has seen the player do today. */
function serious(): Partial<Record<Deed, Sin>> {
  return {
    crime: [tr('Naháňala ma polícia. Vlastne ma ešte naháňa.', 'The police were after me. In fact they still are.'), tr('Preto tak dýchaš? Sirény mi rušili breviár.', 'So that is why you are panting? The sirens disturbed my prayers.')],
    blow: [tr(gendered('Udrel som človeka.', 'Udrela som človeka.'), 'I hit somebody.'), tr('Písmo hovorí nastaviť druhé líce. Svoje, nie jeho!', 'Scripture says to turn the other cheek. Yours, not theirs!')],
    theft: [tr(gendered('Požičal som si auto. Bez opýtania.', 'Požičala som si auto. Bez opýtania.'), 'I borrowed a car. Without asking.'), tr('Dúfam, že to nebola tá modrá Octavia pred farou.', 'I do hope it was not the blue Octavia in front of the rectory.')],
    drunk: [tr(gendered('Včera som to prehnal u Čermáka.', 'Včera som to prehnala u Čermáka.'), 'I overdid it at Čermák\'s.'), tr('Viem, videl som. Teda… počul som o tom.', 'I know. I saw you. I mean… I heard about it.')],
    flowers: [tr(gendered('Obtrhal som susede muškáty.', 'Obtrhala som susede muškáty.'), 'I picked my neighbour\'s geraniums.'), tr('Bola tu ráno. Plakala dlhšie ako na pohrebe muža.', 'She was here this morning. She cried longer than at her husband\'s funeral.')],
    spray: [tr(gendered('Nastriekal som nápis na cudziu stenu.', 'Nastriekala som nápis na cudziu stenu.'), 'I sprayed a tag on somebody else\'s wall.'), tr('Čítal som. Pravopis bol v poriadku, zvyšok nie.', 'I have read it. The spelling was fine, the rest was not.')],
    rude: [tr(gendered('Zrazil som človeka a neospravedlnil sa.', 'Zrazila som človeka a neospravedlnila sa.'), 'I knocked somebody over and did not say sorry.'), tr('A kam ten zhon? Do neba sa beží pomaly.', 'And what was the hurry? One runs slowly to heaven.')],
    arrest: [tr('Odviedli ma v putách.', 'They led me away in handcuffs.'), tr('Celá Hlavná to videla. Tri panie mi volali.', 'The whole of Hlavná saw it. Three ladies rang me up.')],
  };
}

/** What everybody has on their conscience. */
const small = (): Sin[] => [
  [tr(gendered('V nedeľu som kosil trávnik.', 'V nedeľu som kosila trávnik.'), 'I mowed the lawn on a Sunday.'), tr('Tak to bolo od vás? O siedmej ráno?!', 'That was you? At seven in the morning?!')],
  [tr(gendered('V piatok som zjedol klobásu.', 'V piatok som zjedla klobásu.'), 'I ate sausage on a Friday.'), tr('Domácu? …Hm. A nezvýšilo?', 'Home-made? …Hm. Any left?')],
  [tr('Celý večer sme doma ohovárali suseda.', 'We gossiped about our neighbour all evening.'), tr('To nie je hriech, to je v Gajaroch spravodajstvo. Ale čo ste hovorili?', 'That is no sin, in Gajary that is the news. But what did you say?')],
  [tr(gendered('Do zvončeka na omši som dal gombík.', 'Do zvončeka na omši som dala gombík.'), 'I put a button into the collection.'), tr('To je už tretí. Pomaly máme celé sako.', 'So that makes three. We nearly have a jacket.')],
  [tr(gendered('Tete som povedal, že má dobré koláče.', 'Tete som povedala, že má dobré koláče.'), 'I told my aunt that her cakes are good.'), tr('Milosrdná lož. Tie koláče poznám.', 'A white lie. I know those cakes.')],
];

/** The sins of the day first, then those everybody has: no two the same. */
export function conscience(day: number, deeds: Deed[] = sinned()): Sin[] {
  const grave = serious(), all = small(), out = deeds.flatMap((d) => (grave[d] ? [grave[d]] : []));
  for (let i = 0; out.length < TOLD; i++) out.push(all[(day + i) % all.length]);
  return out.slice(0, TOLD);
}

/** The priest, and the confessional by the entrance: kneel down, own up, pray, and everything is forgotten. The priest is invented. */
export class Confession extends DailyScene {
  public override readonly sudden: boolean = false;
  private readonly at: (x: number, z: number) => Pt;
  private readonly yaw: number;
  /** Where the confessional begins, counted from the middle of the church. */
  private readonly front: number;
  private priest: Actor | null = null;
  private walk = 0;
  /** What is going on: how many sins are told, seconds until the answer, seconds of prayer left. */
  private talk: { sins: Sin[]; told: number; answer: number; prayer: number; words: string } | null = null;
  private last = -1;

  constructor(host: DailyHost, church: BuildingData) {
    const f = churchFrame(church), c = Math.cos(f.yaw), s = Math.sin(f.yaw);
    super(host, { x: f.x, z: f.z }, 60);
    this.at = (x, z) => [f.x + x * c + z * s, f.z - x * s + z * c];
    [this.yaw, this.front] = [f.yaw, f.L - 8.3];
  }

  public static of(host: DailyHost): Confession | null {
    const b = host.world.mapData.buildings.find((q) => q.id === ENTERABLE.church);
    return b ? new Confession(host, b) : null;
  }

  public due(hour: number): boolean {
    return hour >= OPEN.from && hour < OPEN.to && !(isSunday(this.host.day) && hour > MASS.from - 0.6 && hour < MASS.to + 0.7);
  }

  /** Where one kneels, beside the curtain, and where the priest sits behind it. */
  public get place(): { x: number; z: number } {
    const [x, z] = this.at(5.35, this.front - 1.35);
    return { x, z };
  }

  protected people(): void {
    const body = new Humanoid({
      ...villagerLook(1601), build: 'm', height: 1.78, girth: 1.14, hair: 0x9a958c, hairStyle: 'short', glasses: true, beard: false,
      top: 0x17181b, accent: 0xf4f3ee, sleeves: 'long', bottoms: 0x17181b, lower: 'skirt', shoes: 0x15130f,
    });
    body.attach('hips', hem(0x17181b));
    // A row of buttons
    body.attach('spine', new THREE.Mesh(join([0.3, 0.22, 0.14, 0.06].map((y) => paint(new THREE.BoxGeometry(0.018, 0.018, 0.012).translate(0, y, 0.15), 0x8a1f2c))), new THREE.MeshLambertMaterial({ vertexColors: true })));
    this.priest = this.actor(body, ...this.at(4.6, this.front - 4.6), this.yaw, 'stand');
    this.priest.pose = (b, t) => { if (!this.talk && this.priest!.pace === 0) b.chat(t * 0.4, 0.15); };
  }

  protected step(dt: number, _hour: number, me: { x: number; z: number }): void {
    const p = this.priest, { talk } = this;
    if (!p || p.away || !this.cast.length) {
      if (talk) this.leave();
      return;
    }
    if (!talk) {
      // Up and down between the pews and the door, and he stops when somebody comes near
      p.body.root.visible = true;
      this.walk += dt;
      if (Math.hypot(p.x - me.x, p.z - me.z) < 2.6) {
        p.pace = 0;
        p.act = 'stand';
        this.face(p, me.x, me.z, dt);
      } else if (this.walk % 26 > 8) {
        const [x, z] = this.at(4.6, this.front - (Math.floor(this.walk / 26) % 2 ? 7.4 : 4.2));
        if (this.go(p, x, z, 0.8, dt)) p.act = 'stand';
      }
      return;
    }
    // Behind the curtain
    const [x, z] = this.at(5.55, this.front - 2);
    if (p.body.root.visible && this.go(p, x, z, 1.9, dt)) {
      [p.x, p.z] = this.at(6.4, this.front - 2);
      p.body.root.visible = false;
    }
    if (talk.answer > 0 && (talk.answer -= dt) <= 0) this.say(p, talk.sins[talk.told - 1][1], 4.5);
    if (talk.prayer > 0 && (talk.prayer -= dt) <= 0) this.absolve(p);
  }

  public prompt(x: number, z: number): Hint | null {
    if (this.talk || !this.priest || this.priest.away) return null;
    const { place } = this, near = Math.hypot(place.x - x, place.z - z) < 1.7 || Math.hypot(this.priest.x - x, this.priest.z - z) < 1.7;
    return near ? { use: 'church', text: tr('Ísť na spoveď', 'Go to confession') } : null;
  }

  public use(x: number, z: number): boolean {
    if (this.talk) {
      this.leave();
      return true;
    }
    if (!this.prompt(x, z)) return false;
    const { place, host } = this, again = this.last === host.day;
    this.talk = { sins: conscience(host.day), told: 0, answer: 0, prayer: 0, words: tr('Kľačíš pri spovednici…', 'You are kneeling at the confessional…') };
    this.hold(place.x, place.z, this.yaw + Math.PI / 2, (b, t) => {
      b.walk(t, 0, 0);
      b.pray(true);
    });
    this.say(this.priest!, again ? tr('Ty zas? Tu sa nezbierajú nálepky.', 'You again? We do not hand out loyalty stamps.') : tr(gendered('Pochválen buď. Tak čo si zase vyparatil?', 'Pochválen buď. Tak čo si zase vyparatila?'), 'Praised be the Lord. So what have you been up to?'), 5);
    return true;
  }

  /** The next sin; after the last one the penance. */
  public override heave(): void {
    const { talk, host } = this;
    if (!talk || talk.prayer > 0 || talk.answer > 0) return;
    if (talk.told < talk.sins.length) {
      talk.words = `„${talk.sins[talk.told][0]}“`;
      talk.told++;
      talk.answer = PAUSE;
      host.sound('beep');
      return;
    }
    talk.prayer = PRAYER * talk.sins.length;
    talk.words = tr('Otče náš, ktorý si na nebesiach…', 'Our Father, who art in heaven…');
    this.say(this.priest!, tr('Tri Otčenáše. A nie tie skrátené!', 'Three Our Fathers. And not the short version!'), 4);
  }

  private absolve(p: Actor): void {
    const { host } = this, police = host.forgive();
    absolved();
    this.last = host.day;
    this.talk = null;
    this.free();
    p.body.root.visible = true;
    [p.x, p.z] = this.at(5.3, this.front - 3.4);
    this.say(p, tr('Choď v pokoji. A tú klobásu nabudúce prines.', 'Go in peace. And bring the sausage next time.'), 5);
    host.sound('bells');
    host.heal(100);
    host.track('confession');
    host.banner(tr('HRIECHY SÚ ODPUSTENÉ', 'YOUR SINS ARE FORGIVEN'), police
      ? tr('Farár sa za teba zaručil: polícia to odkladá a dedina zabúda • {heart} 100', 'The priest has vouched for you: the police drop it and the village forgets • {heart} 100')
      : tr('Dedina zabúda, nikto sa na teba nehnevá. Zatiaľ. • {heart} 100', 'The village forgets, nobody is angry with you. For now. • {heart} 100'), 4200);
  }

  public override get busy(): boolean {
    return this.talk !== null;
  }

  public override get sanctuary(): boolean {
    return this.talk !== null;
  }

  public override leave(): void {
    if (!this.talk) return;
    this.talk = null;
    this.free();
    if (!this.priest || this.priest.away) return;
    this.priest.body.root.visible = true;
    [this.priest.x, this.priest.z] = this.at(5.3, this.front - 3.4);
    this.say(this.priest, tr('Kam? Ešte nie je po rozhrešení!', 'Where to? You have not been absolved yet!'));
  }

  public override get pressing(): Hint | null {
    const { talk } = this;
    if (!talk || talk.prayer > 0) return null;
    return { use: 'church', text: talk.told < talk.sins.length ? tr('Priznať sa', 'Own up') : tr('Oľutovať', 'Repent') };
  }

  public override panel(): PanelState | null {
    const { talk } = this;
    if (!talk) return null;
    const key = touchOn() ? tr('Skok', 'Jump') : '[Space]', left = talk.sins.length - talk.told;
    return {
      title: tr('Spoveď', 'Confession'), line: talk.words,
      note: talk.prayer > 0 ? tr('Pokánie… nevstávaj!', 'Penance… stay on your knees!') : talk.answer > 0 ? tr('Za záclonkou je ticho…', 'It is quiet behind the curtain…') : left ? `${key} ${tr('priznať sa', 'own up')} (${talk.told} / ${talk.sins.length})` : `${key} ${tr('oľutovať', 'repent')}`,
    };
  }

  protected lines(): { who: Actor; text: string }[] {
    if (!this.priest || this.talk) return [];
    return [
      tr('Spovedám denne. Aj bez objednania.', 'I hear confessions daily. No appointment needed.'),
      tr('Kto zase nechal žuvačku pod lavicou?', 'Who left chewing gum under the pew again?'),
      tr('Strecha tečie, zvon hučí a ľudia chodia len na svadby.', 'The roof leaks, the bell hums, and people only come for weddings.'),
    ].map((text) => ({ who: this.priest!, text }));
  }
}
