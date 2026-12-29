import * as THREE from 'three';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { join, paint, stick } from '../../entities/Shapes';
import type { Guest } from '../../entities/PlayerAndPeds';
import { tr } from '../../i18n';
import type { Hint } from '../../ui/Icons';
import type { Actor } from '../feasts/Scene';
import { lapAt, placeAt } from '../../world/SchoolGrounds';
import { isWeekend } from '../league/LeagueRules';
import { DailyScene, type DailyHost } from './DailyScene';

type Pt = [number, number];
/** The frame of the school (world/School.ts): X along the wings, Z from the street into the grounds. */
export const atSchool = (x: number, z: number): Pt => [159.04 + x * 0.9595 - z * 0.2818, -12.48 + x * 0.2818 + z * 0.9595];
const at = atSchool;
/**
 * Between the buildings of the school: from the west door of the north wing past the corner of the dining hall and across the yard. The doors are those
 * of world/SchoolRooms.ts, so their places are a guess, the timetable as well.
 */
export const DOORS = { wing: at(-1, 7.65), dining: at(0, 28), south: at(26.1, 39.6) } as const satisfies Record<string, Pt>;
/** Between dining hall and wing there is less than two metres. */
const GAP: readonly Pt[] = [at(-0.9, 10.5), at(-0.42, 13.4), at(-0.4, 17.3), at(1.4, 20)];
const YARD: readonly Pt[] = [at(6, 29.2), at(24.6, 29.3), at(25.7, 33), at(26.1, 36.5)];
export const WAYS: Record<string, readonly Pt[]> = {
  south: [DOORS.wing, ...GAP, at(2.5, 27), ...YARD, DOORS.south],
  dining: [DOORS.wing, ...GAP, at(0.9, 26.6), DOORS.dining],
  lunch: [DOORS.south, ...[...YARD].reverse(), DOORS.dining],
};
/** On the playground beside the community hall: the slide, up the net and round again, in metres from the tower (world/Decorations.ts). */
const SLIDE: [number, number, number][] = [[0.6, 1.43, 0], [3.3, 0.42, 0], [3.9, 0, 0.1], [2.8, 0, 2.5], [0, 0, 2.5], [0, 0.05, 1.8], [0, 1.43, 0.75], [0.6, 1.43, 0]];
const TOWER = { x: 97, z: 5, yaw: -0.242 }, TAG = { x: 104.5, z: 5, r: 3.2 };

export const schoolTime = (hour: number): boolean => hour >= 7.5 && hour < 16;

const CLOTH = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const COLOURS = [0x2f62ad, 0xc9302c, 0x3c9a55, 0xe07ab0, 0xe8a02c, 0x6a4fa3];
const TOPS = [0xe8b23a, 0x3f7fc1, 0xd94f4f, 0x5aa65a, 0xb86fc0, 0x3aa5a0, 0xf0f0ea];

/** School bag on the back, with a flap, a reflective strip and straps. */
export function satchel(colour: number): THREE.Mesh {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
  return new THREE.Mesh(join([
    box(0.32, 0.38, 0.17, 0, 0.17, -0.22, colour), box(0.335, 0.17, 0.185, 0, 0.29, -0.224, new THREE.Color(colour).multiplyScalar(0.72).getHex()), box(0.25, 0.14, 0.05, 0, 0.08, -0.32, colour), box(0.34, 0.022, 0.19, 0, 0.2, -0.224, 0xe6e9d8),
    ...[-1, 1].flatMap((s) => [stick([s * 0.1, 0.36, -0.13], [s * 0.115, 0.3, 0.12], 0.016, 0.016, 0x2a2c30, 5), stick([s * 0.115, 0.3, 0.12], [s * 0.15, 0.03, -0.1], 0.016, 0.016, 0x2a2c30, 5)]),
  ]), CLOTH);
}

export function child(i: number, bag: boolean, height?: number): Humanoid {
  const look = villagerLook(1400 + i), girl = i % 2 === 0;
  const body = new Humanoid({ ...look, build: girl ? 'f' : 'm', height: height ?? 1.16 + ((i * 7) % 6) * 0.06, girth: 0.9, hairStyle: girl ? 'long' : i % 3 === 0 ? 'cap' : 'short', hair: [0x5a3d26, 0xa9793f, 0x2f241c, 0xc79a57][i % 4], top: TOPS[(i * 3) % TOPS.length], accent: 0xf0ede2, lower: 'trousers', bottoms: [0x33486b, 0x4d5560, 0x6b4a3a][i % 3], sleeves: 'long' });
  if (bag) body.attach('spine', satchel(COLOURS[i % COLOURS.length]));
  return body;
}

/** Metres along a line of points, and the place there. */
export function along(pts: readonly Pt[], s: number): { x: number; z: number; yaw: number; done: boolean } {
  let left = Math.max(0, s);
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    if (left <= l || i === pts.length - 1) {
      const t = Math.min(1, left / l);
      return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, yaw, done: left >= l };
    }
    left -= l;
  }
  return { x: pts[0][0], z: pts[0][1], yaw: 0, done: true };
}

