import * as THREE from 'three';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { accordion, bass, inKroj } from '../../entities/Kroj';
import { join, stick } from '../../entities/Shapes';
import { kindName } from '../../entities/VehicleSystem';
import { carWheel } from '../../entities/VehicleModels';
import { veteran, type Veteran, type VeteranKind } from '../../entities/Veterans';
import { tr } from '../../i18n';
import { touchOn } from '../../settings';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import { Kit } from '../../world/Kit';
import { FEASTS } from '../Calendar';
import { Course, routeAlong, type P2 } from '../RaceRules';
import { bunting, grill, tent } from './Props';
import { fromStage } from './Podium';
import { Scene, type Actor, type FeastHost } from './Scene';
import { NAMES, Strongmen, strongLook } from './Strongmen';

/** The lane between the church park and the community hall, where the vehicles stand, from Hlavná to Skuteckého. */
const LANE: P2[] = [{ x: 50.6, z: 63 }, { x: 52, z: 57.3 }, { x: 66.4, z: -8.4 }, { x: 74.8, z: -47 }];
/** The drive through the village: out onto Skuteckého, down Gráfova past the church, and back along Hlavná. Streets are real, the route is a guess. */
const VIA: P2[] = [{ x: 81.7, z: -45.4 }, { x: -20, z: -120 }, { x: 49, z: 68 }];
/** Colours and kinds as seen in the pictures of the years 2019 to 2023. */
const CARS: [Exclude<VeteranKind, 'kamion'>, number][] = [['tourer', 0x6e1f2a], ['saloon', 0x1c1d21], ['saloon', 0x9a2f38], ['beetle', 0x2f6b46], ['hvan', 0xa9b3b7]];
/** Hour of the drive, and metres between the cars on it. */
export const DRIVE = 11;
const GAP = 10.5, PACE = 6.2;
/** The lorry: metres to pull, and the hours in which the strongmen are at it. */
export const PULL = { far: 10, from: 13, to: 18 };

export function parade(roads: Parameters<typeof routeAlong>[0]): Course {
  return new Course([...LANE.slice(1), ...routeAlong(roads, VIA), ...LANE]);
}

export class Ficak extends Scene {
  public readonly course: Course;
  public readonly cars: { group: THREE.Group; wheels: THREE.Object3D[]; model: Veteran; s: number; home: { x: number; z: number; yaw: number }; seat: THREE.Object3D; driver: Humanoid | null; kind: Exclude<VeteranKind, 'kamion'>; colour: number; gone: boolean }[] = [];
  public readonly strongmen: Strongmen;
  private readonly lorry = new THREE.Group();
  private readonly lorryWheels: THREE.Object3D[] = [];
  private readonly grip = new THREE.Object3D();
  private readonly rope: THREE.Mesh;
  /** Seconds since the drive began; `null` while the cars stand. */
  private out: number | null = null;
  private driven = false;
  public aboard = false;
  /** Metres pulled and seconds needed by the player, or by the strongman when nobody is at it. */
  private pull: { far: number; time: number; v: number } | null = null;
  private strong: Actor | null = null;
  /** Clock of his show. */
  private shown = 0;

