import * as THREE from 'three';
import { tr } from '../i18n';
import { settings } from '../settings';
import { rumourOf } from '../gameplay/Standing';
import { gendered } from './Characters';
import type { PanelState } from '../ui/GamePanel';
import type { Hint } from '../ui/Icons';
import { CHAINS, STORIES, tell, type Chain, type Story } from './GossipTales';
import type { GajaryWorld } from '../world/GajaryWorld';
import { Humanoid, type Look } from './Humanoid';
import type { Speech } from './PlayerAndPeds';

/** Height of a bench seat, see `bench` in Cemetery.ts. */
const SEAT = 0.48;
/** Groups are spread over the village: at least this far apart. */
const APART = 120;
const GROUPS = 10;

/** Invented old ladies: headscarves, cardigans, skirts. None of them is a person from the village. */
const LOOKS: Look[] = ([
  [0x5d4a6e, 0xb23a3a, 0x3a3440, 'scarf'], [0x7b2f42, 0x3f6b4a, 0x2d3340, 'scarf'], [0x3f5a66, 0xd8d2c4, 0x4a3b32, 'bun'], [0x8a7a5a, 0x2f4a7a, 0x33363a, 'scarf'], [0x4a6048, 0xc98a2e, 0x2b2f3a, 'bun'], [0x6a5a52, 0x7a2e4a, 0x3d4436, 'scarf'],
] as const).map(([top, accent, bottoms, hairStyle], i): Look => ({
  build: 'f', height: 1.56 + (i % 3) * 0.035, girth: 1.14 + (i % 4) * 0.05, skin: [0xe3b594, 0xd9a582, 0xecc3a5][i % 3], hair: [0xd9d6cf, 0xb8b4ac, 0xc9c4ba][i % 3], hairStyle, top, accent, sleeves: 'long', bottoms, lower: 'skirt', shoes: 0x2a211b,
}));

/** What the player has been up to, as far as the whole village can see. */
export interface Deeds {
  stars: number;
  drunk: number;
  /** What they are driving, if anything. */
  vehicle: string | null;
  speed: number;
  hour: number;
  /** Just out of the water, dripping. */
  wet?: boolean;
  sky?: 'dry' | 'rain' | 'snow';
  /** The feast going on, by its id. */
  feast?: string | null;
  cash?: number;
}

const one = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