const SPEED = [2.6, 1, 1.8, 1.8, 0.8, 0.7, 0.8];

/** Put a child where it is `t` seconds after it has started down the slide of this tower, on its way round and up again. Returns the time within the round. */
export function down(a: Actor, slide: readonly [number, number, number][], tower: { x: number; z: number; yaw: number }, t: number): number {
  const long = (k: number) => Math.hypot(...slide[k + 1].map((v, q) => v - slide[k][q])) / SPEED[k];
  let i = 0, left = t;
  while (left > long(i)) {
    left -= long(i++);
    if (i === SPEED.length) t = left = i = 0;
  }
  const k = left / long(i), [p, q] = [slide[i], slide[i + 1]], [x, y, z] = p.map((v, n) => v + (q[n] - v) * k), s = Math.sin(tower.yaw), c = Math.cos(tower.yaw);
  // On the chute they sit: that pose needs the ground 47 cm below the seat
  a.act = i === 0 ? 'seesaw' : 'walk';
  Object.assign(a, { x: tower.x + x * c + z * s, z: tower.z - x * s + z * c, y: i === 0 ? y - 0.38 : y, pace: 1.6 });
  a.yaw = i === 6 ? tower.yaw + Math.PI / 2 : Math.atan2(q[0] - p[0], q[2] - p[2]) + tower.yaw;
  return t;
}

interface Class { way: readonly Pt[]; back: boolean; s: number; inside: number; kids: Actor[]; teacher: Actor | null; size: number }

/** By day classes with bags on their backs cross from one school building to the other, and some children play on the playground. */
export class SchoolKids extends DailyScene {
  protected override readonly outdoor = true;
  private readonly classes: Class[];
  private slider: Actor | null = null;
  private down = 0;
  private readonly tag: Actor[] = [];
  private minder: Actor | null = null;
  /** Gym class: round the track, and the teacher who counts the laps. */
  private readonly runners: Actor[] = [];
  /** Two who chase each other round the climbing arch in the schoolyard. */
  private readonly yard: Actor[] = [];

  constructor(host: DailyHost) {
    super(host, { x: 175, z: 12 }, 145);
    this.classes = [WAYS.south, WAYS.dining, WAYS.lunch].map((way, i) => ({ way, back: i === 1, s: i * 9, inside: i * 6, kids: [], teacher: null, size: [5, 4, 3][i] }));
  }

  public due(hour: number): boolean {
    return schoolTime(hour) && !isWeekend(this.host.day);
  }

  protected people(): void {
    let n = 0;
    this.tag.length = 0;
    for (const c of this.classes) {
      const p = along(this.route(c), c.s);
      c.kids = Array.from({ length: c.size }, () => this.actor(child(n++, true), p.x, p.z, p.yaw, 'walk'));
      c.teacher = c.size === 5 ? this.actor(new Humanoid({ ...villagerLook(1391), build: 'f', hairStyle: 'long', lower: 'trousers', height: 1.69 }), p.x, p.z, p.yaw, 'walk') : null;
    }
    this.slider = this.actor(child(n++, false), TOWER.x, TOWER.z, 0, 'walk', 0);
    for (let i = 0; i < 3; i++) this.tag.push(this.actor(child(n++, false), TAG.x + i, TAG.z, 0, 'walk'));
    // Two on the seesaw: at the ends of its board
    for (const e of [-1, 1]) this.actor(child(n++, false), 83 + Math.cos(0.3) * 1.15 * e, -1.6 - Math.sin(0.3) * 1.15 * e, 0.3 - (e * Math.PI) / 2, 'seesaw', 0.08);
    this.runners.length = this.yard.length = 0;
    for (let i = 0; i < 3; i++) { const p = placeAt(i * 4, 0.5 - i * 0.5); this.runners.push(this.actor(child(n++, false), p.x, p.z, p.yaw, 'walk')); }
    const coach = placeAt(3, 3.4);
    this.actor(new Humanoid({ ...villagerLook(1397), build: 'm', hairStyle: 'short', lower: 'trousers', height: 1.8 }), coach.x, coach.z, coach.yaw + Math.PI / 2, 'stand');
    for (let i = 0; i < 2; i++) this.yard.push(this.actor(child(n++, false), ...at(9 + i, 21), 0, 'walk'));
    this.minder = this.actor(new Humanoid({ ...villagerLook(1393), build: 'f', hairStyle: 'short', lower: 'trousers', height: 1.66 }), 92.5, -1.2, 0.9, 'stand');
  }

  private route(c: Class): readonly Pt[] {
    return c.back ? [...c.way].reverse() : c.way;
  }

  /** Whoever is inside a building cannot be met. */
  public *guests(): Iterable<Guest> {
    for (const g of super.guests()) if (g.body.root.visible) yield g;
  }