  constructor(host: FeastHost) {
    super(host, FEASTS.find((f) => f.id === 'ficak')!, { x: 66, z: -10 }, 140);
    this.course = parade(host.world.mapData.roads);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), wheelMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const build = (m: Veteran, to: THREE.Object3D): THREE.Object3D[] => {
      const body = new THREE.Mesh(m.body, mat);
      body.castShadow = body.receiveShadow = true;
      to.add(body);
      return m.wheels.map(([x, z]) => {
        const w = new THREE.Mesh(carWheel(m.wheelR), wheelMat);
        w.position.set(x, m.wheelR, z);
        w.castShadow = true;
        to.add(w);
        return w;
      });
    };
    CARS.forEach(([kind, colour], i) => {
      const model = veteran(kind, colour), group = new THREE.Group(), wheels = build(model, group), seat = new THREE.Object3D();
      seat.position.set(-model.seat[0], model.seat[1], model.seat[2]);
      group.add(seat);
      const s0 = this.lane(FRONT) - i * ROW, p = this.course.point(s0, 3.3);
      const home = { x: p.x, z: p.z, yaw: p.yaw };
      this.group.add(group);
      this.cars.push({ group, wheels, model, s: s0, home, seat, driver: null, kind, colour, gone: false });
      const s = Math.sin(home.yaw), c = Math.cos(home.yaw), l = model.length / 2 - 0.3;
      this.wall(home.x - s * l, home.z - c * l, home.x + s * l, home.z + c * l, model.width - 0.1, 1.5);
    });
    this.lorryWheels.push(...build(veteran('kamion', 0), this.lorry));
    const at = this.course.point(this.lane(12), -2.4);
    this.lorry.position.set(at.x, 0, at.z);
    this.lorry.rotation.y = at.yaw;
    this.start = at;
    // The rope runs from the bumper to the hands of whoever pulls
    this.rope = new THREE.Mesh(join([stick([0, 0.85, 3.3], [0, 1.02, 7.2], 0.022, 0.022, 0xd8c79a)]), mat);
    this.grip.position.set(0, 0, 7.5);
    this.lorry.add(this.rope, this.grip);
    this.group.add(this.lorry);
    const s = Math.sin(at.yaw), c = Math.cos(at.yaw);
    this.wall(at.x - s * 3, at.z - c * 3, at.x + s * 3.2, at.z + c * 3.2, 2, 2.4);