/** Small talk of the old ladies. General village talk on purpose: no names, no real events. */
export const GOSSIP = {
  weather: (): string => one([
    tr('Zase bude pršať, cítim to v kolene.', 'It will rain again, I feel it in my knee.'), tr('Čo dnes varíš?', 'What are you cooking today?'), tr('Tá mladá od suseda zase nepozdravila!', 'That girl next door did not say hello again!'),
    tr('A on že si kúpil druhý traktor!', 'And he went and bought a second tractor!'), tr('Za nás by také niečo nebolo.', 'In our day there was nothing like that.'), tr('Na omši jej zase nebolo.', 'She was not at mass again.'),
    tr('Vraj sa rozvádzajú…', 'They say they are getting divorced…'), tr('Ja nič nehovorím, ale…', 'I am not saying anything, but…'), tr('Videla si, čo si vešia na šnúru?', 'Did you see what she hangs on the line?'),
    tr('Paradajky mám tento rok do nosa.', 'My tomatoes are no good this year.'), tr('A komu patrí to auto pred domom?', 'And whose car is that in front of the house?'), tr('Tráva po kolená a on spí!', 'Grass up to the knees and he is asleep!'),
    tr('Kedysi sa na Moravu chodilo prať, dnes tam chodia na člnoch.', 'We used to do our washing in the Morava, now they go boating there.'), tr('Celú nedeľu to tam na tom autokrose hučalo!', 'That autocross roared all Sunday long!'),
    tr('A ona že nejedáva lepok. Za nás sme jedli všetko.', 'And she says she eats no gluten. We ate everything.'), tr('Lieky zase zdraželi, a dôchodok nikde.', 'Medicine is dearer again, and the pension is nowhere.'),
    tr('Kto kúpil ten dom na rohu? Vraj z Bratislavy!', 'Who bought that house on the corner? From Bratislava, they say!'), tr('Kohút od susedov spieva o tretej ráno.', 'The rooster next door crows at three in the morning.'),
    tr('Ten recept ti dám, ale nikomu nehovor.', 'I will give you the recipe, but do not tell anyone.'), tr('Internet mi nejde. Asi ho vypli.', 'My internet is gone. They must have switched it off.'),
  ]),
  nod: (): string => one([tr('No nehovor!', 'You do not say!'), tr('To hej, to hej…', 'That is so, that is so…'), tr('Ježišmária!', 'Good heavens!'), tr('Veď ja ti hovorím!', 'That is what I am telling you!'), tr('A to je pravda?', 'And is that true?')]),
  greet: (): string => one([tr('Pochválen! A ty si čí?', 'Good day! And whose are you?'), tr('Pozdraviť nevieš?', 'Can you not say hello?'), tr('Pst, už ide sem!', 'Shh, coming this way!'), tr('Tá dnešná mládež…', 'The youth of today…'), tr('Nie si ty hladný človek? Daj si buchtu!', 'You look hungry. Have a bun!')]),
  stars: (): string => one([tr('Toho hľadá polícia!', 'The police are after that one!'), tr('To je hanba pre celú dedinu!', 'A disgrace for the whole village!'), tr('Volaj na obec, nech to vyhlásia!', 'Call the municipality, let them announce it!')]),
  drunk: (): string => one([tr('Pozri, zase je pod parou!', 'Look, drunk again!'), tr('Už od rána v krčme!', 'In the pub since morning!'), tr('Chudák matka…', 'The poor mother…')]),
  tractor: (): string => one([tr('A komu patrí ten traktor?', 'And whose tractor is that?'), tr('Na traktore, ako na svadbe!', 'On a tractor, like at a wedding!')]),
  tank: (): string => one([tr('Ježišmária, už sú tu zas!', 'Good heavens, they are back again!'), tr('Tank! Volajte starostu!', 'A tank! Call the mayor!'), tr('S tým mi po záhradke jazdiť nebudeš!', 'You will not drive that thing over my garden!')]),
  fast: (): string => one([tr('Spomaľ, blázon!', 'Slow down, you fool!'), tr('Tu sa chodí na omšu, nie preteky!', 'People walk to mass here, this is no racetrack!')]),
  boat: (): string => one([tr('Námorník sa našiel, a na suchu!', 'Look at this sailor, on dry land!'), tr('Na vodu len s vestou, hovorím ti!', 'Never on the water without a vest, I tell you!')]),
  racer: (): string => one([tr('S týmto patríš na autokros, nie sem!', 'That belongs on the autocross track, not here!'), tr('Mne sa z toho trasú okná!', 'That thing makes my windows shake!')]),
  police: (): string => one([tr('A odkedy ty robíš u polície?', 'And since when are you with the police?'), tr('To auto dobre poznám. To nie je tvoje!', 'I know that car well. It is not yours!')]),
  fireman: (): string => one([tr('Kde horí?!', 'Where is the fire?!'), tr('Hasiči! Dajte bielizeň dnu!', 'The firemen! Take the washing in!')]),
  bus: (): string => one([tr('Konečne ide autobus! …Ale kto to šoféruje?', 'The bus at last! …But who is driving it?')]),
  wheels: (): string => one([tr('Prilbu nemáš? Mame to poviem!', 'No helmet? I will tell your mother!'), tr('Aj ja som mala bicykel. Do Malaciek a späť!', 'I had a bicycle too. To Malacky and back!')]),
  wet: (): string => one([tr('Ježišmária, veď si celý mokrý!', 'Good heavens, you are soaked!'), tr('Kúpať sa v oblečení… to kto videl!', 'Swimming with clothes on… who has ever seen that!'), tr('Prezleč sa, lebo prechladneš!', 'Get changed or you will catch a cold!')]),
  rain: (): string => one([tr('V tomto daždi von? Kde máš dáždnik?', 'Out in this rain? Where is your umbrella?'), tr('Hovorila som, že bude pršať! To koleno neklame.', 'I said it would rain! The knee does not lie.')]),
  snow: (): string => one([tr('Čiapku! Kde máš čiapku?', 'A hat! Where is your hat?'), tr('Za nás bolo snehu po strechy!', 'In our day the snow reached the roofs!')]),
  rich: (): string => one([tr('Kde na to berie? To by ma zaujímalo!', 'Where does all that money come from? I would like to know!'), tr('Boháč ide, sadnite rovno!', 'Here comes money, sit up straight!')]),
  feast: (id: string): string => ({
    sibacka: tr('Vyšibali ťa už? Kto nie je vyšibaný, uschne!', 'Have you been whipped yet? Whoever is not dries up!'), maj: tr('Taký rovný máj, ako za nás, už nepostavia.', 'They will never raise one as straight as in our day.'),
    hody: tr('Na hody som napiekla pre celú ulicu!', 'I have baked for the whole street for the feast!'), ficak: tr('Pri spoločenskom dome dnes vyhrávajú! Aj Csáková príde!', 'There is music by the community hall today! Even Csáková is coming!'),
    halloween: tr('Za nás sa na dušičky chodilo na cintorín, nie v maskách!', 'In our day one went to the cemetery, not about in masks!'), silvester: tr('Šošovicu uvar, nech sú peniaze!', 'Cook lentils, then there will be money!'), basa: tr('Dnes ešte tancuj, zajtra je pôst!', 'Dance today, tomorrow is Lent!'),
  })[id] ?? GOSSIP.greet(),
  scold: (): string => one([tr('Hanbi sa!', 'Shame on you!'), tr('Na staré ženy?!', 'Hitting old women?!'), tr('Ja ti dám takou palicou!', 'I will give you one with my stick!'), tr('Poviem to tvojej mame!', 'I will tell your mother!')]),
};

