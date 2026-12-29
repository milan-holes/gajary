import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tr } from '../i18n';
import { settings, touchOn } from '../settings';
import { Humanoid, villagerLook } from '../entities/Humanoid';
import { bulbs, calypsoCar, calypsoCone, calypsoStand, CALYPSO, chainSeat, coasterCar, crown, dodgem, mast, swan, swanArm, swanHub } from '../entities/RideModels';
import { COASTER, RIDES, TRACK, type RideId, type RidePlan } from '../world/Fair';
import type { PanelState } from '../ui/GamePanel';
import { Bumpers, SWING, tilt } from './RideRules';
import { TRAIN, Train, rail } from './CoasterRules';

/** Price of a ticket in euros, seconds of one ride, and of the wait between two. */
export const TICKET = 2;
const RIDE = 48, REST = 9;
/** The fair plays from ten in the morning until ten at night. */
export const fairOpen = (hour: number): boolean => hour >= 10 && hour < 22;

/** What the player does with keys or stick while sitting in a ride. */
export interface Steering { x: number; z: number; space: boolean }

/** Something somebody can sit on: the feet are at the origin of the object, eyes towards its +Z. */
interface Place { at: THREE.Object3D; body: Humanoid | null }

interface Ride {
  plan: RidePlan;
  /** Everything that moves. */
  group: THREE.Group;
  places: Place[];
  /** 0 stands still, 1 full speed. */
  speed: number;
  left: number;
  resting: number;
  /** `true` ends the ride before its time is up. */
  move: (dt: number, speed: number, me: Steering | null) => boolean | void;
}

const COLOURS = [0xd6402f, 0x2f6fc0, 0xe9b32a, 0x3c9a55, 0x8a4aa8, 0xe5782a, 0x2aa3a8, 0xc83a78];
const EMPTY = new THREE.Vector3();

const sheet = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas');
  [c.width, c.height] = [w, h];
  return [c, c.getContext('2d')!];
};
const picture = (c: HTMLCanvasElement): THREE.CanvasTexture => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** Front of the Calypso's stage: the name in fat yellow letters on a magenta night full of stars, yellow edges. After a picture sent by the user, painted anew. */
function calypsoBand(): THREE.CanvasTexture {
  const [c, g] = sheet(1024, 160), night = g.createLinearGradient(0, 0, 1024, 160);
  for (const [at, col] of [[0, '#5a1f8a'], [0.25, '#c01f7e'], [0.5, '#e03a6a'], [0.75, '#b01f86'], [1, '#5a1f8a']] as const) night.addColorStop(at, col);
  g.fillStyle = night;
  g.fillRect(0, 0, 1024, 160);
  for (let i = 0; i < 90; i++) {
    const x = (i * 397) % 1024, y = (i * 211) % 160, r = 1 + (i % 4) * 0.9;
    g.fillStyle = i % 3 ? '#ffd9f2' : '#8fe0ff';
    g.fillRect(x - r * 2.4, y - 0.7, r * 4.8, 1.4);
    g.fillRect(x - 0.7, y - r * 2.4, 1.4, r * 4.8);
  }
  const gold = g.createLinearGradient(0, 36, 0, 126);
  gold.addColorStop(0, '#fff27a'); gold.addColorStop(0.55, '#ffd21f'); gold.addColorStop(1, '#f59a1c');
  g.font = 'italic 900 112px "Arial Black", Impact, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 16; g.strokeStyle = '#4a1460'; g.strokeText('CALYPSO', 512, 84, 860);
  g.fillStyle = gold; g.fillText('CALYPSO', 512, 84, 860);
  g.fillStyle = '#ffd21f';
  g.fillRect(0, 0, 1024, 13);
  g.fillRect(0, 147, 1024, 13);
  g.fillRect(0, 0, 9, 160);
  return picture(c);
}

