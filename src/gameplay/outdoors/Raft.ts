import * as THREE from 'three';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { touchOn } from '../../settings';
import { tr } from '../../i18n';
import type { Hint } from '../../ui/Icons';
import type { GajaryWorld } from '../../world/GajaryWorld';
import { Kit } from '../../world/Kit';
import { WATER_LEVEL, WILD_WATER } from '../../world/Lakes';
import { Course, CREW, RaftRun } from './RaftRules';

/** Price of a ride and what a clean gate is worth; both made up. */
export const RAFT_FEE = 10;
const PRIZE = 2;
const HOURS = [9, 20] as const;
/** Where they sit: across, along. The first place is the player's, the last that of the one who steers. */
const SEATS: [number, number][] = [[0.75, 0.9], [-0.75, 0.9], [0.75, 0], [-0.75, 0], [0.75, -0.9], [-0.75, -0.9]];

export interface RaftHost {
  hour: () => number;
  sound: (what: 'splash' | 'knock' | 'gate' | 'miss' | 'done') => void;
  banner: (title: string, text: string, ms: number) => void;
  /** Ashore again: what it earned and what it cost in health. */
  ashore: (earned: number, hurt: number) => void;
}

/** Down the wild water on a raft one steers oneself: gates, boulders, and a crew that gets smaller. Everybody in it is invented. */
export class Raft {
  public readonly group = new THREE.Group();
  public readonly seat = new THREE.Object3D();
  public readonly course: Course | null = null;
  public on: RaftRun | null = null;
  private readonly boat = new THREE.Group();
  private readonly crew: Humanoid[] = [];
  /** Fell in and drifts behind. */
  private readonly lost: { body: Humanoid; s: number; o: number }[] = [];
  private clock = 0;
  private readonly start: { x: number; z: number };

  constructor(private readonly world: GajaryWorld, private readonly host: RaftHost) {
    const guide = world.town.rapids, ring = world.mapData.areas.find((a) => a.name === WILD_WATER)?.pts;
    this.start = { x: 0, z: 0 };
    if (!guide || !ring) return;
    const course = this.course = new Course(guide, ring, (x, z) => world.land?.at(x, z) ?? 0), kit = new Kit(), RED = 0xc8281e, GREEN = 0x2f9a4a, WHITE = 0xf4f4f1, DARK = 0x26292d;
    const from = course.spot(6, course.at(6).half + 2.4);
    this.start = { x: from.x, z: from.z };
    // Gates hang from a wire, the lower end of the poles just above the water
    for (const g of course.gates) {
      const p = course.at(g.s), at = kit.at(p.x, p.z, p.yaw), w = p.half + 1.6;
      at.bar([-w, 3.1, 0], [w, 3.1, 0], 0.02, DARK, 4);
      for (const e of [-1, 1]) {
        at.cyl(0.06, 0.06, 3.15, e * w, 0, 0, 0x8d959a, 6).bar([g.o + e * 1.7, 2.5, 0], [g.o + e * 1.7, 3.1, 0], 0.01, DARK, 3);
        for (let k = 0; k < 5; k++) at.cyl(0.05, 0.05, 0.34, g.o + e * 1.7, 0.8 + k * 0.34, 0, k % 2 ? WHITE : g.green ? GREEN : RED, 7);
      }
    }
    for (const [i, b] of course.stones.entries()) {
      const p = course.spot(b.s, b.o), at = kit.at(p.x, p.z, p.yaw + i);
      at.ball(0.95, 0, 0.05, 0, 0x6f7270, 0.85, 7).ball(0.6, 0.5, 0, 0.35, 0x5f6361, 0.8, 7);
      for (let k = 0; k < 4; k++) at.ball(0.34, Math.cos(k * 1.9) * 1.05, -0.1, Math.sin(k * 1.9) * 1.05, 0xf2f7f8, 0.6, 7);
    }
    // White water, the more the steeper it is
    for (let s = 5; s < course.length; s += 3) {
      const p = course.at(s);
      if (p.fall * 1000 < 4 + ((s * 7) % 13)) continue;
      const at = kit.at(p.x, p.z, p.yaw);
      for (let k = 0; k < 3; k++) at.ball(0.42 + ((s + k) % 3) * 0.14, ((((s * 1.7 + k * 2.3) % 2) - 1) * (p.half - 0.6)), -0.24, ((k * 1.3) % 2) - 1, k % 2 ? 0xf2f7f8 : 0xdcebee, 0.55, 7);
    }
    this.group.add(kit.build(0, true));
    const hull = new Kit(), h = hull.at(0, 0, 0);
    for (const e of [-1, 1]) h.bar([e * 0.95, 0.3, -1.6], [e * 0.95, 0.3, 1.6], 0.28, RED, 10).bar([e * 0.95, 0.3, 1.6], [0, 0.48, 2.2], 0.27, RED, 10).bar([e * 0.95, 0.3, -1.6], [0, 0.48, -2.2], 0.27, RED, 10).ball(0.28, e * 0.95, 0.02, 1.6, RED, 1, 10).ball(0.28, e * 0.95, 0.02, -1.6, RED, 1, 10);
    for (const z of [-2.2, 2.2]) h.ball(0.27, 0, 0.21, z, RED, 1, 10);
    h.box(1.7, 0.06, 3.9, 0, 0.1, 0, DARK);
    for (const z of [-0.9, 0, 0.9]) h.bar([-0.8, 0.36, z - 0.28], [0.8, 0.36, z - 0.28], 0.17, DARK, 9);
    this.boat.add(hull.build(0, true));
    this.boat.visible = false;
    this.group.add(this.boat);
  }

