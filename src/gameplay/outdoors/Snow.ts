import * as THREE from 'three';
import type { Humanoid } from '../../entities/Humanoid';
import type { Guest, Pedestrian, PlayerAndPeds, Speech } from '../../entities/PlayerAndPeds';
import { blob, join, paint, stick } from '../../entities/Shapes';
import { tr } from '../../i18n';
import { setSettings, settings, touchOn } from '../../settings';
import type { Hint } from '../../ui/Icons';
import type { GajaryWorld } from '../../world/GajaryWorld';
import { deed } from '../Standing';
import { ENOUGH, HANDFUL, STAGES, aimAt, fly, lob, readMen, writeMen, type Ball, type Snowman } from './SnowRules';

export interface SnowHost {
  /** 0 … 1 how white the ground is. */
  readonly cover: number;
  addWanted(stars: number): void;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'scrape' | 'throw' | 'splat' | 'done' | 'giggle'): void;
  /** Bodywork at this place. */
  car(x: number, z: number): boolean;
  track(event: string, data?: Record<string, string | number>): void;
}

type Person = Pedestrian | Guest;
interface Flying extends Ball { mesh: THREE.Mesh; mine: boolean; left: number }
interface Crumb { mesh: THREE.Mesh; vx: number; vy: number; vz: number; left: number }

const WHITE = new THREE.MeshLambertMaterial({ color: 0xf6f9fc }), PIECES = new THREE.MeshLambertMaterial({ vertexColors: true });
const BALL = new THREE.IcosahedronGeometry(0.055, 1), CRUMB = new THREE.IcosahedronGeometry(0.028, 0);
/** Metres from the player to where the snowman grows, and from which one goes on building it. */
const AHEAD = 1.15, REACH = 2;

const one = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const SAYS = {
  kid: () => one([tr('Hihi! Teraz ty!', 'Hee-hee! Now you!'), tr('To máš späť!', 'You get that back!'), tr('Ešte, ešte!', 'More, more!')]),
  grown: () => one([tr('Au! Za golier!', 'Ouch! Down my collar!'), tr('Koľko máš rokov, prosím ťa?', 'How old are you, for heaven\'s sake?'), tr('Počkaj, ja ti ukážem!', 'Just wait, I will show you!'), tr('Čapicu som mala novú!', 'That was a new hat!'), tr('Za našich čias sme do nich dávali kameň.', 'In our day we put a stone in them.'), tr('No počkaj, zajac!', 'Just you wait, hare!')]),
  fed: () => one([tr('Tak a dosť!', 'That does it!'), tr('Teraz ťa vyváľam v snehu!', 'Now I will roll you in the snow!')]),
  officer: () => one([tr('Útok na verejného činiteľa!', 'Attack on a public officer!'), tr('Ešte raz a píšem pokutu.', 'Once more and I write you a fine.')]),
  window: () => one([tr('Kto mi to hádže do okna?!', 'Who is throwing things at my window?!'), tr('Volám tvojej mame!', 'I am calling your mother!')]),
};

/** One of the invented snowmen as far as it is built. Origin on the ground, looks along +Z. */
export function snowman(stage: number, n: number): THREE.Group {
  const g = new THREE.Group(), balls: THREE.BufferGeometry[] = [], bits: THREE.BufferGeometry[] = [];
  const ball = (r: number, y: number) => balls.push(new THREE.SphereGeometry(r, 20, 14).scale(1, 0.93, 1).rotateY(n + y).translate(0, y, 0));
  ball(0.46, 0.36);
  if (stage > 1) ball(0.33, 0.97);
  if (stage > 2) ball(0.225, 1.45);
  if (stage > 3) {
    const coal = 0x17181a;
    bits.push(stick([0, 1.45, 0.2], [0, 1.43, 0.43], 0.028, 0.004, 0xe8761e, 8));
    for (const s of [-1, 1]) {
      bits.push(blob(0.022, 0.026, 0.014, [s * 0.08, 1.52, 0.2], coal), stick([s * 0.28, 1.05, 0], [s * 0.72, 1.32, 0.12], 0.016, 0.01, 0x5a4330, 5), stick([s * 0.6, 1.245, 0.09], [s * 0.68, 1.42, 0.02], 0.009, 0.005, 0x5a4330, 4), stick([s * 0.6, 1.245, 0.09], [s * 0.78, 1.24, 0.2], 0.009, 0.005, 0x5a4330, 4));
    }
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.24; bits.push(blob(0.013, 0.013, 0.01, [Math.sin(a) * 0.17, 1.37 - Math.cos(a) * 0.035 + 0.02, Math.cos(a) * 0.2], coal)); }
    for (let i = 0; i < 3; i++) bits.push(blob(0.026, 0.026, 0.016, [0, 0.82 + i * 0.13, 0.315 - Math.abs(i - 1) * 0.02], coal));
  }
  if (stage > 4) {
    // The pot nobody at home will miss, a scarf and a birch broom
    const pot = [0x2f5fa3, 0xb3262e, 0x3a6b45, 0xd8d4c8][n % 4], scarf = [0xc9302c, 0x1f4f99, 0xe0a52a][n % 3];
    bits.push(paint(new THREE.CylinderGeometry(0.17, 0.16, 0.2, 16).rotateZ(0.12).translate(0.01, 1.73, 0), pot), paint(new THREE.TorusGeometry(0.055, 0.012, 6, 12).rotateX(Math.PI / 2).translate(0.21, 1.74, 0), 0x222428));
    bits.push(paint(new THREE.TorusGeometry(0.215, 0.045, 8, 18).rotateX(Math.PI / 2).translate(0, 1.255, 0), scarf), paint(new THREE.BoxGeometry(0.1, 0.36, 0.03).rotateX(-0.12).translate(0.1, 1.08, 0.3), scarf));
    bits.push(stick([-0.72, 0, 0.2], [-0.7, 1.3, 0.13], 0.017, 0.017, 0x8a6a45, 6), stick([-0.7, 1.25, 0.13], [-0.69, 1.75, 0.1], 0.03, 0.13, 0x6b4c2c, 9));
  }
  const body = new THREE.Mesh(join(balls.map((b) => paint(b, 0xf6f9fc))), PIECES);
  body.castShadow = true;
  g.add(body);
  if (bits.length) g.add(new THREE.Mesh(join(bits), PIECES));
  return g;
}

