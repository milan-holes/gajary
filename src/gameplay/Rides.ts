import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tr } from '../i18n';
import { settings, touchOn } from '../settings';
import { Humanoid, villagerLook } from '../entities/Humanoid';
import { bulbs, calypsoCross, calypsoPlate, calypsoStand, CALYPSO_WALL, chainSeat, coasterCar, crown, dodgem, mast, swan, swanArm, swanHub } from '../entities/RideModels';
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

/** Painted wall of the Calypso: sea, sun, palms and the name, as such rides have it. Invented, not a copy of one. */
function seaside(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1536;
  c.height = 336;
  const g = c.getContext('2d')!, sky = g.createLinearGradient(0, 0, 0, 336);
  sky.addColorStop(0, '#2a3f9a'); sky.addColorStop(0.45, '#e2577a'); sky.addColorStop(0.68, '#f8b64a');
  g.fillStyle = sky;
  g.fillRect(0, 0, 1536, 336);
  g.fillStyle = '#fff0a8';
  g.beginPath(); g.arc(768, 222, 120, Math.PI, 0); g.fill();
  for (let k = 0; k < 5; k++) {
    g.fillStyle = ['#1c7fa8', '#2394b8', '#1a6f9a', '#2ba5bf', '#175f88'][k];
    g.beginPath(); g.moveTo(0, 336);
    for (let x = 0; x <= 1536; x += 16) g.lineTo(x, 224 + k * 22 + Math.sin(x / 34 + k * 2) * 7);
    g.lineTo(1536, 336); g.fill();
  }
  for (const x of [90, 250, 1290, 1450]) {
    g.strokeStyle = '#3a2418'; g.lineWidth = 13; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, 336); g.quadraticCurveTo(x + 6, 200, x + 26, 96); g.stroke();
    g.strokeStyle = '#1f6a3a'; g.lineWidth = 11;
    for (let k = 0; k < 7; k++) { const a = Math.PI * (k / 6); g.beginPath(); g.moveTo(x + 26, 96); g.quadraticCurveTo(x + 26 + Math.cos(a) * 50, 60 - Math.sin(a) * 30, x + 26 + Math.cos(a) * 92, 110 - Math.sin(a) * 52); g.stroke(); }
  }
  g.font = 'italic 900 190px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 26; g.strokeStyle = '#8a1430'; g.strokeText('CALYPSO', 768, 160);
  g.lineWidth = 10; g.strokeStyle = '#ffffff'; g.strokeText('CALYPSO', 768, 160);
  g.fillStyle = '#ffd23a'; g.fillText('CALYPSO', 768, 160);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  // The wall is seen from its hollow side, where the picture would be the wrong way round
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = -1;
  return t;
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

  /**
   * Leaning plate with four crosses of four tubs. The plate turns one way and the crosses the other, so a tub flies out over the low side and swings back
   * (Coasterpedia: two axes, opposite directions, raised at an angle, two to a car).
   */
  private calypso(group: THREE.Group, places: Place[]): Ride['move'] {
    const R = 5.15, lean = 0.15, mid = 0.95, gate = RIDES.find((r) => r.id === 'calypso')!;
    const all = new THREE.Group(), base = new THREE.Group(), rotor = new THREE.Group(), crosses: THREE.Group[] = [];
    // The low side is where one gets on
    all.rotation.y = Math.atan2(gate.gate.x - gate.x, gate.gate.z - gate.z);
    group.add(all);
    base.rotation.x = lean;
    base.position.y = mid;
    all.add(base);
    base.add(rotor);
    this.mesh(calypsoStand(R, lean, mid), all);
    this.mesh(this.backdrop(R + 0.42), all, false).material = new THREE.MeshLambertMaterial({ map: seaside(), side: THREE.DoubleSide });
    this.lights(mergeGeometries(CALYPSO_WALL.posts.flatMap((a, i) => (i === CALYPSO_WALL.posts.length - 1 ? [] : [0, 0.25, 0.5, 0.75].map((t) => {
      const b = a + (CALYPSO_WALL.posts[i + 1] - a) * t;
      return new THREE.IcosahedronGeometry(0.06, 0).translate(Math.cos(b) * (R + 0.36), CALYPSO_WALL.top + 0.04, -Math.sin(b) * (R + 0.36));
    })))), all);
    this.mesh(calypsoPlate(R), rotor);
    this.lights(bulbs(R + 0.02, 0.24, 44), rotor);
    this.lights(bulbs(1.27, 2.46, 16), rotor);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2, g = new THREE.Group();
      g.position.set(Math.cos(a) * 3.0, 0, Math.sin(a) * 3.0);
      this.mesh(calypsoCross(1.42, [0xd6402f, 0xe9b32a, 0x2aa3a8, 0x8a4aa8][i]), g);
      rotor.add(g);
      crosses.push(g);
      for (let k = 0; k < 4; k++) {
        const q = new THREE.Group();
        q.rotation.y = (-k * Math.PI) / 2;
        g.add(q);
        this.seat(q, places, 1.42 - 0.27, 0.42, -0.08);
        if (k === 0) this.seat(q, places, 1.42 + 0.27, 0.42, -0.08);
      }
    }
    let turn = 0;
    return (dt, speed) => {
      turn += speed * dt;
      rotor.rotation.y = turn * 0.85;
      // Against the plate, so that the tubs fly the way they look
      for (const c of crosses) c.rotation.y = -turn * 2.7;
    };
  }

  /** Curved wall along the posts of the Calypso. */
  private backdrop(r: number): THREE.BufferGeometry {
    const { posts, foot, top } = CALYPSO_WALL, first = posts[0], span = posts[posts.length - 1] - first;
    // Cylinders count their angle from +Z towards +X; seen from the front the picture must run from left to right
    return new THREE.CylinderGeometry(r, r, top - foot, 28, 1, true, Math.PI / 2 + first, span).translate(0, (foot + top) / 2, 0);
  }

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
    return { title: `🎡 ${tr(r.plan.sk, r.plan.en)}`, line: r.plan.id === 'coaster' ? `${Math.round(this.train.v * 3.6)} km/h · ${tr('kolo', 'lap')} ${Math.max(1, this.train.lap)}/${TRAIN.laps}` : r.plan.id === 'cars' ? `${tr('Nárazy', 'Bumps')}: ${this.bumps} · ${Math.max(0, Math.ceil(r.left))} s` : `${Math.max(0, Math.ceil(r.left))} s`, note: `${how} · ${touch ? '🚪' : '[F]'} ${tr('vystúpiť', 'get off')}` };
  }

  /** For the picture: how fast the player's seat really moves. */
  public worldOf(out = EMPTY): THREE.Vector3 {
    return this.mount?.getWorldPosition(out) ?? out;
  }
}

/** Semitones above C4; 0 is a rest. Three to the bar. */
const WALTZ = [12, 0, 16, 0, 19, 0, 24, 0, 19, 0, 16, 0, 14, 0, 17, 0, 19, 0, 23, 0, 19, 0, 17, 0, 12, 0, 16, 0, 19, 0, 24, 23, 21, 0, 19, 0, 17, 0, 14, 0, 11, 0, 12, 0, 0, 0, 0, 0];