/** What is worth talking about when the player comes by. */
export function remark(d: Deeds): string {
  if (d.stars > 0) return GOSSIP.stars();
  if (d.vehicle === 'tank') return GOSSIP.tank();
  if (d.vehicle === 'tractor') return GOSSIP.tractor();
  if (d.vehicle && Math.abs(d.speed) > 14) return GOSSIP.fast();
  if (d.drunk > 1.5) return GOSSIP.drunk();
  if (d.vehicle === 'motorboat' || d.vehicle === 'skiff') return GOSSIP.boat();
  if (d.vehicle === 'buggy' || d.vehicle === 'autocross') return GOSSIP.racer();
  if (d.vehicle === 'police') return GOSSIP.police();
  if (d.vehicle === 'firetruck') return GOSSIP.fireman();
  if (d.vehicle === 'bus') return GOSSIP.bus();
  if (d.vehicle && ['bicycle', 'scooter', 'babetta', 'jawa'].includes(d.vehicle)) return GOSSIP.wheels();
  if (d.wet) return GOSSIP.wet();
  if (d.sky === 'rain') return GOSSIP.rain();
  if (d.sky === 'snow') return GOSSIP.snow();
  if (d.feast && Math.random() < 0.6) return GOSSIP.feast(d.feast);
  if ((d.cash ?? 0) > 5000 && Math.random() < 0.4) return GOSSIP.rich();
  // What the player did last is remembered longest
  return (settings.lastDeed && Math.random() < 0.7 ? rumourOf(settings.lastDeed) : null) ?? GOSSIP.greet();
}

/** Old ladies sit outside in daylight, and go in for supper. */
export const outside = (hour: number): boolean => hour >= 7 && hour < 20.5;

interface Lady { body: Humanoid; x: number; z: number; yaw: number; sits: boolean; side: number }
interface Circle { x: number; z: number; ladies: Lady[]; talker: number; says: string; left: number; noticed: number }
/** What the ladies need from the game. */
export interface Ear {
  reward(euros: number, hp: number): void;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'done' | 'chime'): void;
  /** A rumour has gone round. */
  spread(): void;
}
/** Metres from which one can join in, seconds between two buns, and money for spreading a rumour. */
const JOIN = 3.4, BUN = 90;
export const WAGES = 60;

/** Every bench far enough from the ones already taken. */
export function pickBenches<T extends { x: number; z: number }>(benches: T[], n = GROUPS, apart = APART): T[] {
  const out: T[] = [];
  for (const b of benches) if (out.length < n && out.every((o) => Math.hypot(o.x - b.x, o.z - b.z) >= apart)) out.push(b);
  return out;
}

/** Small groups of old ladies on the benches in front of the houses, who know everything about everybody. */
export class Gossips {
  public readonly group = new THREE.Group();
  public readonly circles: Circle[] = [];
  private time = 0;
  /** The story being told to the player, and how far it has got. */
  private tale: { at: Circle; story: Story; line: number } | null = null;
  /** Rumour the player carries from bench to bench: `told` of its versions have been passed on. */
  public rumour: { chain: Chain; told: number; to: Circle[] } | null = null;
  /** A rumour offered at the end of a story. */
  private offered: Circle | null = null;
  private heard = Math.floor(Math.random() * STORIES.length);
  private spread = Math.floor(Math.random() * CHAINS.length);
  private hungry = 0;
  private hour = 12;

