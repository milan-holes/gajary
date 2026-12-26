import * as THREE from 'three';
import { tr } from '../i18n';
import { settings } from '../settings';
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
}

const one = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

/** Small talk of the old ladies. General village talk on purpose: no names, no real events. */
export const GOSSIP = {
  weather: (): string => one([
    tr('Zase bude pršať, cítim to v kolene.', 'It will rain again, I feel it in my knee.'), tr('Čo dnes varíš?', 'What are you cooking today?'), tr('Tá mladá od suseda zase nepozdravila!', 'That girl next door did not say hello again!'),
    tr('A on že si kúpil druhý traktor!', 'And he went and bought a second tractor!'), tr('Za nás by také niečo nebolo.', 'In our day there was nothing like that.'), tr('Na omši jej zase nebolo.', 'She was not at mass again.'),
    tr('Vraj sa rozvádzajú…', 'They say they are getting divorced…'), tr('Ja nič nehovorím, ale…', 'I am not saying anything, but…'), tr('Videla si, čo si vešia na šnúru?', 'Did you see what she hangs on the line?'),
    tr('Paradajky mám tento rok do nosa.', 'My tomatoes are no good this year.'), tr('A komu patrí to auto pred domom?', 'And whose car is that in front of the house?'), tr('Tráva po kolená a on spí!', 'Grass up to the knees and he is asleep!'),
  ]),
  nod: (): string => one([tr('No nehovor!', 'You do not say!'), tr('To hej, to hej…', 'That is so, that is so…'), tr('Ježišmária!', 'Good heavens!'), tr('Veď ja ti hovorím!', 'That is what I am telling you!'), tr('A to je pravda?', 'And is that true?')]),
  greet: (): string => one([tr('Pochválen! A ty si čí?', 'Good day! And whose are you?'), tr('Pozdraviť nevieš?', 'Can you not say hello?'), tr('Pst, už ide sem!', 'Shh, coming this way!'), tr('Tá dnešná mládež…', 'The youth of today…'), tr('Nie si ty hladný človek? Daj si buchtu!', 'You look hungry. Have a bun!')]),
  stars: (): string => one([tr('Toho hľadá polícia!', 'The police are after that one!'), tr('To je hanba pre celú dedinu!', 'A disgrace for the whole village!'), tr('Volaj na obec, nech to vyhlásia!', 'Call the municipality, let them announce it!')]),
  drunk: (): string => one([tr('Pozri, zase je pod parou!', 'Look, drunk again!'), tr('Už od rána v krčme!', 'In the pub since morning!'), tr('Chudák matka…', 'The poor mother…')]),
  tractor: (): string => one([tr('A komu patrí ten traktor?', 'And whose tractor is that?'), tr('Na traktore, ako na svadbe!', 'On a tractor, like at a wedding!')]),
  tank: (): string => one([tr('Ježišmária, už sú tu zas!', 'Good heavens, they are back again!'), tr('Tank! Volajte starostu!', 'A tank! Call the mayor!'), tr('S tým mi po záhradke jazdiť nebudeš!', 'You will not drive that thing over my garden!')]),
  fast: (): string => one([tr('Spomaľ, blázon!', 'Slow down, you fool!'), tr('Tu sa chodí na omšu, nie preteky!', 'People walk to mass here, this is no racetrack!')]),
  scold: (): string => one([tr('Hanbi sa!', 'Shame on you!'), tr('Na staré ženy?!', 'Hitting old women?!'), tr('Ja ti dám takou palicou!', 'I will give you one with my stick!'), tr('Poviem to tvojej mame!', 'I will tell your mother!')]),
};

/** What is worth talking about when the player comes by. */
export function remark(d: Deeds): string {
  if (d.stars > 0) return GOSSIP.stars();
  if (d.vehicle === 'tank') return GOSSIP.tank();
  if (d.vehicle === 'tractor') return GOSSIP.tractor();
  if (d.vehicle && Math.abs(d.speed) > 14) return GOSSIP.fast();
  if (d.drunk > 1.5) return GOSSIP.drunk();
  return GOSSIP.greet();
}

/** Old ladies sit outside in daylight, and go in for supper. */
export const outside = (hour: number): boolean => hour >= 7 && hour < 20.5;

interface Lady { body: Humanoid; x: number; z: number; yaw: number; sits: boolean; side: number }
interface Circle { x: number; z: number; ladies: Lady[]; talker: number; says: string; left: number; noticed: number }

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

  constructor(world: GajaryWorld) {
    pickBenches(world.houseBenches).forEach((b, i) => {
      const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
      const at = (x: number, z: number) => ({ x: b.x + x * c + z * s, z: b.z - x * s + z * c });
      const ladies: Lady[] = [];
      const add = (x: number, z: number, yaw: number, sits: boolean, side: number) => {
        const p = at(x, z), body = new Humanoid({ ...LOOKS[(i * 2 + ladies.length) % LOOKS.length], lap: sits });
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

  public update(dt: number, me: { x: number; z: number }, deeds: Deeds): void {
    this.time += dt;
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
