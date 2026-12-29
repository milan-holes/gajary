import * as THREE from 'three';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { join, paint, stick } from '../../entities/Shapes';
import { tr } from '../../i18n';
import type { Hint } from '../../ui/Icons';
import { GARDEN } from '../../world/Decorations';
import type { Actor } from '../feasts/Scene';
import { DailyScene, type DailyHost } from './DailyScene';
import { along, child, down } from './SchoolKids';

type Pt = [number, number];
/** Up the steps, down the slide and round again, in metres from the little house (world/Decorations.ts). */
const SLIDE: [number, number, number][] = [[0.6, 0.87, 0], [2.5, 0.2, 0], [3, 0, 0.1], [2.4, 0, 1.9], [0, 0, 1.9], [0, 0.05, 1.2], [0, 0.87, 0.5], [0.6, 0.87, 0]];
/** The way behind the building: a line of children holding a rope. */
const WAY: readonly Pt[] = [[-246, 22.5], [-238, 28], [-229, 34.4], [-221, 40.5]];
/** Lawn where the others chase each other. */
const TAG = { x: -242, z: 41.5, r: 3.4 };

/** Outside from the morning to the late afternoon; the timetable is a guess. */
export const playTime = (hour: number): boolean => hour >= 8 && hour < 17;

/** Balance bike, small enough for a child of a metre; its origin is the ground below the saddle. */
function bike(colour: number): THREE.Mesh {
  const wheel = (z: number) => paint(new THREE.TorusGeometry(0.17, 0.035, 6, 14).rotateY(Math.PI / 2).translate(0, 0.2, z), 0x24272b);
  return new THREE.Mesh(join([wheel(-0.34), wheel(0.42), stick([0, 0.2, -0.34], [0, 0.48, -0.05], 0.025, 0.025, colour), stick([0, 0.48, -0.05], [0, 0.5, 0.32], 0.025, 0.025, colour),
    stick([0, 0.2, 0.42], [0, 0.82, 0.28], 0.022, 0.022, colour), stick([-0.24, 0.82, 0.28], [0.24, 0.82, 0.28], 0.018, 0.018, 0x2a2c30), paint(new THREE.BoxGeometry(0.13, 0.05, 0.24).translate(0, 0.52, -0.08), 0x2a2c30)]),
  new THREE.MeshLambertMaterial({ vertexColors: true }));
}

/** The small ones in the garden of the kindergarten: on balance bikes on the traffic ground, in the sand, on the slide, chasing each other. Two grown-ups mind them. */
export class Kindergarten extends DailyScene {
  protected override readonly outdoor = true;
  private readonly circuit: readonly Pt[];
  private readonly long: number;
  private riders: { a: Actor; s: number; pace: number }[] = [];
  private tag: Actor[] = [];
  private train: Actor[] = [];
  private slider: Actor | null = null;
  private down = 0;
  private gone = 0;
  private laugh = 3;

