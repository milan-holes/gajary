import * as THREE from 'three';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { join, paint, stick } from '../../entities/Shapes';
import { heroName } from '../../entities/Characters';
import { tr } from '../../i18n';
import { touchOn } from '../../settings';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import { Kit } from '../../world/Kit';
import { lettering } from '../../world/Lettering';
import { CUP, DISCIPLINES, Hold, PRIZES, RAISE, STONES, Stones, better, placeOf, standings, type Discipline, type Results } from './StrongRules';
import type { Act, Actor, FeastHost } from './Scene';

/** On the lawn beside the first of the vintage cars; its front looks at the lane. That the competition is held here is a wish of the user, the spot is a guess. */
export const ARENA = { x: 54, z: -37.4, yaw: 1.35 };
/** From the middle of the arena, `a` metres to its left and `b` ahead, to a place in the village. */
export const inArena = (a: number, b: number): { x: number; z: number } => ({ x: ARENA.x + Math.cos(ARENA.yaw) * a + Math.sin(ARENA.yaw) * b, z: ARENA.z - Math.sin(ARENA.yaw) * a + Math.cos(ARENA.yaw) * b });
/** Middle of the pillars, and the five stands, along the front. */
const PILLARS = 3, STANDS = [-0.9, -2, -3.1, -4.2, -5.3], HIGH = [1.3, 1.2, 1.1, 1, 0.9], SIZE = [0.21, 0.23, 0.25, 0.27, 0.29];

export const NAMES: Record<Discipline, [string, string]> = { truck: ['Ťahanie kamióna', 'Pulling the lorry'], hercules: ['Herkulove stĺpy', 'Pillars of Hercules'], stones: ['Kamene na stojany', 'Stones onto the stands'] };

interface Ports {
  actor: (body: Humanoid, x: number, z: number, yaw: number, act: Act) => Actor;
  wall: (x1: number, z1: number, x2: number, z2: number, thick: number, top: number) => void;
  hold: (x: number, z: number, yaw: number, pose: (body: Humanoid, time: number) => void) => void;
  free: () => void;
  reward: (title: string, text: string, euros: number) => void;
  open: () => boolean;
}

/** Heavy lad in a singlet. */
export const strongLook = (i: number): Humanoid => new Humanoid({ ...villagerLook(620 + i * 2), build: 'm', height: 1.86 + i * 0.03, girth: 1.32, top: [0x1d1f24, 0xb3202c, 0x2f62ad][i % 3], sleeves: 'short', bottoms: 0x30343a, lower: 'shorts', hairStyle: i % 2 ? 'short' : 'bald', beard: true });

/** Pillars of Hercules, stones and the score of the whole competition; the lorry is pulled in Ficak.ts. */
export class Strongmen {
  public readonly group = new THREE.Group();
  public results: Results = {};
  private paid: Partial<Record<Discipline, number>> = {};
  private cup = false;
  private hold: Hold | null = null;
  private stones: Stones | null = null;
  private readonly pillars: THREE.Group[] = [];
  private readonly chains: THREE.Mesh[] = [];
  private readonly rocks: THREE.Mesh[] = [];
  private men: Actor[] = [];
  private time = 0;
  private near = false;
  private walking = 0;