  constructor(world: GajaryWorld, private readonly ear: Ear) {
    pickBenches(world.houseBenches).forEach((b, i) => {
      const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
      const at = (x: number, z: number) => ({ x: b.x + x * c + z * s, z: b.z - x * s + z * c });
      const ladies: Lady[] = [];
      const add = (x: number, z: number, yaw: number, sits: boolean, side: number) => {
        const p = at(x, z), body = new Humanoid({ ...LOOKS[(i * 2 + ladies.length) % LOOKS.length], lap: sits });
        body.outside = true;
        const floor = world.floorHeight(p.x, p.z);
        body.root.position.set(p.x, floor, p.z);
        body.root.rotation.y = yaw;
        body.root.visible = false;
        this.group.add(body.root);
        ladies.push({ body, ...p, yaw, sits, side });
      };
      add(-0.42, -0.03, b.yaw, true, 1);
      add(0.42, -0.03, b.yaw, true, -1);
      // Every other group has one who only wanted to go to the shop
      const spot = at(0.1, 1.35);
      if (i % 2 === 0 && !world.resolveCircleCollision(spot.x, spot.z, 0.4).hit) add(0.1, 1.35, b.yaw + Math.PI, false, 0);
      this.circles.push({ x: b.x, z: b.z, ladies, talker: 0, says: '', left: 1 + i * 0.7, noticed: 0 });
    });
  }

  /** `true` if there is somebody here to be ashamed in front of. */
  public scold(x: number, z: number, reach = 2.2): boolean {
    const g = this.circles.find((q) => q.ladies.some((l) => l.body.root.visible && Math.hypot(l.x - x, l.z - z) < reach));
    if (!g) return false;
    Object.assign(g, { talker: (g.talker + 1) % g.ladies.length, says: GOSSIP.scold(), left: 3.4 });
    return true;
  }

  private near(x: number, z: number): Circle | null {
    if (!outside(this.hour)) return null;
    return this.circles.find((g) => g.ladies.some((l) => l.body.root.visible && Math.hypot(l.x - x, l.z - z) < JOIN)) ?? null;
  }

  /** The bench the rumour has to go to next. */
  public get goal(): { x: number; z: number } | null {
    return this.rumour?.to[0] ?? null;
  }

  public prompt(x: number, z: number): Hint | null {
    const g = this.near(x, z);
    if (!g) return null;
    if (this.rumour?.to[0] === g) return { use: 'talk', text: tr('Povedať im novinku', 'Tell them the news') };
    if (this.tale?.at === g) return { use: 'talk', text: tr('A čo bolo ďalej?', 'And what happened then?') };
    if (this.offered === g) return { use: 'talk', text: tr('Rozniesť klebetu po dedine', 'Spread the rumour in the village') };
    return { use: 'talk', text: tr('Vypočuť si klebetu', 'Listen to the gossip') };
  }

  private speak(g: Circle, says: string, left = 6): void {
    Object.assign(g, { talker: (g.talker + 1) % g.ladies.length, says, left, noticed: 30 });
  }

  /** F beside a bench. */
  public use(x: number, z: number): boolean {
    const g = this.near(x, z);
    if (!g) return false;
    if (this.rumour?.to[0] === g) {
      this.passOn(g);
      return true;
    }
    if (this.offered === g) {
      this.offered = null;
      this.setOut(g);
      return true;
    }
    if (this.tale?.at !== g) {
      this.tale = { at: g, story: STORIES[this.heard++ % STORIES.length], line: 0 };
      this.offered = null;
    }
    const t = this.tale;
    this.speak(g, tell(t.story.lines[t.line++]));
    if (t.line < t.story.lines.length) return true;
    this.tale = null;
    // Whoever listens to the end is given something to eat, or something to do
    if (this.hungry <= 0) {
      this.hungry = BUN;
      this.ear.reward(0, 30);
      this.ear.sound('chime');
      this.ear.banner(tr('BUCHTA S MAKOM', 'POPPY SEED BUN'), tr(`Za to, že si ${gendered('počúval', 'počúvala')} • + 30 zdravia`, 'For being a good listener • + 30 health'), 2400);
    }
    if (!this.rumour) this.offered = g;
    return true;
  }

