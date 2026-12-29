import * as THREE from 'three';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { join, stick } from '../../entities/Shapes';
import { tr } from '../../i18n';
import type { Hint } from '../../ui/Icons';
import { Kit } from '../../world/Kit';
import type { Feast } from '../Calendar';
import type { Actor } from '../feasts/Scene';
import { DailyScene, type DailyHost } from './DailyScene';

/** Where they meet. The user named the three places; who they are and what they say is invented. `benches`: real ones of the map to sit on. */
export interface Haunt { id: 'church' | 'hall' | 'cermak'; x: number; z: number; benches: [number, number][]; standing: [number, number][]; barrel?: [number, number]; words: () => string[] }

export const HAUNTS: readonly Haunt[] = [
  {
    id: 'church', x: -17, z: 38.2, benches: [[-19.12, 40.43], [-17.23, 35.79]], standing: [[-16.2, 39.2], [-15.8, 37.8], [-17.8, 39.1]],
    words: () => [
      tr('Ticho, lebo zobudíš farára!', 'Quiet, or you will wake the priest!'), tr('Pamätáš, ako sme tu miništrovali?', 'Remember when we were altar boys here?'), tr('Ešte jedno a idem domov.', 'One more and I am going home.'),
      tr('To hovoríš od desiatej…', 'You have been saying that since ten…'), tr('Pozri, koľko hviezd!', 'Look at all those stars!'), tr('Kto zajtra vstáva? Ja nie!', 'Who gets up early tomorrow? Not me!'),
    ],
  },
  {
    id: 'hall', x: 102.4, z: 1.2, benches: [[98.87, -1.3], [106.01, 0.61]], standing: [[102, 1.9], [103.4, 2.6], [101.3, 3.2]],
    words: () => [
      tr('Na poslednej zábave hrali lepšie.', 'They played better at the last dance.'), tr('Podaj tú fľašu, nech nezohreje.', 'Pass that bottle before it gets warm.'), tr('Autobus ide až ráno, máme čas.', 'The bus only comes in the morning, we have time.'),
      tr('Vyhráme v nedeľu? Určite!', 'Will we win on Sunday? For sure!'), tr('Hlavne nech nejdú policajti.', 'As long as the police do not come by.'), tr('Pustíme niečo z mobilu?', 'Shall we play something from the phone?'),
    ],
  },
  {
    id: 'cermak', x: 385.8, z: 195.1, benches: [], standing: [[385.42, 195.99], [385.59, 194.13], [386.71, 195.51], [384.87, 194.78]], barrel: [385.83, 195.11],
    words: () => [
      tr('Zavreli, ale my sme ešte nedopili!', 'They have closed, but we have not finished!'), tr('Čermák točí najlepšie pivo v okolí.', 'Čermák pulls the best beer around.'), tr('A on mi na to: to nie je traktor, to je kombajn!', 'And he says to me: that is no tractor, that is a combine!'),
      tr('Ha-ha-ha! Dobre bolo!', 'Ha-ha-ha! That was good!'), tr('Kto platí ďalšie?', 'Who pays for the next one?'), tr('Moja ma dnes domov nepustí.', 'Mine will not let me in tonight.'),
    ],
  },
];

/** Evening to the small hours. */
export const nightOwls = (hour: number): boolean => hour >= 20.5 || hour < 3;
/** Seconds until they offer the bottle again, and how strong the mouthful is. */
const AGAIN = 25, MOUTHFUL = 0.35;
const GLASS = new THREE.MeshLambertMaterial({ vertexColors: true });
let flask: THREE.BufferGeometry | null = null;
const bottle = (): THREE.Mesh => new THREE.Mesh((flask ??= join([stick([0, -0.36, 0.02], [0, -0.33, 0.17], 0.032, 0.032, 0x3f6b3a, 8), stick([0, -0.33, 0.17], [0, -0.32, 0.24], 0.028, 0.012, 0x3f6b3a, 8), stick([0, -0.345, 0.07], [0, -0.338, 0.13], 0.0335, 0.0335, 0xe9e2cc, 8)])), GLASS);

/** Four or five people with a bottle who sit, stand and talk half the night. */
export class NightOwls extends DailyScene {
  protected override readonly outdoor = true;
  private wait = 0;