/** What one does with snow that lies on the ground: throw it at people, and build snowmen out of it. */
export class Snow {
  public readonly group = new THREE.Group();
  public balls = 0;
  private readonly flying: Flying[] = [];
  private readonly crumbs: Crumb[] = [];
  private men: { m: Snowman; mesh: THREE.Object3D }[] = [];
  private readonly inHand = new THREE.Mesh(BALL, WHITE);
  private bearer: Humanoid | null = null;
  private readonly hits = new WeakMap<object, number>();
  private answers: { who: Person; in: number }[] = [];
  private said: { who: { x: number; z: number }; y: number; text: string; left: number }[] = [];
  private bare = 0;
  private wait = 0;

  constructor(private readonly world: GajaryWorld, private readonly peds: PlayerAndPeds, private readonly people: () => Iterable<Person>, private readonly host: SnowHost) {
    this.inHand.position.set(0, -0.31, 0.02);
    for (const m of readMen(settings.snowmen)) this.put(m);
  }

  private put(m: Snowman): void {
    const mesh = snowman(m.stage, m.n);
    mesh.position.set(m.x, this.world.floorHeight(m.x, m.z), m.z);
    mesh.rotation.y = m.yaw;
    this.group.add(mesh);
    this.men.push({ m, mesh });
  }

  private save(): void {
    setSettings({ snowmen: writeMen(this.men.map((s) => s.m)) });
  }

  private get lies(): boolean {
    const { x, z } = this.peds.state;
    return this.host.cover > ENOUGH && this.peds.depth < 0.1 && !this.peds.skates && this.world.roomAt(x, z) === null;
  }

  /** A snowman at the player's hands that is not finished yet. */
  private unfinished(x: number, z: number): { m: Snowman; mesh: THREE.Object3D } | null {
    return this.men.find((s) => s.m.stage < STAGES && Math.hypot(s.m.x - x, s.m.z - z) < REACH) ?? null;
  }

  public prompt(x: number, z: number): Hint | null {
    if (!this.lies) return null;
    const open = this.unfinished(x, z);
    if (open) return { use: 'snowman', text: [tr('Pridať trup', 'Add the middle'), tr('Pridať hlavu', 'Add the head'), tr('Mrkva, uhlie a ruky z konárov', 'Carrot, coal and arms of twigs'), tr('Hrniec na hlavu a metlu do ruky', 'A pot on the head and a broom')][open.m.stage - 1] };
    if (this.balls) return { use: 'snowman', text: tr('Postaviť snehuliaka', 'Build a snowman') };
    return { use: 'snow', text: tr('Narobiť snehové gule', 'Make snowballs') };
  }