  constructor(private readonly host: FeastHost, private readonly ports: Ports) {
    const kit = new Kit(), g = kit.at(ARENA.x, ARENA.z, ARENA.yaw), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    g.box(3.7, 0.12, 1.9, PILLARS, 0, 0, 0x4c5157).box(3.72, 0.05, 1.92, PILLARS, 0.02, 0, 0xf0b92c);
    STANDS.forEach((x, i) => g.box(0.52, HIGH[i], 0.52, x, 0, -0.55, i % 2 ? 0x2f62ad : 0xb3202c).box(0.6, 0.05, 0.6, x, HIGH[i], -0.55, 0xe9e2cf));
    for (const x of [-6.6, 5.6]) g.cyl(0.05, 0.05, 4.2, x, 0, -1.5, 0xb4bac0, 6);
    this.group.add(kit.build(1, true));
    const board = new THREE.Group(), k = new Kit().at(0, 0, 0);
    lettering(board, k, ['GAJARSKÝ SILÁK'], 7, 0.85, 0, 3.35, 0, '#f4f1e8', '#8f1d22');
    const b = inArena(-0.5, -1.5);
    board.position.set(b.x, 0, b.z);
    board.rotation.y = ARENA.yaw;
    this.group.add(board);
    for (const s of [-1, 1]) {
      const p = new THREE.Group(), at = inArena(PILLARS + s * 1.45, 0);
      const m = new THREE.Mesh(join([paint(new THREE.CylinderGeometry(0.17, 0.2, 2.9, 14).translate(0, 1.45, 0), 0xd8d2c2), paint(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 14).translate(0, 2.95, 0), 0xc9a13a), paint(new THREE.CylinderGeometry(0.25, 0.25, 0.14, 14).translate(0, 0.07, 0), 0xc9a13a)]), mat);
      m.castShadow = true;
      p.add(m);
      p.position.set(at.x, 0.12, at.z);
      p.rotation.order = 'YXZ';
      p.rotation.y = ARENA.yaw;
      this.group.add(p);
      this.pillars.push(p);
      const chain = new THREE.Mesh(join([stick([0, 0, 0], [0, 0, 1], 0.018, 0.018, 0x6d7379, 5)]), mat);
      this.chains.push(chain);
      this.group.add(chain);
    }
    SIZE.forEach((r) => {
      const m = new THREE.Mesh(paint(new THREE.IcosahedronGeometry(r, 2), 0x8d8a84), mat);
      m.castShadow = true;
      this.rocks.push(m);
      this.group.add(m);
    });
    const line = (a0: number, b0: number, a1: number, b1: number, thick: number, top: number) => { const [p, q] = [inArena(a0, b0), inArena(a1, b1)]; ports.wall(p.x, p.z, q.x, q.z, thick, top); };
    line(PILLARS - 1.55, 0, PILLARS - 1.45, 0, 0.4, 3);
    line(PILLARS + 1.45, 0, PILLARS + 1.55, 0, 0.4, 3);
    line(STANDS[4] - 0.2, -0.55, STANDS[0] + 0.2, -0.55, 0.5, 1.3);
    this.draw(null, 0, 0);
  }

  public people(): void {
    const at = (i: number, a: number, b: number, yaw: number, act: Act) => { const p = inArena(a, b); return this.ports.actor(strongLook(i), p.x, p.z, ARENA.yaw + yaw, act); };
    this.men = [at(1, PILLARS, 0, 0, 'stand'), at(2, STANDS[2], 0.5, Math.PI, 'stand')];
    this.men[0].pose = (b, t) => this.showing && !this.hold && b.spread(t, Math.sin(t * 1.1) * 0.25, 1);
    this.men[1].pose = (b, t) => this.showing && !this.stones && b.bear(this.demo, t);
    const v = (i: number, a: number, b: number, act: Act) => { const p = inArena(a, b); this.ports.actor(new Humanoid(villagerLook(650 + i)), p.x, p.z, ARENA.yaw + Math.PI - a * 0.06, act); };
    v(0, 4.6, 4.4, 'clap');
    v(1, 3.4, 4.9, 'cheer');
    v(2, -1.6, 4.7, 'clap');
    v(3, -3.2, 4.4, 'stand');
    v(4, -5, 4.8, 'cheer');
  }

  public gone(): void {
    this.men = [];
  }

  /** The others show what they can while the player only looks on. */
  private get showing(): boolean {
    return this.ports.open();
  }

  /** How high the strongman has the stone in his show: 0 on the ground, 1 before the chest. */
  private get demo(): number {
    const t = this.time % 6;
    return t < 1 ? 0 : t < 2.4 ? (t - 1) / 1.4 : t < 4.2 ? 1 : t < 5.2 ? 1 - (t - 4.2) : 0;
  }

  public get active(): boolean {
    return this.hold !== null || this.stones !== null;
  }

  private at(x: number, z: number): Discipline | null {
    if (!this.ports.open() || this.active) return null;
    const p = inArena(PILLARS, 0.6), q = inArena(STANDS[2], 0.6);
    return Math.hypot(p.x - x, p.z - z) < 2.6 ? 'hercules' : Math.hypot(q.x - x, q.z - z) < 3 ? 'stones' : null;
  }

  public prompt(x: number, z: number): Hint | null {
    const d = this.at(x, z);
    return d && { use: 'muscle', text: `${tr('Gajarský silák', 'Strongman of Gajary')} — ${tr(...NAMES[d]).toLowerCase()}` };
  }

  public use(x: number, z: number): boolean {
    if (this.active) {
      this.stop(true);
      return true;
    }
    const d = this.at(x, z), touch = touchOn();
    if (!d) return false;
    if (d === 'hercules') {
      this.hold = new Hold();
      const p = inArena(PILLARS, 0);
      this.ports.hold(p.x, p.z, ARENA.yaw, (b, t) => b.spread(t, this.hold?.lean ?? 0, 1));
      this.host.banner(tr(...NAMES.hercules).toUpperCase(), touch ? tr('Páčkou sa nakláňaj proti silnejšiemu stĺpu!', 'Lean against the stronger pillar with the stick!') : tr('[A] [D] nakláňaj sa proti silnejšiemu stĺpu!', '[A] [D] lean against the stronger pillar!'), 3200);
    } else {
      this.stones = new Stones();
      this.walking = STANDS[0];
      this.stand();
      this.host.banner(tr(...NAMES.stones).toUpperCase(), touch ? tr('Ťukni na skok, keď je ručička v zelenom!', 'Tap jump when the needle is in the green!') : tr('Stlač [Space], keď je ručička v zelenom!', 'Hit [Space] when the needle is in the green!'), 3200);
    }
    return true;
  }

  private stand(): void {
    const p = inArena(this.walking, 0.35);
    this.ports.hold(p.x, p.z, ARENA.yaw + Math.PI, (b, t) => {
      const u = this.stones?.busy;
      b.bear(!u ? 0 : u.up ? Math.min(1, u.t / (RAISE * 0.6)) : Math.max(0, Math.sin((u.t / 0.9) * Math.PI) * (u.t < 0.9 ? 0.35 : 0)), t);
    });
  }

  /** Space or the jump button. */
  public press(): void {
    const up = this.stones?.press();
    if (up == null) return;
    this.host.sound(up ? 'heave' : 'thud');
  }

  public get pressing(): Hint | null {
    return this.stones && { use: 'muscle', text: tr('Zdvihnúť', 'Lift') };
  }

  /** The player lets go or walks away. */
  public stop(gaveUp: boolean): void {
    const d: Discipline = this.hold ? 'hercules' : 'stones', time = this.hold?.time ?? this.stones?.time ?? 0;
    this.hold = this.stones = null;
    this.ports.free();
    // Whoever lets go of the pillars has held them until then
    this.finish(d, gaveUp && d === 'stones' ? null : time);
  }

  /** A result for the table: place, money for what is better than before, and the cup when all three are done. */
  public finish(d: Discipline, result: number | null): void {
    const { host } = this, before = this.results[d];
    if (before === undefined || better(d, result, before)) this.results[d] = result;
    if (result === null) return host.banner(tr('NEPOHOL SA…', 'IT WOULD NOT MOVE…'), tr('Skús to znova po porcii guláša', 'Try again after a plate of goulash'), 2600);
    const place = placeOf(d, result), owed = Math.max(0, PRIZES[place - 1] - (this.paid[d] ?? 0));
    this.paid[d] = (this.paid[d] ?? 0) + owed;
    const text = `${tr(...NAMES[d])}: ${result.toFixed(1)} s`, title = `${place}. ${tr('MIESTO', 'PLACE')}${place === 1 ? '' : ''}`;
    if (owed) this.ports.reward(title, text, owed);
    else {
      host.sound('chime');
      host.banner(title, text, 3200);
    }
    if (this.cup || DISCIPLINES.some((k) => this.results[k] == null)) return;
    const [first] = standings(this.results);
    if (first.rival) return;
    this.cup = true;
    this.ports.reward(tr('GAJARSKÝ SILÁK!', 'STRONGMAN OF GAJARY!'), `${heroName()} · ${first.points} ${tr('bodov', 'points')}`, CUP);
  }

  public update(dt: number, me: { x: number; z: number }): void {
    this.time += dt;
    this.near = Math.hypot(me.x - ARENA.x, me.z - ARENA.z) < 9;
    if (this.hold) {
      this.hold.update(dt, this.host.keys.x);
      if (this.hold.over) this.stop(false);
    }
    if (this.stones) {
      this.stones.update(dt);
      if (this.stones.over) this.stop(false);
      else if (this.walking !== STANDS[this.stones.done]) {
        this.walking = STANDS[this.stones.done];
        this.stand();
      }
    }
    // Whoever is not at it steps back and claps
    const [holder, lifter] = this.men;
    if (holder) Object.assign(holder, this.hold ? { ...inArena(PILLARS, 2.6), yaw: ARENA.yaw + Math.PI, act: 'clap' } : { ...inArena(PILLARS, 0), yaw: ARENA.yaw, act: 'stand' });
    if (lifter) Object.assign(lifter, this.stones ? { ...inArena(STANDS[4] - 1.2, 1.4), yaw: ARENA.yaw + 2.2, act: 'clap' } : { ...inArena(STANDS[2], 0.35), yaw: ARENA.yaw + Math.PI, act: 'stand' });
    const show = this.showing && holder && !holder.away ? Math.sin((this.time + holder.phase) * 1.1) * 0.25 : 0;
    this.draw(lifter && !lifter.away && this.showing && !this.stones ? this.demo : null, this.hold ? this.hold.lean : show, this.hold || (this.showing && holder && !holder.away) ? 1 : 0);
  }

  /** `demo`: how high the stone of the strongman is; `held`: hands on the chains. */
  private draw(demo: number | null, lean: number, held: number): void {
    this.pillars.forEach((p, i) => {
      const s = i ? 1 : -1, out = s * 0.13 + (held ? lean * 0.1 : -s * 0.13);
      p.rotation.z = -out;
      const top = inArena(PILLARS + s * 1.45 + Math.sin(out) * 1.9, 0), from = new THREE.Vector3(top.x, 0.12 + 1.9 * Math.cos(out), top.z);
      const hand = held ? inArena(PILLARS + s * 0.88 + lean * 0.35, 0.05) : inArena(PILLARS + s * 1.2, 0.1), to = new THREE.Vector3(hand.x, held ? 1.5 - s * lean * 0.25 : 0.7, hand.z);
      this.chains[i].position.copy(from);
      this.chains[i].lookAt(to);
      this.chains[i].scale.z = from.distanceTo(to);
    });
    const run = this.stones;
    this.rocks.forEach((m, i) => {
      const r = SIZE[i], ground = inArena(STANDS[i], -0.12), chest = inArena(STANDS[i], -0.08), stand = inArena(STANDS[i], -0.55);
      let at = { ...ground, y: r };
      const mine = run?.done === i ? run.busy : null;
      if (run && i < run.done) at = { ...stand, y: HIGH[i] + 0.05 + r };
      else if (mine?.up) {
        const k = mine.t / RAISE, a = Math.min(1, k / 0.6), b = Math.max(0, (k - 0.6) / 0.4);
        at = { x: chest.x + (stand.x - chest.x) * b, z: chest.z + (stand.z - chest.z) * b, y: r + (1.28 - r) * a + (HIGH[i] + 0.05 + r - 1.28) * b };
      } else if (mine) at.y = r + Math.max(0, mine.t < 0.9 ? Math.sin((mine.t / 0.9) * Math.PI) * 0.3 : 0);
      else if (!run && i === 2 && demo !== null) at = { ...chest, y: r + (1.28 - r) * demo };
      m.position.set(at.x, at.y, at.z);
      m.rotation.set(at.y * 2, i, 0);
    });
  }

  public panel(): PanelState | null {
    const touch = touchOn(), quit = `${touch ? '{exit}' : '[F]'} ${tr('vzdať', 'give up')}`;
    if (this.hold) {
      const n = 10, at = Math.round((0.5 - this.hold.lean / 2) * n);
      return { title: `${tr(...NAMES.hercules)}`, line: `${this.hold.time.toFixed(1)} s · ${tr('sila', 'grip')} ${Math.round(this.hold.grip * 100)} %`, note: `[${Array.from({ length: n + 1 }, (_, i) => (i === at ? '◆' : i === n / 2 ? '|' : '·')).join('')}] · ${touch ? tr('páčka do strán', 'stick left and right') : '[A] [D]'} · ${quit}` };
    }
    if (this.stones) {
      const n = 14, [a, b] = this.stones.field, at = Math.round(this.stones.needle * n);
      const bar = Array.from({ length: n + 1 }, (_, i) => (i === at && !this.stones!.busy ? '▼' : i / n >= a && i / n <= b ? '■' : '□')).join('');
      return { title: `${tr(...NAMES.stones)} — ${STONES[this.stones.done] ?? STONES[4]} kg`, line: bar, note: `${this.stones.done} / ${STONES.length} · ${this.stones.time.toFixed(1)} s · ${touch ? tr('skok = zdvihnúť', 'jump = lift') : tr('[Space] zdvihnúť', '[Space] lift')} · ${quit}` };
    }
    if (!this.near || !this.ports.open()) return null;
    const done = DISCIPLINES.filter((d) => this.results[d] !== undefined).length;
    return {
      title: `${tr('Gajarský silák', 'Strongman of Gajary')} — ${done} / 3`,
      line: done ? standings(this.results).map((r, i) => `${i + 1}. ${r.rival ? tr(r.rival.sk, r.rival.en) : heroName()} ${r.points}`).join(' · ') : tr('Kamión, Herkulove stĺpy a kamene. Kto vyhrá, berie pohár!', 'Lorry, pillars of Hercules and stones. The winner takes the cup!'),
      note: DISCIPLINES.map((d) => `${tr(...NAMES[d])}: ${this.results[d] == null ? '–' : `${this.results[d].toFixed(1)} s`}`).join(' · '),
    };
  }

  public lines(): { who: Actor; text: string }[] {
    const [a, b] = this.men;
    return a && b && !this.active ? [{ who: a, text: tr('Poď to skúsiť, ak máš silu!', 'Come and try it if you are strong enough!') }, { who: b, text: tr('Sto šesťdesiat kíl. Raňajky mi dali viac zabrať.', 'A hundred and sixty kilos. Breakfast was harder work.') }] : [];
  }

  /** The day is over. */
  public close(): void {
    if (this.active) {
      this.hold = this.stones = null;
      this.ports.free();
    }
    Object.assign(this, { results: {}, paid: {}, cup: false });
    this.gone();
  }
}