  constructor(host: DailyHost, private readonly haunt: Haunt) {
    super(host, haunt);
    const kit = new Kit();
    if (haunt.barrel) {
      const g = kit.at(haunt.barrel[0], haunt.barrel[1], 0.3);
      g.cyl(0.25, 0.3, 0.45, 0, 0, 0, 0x7a5230, 14).cyl(0.3, 0.25, 0.45, 0, 0.45, 0, 0x7a5230, 14).cyl(0.305, 0.305, 0.04, 0, 0.42, 0, 0x4a4d50, 14).cyl(0.38, 0.38, 0.03, 0, 0.9, 0, 0x8d6640, 16);
      g.cyl(0.05, 0.05, 0.02, 0, 0.93, 0, 0x2b2d30, 9).cyl(0.036, 0.036, 0.09, 0, 0.95, 0, 0xfff3c8, 9).cyl(0.042, 0.02, 0.02, 0, 1.04, 0, 0x2b2d30, 9);
      for (let i = 0; i < 4; i++) g.cyl(0.035, 0.04, 0.14, Math.cos(i * 1.6) * 0.2, 0.93, Math.sin(i * 1.6) * 0.2, 0xe2a83a, 8).cyl(0.04, 0.038, 0.025, Math.cos(i * 1.6) * 0.2, 1.07, Math.sin(i * 1.6) * 0.2, 0xf4f1e8, 8);
      this.wall(haunt.barrel[0] - 0.2, haunt.barrel[1], haunt.barrel[0] + 0.2, haunt.barrel[1], 0.4, 0.95);
    } else {
      // A crate, and what has been emptied already
      const g = kit.at(haunt.standing[0][0] + 0.9, haunt.standing[0][1] - 0.2, 0.7);
      g.box(0.42, 0.26, 0.3, 0, 0, 0, 0xa3312a).box(0.36, 0.02, 0.24, 0, 0.255, 0, 0x2c2420);
      for (let i = 0; i < 6; i++) g.cyl(0.03, 0.012, 0.1, -0.12 + (i % 3) * 0.12, 0.26, i < 3 ? -0.06 : 0.06, 0x3f6b3a, 7);
      g.cyl(0.06, 0.06, 0.03, 0.12, 0.27, 0, 0x2b2d30, 9).cyl(0.045, 0.045, 0.11, 0.12, 0.3, 0, 0xfff3c8, 9).cyl(0.05, 0.03, 0.03, 0.12, 0.41, 0, 0x2b2d30, 9);
      for (let i = 0; i < 3; i++) g.cyl(0.032, 0.032, 0.16, 0.4 + i * 0.13, 0, 0.1 * (i % 2), 0x3f6b3a, 7).cyl(0.03, 0.012, 0.08, 0.4 + i * 0.13, 0.16, 0.1 * (i % 2), 0x3f6b3a, 7);
    }
    this.group.add(kit.build(1, true));
  }

  /** The camping lamp on the crate or on the barrel. */
  public get lamp(): { x: number; y: number; z: number } {
    const [x, z] = this.haunt.barrel ?? [this.haunt.standing[0][0] + 0.9, this.haunt.standing[0][1] - 0.2];
    return { x, y: this.haunt.barrel ? 1.5 : 0.85, z };
  }

  public due(hour: number, feast: Feast | null): boolean {
    // Where the whole village celebrates there is no room for five with a crate
    return nightOwls(hour) && !(feast && Math.hypot(feast.x - this.haunt.x, feast.z - this.haunt.z) < 130);
  }

  protected people(): void {
    const { haunt } = this, { world } = this.host, base = 740 + HAUNTS.indexOf(haunt) * 30;
    let n = 0;
    const somebody = (x: number, z: number, yaw: number, act: 'sip' | 'relax'): Actor => {
      const look = villagerLook(base + n * 3), body = new Humanoid({ ...look, sleeves: 'long', hairStyle: look.hairStyle === 'scarf' ? 'long' : look.hairStyle, lower: 'trousers' });
      if (n++ % 3 !== 2) body.hold(bottle());
      return this.actor(body, x, z, yaw, act);
    };
    for (const [bx, bz] of haunt.benches) {
      // Benches look at the nearest path, see GajaryWorld
      const path = world.index.nearestRoad(bx, bz, 25, () => true), yaw = path ? Math.atan2(path.x - bx, path.z - bz) : 0;
      for (const side of bx === haunt.benches[0][0] ? [-0.42, 0.42] : [0.1]) somebody(bx + Math.cos(yaw) * side + Math.sin(yaw) * 0.03, bz - Math.sin(yaw) * side + Math.cos(yaw) * 0.03, yaw, 'relax');
    }
    for (const [x, z] of haunt.standing) somebody(x, z, Math.atan2(haunt.x - x, haunt.z - z), 'sip');
  }

  protected step(dt: number, _hour: number, me: { x: number; z: number }): void {
    this.wait = Math.max(0, this.wait - dt);
    // Those on their feet turn to whoever joins them
    const near = this.away(me) < 4;
    for (const a of this.cast) if (a.act === 'sip') this.face(a, near ? me.x : this.haunt.x, near ? me.z : this.haunt.z, dt);
  }

  private hostAt(x: number, z: number): Actor | null {
    return this.cast.find((a) => !a.away && Math.hypot(a.x - x, a.z - z) < 2.2) ?? null;
  }

  public prompt(x: number, z: number): Hint | null {
    return this.hostAt(x, z) ? { use: 'beer', text: this.wait > 0 ? tr('Pokecať s nimi', 'Have a chat with them') : tr('Pripiť si s nimi', 'Drink to their health') } : null;
  }

  public use(x: number, z: number): boolean {
    const who = this.hostAt(x, z);
    if (!who) return false;
    if (this.wait > 0) {
      const talk = [tr('A ty si čí?', 'And whose are you?'), tr('Sadni si, noc je dlhá.', 'Sit down, the night is long.'), tr('Po polnoci nechoď sama von. Ani sám. Chodí tu kľakanica!', 'Do not go out alone after midnight. The kľakanica walks here!'), ...this.haunt.words()];
      this.say(who, talk[Math.floor(Math.random() * talk.length)]);
      return true;
    }
    this.wait = AGAIN;
    this.say(who, tr('Na zdravie! Vitaj medzi nami!', 'Cheers! Welcome among us!'));
    this.host.drink(MOUTHFUL);
    return true;
  }

  protected lines(): { who: Actor; text: string }[] {
    const words = this.haunt.words();
    return this.cast.length ? words.map((text, i) => ({ who: this.cast[(i * 2) % this.cast.length], text })) : [];
  }
}