  public use(x: number, z: number): boolean {
    if (!this.prompt(x, z) || this.wait > 0) return this.wait > 0;
    const { host, peds } = this, open = this.unfinished(x, z);
    this.wait = 1.1;
    peds.act = { left: 1.1, pose: (body, time) => body.dig(time * 2) };
    host.sound('scrape');
    if (open) {
      open.m.stage++;
      open.mesh.removeFromParent();
      this.men.splice(this.men.indexOf(open), 1);
      this.put(open.m);
      if (open.m.stage === STAGES) {
        deed('custom');
        host.sound('done');
        host.track('snowman');
        host.banner(tr('SNEHULIAK STOJÍ!', 'THE SNOWMAN STANDS!'), one([tr('Mama ešte nevie, kde má hrniec.', 'Mum does not know yet where her pot is.'), tr('Stojí rovnejšie než pol krčmy.', 'He stands straighter than half the pub.'), tr('Vydrží, kým sa neoteplí.', 'He will last until it gets warm.')]), 3000);
      }
      return this.save(), true;
    }
    if (this.balls) {
      const { yaw } = peds.state, at = { x: x + Math.sin(yaw) * AHEAD, z: z + Math.cos(yaw) * AHEAD };
      if (this.world.resolveCircleCollision(at.x, at.z, 0.45).hit || this.host.car(at.x, at.z)) {
        host.banner(tr('TU NIE JE MIESTO', 'NO ROOM HERE'), tr('Snehuliak potrebuje meter pre seba.', 'A snowman needs a metre to himself.'), 1600);
        return true;
      }
      this.put({ ...at, yaw: yaw + Math.PI, stage: 1, n: Math.floor(Math.random() * 60) });
      if (this.men.length > 8) this.men.shift()!.mesh.removeFromParent();
      return this.save(), true;
    }
    this.balls = HANDFUL;
    host.track('snowballs');
    host.banner(tr('GULE SÚ HOTOVÉ', 'SNOWBALLS READY'), touchOn() ? tr('Päsť = hodiť. Alebo z nich postav snehuliaka.', 'Fist = throw. Or build a snowman from them.') : tr('[Q] alebo myš = hodiť. [F] = postaviť snehuliaka.', '[Q] or the mouse = throw. [F] = build a snowman.'), 2600);
    return true;
  }

  public get swinging(): Hint | null {
    return this.balls ? { use: 'snow', text: tr('Hodiť guľu', 'Throw a snowball') } : null;
  }

  /** Q, the mouse or the fist: throw one. */
  public swing(yaw: number): boolean {
    if (!this.balls) return false;
    if (this.wait > 0) return true;
    const { peds, host } = this, s = peds.state, target = aimAt(s, yaw, this.people()), from = { x: s.x + Math.cos(yaw) * -0.25 + Math.sin(yaw) * 0.45, y: s.y + 1.72, z: s.z + Math.sin(yaw) * 0.25 + Math.cos(yaw) * 0.45 };
    const at = target ? { x: target.x, y: this.height(target) * 0.78 + this.world.floorHeight(target.x, target.z), z: target.z } : { x: s.x + Math.sin(yaw) * 16, y: s.y + 0.9, z: s.z + Math.cos(yaw) * 16 };
    this.wait = 0.5;
    this.balls--;
    s.yaw = target ? Math.atan2(target.x - s.x, target.z - s.z) : yaw;
    let t = 0, last: number | null = null;
    peds.act = { left: 0.45, walking: true, pose: (body, time) => { t += last === null ? 0 : time - last; last = time; body.pitch(0.4 + t * 1.35); } };
    this.launch(lob(from, at), true);
    host.sound('throw');
    return true;
  }

  private height(p: Person): number {
    return 1.75 * p.body.root.scale.y;
  }

  private launch(b: Ball, mine: boolean): void {
    const mesh = new THREE.Mesh(BALL, WHITE);
    this.group.add(mesh);
    this.flying.push({ ...b, mesh, mine, left: 4 });
  }

  /** Puts the ball away. True if there was one. */
  public drop(): boolean {
    const had = this.balls > 0;
    this.balls = 0;
    return had;
  }

  private burst(b: Ball): void {
    this.host.sound('splat');
    for (let i = 0; i < 9; i++) {
      const mesh = new THREE.Mesh(CRUMB, WHITE);
      mesh.position.set(b.x, b.y, b.z);
      mesh.scale.setScalar(0.5 + Math.random());
      this.group.add(mesh);
      this.crumbs.push({ mesh, vx: (Math.random() - 0.5) * 3 - b.vx * 0.06, vy: Math.random() * 2, vz: (Math.random() - 0.5) * 3 - b.vz * 0.06, left: 0.5 + Math.random() * 0.3 });
    }
  }

  private tell(who: { x: number; z: number }, y: number, text: string): void {
    this.said = [...this.said.filter((s) => s.who !== who), { who, y, text, left: 2.8 }];
  }