/** The name above the cash box: every letter on its own in another colour, along an arc. */
function calypsoLetters(): THREE.CanvasTexture {
  const [c, g] = sheet(512, 192);
  g.font = '900 92px "Arial Black", Impact, sans-serif';
  g.textAlign = 'center';
  g.lineWidth = 12;
  g.lineJoin = 'round';
  [...'CALYPSO'].forEach((letter, i) => {
    const a = (i - 3) * 0.17;
    g.save();
    g.translate(256 + Math.sin(a) * 400, 505 - Math.cos(a) * 400);
    g.rotate(a);
    g.strokeStyle = '#2b2340'; g.strokeText(letter, 0, 30);
    g.fillStyle = ['#e8362c', '#f5a11c', '#3cae5a', '#2fa3d8', '#e84a9a', '#f5d11c', '#8a4aa8'][i]; g.fillText(letter, 0, 30);
    g.restore();
  });
  return picture(c);
}

/** The rides on Templ: villagers ride them all day, and the player can too. */
export class Rides {
  public readonly group = new THREE.Group();
  public readonly list: Ride[];
  /** The ride the player sits in; their place is always the first one. */
  public on: Ride | null = null;
  /** Bumps in the dodgems since getting in. */
  public bumps = 0;
  private readonly solid = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private readonly glow = new THREE.MeshBasicMaterial({ color: 0xffffff });
  private time = 0;
  private manned = false;
  private lift = 0.5;
  private readonly swing = { out: 0, v: 0 };
  private pushed = 0;

  constructor(private readonly sound: { thud: (force: number) => void; note: (n: number, distance: number) => void; clack: (distance: number) => void; scream: () => void }) {
    this.list = RIDES.map((plan) => {
      const group = new THREE.Group(), places: Place[] = [];
      group.position.set(plan.x, 0, plan.z);
      this.group.add(group);
      const build = { chains: () => this.chains(group, places), calypso: () => this.calypso(group, places), swans: () => this.swans(group, places), cars: () => this.cars(group, places), coaster: () => this.coaster(group, places) }[plan.id];
      return { plan, group, places, speed: 0, left: 20 + Math.random() * 20, resting: 0, move: build() };
    });
  }

  private mesh(geo: THREE.BufferGeometry, to: THREE.Object3D, shadow = true): THREE.Mesh {
    const m = new THREE.Mesh(geo, this.solid);
    m.castShadow = shadow;
    m.receiveShadow = true;
    to.add(m);
    return m;
  }

  private lights(geo: THREE.BufferGeometry, to: THREE.Object3D): void {
    to.add(new THREE.Mesh(geo, this.glow));
  }

  private seat(to: THREE.Object3D, places: Place[], x = 0, y = 0, z = 0): THREE.Object3D {
    const at = new THREE.Object3D();
    at.position.set(x, y, z);
    to.add(at);
    places.push({ at, body: null });
    return at;
  }

  private chains(group: THREE.Group, places: Place[]): Ride['move'] {
    const { arm: R, long: L, n, top } = SWING;
    this.mesh(mast(top), group);
    const rotor = new THREE.Group();
    rotor.position.y = top;
    group.add(rotor);
    this.mesh(crown(R), rotor);
    this.lights(bulbs(R + 0.47, -0.14, 32), rotor);
    const kinds = [0xd6402f, 0x2f6fc0, 0xe9b32a, 0x3c9a55].map((c) => chainSeat(L, c)), seats: THREE.Group[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, g = new THREE.Group();
      g.position.set(Math.cos(a) * R, -0.42, Math.sin(a) * R);
      g.rotation.y = -a;
      this.mesh(kinds[i % 4], g);
      this.seat(g, places, 0, -L - 0.45, 0.02);
      rotor.add(g);
      seats.push(g);
    }
    let turn = 0;
    return (dt, speed, me) => {
      const w = speed * SWING.w;
      turn += w * dt;
      rotor.rotation.y = -turn;
      const lean = tilt(w);
      // Pushing off the neighbour, as the children of the village did it: the own seat swings out and comes back
      this.pushed = Math.max(0, this.pushed - dt);
      if (me?.space && this.pushed <= 0 && speed > 0.5) {
        this.swing.v += 1.15;
        this.pushed = 1.6;
        this.sound.thud(0.35);
      }
      this.swing.v += (-2.6 * this.swing.out - 0.42 * this.swing.v) * dt;
      this.swing.out += this.swing.v * dt;
      if (!me) this.swing.out = this.swing.v = 0;
      seats.forEach((g, i) => (g.rotation.z = lean * (1 + Math.sin(this.time * 1.7 + i * 2.1) * 0.05) + (i === 0 ? this.swing.out * speed : i === 1 || i === n - 1 ? -this.swing.out * 0.3 * speed : 0)));
    };
  }