    const kit = new Kit();
    [[60.9, -26.8, 0x2c7a44, [0xc9302c, 0xc9302c, 0xe5782a, 0x3c9a55, 0xf0c23a, 0x3c9a55]], [59.7, -21.6, 0xf0b92c, [0xe8b0c4, 0x8a4a26, 0xf4f1e8, 0x8a4a26]]].forEach(([x, z, col, goods]) => {
      tent(kit, x as number, z as number, 1.35, col as number, goods as number[]);
      this.wall((x as number) - 1.2, z as number, (x as number) + 1.2, z as number, 2.6, 2);
    });
    grill(kit, 58.5, -16.4, 1.35);
    this.wall(57.3, -16.4, 59.7, -16.4, 2.6, 2);
    const poles: [number, number][] = [[63.6, -31], [61.9, -13], [57, -4]];
    poles.forEach(([x, z], i) => {
      kit.at(x, z, 0).cyl(0.05, 0.05, 4.4, 0, 0, 0, 0xb4bac0, 6);
      if (i) bunting(kit, [poles[i - 1][0], 4.3, poles[i - 1][1]], [x, 4.3, z]);
    });
    this.group.add(kit.build(1, true));
    this.raisePodium();
    this.strongmen = new Strongmen(host, {
      actor: (...a) => this.actor(...a), wall: (...a) => this.wall(...a), hold: (...a) => this.hold(...a), free: () => this.free(), reward: (title, text, euros) => this.reward(title, text, euros),
      open: () => host.hour >= PULL.from && host.hour < PULL.to,
    });
    this.group.add(this.strongmen.group);
  }

  /** Where the first car comes to rest again: the same spot, one lap later. */
  private get finishAt(): number {
    return this.course.length - (this.lane(-47) - this.lane(FRONT));
  }

  private readonly start: { x: number; z: number; yaw: number };

  /** Metres along the course of the point of the lane at that `z`. */
  private lane(z: number): number {
    let best = 0;
    for (let s = 0; s < 115; s += 0.5) if (Math.abs(this.course.point(s).z - z) < Math.abs(this.course.point(best).z - z)) best = s;
    return best;
  }

  protected people(): void {
    const v = (i: number, x: number, z: number, yaw: number, act: Actor['act'], more = {}) => this.actor(new Humanoid({ ...villagerLook(600 + i), ...more }), x, z, yaw, act);
    // Accordion, bass and dancers on the grass beside the podium; in the morning they have it to themselves
    const box = inKroj(101, false), low = inKroj(102, false), b = bass(), P = (across: number, back: number) => fromStage(across + 8.6, back + 1.2);
    box.attach('spine', accordion());
    const [p, q] = [P(1.8, -1.2), P(-1.8, -1.2)];
    this.actor(box, p.x, p.z, 1.4, 'play');
    this.instrument(this.actor(low, q.x, q.z, 1.4, 'bass'), b);
    [-1.6, -0.5, 0.6, 1.7].forEach((a, i) => {
      const d = P(a, 1);
      this.actor(inKroj(110 + i, i % 2 === 0), d.x, d.z, 1.4, i % 2 ? 'cheer' : 'dance');
    });
    v(0, 60.6, -26.8, 1.35, 'chat');
    v(1, 59.4, -21.6, 1.35, 'chat');
    v(2, 58.2, -16.4, 1.35, 'chat', { top: 0xf4f3ee });
    v(3, 63.4, -25.6, -1.7, 'chat');
    v(4, 62.2, -20.4, -1.9, 'stand');
    v(5, 57.6, -1.6, -2.4, 'clap');
    v(6, 58.3, -2.6, -2.2, 'clap');
    v(7, 58.6, -3.6, -2.2, 'chat');
    v(8, 63.2, -10.6, 0.6, 'chat');
    v(9, 73.2, -20.2, -1.4, 'clap');
    v(10, 72.8, -22, -1.6, 'chat');
    v(11, 70.6, -8.6, -2.2, 'clap');
    const s = this.start;
    this.strong = this.actor(strongLook(0), s.x, s.z, s.yaw, 'stand');
    this.strongmen.people();
    for (const [i, c] of this.cars.entries()) {
      if (c.gone) continue;
      c.driver = new Humanoid({ ...villagerLook(630 + i * 2), hairStyle: 'cap', lap: true });
      c.driver.root.position.set(c.model.seat[0], c.model.seat[1], c.model.seat[2]);
      c.group.add(c.driver.root);
    }
  }

  public get driving(): boolean {
    return this.out !== null;
  }

  private depart(): void {
    if (this.driven || this.out !== null) return;
    this.out = 0;
    this.driven = true;
    this.host.vehicles.closeStreets(true);
    this.host.sound('horn');
    for (const w of this.walls.slice(0, this.cars.length)) w.off = true;
  }

  private back(): void {
    if (this.out === null) return;
    this.out = null;
    this.host.vehicles.closeStreets(false);
    if (this.aboard) {
      this.getOff();
      this.host.earn(40);
      this.host.sound('done');
      this.host.banner(tr('SPANILÁ JAZDA', 'THE PARADE'), tr('Späť pri spoločenskom dome • + €40', 'Back at the community hall • + €40'), 3400);
    }
  }

  private getOff(): void {
    this.aboard = false;
    this.host.peds.perch = null;
    const c = this.cars[0], { x, z } = c.group.position, yaw = c.group.rotation.y;
    const to = this.host.world.resolveCircleCollision(x - Math.cos(yaw) * 2, z + Math.sin(yaw) * 2, 0.5);
    this.host.place(to.x, to.z, yaw);
  }

  protected step(dt: number, hour: number, me: { x: number; z: number }): void {
    if (!this.cast.length) {
      this.strong = null;
      this.strongmen.gone();
      for (const c of this.cars) if (c.driver) {
        c.group.remove(c.driver.root);
        c.driver.dispose();
        c.driver = null;
      }
    }
    if (!this.driven && hour >= DRIVE && hour < DRIVE + 1) this.depart();
    if (this.out !== null) this.out += dt;
    let coming = 0;
    let front: (typeof this.cars)[number] | null = null;
    this.cars.forEach((c, i) => {
      if (c.gone) return;
      const before = front;
      front = c;
      let at = { ...c.home }, speed = 0;
      if (this.out !== null) {
        // One after the other: each waits until the one in front is far enough ahead
        const go = Math.max(0, this.out - i * 0.9), left = this.finishAt - i * ROW - c.s;
        speed = Math.min(PACE * Math.min(1, go / 3), Math.max(0, before ? (before.s - c.s - GAP * 0.62) * 1.2 : PACE), Math.max(0, left * 0.9 + 0.05));
        if (left > 0.3) coming++;
        c.s += speed * dt;
        // Out of the row and back into it; on the streets in the right-hand lane
        const k = Math.min(1, go / 4), end = Math.max(0, Math.min(1, 1 - left / 18));
        at = this.course.point(c.s, 3.3 * (1 - k) + -1.35 * k * (1 - end) + 3.3 * end);
        const tail = this.course.point(c.s - 1.6), nose = this.course.point(c.s + 2.2);
        at.yaw = Math.atan2(nose.x - tail.x, nose.z - tail.z);
      }
      c.group.position.set(at.x, this.host.world.floorHeight(at.x, at.z), at.z);
      const turn = Math.atan2(Math.sin(at.yaw - c.group.rotation.y), Math.cos(at.yaw - c.group.rotation.y));
      c.group.rotation.y += this.out === null ? turn : turn * Math.min(1, dt * 4);
      for (const w of c.wheels) w.rotation.x += (speed / c.model.wheelR) * dt;
      c.driver?.sit(this.time + i, 0.47, speed > 1 && Math.floor(this.time / 4 + i) % 3 === 0 ? 1 : 0, Math.sin(this.time * 0.5 + i) * 0.5);
    });
    if (this.out !== null && !coming) {
      this.back();
      for (const [i, c] of this.cars.entries()) {
        c.s = this.lane(FRONT) - i * ROW;
        this.walls[i].off = false;
      }
    }
    this.cars.forEach((c, i) => (this.walls[i].off = this.out !== null || c.gone));
    this.haul(dt, hour);
    this.strongmen.update(dt, me);
  }

  /** The lorry. When the player is not at it, the strongman pulls it out and it is rolled back again. */
  private haul(dt: number, hour: number): void {
    // Nobody pulls while he is in a fight: the lorry stays where it is
    const idle = this.strong?.away != null, mine = this.pull;
    if (!idle) this.shown += dt;
    const show = this.shown % 40;
    let far = 0, v = 0;
    if (mine) {
      if (mine.far < PULL.far) mine.time += dt;
      mine.v = Math.max(0, mine.v - dt * (0.5 + mine.v * 0.55));
      mine.far = Math.min(PULL.far, mine.far + mine.v * dt);
      [far, v] = [mine.far, mine.v];
      if (mine.far >= PULL.far) this.finish(mine.time);
      else if (mine.time > 60) this.finish(null);
    } else if (hour >= PULL.from && hour < PULL.to) {
      far = show < 22 ? (show / 22) * PULL.far : show < 30 ? PULL.far : Math.max(0, 1 - (show - 30) / 8) * PULL.far;
      v = idle ? 0 : show < 22 ? 0.45 : show < 30 ? 0 : -1.2;
    }
    const s = Math.sin(this.start.yaw), c = Math.cos(this.start.yaw);
    this.lorry.position.set(this.start.x + s * far, this.host.world.floorHeight(this.start.x, this.start.z), this.start.z + c * far);
    for (const w of this.lorryWheels) w.rotation.x += (v / 0.52) * dt;
    this.rope.visible = mine !== null || v > 0;
    if (!this.strong) return;
    // He watches while the player pulls
    const at = mine ? { x: this.start.x + s * 12 + c * 2.6, z: this.start.z + c * 12 - s * 2.6 } : { x: this.lorry.position.x + s * 7.5, z: this.lorry.position.z + c * 7.5 };
    Object.assign(this.strong, { ...at, yaw: this.start.yaw, act: mine ? 'clap' : v > 0 ? 'walk' : 'stand', pace: 0.6 });
  }

  private finish(time: number | null): void {
    this.pull = null;
    this.host.peds.perch = null;
    this.host.peds.perched = null;
    const s = Math.sin(this.start.yaw), c = Math.cos(this.start.yaw), to = this.host.world.resolveCircleCollision(this.start.x + s * 18.5 - c, this.start.z + c * 18.5 + s, 0.5);
    this.host.place(to.x, to.z, this.start.yaw);
    this.strongmen.finish('truck', time);
  }

  private atRope(x: number, z: number): boolean {
    const p = this.grip.getWorldPosition(SPOT);
    return this.pull === null && this.host.hour >= PULL.from && this.host.hour < PULL.to && Math.hypot(p.x - x, p.z - z) < 3.4;
  }

  /** The first car takes a passenger along on the parade. */
  private atCar(x: number, z: number): boolean {
    const p = this.cars[0].group.position;
    return !this.driven && !this.cars[0].gone && Math.hypot(p.x - x, p.z - z) < 3.6;
  }

  /** Any of them can be stolen, also out of the parade; from the first one only once it has been round. */
  private loot(x: number, z: number): (typeof this.cars)[number] | null {
    return this.cars.find((c, i) => !c.gone && (i > 0 || this.driven) && Math.hypot(c.group.position.x - x, c.group.position.z - z) < 3.2) ?? null;
  }

  private steal(c: (typeof this.cars)[number]): void {
    // Out of the row at once: between two parked cars nobody gets away
    const { x, z } = this.out === null ? this.course.point(c.s, 0.5) : c.group.position, owner = c.driver;
    c.gone = true;
    c.group.visible = false;
    if (owner) c.group.remove(owner.root);
    c.driver = null;
    this.walls[this.cars.indexOf(c)].off = true;
    this.host.steal(c.kind, c.colour, x, z, c.group.rotation.y, owner);
  }

  public prompt(x: number, z: number): Hint | null {
    if (this.atRope(x, z)) return { use: 'muscle', text: tr('Gajarský silák — potiahnuť nákladiak', 'Strongman of Gajary — pull the lorry') };
    if (this.atCar(x, z)) return { use: 'car', text: tr('Nasadnúť a ísť na spanilú jazdu', 'Get in and join the parade') };
    const c = this.loot(x, z);
    return c ? { use: 'car', text: `${tr('Ukradnúť veterána', 'Steal the vintage car')}: ${kindName(c.kind)}` } : this.strongmen.prompt(x, z);
  }

  public use(x: number, z: number): boolean {
    if (this.aboard) {
      this.getOff();
      return true;
    }
    if (this.pull) {
      this.finish(null);
      return true;
    }
    if (this.atRope(x, z)) {
      this.pull = { far: 0, time: 0, v: 0 };
      this.lorry.position.set(this.start.x, 0, this.start.z);
      this.host.peds.perch = this.grip;
      this.host.peds.perched = (b, t) => {
        b.walk(this.pull ? this.pull.far * 4 : 0, 0.7, 0.03);
        b.lift(0.05 + 0.05 * Math.sin(t * 6), t * 1.6);
      };
      this.host.banner(tr('GAJARSKÝ SILÁK', 'STRONGMAN OF GAJARY'), touchOn() ? tr('Ťukaj na skok, ako vládzeš!', 'Tap jump as fast as you can!') : tr('Stláčaj [Space], ako vládzeš!', 'Hit [Space] as fast as you can!'), 2600);
      return true;
    }
    const c = this.atCar(x, z) ? null : this.loot(x, z);
    if (c) {
      this.steal(c);
      return true;
    }
    if (!this.atCar(x, z)) return this.strongmen.use(x, z);
    this.aboard = true;
    this.host.peds.perch = this.cars[0].seat;
    this.depart();
    this.host.banner(tr('SPANILÁ JAZDA', 'THE PARADE'), tr('Skuteckého, Gráfovou a po Hlavnej späť', 'Along Skuteckého, down Gráfova and back on Hlavná'), 3200);
    return true;
  }

  /** Space or the jump button. */
  public heave(): void {
    if (!this.pull) return this.strongmen.press();
    this.pull.v = Math.min(1.1, this.pull.v + 0.17);
    if (Math.random() < 0.25) this.host.sound('heave');
  }

  public get pressing(): Hint | null {
    return this.pull ? { use: 'muscle', text: tr('Ťahať', 'Pull') } : this.strongmen.pressing;
  }

  public get busy(): boolean {
    return this.aboard || this.pull !== null || this.strongmen.active;
  }

  public leave(): void {
    if (this.aboard) this.getOff();
    if (this.pull) this.finish(null);
    if (this.strongmen.active) this.strongmen.stop(true);
  }

  public panel(): PanelState | null {
    const key = touchOn() ? '🚪' : '[F]';
    if (this.pull) return { title: `🚚 ${tr(...NAMES.truck)}`, line: `${this.pull.far.toFixed(1)} / ${PULL.far} m · ${this.pull.time.toFixed(1)} s`, note: `${touchOn() ? tr('Ťukaj na skok!', 'Tap jump!') : tr('Stláčaj [Space]!', 'Hit [Space]!')} · ${key} ${tr('vzdať', 'give up')}` };
    if (!this.aboard) return this.strongmen.panel();
    return { title: `🚗 ${tr('Spanilá jazda', 'The parade')}`, line: `${Math.max(0, Math.round(this.finishAt - this.cars[0].s))} m`, note: `${tr('Mávaj Gajaranom', 'Wave to the villagers')} · ${key} ${tr('vystúpiť', 'get off')}` };
  }

  protected lines(hour: number): { who: Actor; text: string }[] {
    if (!this.cast.length) return [];
    const [, , , , , , trader, , cook] = this.cast;
    return [
      { who: trader, text: tr('Paprika, paradajky, všetko z našej záhrady!', 'Peppers, tomatoes, all from our own garden!') }, { who: cook, text: tr('Guláš je hotový, kto si dá?', 'The goulash is ready, who wants some?') },
      { who: this.cast[14], text: hour < DRIVE ? tr('O jedenástej ide spanilá jazda!', 'The parade sets off at eleven!') : tr('Tá Praga má viac rokov ako môj dedo!', 'That Praga is older than my grandfather!') },
      { who: this.cast[15], text: hour < PULL.from ? tr('Poobede sa ťahá nákladiak.', 'They pull the lorry in the afternoon.') : tr('Ťahaj! Ťahaj!', 'Pull! Pull!') },
      ...(hour >= PULL.from && hour < PULL.to ? this.strongmen.lines() : []),
    ].filter((l) => l.who);
  }

  public close(): void {
    this.leave();
    this.strongmen.close();
    if (this.out !== null) this.host.vehicles.closeStreets(false);
    Object.assign(this, { out: null, driven: false, pull: null });
    for (const [i, c] of this.cars.entries()) {
      c.s = this.lane(FRONT) - i * ROW;
      // Whoever lost their car has another one next year
      c.gone = false;
      c.group.visible = true;
      if (!c.driver) continue;
      c.group.remove(c.driver.root);
      c.driver.dispose();
      c.driver = null;
    }
    this.strong = null;
    super.close();
  }
}

/** Where the first of the parked cars stands, and metres from one to the next. */
const FRONT = -37, ROW = 6.8;
const SPOT = new THREE.Vector3();