  constructor(host: DailyHost) {
    super(host, { x: -242, z: 50 }, 110);
    const ground = host.world.trafficGround;
    // Once round the outer street, closed over the roundabout
    this.circuit = ground ? [...ground.roads[0], ground.ring.slice(0, 2) as Pt, ground.roads[0][0]] : [[TAG.x, TAG.z], [TAG.x + 1, TAG.z]];
    this.long = this.circuit.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - this.circuit[i][0], p[1] - this.circuit[i][1]), 0);
  }

  public due(hour: number): boolean {
    return playTime(hour);
  }

  protected people(): void {
    let n = 0;
    const small = (x: number, z: number, yaw: number, act: Actor['act'], y?: number) => this.actor(child(60 + n, false, 0.96 + ((n++ * 5) % 6) * 0.035), x, z, yaw, act, y);
    const minder = (i: number, x: number, z: number, yaw: number) => this.actor(new Humanoid({ ...villagerLook(1420 + i), build: 'f', hairStyle: i ? 'bun' : 'long', lower: 'trousers', height: 1.66 + i * 0.03 }), x, z, yaw, 'stand');
    this.riders = [0, 1, 2, 3].map((i) => {
      const s = (i * this.long) / 4, p = along(this.circuit, s), a = small(p.x, p.z, p.yaw, 'steer');
      const toy = bike([0xd8372f, 0x2f62a8, 0x3c9a55, 0xe8a02c][i]);
      // The body is a grown-up made smaller: undo that for the toy
      toy.scale.setScalar(1 / a.body.root.scale.y);
      a.body.root.add(toy);
      return { a, s, pace: 1.7 + i * 0.12 };
    });
    for (let i = 0; i < 3; i++) {
      const w = i * 2.1 + 0.4, { x, z, r } = GARDEN.sand;
      small(x + Math.sin(w) * (r - 0.6), z + Math.cos(w) * (r - 0.6), w + Math.PI, 'dig', 0.12);
    }
    this.slider = small(GARDEN.tower.x, GARDEN.tower.z, 0, 'walk', 0);
    this.tag = [0, 1, 2, 3].map((i) => small(TAG.x + i, TAG.z, 0, 'walk'));
    // Two sit on the bench and tell each other something
    for (const e of [-0.4, 0.4]) small(-228.7 + Math.sin(0.5) * e, 48.1 + Math.cos(0.5) * e, 0.5 - Math.PI / 2, 'sit', -0.16);
    this.train = [minder(0, WAY[0][0], WAY[0][1], 0), ...Array.from({ length: 5 }, () => small(WAY[0][0], WAY[0][1], 0, 'walk'))];
    this.train[0].act = 'walk';
    minder(1, -237.6, 44.6, 2.6);
    minder(2, -247.5, 67.8, 0.9);
  }

  protected step(dt: number, _hour: number, me: { x: number; z: number }): void {
    if (!this.cast.length) return;
    for (const r of this.riders) {
      r.s = (r.s + dt * r.pace) % this.long;
      const p = along(this.circuit, r.s);
      Object.assign(r.a, { x: p.x, z: p.z, y: 0.11, pace: r.pace });
      if (!r.a.away) r.a.yaw += Math.atan2(Math.sin(p.yaw - r.a.yaw), Math.cos(p.yaw - r.a.yaw)) * Math.min(1, dt * 5);
    }
    if (this.slider) this.down = down(this.slider, SLIDE, GARDEN.tower, this.down + dt);
    this.tag.forEach((a, i) => {
      const w = -this.time * 0.6 + i * 1.3, r = TAG.r - 0.9 + Math.sin(this.time * 0.6 + i * 2.1) * 0.9, x = TAG.x + Math.sin(w) * r, z = TAG.z + Math.cos(w) * r;
      if (!a.away) a.yaw = Math.atan2(x - a.x, z - a.z);
      Object.assign(a, { x, z, pace: 2.1 });
    });
    // There and back along the way; at each end the line turns round behind the teacher
    const length = 31;
    this.gone += dt * 0.7;
    this.train.forEach((a, i) => {
      const s = (((this.gone - i * 0.75) % (2 * length)) + 2 * length) % (2 * length), back = s > length, p = along(WAY, back ? 2 * length - s : s), side = back ? 0.5 : -0.5;
      Object.assign(a, { x: p.x + Math.cos(p.yaw) * side, z: p.z - Math.sin(p.yaw) * side, pace: 0.7 });
      if (!a.away) a.yaw += Math.atan2(Math.sin(p.yaw + (back ? Math.PI : 0) - a.yaw), Math.cos(p.yaw + (back ? Math.PI : 0) - a.yaw)) * Math.min(1, dt * 5);
    });
    if ((this.laugh -= dt) > 0) return;
    this.laugh = 2.5 + Math.random() * 5;
    const who = this.tag[Math.floor(Math.random() * this.tag.length)], away = Math.hypot(who.x - me.x, who.z - me.z);
    if (away < 45) this.host.giggle(away);
  }

  private talker(x: number, z: number): Actor | null {
    return this.cast.find((a) => !a.away && Math.hypot(a.x - x, a.z - z) < 1.7) ?? null;
  }

  public prompt(x: number, z: number): Hint | null {
    return this.talker(x, z) ? { use: 'talk', text: tr('Zakývať deťom', 'Wave to the children') } : null;
  }

  public use(x: number, z: number): boolean {
    const who = this.talker(x, z);
    if (!who) return false;
    const words = who.child
      ? [tr('Ahoj! Ja mám štyri roky!', 'Hi! I am four years old!'), tr('Pozri, aký hrad!', 'Look, what a castle!'), tr('Brm, brm! Uhni!', 'Vroom, vroom! Mind out!'), tr('A ty si koho ocko?', 'And whose daddy are you?')]
      : [tr('Dobrý deň, idete si pre niekoho?', 'Good day, have you come to fetch somebody?'), tr('O chvíľu ideme na obed.', 'We are going in for lunch in a moment.')];
    this.say(who, words[Math.floor(Math.random() * words.length)]);
    return true;
  }


  protected lines(): { who: Actor; text: string }[] {
    const minders = this.cast.filter((a) => !a.child);
    return [
      { who: this.train[0], text: tr('Deti, držíme sa špagátika!', 'Children, hold on to the rope!') },
      { who: this.tag[1], text: tr('Chyť ma! Chyť ma!', 'Catch me! Catch me!') },
      { who: minders[1], text: tr('Piesok sa neje, Miško!', 'We do not eat sand, Miško!') },
      { who: this.riders[0].a, text: tr('Tú-tú! Mám prednosť!', 'Beep beep! I have right of way!') },
      { who: this.slider!, text: tr('Ešte raz! Ešte raz!', 'Again! Again!') },
      { who: minders[2], text: tr('Na kruhovom objazde pomaly!', 'Slowly on the roundabout!') },
    ];
  }
}