  public prompt(x: number, z: number): Hint | null {
    if (!this.course || this.on) return null;
    const hour = this.host.hour();
    return hour >= HOURS[0] && hour < HOURS[1] && Math.hypot(x - this.start.x, z - this.start.z) < 2.6 ? { use: 'boat', text: `${tr('Zísť pereje na rafte', 'Ride the rapids on a raft')} (€${RAFT_FEE})` } : null;
  }

  /** Where one gets in. */
  public get bank(): { x: number; z: number } { return this.start; }

  public get heading(): string {
    const r = this.on;
    return r ? `${tr('Bránky', 'Gates')} ${r.clean}/${this.course!.gates.length} · ${tr('v člne', 'on board')} ${r.crew} · ${Math.floor(r.time)} s` : '';
  }

  public enter(): boolean {
    if (!this.course) return false;
    this.on = new RaftRun(this.course);
    while (this.crew.length < CREW - 1) {
      const n = this.crew.length, body = new Humanoid({ ...villagerLook(10950 + n * 7), hairStyle: 'cap', hair: [0xe8c23a, 0x1f5fa8, 0xe8c23a, 0x3f7a46, 0xffffff][n], top: [0xe87a2a, 0xe87a2a, 0x1f5fa8, 0xe87a2a, 0xc8281e][n], bottoms: 0x26292d, lower: 'trousers' });
      this.crew.push(body);
      this.boat.add(body.root);
    }
    this.crew.forEach((b, n) => {
      const [x, z] = SEATS[n + 1];
      b.root.visible = true;
      b.root.position.set(x, 0.2, z);
      b.root.rotation.set(0, 0, 0);
    });
    this.clearLost();
    this.boat.visible = true;
    this.pose(0);
    this.host.sound('splash');
    this.host.banner(tr('PÁDLUJ!', 'PADDLE!'), touchOn() ? tr('Páčkou do strán kormidluješ, dopredu pádluješ, dozadu brzdíš', 'Stick sideways steers, forwards paddles, back holds the raft') : tr('[A] [D] kormidluješ • [W] pádluješ • [S] brzdíš', '[A] [D] steer • [W] paddle • [S] hold back'), 3800);
    return true;
  }

  /** `turn`: to the left is positive. Returns by how much the view turns with the channel. */
  public update(dt: number, turn: number, push: number): number {
    const r = this.on;
    if (!r) return 0;
    this.clock += dt;
    const was = this.course!.at(r.s).yaw;
    for (const e of r.step(dt, turn, push)) {
      if (e === 'gate' || e === 'bank') this.host.sound(e === 'gate' ? 'gate' : 'knock');
      else if (e === 'missed') this.host.sound('miss');
      else if (e === 'stone') this.overboard(r);
      else return this.end(r, e === 'done');
    }
    this.pose(turn);
    const yaw = this.course!.at(r.s).yaw;
    return Math.atan2(Math.sin(yaw - was), Math.cos(yaw - was));
  }