  /** Somebody has got it in the face. */
  private hit(p: Person): void {
    const n = (this.hits.get(p) ?? 0) + 1, villager = 'role' in p, high = this.height(p) + 0.35;
    this.hits.set(p, n);
    if (villager && p.role === 'officer') {
      this.tell(p, high, SAYS.officer());
      if (n > 1) this.host.addWanted(1);
      return;
    }
    if (villager && !p.child && n > 3 && p.brave && p.mood === 'calm') {
      this.tell(p, high, SAYS.fed());
      this.peds.alarm(p, true);
      return;
    }
    this.tell(p, high, p.child ? SAYS.kid() : SAYS.grown());
    if (p.child) this.host.sound('giggle');
    // Children always throw back, the rest if they are in the mood
    if (this.answers.length < 3 && (p.child || Math.random() < 0.55)) this.answers.push({ who: p, in: 0.9 + Math.random() * 0.9 });
  }

  /** True when the ball is gone. */
  private lands(b: Flying): boolean {
    const { world, peds } = this, floor = world.floorHeight(b.x, b.z);
    if (b.y <= floor + 0.04 || b.left <= 0) return true;
    if (b.mine) {
      for (const p of this.people()) if (Math.hypot(p.x - b.x, p.z - b.z) < 0.42 && b.y < floor + this.height(p) + 0.08) return this.hit(p), true;
    } else if (Math.hypot(peds.state.x - b.x, peds.state.z - b.z) < 0.4 && b.y > peds.state.y && b.y < peds.state.y + 1.9) return true;
    if (this.host.car(b.x, b.z) && b.y < floor + 1.5) return true;
    const house = world.index.buildingAt(b.x, b.z);
    if (!house || b.y > 7) return false;
    if (b.mine && Math.random() < 0.3) this.tell({ x: b.x, z: b.z }, 2.6, SAYS.window());
    return true;
  }

  public update(dt: number, free: boolean): void {
    const { host, peds } = this;
    this.wait = Math.max(0, this.wait - dt);
    if (this.balls && (!free || host.cover < ENOUGH * 0.6 || peds.depth > 0.3)) this.balls = 0;
    const hand = this.balls && this.wait <= 0 ? peds.figure : null;
    if (hand !== this.bearer) {
      this.bearer = hand;
      this.inHand.removeFromParent();
      if (hand) hand.attach('foreR', this.inHand);
    }
    for (const a of [...this.answers]) {
      if ((a.in -= dt) > 0) continue;
      this.answers.splice(this.answers.indexOf(a), 1);
      const { who } = a, s = peds.state, d = Math.hypot(who.x - s.x, who.z - s.z);
      if (!free || d > 22 || !who.body.root.visible || !this.lies || ('knockedDown' in who && who.knockedDown > 0)) continue;
      // Not everybody can throw
      const miss = 0.25 + d * 0.05, floor = this.world.floorHeight(who.x, who.z);
      this.launch(lob({ x: who.x, y: floor + this.height(who) * 0.95, z: who.z }, { x: s.x + (Math.random() - 0.5) * miss, y: s.y + 1.3, z: s.z + (Math.random() - 0.5) * miss }, 14), false);
      who.yaw = Math.atan2(s.x - who.x, s.z - who.z);
      host.sound('throw');
    }
    for (const b of [...this.flying]) {
      b.left -= dt;
      let gone = false;
      // Two steps: half a metre at once would go through somebody
      for (let k = 0; k < 2 && !gone; k++) {
        fly(b, dt / 2);
        gone = this.lands(b);
      }
      b.mesh.position.set(b.x, b.y, b.z);
      if (!gone) continue;
      this.burst(b);
      b.mesh.removeFromParent();
      this.flying.splice(this.flying.indexOf(b), 1);
    }
    for (const c of [...this.crumbs]) {
      c.vy -= 9.8 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      if ((c.left -= dt) > 0) continue;
      c.mesh.removeFromParent();
      this.crumbs.splice(this.crumbs.indexOf(c), 1);
    }
    for (const s of this.said) s.left -= dt;
    if (this.said.some((s) => s.left <= 0)) this.said = this.said.filter((s) => s.left > 0);
    this.melt(dt);
  }

  /** With the snow the snowmen go too, after a while: in the first moments of a game nothing lies yet. */
  private melt(dt: number): void {
    if (!this.men.length) return;
    this.bare = this.host.cover < 0.05 ? this.bare + dt : 0;
    const k = 1 - Math.min(1, Math.max(0, this.bare - 8) / 40);
    for (const { mesh } of this.men) mesh.scale.set(0.6 + k * 0.4, Math.max(0.05, k), 0.6 + k * 0.4);
    if (k > 0) return;
    for (const { mesh } of this.men) mesh.removeFromParent();
    this.men = [];
    this.save();
  }

  public speeches(): Speech[] {
    return this.said.map((s) => ({ x: s.who.x, y: this.world.floorHeight(s.who.x, s.who.z) + s.y, z: s.who.z, text: s.text }));
  }
}