  /** Leaning cone with a car behind the other along its rim, rising and falling as they fly round: the ride in the pictures of the user, see `CALYPSO`. */
  private calypso(group: THREE.Group, places: Place[]): Ride['move'] {
    const { r, seat, cars, lean, mid, deck, to, half, booth } = CALYPSO, gate = RIDES.find((q) => q.id === 'calypso')!;
    const all = new THREE.Group(), base = new THREE.Group(), rotor = new THREE.Group(), kinds = Array.from({ length: 6 }, (_, i) => calypsoCar(i)), swings: THREE.Group[] = [];
    // The low side is where one gets on
    all.rotation.y = Math.atan2(gate.gate.x - gate.x, gate.gate.z - gate.z);
    group.add(all);
    base.rotation.x = lean;
    base.position.y = mid;
    all.add(base);
    base.add(rotor);
    this.mesh(calypsoStand(), all);
    const gap = Math.asin(half / to), band = calypsoBand(), letters = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.86), new THREE.MeshLambertMaterial({ map: calypsoLetters(), alphaTest: 0.5, side: THREE.DoubleSide }));
    band.wrapS = THREE.RepeatWrapping;
    band.repeat.x = 6;
    this.mesh(new THREE.CylinderGeometry(to, to, deck - 0.06, 60, 1, true, gap, Math.PI * 2 - gap * 2).translate(0, deck / 2 + 0.03, 0), all).material = new THREE.MeshLambertMaterial({ map: band });
    letters.position.set(booth.x, 2.82, booth.z + booth.d / 2);
    all.add(letters);
    this.lights(mergeGeometries(Array.from({ length: 9 }, (_, i) => new THREE.IcosahedronGeometry(0.05, 0).translate(booth.x - booth.w / 2 + (i * booth.w) / 8, 2.2, booth.z + booth.d / 2 + 0.17))), all);
    this.mesh(calypsoCone(), rotor);
    this.lights(bulbs(r + 0.03, 0.07, 42, 0.05), rotor);
    for (let i = 0; i < cars; i++) {
      const a = (i / cars) * Math.PI * 2, g = new THREE.Group(), swing = new THREE.Group();
      g.position.set(Math.cos(a) * seat, 0.12, Math.sin(a) * seat);
      g.rotation.y = -a;
      this.mesh(kinds[i % 6], swing);
      g.add(swing);
      rotor.add(g);
      swings.push(swing);
      this.seat(swing, places, 0.27, 0.08, -0.12);
      if (i % 2 === 0) this.seat(swing, places, -0.27, 0.08, -0.12);
    }
    // The young man who rides the middle of the cone standing, as in the picture
    this.surfer.at.position.set(0.12, 1.13, 0);
    rotor.add(this.surfer.at);
    let turn = 0;
    return (dt, speed) => {
      turn += speed * dt;
      rotor.rotation.y = -turn * 1.12;
      swings.forEach((g, i) => (g.rotation.z = speed * (0.05 + 0.05 * Math.sin(turn * 2.4 + i * 1.8))));
      const { at, body } = this.surfer;
      at.rotation.y = Math.sin(turn * 0.6) * 0.8;
      body?.walk(0, 0, dt);
      body?.spread(this.time, 0.1 + 0.25 * speed, speed);
    };
  }

  private readonly surfer: { at: THREE.Object3D; body: Humanoid | null } = { at: new THREE.Object3D(), body: null };

  private swans(group: THREE.Group, places: Place[]): Ride['move'] {
    this.mesh(swanHub(), group);
    this.lights(bulbs(2.02, 2.86, 20), group);
    const rotor = new THREE.Group(), bird = swan(), arm = swanArm(3.45), n = 8, flock: { arm: THREE.Mesh; at: THREE.Group }[] = [];
    rotor.position.y = 0.55;
    group.add(rotor);
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group(), at = new THREE.Group();
      g.rotation.y = (-i / n) * Math.PI * 2;
      flock.push({ arm: this.mesh(arm, g), at });
      this.mesh(bird, at);
      this.seat(at, places, 0, 0.08, -0.14);
      g.add(at);
      rotor.add(g);
    }
    let turn = 0;
    return (dt, speed, me) => {
      turn += speed * 0.62 * dt;
      rotor.rotation.y = -turn;
      if (me) this.lift = THREE.MathUtils.clamp(this.lift + me.z * dt * 0.7, 0, 1);
      flock.forEach((s, i) => {
        const up = (i === 0 && this.on?.plan.id === 'swans' ? this.lift : 0.5 + Math.sin(this.time * 0.7 + i * 1.9) * 0.42) * Math.min(1, speed * 1.6) * 0.46;
        s.arm.rotation.z += (up - s.arm.rotation.z) * Math.min(1, dt * 3);
        const u = s.arm.rotation.z;
        s.at.position.set(Math.cos(u) * 3.45, Math.sin(u) * 3.45 - 0.36, 0);
        s.at.rotation.x = -Math.sin(this.time * 1.3 + i) * 0.04 * speed;
      });
    };
  }

  /** Dodgems: see `Bumpers` for how they move. */
  public readonly track = new Bumpers(8, TRACK.w / 2, TRACK.l / 2);

  private cars(group: THREE.Group, places: Place[]): Ride['move'] {
    group.rotation.y = TRACK.yaw;
    group.position.y = TRACK.floor;
    const cars = this.track.cars.map((_, i) => {
      const g = new THREE.Group();
      this.mesh(dodgem(COLOURS[i], 3.06), g);
      this.seat(g, places, 0, 0.02, -0.12);
      group.add(g);
      return g;
    });
    return (dt, speed, me) => {
      const hit = this.track.update(dt, speed, me ? { throttle: me.z, steer: me.x } : null);
      if (me && hit > 0.6) {
        this.bumps++;
        this.sound.thud(Math.min(1, hit / 3));
        navigator.vibrate?.(20);
      }
      this.track.cars.forEach((c, i) => {
        cars[i].position.set(c.x, 0, c.z);
        cars[i].rotation.set(Math.sin(this.time * 31 + i) * 0.004 * Math.abs(c.v), c.yaw, c.jolt * Math.sin(this.time * 38) * 0.05);
      });
    };
  }

  /** The train of the roller coaster: see `CoasterRules`. */
  public readonly train = new Train();
  private clacked = 0;

  private coaster(group: THREE.Group, places: Place[]): Ride['move'] {
    group.rotation.y = COASTER.yaw;
    const cars = Array.from({ length: TRAIN.cars }, (_, i) => {
      const g = new THREE.Group();
      this.mesh(coasterCar(i ? COLOURS[(i * 2 + 1) % COLOURS.length] : 0x3c9a55, i === 0), g);
      for (const side of [0.25, -0.25]) this.seat(g, places, side, 0.06, -0.12);
      group.add(g);
      return g;
    });
    const at = rail(0), right = new THREE.Vector3(), m = new THREE.Matrix4();
    return (dt, speed, me) => {
      const before = this.train.climbing, over = this.train.update(dt, speed > 0.12);
      cars.forEach((g, i) => {
        rail(this.train.s - i * TRAIN.gap, at);
        g.position.set(at.x, at.y + 0.04, at.z);
        g.quaternion.setFromRotationMatrix(m.makeBasis(right.crossVectors(at.up, at.ahead), at.up, at.ahead));
      });
      if (this.away > 70) return over;
      this.clacked += this.train.climbing ? this.train.v * dt : 0;
      if (this.clacked > 0.55) {
        this.clacked = 0;
        this.sound.clack(me ? 4 : this.away);
      }
      if (before && !this.train.climbing && !this.train.home && (me || this.away < 40)) this.sound.scream();
      return over;
    };
  }

  private away = 999;

  /** The cash box somebody stands at. */
  public near(x: number, z: number): Ride | null {
    return this.list.find((r) => Math.hypot(r.plan.gate.x - x, r.plan.gate.z - z) < 2.6) ?? null;
  }

  /** Seconds of one ride. The train of the coaster ends its own when it is back at the platform. */
  private lasts(r: Ride): number {
    return r.plan.id === 'coaster' ? 120 : RIDE;
  }

  public board(r: Ride): void {
    this.on = r;
    this.bumps = 0;
    this.lift = 0.5;
    // It stops for whoever wants to get on, and begins anew
    Object.assign(r, { speed: 0, left: this.lasts(r), resting: 0 });
    if (r.plan.id === 'coaster') this.train.reset();
  }

  /** Where the player stands after getting off. */
  public leave(): { x: number; z: number; yaw: number } {
    const { x, z, gate } = this.on!.plan;
    this.on = null;
    const dx = gate.x - x, dz = gate.z - z, d = Math.hypot(dx, dz);
    return { x: gate.x + (dx / d) * 0.4, z: gate.z + (dz / d) * 0.4, yaw: Math.atan2(dx, dz) };
  }

  /** The seat of the player. */
  public get mount(): THREE.Object3D | null {
    return this.on?.places[0].at ?? null;
  }

  /** People on every second or third place, as long as the player can see them. */
  private man(on: boolean): void {
    if (this.manned === on) return;
    this.manned = on;
    const { surfer } = this;
    if (on) {
      surfer.body = new Humanoid({ ...villagerLook(214), build: 'm', height: 1.78, girth: 0.92, hairStyle: 'short', top: 0xd9a582, skin: 0xd9a582, sleeves: 'short', bottoms: 0xe6e81c, lower: 'shorts', beard: false });
      surfer.at.add(surfer.body.root);
    } else if (surfer.body) {
      surfer.at.remove(surfer.body.root);
      surfer.body.dispose();
      surfer.body = null;
    }
    let n = 0;
    for (const r of this.list) r.places.forEach((p, i) => {
      const taken = i > 0 && (r.plan.id === 'cars' ? i !== 5 : r.plan.id === 'coaster' ? i % 4 !== 3 : (i * 7) % 5 < 2);
      if (!taken) return;
      n++;
      if (on) {
        const look = villagerLook(200 + n), child = r.plan.id === 'swans' || n % 3 === 0;
        p.body = new Humanoid({ ...look, ...(child ? { height: 1.22 + (n % 4) * 0.06, hairStyle: look.build === 'f' ? 'long' : 'short', beard: false, hair: 0x6b4a2c } : {}), lap: true });
        p.at.add(p.body.root);
      } else if (p.body) {
        p.at.remove(p.body.root);
        p.body.dispose();
        p.body = null;
      }
    });
  }

  /** `true` when the ride of the player has just come to its end. */
  public update(dt: number, me: { x: number; z: number }, hour: number, evening: number, steering: Steering): boolean {
    this.time += dt;
    const away = Math.hypot(me.x + 28, me.z + 178), open = fairOpen(hour);
    this.away = Math.hypot(me.x - COASTER.x, me.z - COASTER.z);
    this.group.visible = away < Math.min(420, settings.view);
    if (!this.group.visible && !this.on) return false;
    this.man(open && away < 95);
    const blink = 0.78 + 0.22 * Math.sin(this.time * 5);
    this.glow.color.setRGB(0.8 + evening * 1.5 * blink, 0.74 + evening * 0.9 * blink, 0.55 + evening * 0.3 * blink);
    // Strings of lamps under the roofs, not a light of their own: the paint glows a little
    this.solid.emissive.setRGB(0.16, 0.12, 0.08).multiplyScalar(open ? evening : 0);
    let over = false;
    for (const r of this.list) {
      const mine = r === this.on;
      if (r.resting > 0) r.resting -= dt;
      else if (open || mine) {
        r.left -= dt;
        if (r.left <= 0 && r.speed < 0.03) {
          Object.assign(r, { speed: 0, left: this.lasts(r), resting: REST });
          over ||= mine;
        }
      }
      const run = r.resting <= 0 && r.left > 4 && (open || mine);
      r.speed = Math.max(0, Math.min(1, r.speed + (run ? dt / 5 : -dt / 4)));
      if (r.move(dt, r.speed, mine ? steering : null) === true) Object.assign(r, { left: 0, speed: 0 });
      r.places.forEach((p, i) => p.body?.sit(this.time + i, 0.47, r.speed > 0.6 && (i + Math.floor(this.time / 3)) % 4 === 0 ? 1 : 0.1, Math.sin(this.time * 0.5 + i) * 0.4));
    }
    if (open) this.play(dt, away);
    return over;
  }

  private beat = 0;
  private tick = 0;

  /** The fairground organ: a simple waltz of our own. */
  private play(dt: number, away: number): void {
    if (away > 62) return;
    this.beat += dt;
    if (this.beat < 0.19) return;
    this.beat = 0;
    const note = WALTZ[this.tick++ % WALTZ.length];
    if (note) this.sound.note(note, away);
  }

  public panel(): PanelState | null {
    const r = this.on;
    if (!r) return null;
    const touch = touchOn();
    const how = {
      chains: touch ? tr('Skok = odraziť sa od suseda', 'Jump = push off your neighbour') : tr('[Space] odraziť sa od suseda', '[Space] push off your neighbour'),
      calypso: tr('Drž sa a nepozeraj na zem', 'Hold on and do not look at the ground'),
      swans: touch ? tr('Páčka hore / dolu = výška labute', 'Stick up / down = height of the swan') : tr('[W] vyššie, [S] nižšie', '[W] higher, [S] lower'),
      cars: touch ? tr('Páčka = plyn a volant', 'Stick = throttle and wheel') : tr('[W A S D] plyn a volant', '[W A S D] throttle and wheel'),
      coaster: tr('Drž sa! Ruky hore len na vlastné nebezpečenstvo', 'Hold on! Hands up at your own risk'),
    }[r.plan.id satisfies RideId];
    return { title: `${tr(r.plan.sk, r.plan.en)}`, line: r.plan.id === 'coaster' ? `${Math.round(this.train.v * 3.6)} km/h · ${tr('kolo', 'lap')} ${Math.max(1, this.train.lap)}/${TRAIN.laps}` : r.plan.id === 'cars' ? `${tr('Nárazy', 'Bumps')}: ${this.bumps} · ${Math.max(0, Math.ceil(r.left))} s` : `${Math.max(0, Math.ceil(r.left))} s`, note: `${how} · ${touch ? '{exit}' : '[F]'} ${tr('vystúpiť', 'get off')}` };
  }

  /** For the picture: how fast the player's seat really moves. */
  public worldOf(out = EMPTY): THREE.Vector3 {
    return this.mount?.getWorldPosition(out) ?? out;
  }
}

/** Semitones above C4; 0 is a rest. Three to the bar. */
const WALTZ = [12, 0, 16, 0, 19, 0, 24, 0, 19, 0, 16, 0, 14, 0, 17, 0, 19, 0, 23, 0, 19, 0, 17, 0, 12, 0, 16, 0, 19, 0, 24, 23, 21, 0, 19, 0, 17, 0, 14, 0, 11, 0, 12, 0, 0, 0, 0, 0];