  /** Three other benches, the nearest first, each from the one before. */
  private setOut(from: Circle): void {
    const chain = CHAINS[this.spread++ % CHAINS.length], left = this.circles.filter((c) => c !== from), to: Circle[] = [];
    for (let at = from; to.length < chain.length - 1 && left.length; at = to[to.length - 1]) {
      left.sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
      to.push(left.shift()!);
    }
    this.rumour = { chain, told: 0, to };
    this.speak(from, tell(chain[0]), 8);
    this.ear.sound('chime');
    this.ear.banner(tr('TICHÁ POŠTA', 'VILLAGE WHISPERS'), tr('Povedz to na ďalších lavičkách — cieľ je na radare', 'Tell it at the next benches — they are on the radar'), 3600);
  }

  private passOn(g: Circle): void {
    const r = this.rumour!;
    r.told++;
    r.to.shift();
    // They have heard it, but not quite
    this.speak(g, tell(r.chain[r.told]), 8);
    if (r.to.length) return this.ear.sound('chime');
    this.rumour = null;
    this.ear.reward(WAGES, 0);
    this.ear.spread();
    this.ear.sound('done');
    this.ear.banner(tr('VIE TO CELÁ DEDINA!', 'THE WHOLE VILLAGE KNOWS!'), `${tr('Začalo to inak, ale to nevadí', 'It began differently, but never mind')} • + €${WAGES}`, 4200);
  }

  /** While a rumour is on its way. */
  public panel(): PanelState | null {
    const r = this.rumour;
    if (!r) return null;
    return { title: `${tr('Tichá pošta', 'Village whispers')}`, line: `${r.told} / ${r.chain.length - 1}`, note: `„${tell(r.chain[r.told])}“` };
  }

  public forget(): boolean {
    const had = this.rumour !== null;
    this.rumour = null;
    return had;
  }

  public update(dt: number, me: { x: number; z: number }, deeds: Deeds): void {
    this.time += dt;
    this.hour = deeds.hour;
    this.hungry = Math.max(0, this.hungry - dt);
    for (const g of [this.tale?.at, this.offered]) if (g && Math.hypot(g.x - me.x, g.z - me.z) > 12) {
      this.tale = null;
      this.offered = null;
    }
    const reach = Math.min(130, settings.view * 0.3), out = outside(deeds.hour);
    for (const g of this.circles) {
      const away = Math.hypot(g.x - me.x, g.z - me.z), seen = out && away < reach;
      for (const l of g.ladies) if (l.body.root.visible !== seen) l.body.root.visible = seen;
      if (!seen) continue;
      g.left -= dt;
      g.noticed = Math.max(0, g.noticed - dt);
      // Whoever comes near is the next subject, once
      if (away < 9 && g.noticed <= 0) {
        g.noticed = 30;
        Object.assign(g, { talker: (g.talker + 1) % g.ladies.length, says: remark(deeds), left: 3.6 });
      } else if (g.left <= 0) {
        const answer = Math.random() < 0.45 && g.says !== '';
        Object.assign(g, { talker: (g.talker + 1 + Math.floor(Math.random() * (g.ladies.length - 1))) % g.ladies.length, says: answer ? GOSSIP.nod() : GOSSIP.weather(), left: answer ? 2.4 : 4 });
      }
      g.ladies.forEach((l, i) => {
        l.body.setDetail(away < 13);
        const talk = i === g.talker ? 1 : 0, t = this.time + i * 1.7 + g.x;
        // The one who talks looks at the others, the others at her; all of them at whoever comes too near
        const watch = away < 7 ? THREE.MathUtils.clamp(Math.atan2(Math.sin(Math.atan2(me.x - l.x, me.z - l.z) - l.yaw), Math.cos(Math.atan2(me.x - l.x, me.z - l.z) - l.yaw)), -1.2, 1.2) : l.side;
        if (l.sits) l.body.sit(t, SEAT, talk, watch);
        else {
          l.body.walk(0, 0, dt);
          l.body.chat(t, talk);
        }
      });
    }
  }

  public speeches(me: { x: number; z: number }): Speech[] {
    return this.circles.flatMap((g) => {
      const l = g.ladies[g.talker];
      if (!g.says || !l.body.root.visible || g.left < 0.4 || Math.hypot(g.x - me.x, g.z - me.z) > 24) return [];
      return [{ x: l.x, y: l.body.root.position.y + (l.sits ? 1.5 : 1.85), z: l.z, text: g.says }];
    });
  }
}