  private overboard(r: RaftRun): void {
    this.host.sound('knock');
    this.host.sound('splash');
    const body = this.crew.find((b) => !this.lost.some((l) => l.body === b));
    if (body) {
      this.group.add(body.root);
      this.lost.push({ body, s: r.s + 1, o: r.o + (r.o > 0 ? 1.4 : -1.4) });
    }
    if (r.crew) this.host.banner(tr('MUŽ CEZ PALUBU!', 'MAN OVERBOARD!'), tr('Nevadí, aj tak nepádloval', 'Never mind, he was not paddling anyway'), 1800);
  }

  private end(r: RaftRun, dry: boolean): number {
    const all = this.course!.gates.length, earned = dry ? r.clean * PRIZE : 0;
    if (dry) this.host.banner(r.crew === CREW ? tr('ŽIVÝ A SUCHÝ!', 'ALIVE AND DRY!') : tr('ŽIVÝ A MOKRÝ', 'ALIVE AND WET'), `${tr('Bránky', 'Gates')} ${r.clean}/${all} • ${tr('v člne', 'on board')} ${r.crew}/${CREW} • ${Math.round(r.time)} s • + €${earned}`, 4200);
    else this.host.banner(tr('PREVRÁTILI STE SA', 'YOU TURNED OVER'), tr('Raft doplával sám. A vraj sa mu uľavilo.', 'The raft got there on its own. It is said to be relieved.'), 4000);
    this.host.sound(dry ? 'done' : 'splash');
    this.host.ashore(earned, dry ? 0 : 20);
    return 0;
  }

  private pose(turn: number): void {
    const r = this.on!, p = this.course!.spot(r.s, r.o), t = this.clock, rough = Math.min(1, r.v / 6);
    this.boat.position.set(p.x, WATER_LEVEL - 0.1 + Math.sin(t * 3.1) * 0.09 * rough, p.z);
    this.boat.rotation.set(Math.sin(t * 2.7) * 0.13 * rough, p.yaw + r.spin, Math.sin(t * 2.1 + 1) * 0.1 * rough + turn * 0.06, 'YXZ');
    this.boat.updateMatrixWorld(true);
    this.seat.position.set(SEATS[0][0], 0.2, SEATS[0][1]).applyMatrix4(this.boat.matrixWorld);
    this.seat.rotation.copy(this.boat.rotation);
    this.seat.updateMatrixWorld(true);
    this.crew.forEach((b, n) => {
      if (!this.lost.some((l) => l.body === b)) this.paddle(b, n + 1);
    });
    for (const l of this.lost) {
      l.s += 0.05;
      const q = this.course!.spot(l.s, l.o);
      l.body.root.position.set(q.x, -0.2, q.z);
      l.body.root.rotation.set(1.2, q.yaw, 0, 'YXZ');
      l.body.swim(t * 6 + l.s, 0);
    }
  }

  /** Everybody strokes on their side, in time. */
  public paddle(body: Humanoid, n: number): void {
    body.sit(this.clock, 0.5);
    body.write(this.clock * 3.4 + (n % 2) * 0.2);
  }

  private clearLost(): void {
    for (const l of this.lost) this.boat.add(l.body.root);
    this.lost.length = 0;
  }

  public leave(): { x: number; z: number; yaw: number } | null {
    const r = this.on;
    if (!r) return null;
    const p = this.course!.at(r.s), q = this.course!.spot(r.s, p.half + 2);
    this.on = null;
    this.boat.visible = false;
    this.clearLost();
    return { x: q.x, z: q.z, yaw: p.yaw };
  }

  public film(camera: THREE.PerspectiveCamera, yaw: number, pitch: number, first: boolean): void {
    const { position: p } = this.seat, b = this.boat.position;
    if (first) {
      camera.position.set(p.x, p.y + 1.15, p.z);
      camera.lookAt(p.x + Math.sin(yaw) * 20, p.y + 1.15 - Math.sin(pitch - 0.1) * 12, p.z + Math.cos(yaw) * 20);
    } else {
      const far = 7.5 * Math.cos(pitch);
      camera.position.set(b.x - Math.sin(yaw) * far, Math.max(1.2, 1.6 + Math.sin(pitch) * 8), b.z - Math.cos(yaw) * far);
      camera.lookAt(b.x + Math.sin(yaw) * 2, 0.9, b.z + Math.cos(yaw) * 2);
    }
    camera.updateMatrixWorld();
  }
}