  protected step(dt: number, _hour: number, _me: { x: number; z: number }): void {
    if (!this.cast.length) return;
    for (const c of this.classes) this.cross(c, dt);
    this.slide(dt);
    this.runners.forEach((a, i) => {
      if (a.away) return;
      const pace = 2.5 + i * 0.12 + Math.sin(this.time * 0.3 + i) * 0.3;
      Object.assign(a, placeAt(lapAt(a.x, a.z).s + pace * dt, 0.5 - i * 0.5), { pace });
    });
    this.yard.forEach((a, i) => {
      if (a.away) return;
      const w = this.time * 0.85 + i * 2.2, [x, z] = at(13 + Math.cos(w) * 2.6, 23.2 + Math.sin(w) * 2);
      a.yaw = Math.atan2(x - a.x, z - a.z);
      Object.assign(a, { x, z, pace: 2.1 });
    });
    this.tag.forEach((a, i) => {
      // Tag: the one who is "it" runs after the others, and now and then the direction turns
      const w = this.time * 0.75 + i * 1.1, r = TAG.r - 0.9 + Math.sin(this.time * 0.5 + i * 2.4) * 0.9, x = TAG.x + Math.sin(w) * r, z = TAG.z + Math.cos(w) * r;
      if (!a.away) a.yaw = Math.atan2(x - a.x, z - a.z);
      Object.assign(a, { x, z, pace: 2.9 });
    });
  }

  private cross(c: Class, dt: number): void {
    const all = c.teacher ? [...c.kids, c.teacher] : c.kids;
    if (c.inside > 0) {
      c.inside -= dt;
      if (c.inside > 0) {
        for (const a of all) a.body.root.visible = Boolean(a.away);
        return;
      }
      c.s = 0;
    }
    const line = this.route(c);
    c.s += dt * 1.25;
    let in_ = 0;
    all.forEach((a, i) => {
      // Two by two, one after the other through the door
      const p = along(line, c.s - ((i / 2) | 0) * 1.25), side = c.s < 1 || p.done ? 0 : (i % 2 ? 0.24 : -0.24), started = c.s >= ((i / 2) | 0) * 1.25;
      a.body.root.visible = Boolean(a.away) || (started && !p.done);
      if (p.done) in_++;
      Object.assign(a, { x: p.x + Math.cos(p.yaw) * side, z: p.z - Math.sin(p.yaw) * side, pace: 1.25 });
      if (!a.away) a.yaw += Math.atan2(Math.sin(p.yaw - a.yaw), Math.cos(p.yaw - a.yaw)) * Math.min(1, dt * 6);
    });
    if (in_ < all.length) return;
    c.back = !c.back;
    c.inside = 9 + Math.random() * 14;
  }

  private slide(dt: number): void {
    if (this.slider) this.down = down(this.slider, SLIDE, TOWER, this.down + dt);
  }

  private talker(x: number, z: number): Actor | null {
    return this.cast.find((a) => !a.away && a.body.root.visible && Math.hypot(a.x - x, a.z - z) < 1.9) ?? null;
  }

  public prompt(x: number, z: number): Hint | null {
    return this.talker(x, z) ? { use: 'talk', text: tr('Pozdraviť deti', 'Say hello to the children') } : null;
  }

  public use(x: number, z: number): boolean {
    const who = this.talker(x, z);
    if (!who) return false;
    const words = who.child
      ? [tr('Dobrý deň!', 'Good day!'), tr('My ideme na obed!', 'We are going to lunch!'), tr('Dnes máme telesnú!', 'We have gym today!'), tr('Zabudol som si úlohu…', 'I forgot my homework…')]
      : [tr('Dobrý deň. Deti, držte sa vo dvojiciach!', 'Good day. Children, stay in pairs!'), tr('Dávajte pozor na autá, prosím.', 'Please mind the cars.')];
    this.say(who, words[Math.floor(Math.random() * words.length)]);
    return true;
  }

  protected lines(): { who: Actor; text: string }[] {
    const [a, b, c] = this.classes, out: { who: Actor; text: string }[] = [];
    const add = (who: Actor | null | undefined, text: string) => { if (who?.body.root.visible) out.push({ who, text }); };
    add(a.teacher, tr('Deti, vo dvojiciach a netlačiť sa!', 'Children, in pairs and no pushing!'));
    add(this.tag[0], tr('Máš babu!', 'You are it!'));
    add(b.kids[1], tr('Čo je dnes na obed? Zase špenát?', 'What is for lunch today? Spinach again?'));
    add(this.tag[2], tr('Mňa nechytíš!', 'You cannot catch me!'));
    add(a.kids[2], tr('Daj mi odpísať matiku!', 'Let me copy your maths!'));
    add(this.minder, tr('Pomaly na tej šmykľavke!', 'Slowly on that slide!'));
    add(this.runners[0], tr('Ešte dve kolá a je koniec!', 'Two more laps and we are done!'));
    add(c.kids[0], tr('Po škole ideme na ihrisko!', 'After school we go to the playground!'));
    return out;
  }
}
