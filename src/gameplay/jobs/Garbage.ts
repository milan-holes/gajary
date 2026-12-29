import * as THREE from 'three';
import { BIN_COLOURS, REAR, binBody } from '../../entities/GarbageTruck';
import { pointInPolygon } from '../../world/Footprint';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import type { Speech } from '../../entities/PlayerAndPeds';
import type { Vehicle } from '../../entities/VehicleSystem';
import { tr } from '../../i18n';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import { turnTo } from '../Fight';
import { weekday } from '../league/LeagueRules';
import type { JobHost } from './Job';
import { BIN_DAY, BIN_HOURS, LIFT, PER_BIN, ROUND, ROUND_BONUS, chain, liftAt } from './JobRules';

/** Where the lorry stands when nobody works. A guess: beside the fire station. */
export interface Depot { x: number; z: number; yaw: number }
interface Bin { x: number; z: number; yaw: number; street: string; label: string; colour: number }

/** Bins nearer than this are drawn, m, and how many at most. */
const SEEN = 130, MOST = 160;

/** The round of the dustman: bins in front of the houses, onto the lift, and back to the gate. */
export class Garbage {
  public readonly group = new THREE.Group();
  public running = false;
  public readonly bins: Bin[];
  private readonly crowd: THREE.InstancedMesh;
  private readonly one: THREE.Mesh;
  private readonly rings: THREE.InstancedMesh;
  private readonly mate: { body: Humanoid; x: number; z: number; yaw: number; phase: number; speed: number; bin: Bin | null; back: boolean };
  private round: Bin[] = [];
  private due = new Set<Bin>();
  /** Taken away from the kerb at the moment. */
  private readonly gone = new Set<Bin>();
  private held: Bin | null = null;
  private lifting: { bin: Bin; t: number; truck: Vehicle } | null = null;
  private emptied = 0;
  private earned = 0;
  private said: { text: string; left: number } | null = null;
  private quiet = 6;
  private wait = 0;
  private time = 0;
  private readonly at = new THREE.Vector3();

  constructor(private readonly host: JobHost, private readonly depot: Depot, private readonly truck: () => Vehicle | null) {
    this.bins = this.putOut();
    const geo = binBody(), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.crowd = new THREE.InstancedMesh(geo, mat, MOST);
    this.crowd.setColorAt(0, new THREE.Color(0xffffff));
    this.crowd.count = 0;
    this.crowd.frustumCulled = false;
    this.crowd.castShadow = true;
    this.one = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.one.visible = false;
    this.rings = new THREE.InstancedMesh(new THREE.ConeGeometry(0.17, 0.34, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0x4ade80 }), ROUND);
    this.rings.count = 0;
    this.rings.frustumCulled = false;
    const body = new Humanoid({ ...villagerLook(733), build: 'm', girth: 1.15, hairStyle: 'cap', hair: 0x6b6660, beard: true, top: 0xf07d1a, accent: 0xe8f04a, trim: 0xe8f04a, sleeves: 'long', bottoms: 0xf07d1a, lower: 'trousers', shoes: 0x26282b });
    this.mate = { body, x: depot.x, z: depot.z, yaw: depot.yaw, phase: 0, speed: 0, bin: null, back: false };
    this.group.add(this.crowd, this.one, this.rings, body.root);
  }

  /** One bin for almost every house, at the kerb of the street it belongs to and out of the way of whatever stands there. */
  private putOut(): Bin[] {
    const { world, vehicles } = this.host, out: Bin[] = [], cars = vehicles.vehicles.filter((v) => v.parked);
    for (const a of world.addresses.list) {
      const roll = Math.abs(Math.sin(a.x * 12.99 + a.z * 78.23) * 43758.5) % 1;
      if (roll > 0.9 || !a.street) continue;
      const r = world.index.nearestRoad(a.x, a.z, 42, (q) => q.drivable && q.name === a.street) ?? world.index.nearestRoad(a.x, a.z, 32, (q) => q.drivable);
      if (!r || r.d < 1) continue;
      const nx = (a.x - r.x) / r.d, nz = (a.z - r.z) / r.d, off = r.road.width / 2 + 0.75;
      for (const side of [2.2, -2.2, 3.6, -3.6, 0]) {
        const x = r.x + nx * off - nz * side, z = r.z + nz * off + nx * side;
        if (off > r.d - 0.5 || world.index.buildingAt(x, z, 0.4) || world.resolveCircleCollision(x, z, 0.4).hit || cars.some((v) => Math.hypot(v.x - x, v.z - z) < 2.8) || out.some((b) => Math.abs(b.x - x) < 1 && Math.abs(b.z - z) < 1)) continue;
        // Nor on asphalt beside it
        if (world.mapData.surfaces?.some((s) => s.kind === 'asphalt' && pointInPolygon(x, z, s.pts))) continue;
        // Not in the middle of another street
        const other = world.index.nearestRoad(x, z, 5, (q) => q.drivable && q !== r.road, 0.3);
        if (other) continue;
        out.push({ x, z, yaw: Math.atan2(-nx, -nz) + (roll - 0.5) * 0.4, street: a.street, label: `${a.street} ${a.num}`, colour: BIN_COLOURS[Math.floor(roll * 97) % BIN_COLOURS.length] });
        break;
      }
    }
    return out;
  }

  private out(): boolean {
    const { day, hour } = this.host;
    return this.running || (weekday(day) === BIN_DAY && hour >= BIN_HOURS.from && hour < BIN_HOURS.to);
  }

  /** Behind the lorry, or anywhere along it: `dx` to its left, `dz` ahead. */
  private spot(v: Vehicle, dx: number, dz: number): { x: number; z: number } {
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    return { x: v.x + dx * c + dz * s, z: v.z - dx * s + dz * c };
  }

  public prompt(x: number, z: number): Hint | null {
    const v = this.truck();
    if (!this.running) return v && Math.hypot(this.mate.x - x, this.mate.z - z) < 2.3 ? { use: 'bin', text: tr('Brigáda: smetiar', 'Job: dustman') } : null;
    if (this.held) {
      if (!v || this.lifting) return null;
      const p = this.spot(v, 0, REAR.stand);
      return Math.hypot(p.x - x, p.z - z) < 2 ? { use: 'bin', text: Math.abs(v.speed) > 0.5 ? tr('Počkaj, kým auto zastaví', 'Wait until the lorry stands still') : tr('Zavesiť na zdvihák a vysypať', 'Hook it to the lift and empty it') } : null;
    }
    const b = this.near(x, z);
    return b ? { use: 'bin', text: `${tr('Vziať smetiak', 'Take the bin')} — ${b.label}` } : null;
  }

  private near(x: number, z: number): Bin | null {
    let best: Bin | null = null, d = 1.7;
    for (const b of this.due) {
      const away = Math.hypot(b.x - x, b.z - z);
      if (away < d && !this.gone.has(b)) [best, d] = [b, away];
    }
    return best;
  }

  public use(x: number, z: number): boolean {
    if (!this.prompt(x, z)) return false;
    const v = this.truck()!;
    if (!this.running) this.start(v);
    else if (!this.held) {
      const b = this.near(x, z)!;
      this.held = b;
      this.gone.add(b);
      this.wait = 0;
      this.host.sound('pickup');
    } else if (Math.abs(v.speed) <= 0.5) {
      this.lifting = { bin: this.held, t: 0, truck: v };
      this.held = null;
      this.host.sound('heave');
    }
    return true;
  }

  private start(v: Vehicle): void {
    const { host } = this;
    if (host.occupied) return host.banner(tr('NAJPRV DOKONČI, ČO ROBÍŠ', 'FINISH WHAT YOU ARE DOING FIRST'), tr('Smeti neutečú', 'The rubbish will not run away'), 1800);
    this.running = true;
    this.emptied = this.earned = 0;
    this.mate.back = true;
    host.board(v);
    host.track('garbage_start');
    this.plan(v);
    host.banner(tr('SMETIARSKA ŠICHTA', 'ON THE BIN LORRY'), tr('Zastav pri smetiaku so zelenou šípkou, vystúp, vezmi ho a vysyp ho vzadu', 'Stop by a bin with a green arrow, get out, take it and empty it at the back'), 5200);
    this.speak(tr('Ja som Fero. Ty šoféruješ, ja radím.', 'I am Fero. You drive, I give advice.'), 4);
  }

  /** The next street: ten bins one after the other, somewhere not too far. */
  private plan(from: { x: number; z: number }): void {
    const far = this.bins.filter((b) => { const d = Math.hypot(b.x - from.x, b.z - from.z); return d > 60 && d < 700 && !this.round.includes(b); });
    const first = far[Math.floor(Math.random() * far.length)] ?? this.bins[0];
    this.round = chain(first, this.bins.filter((b) => !this.round.includes(b)), ROUND);
    this.due = new Set(this.round);
    this.wait = 0;
    this.host.lead({ x: first.x, z: first.z, label: `${first.street}`, street: first.street });
  }

  private speak(text: string, left = 3.4): void {
    this.said = { text, left };
  }

  /** The bin is empty and down again. */
  private tipped(b: Bin): void {
    const { host } = this;
    this.due.delete(b);
    this.emptied++;
    this.mate.bin = b;
    const found = Math.random() < 0.13 ? 5 + Math.floor(Math.random() * 4) * 5 : 0, euros = PER_BIN + found;
    host.earn(euros);
    this.earned += euros;
    host.sound('thud');
    host.banner(`+ €${euros}`, found ? tr('Pod šupkami bola zabudnutá peňaženka… prázdna. Skoro.', 'There was a forgotten purse under the peelings… empty. Almost.') : `${ROUND - this.due.size} / ${this.round.length}`, 1500);
    if (this.due.size) return;
    host.earn(ROUND_BONUS);
    this.earned += ROUND_BONUS;
    host.sound('done');
    host.track('garbage_round');
    host.banner(tr('ULICA JE ČISTÁ!', 'THE STREET IS CLEAN!'), tr(`Prémia €${ROUND_BONUS} • spolu €${this.earned} • ideme na ďalšiu`, `Bonus €${ROUND_BONUS} • €${this.earned} in all • on to the next one`), 4600);
    this.plan(host.peds.state);
  }

  public stop(quiet = false): void {
    if (!this.running) return;
    this.running = this.one.visible = false;
    this.held = this.lifting = this.mate.bin = null;
    this.gone.clear();
    this.due.clear();
    this.wait = 0;
    this.host.peds.carrying = null;
    this.host.lead(null);
    if (!quiet) this.host.banner(tr('KONIEC ŠICHTY', 'END OF THE SHIFT'), tr(`${this.emptied} smetiakov • €${this.earned} • a teraz do sprchy`, `${this.emptied} bins • €${this.earned} • and now have a shower`), 3000);
  }

  public update(dt: number, me: { x: number; z: number }): void {
    const { host } = this, v = this.truck(), mat = this.one.material as THREE.MeshLambertMaterial;
    this.time += dt;
    if (this.running && !v) return this.stop();
    if (this.said && (this.said.left -= dt) <= 0) this.said = null;
    this.one.visible = false;
    if (this.lifting) {
      const l = this.lifting, { up, shake } = liftAt(l.t += dt), a = up * 2.25 + shake, [ys, zs] = [Math.sin(a), Math.cos(a)];
      // It hangs by its rim, 0.9 m up and 0.3 m ahead of its foot; the hook goes up and a little inwards
      const p = this.spot(l.truck, 0, REAR.lift + up * 0.42 - (0.9 * ys + 0.3 * zs));
      mat.color.setHex(l.bin.colour);
      this.one.visible = true;
      this.one.position.set(p.x, 0.95 + up * 1.05 - (0.9 * zs - 0.3 * ys), p.z);
      this.one.rotation.set(a, l.truck.yaw, 0, 'YXZ');
      if (l.t >= LIFT) {
        this.lifting = null;
        this.tipped(l.bin);
      }
    }
    if (this.held) {
      if (!host.free) {
        // Whoever gets in leaves the bin where they stand; it goes back to its place
        this.gone.delete(this.held);
        this.held = null;
        this.wait = 0;
      } else {
        const s = host.peds.state;
        mat.color.setHex(this.held.colour);
        this.one.visible = true;
        this.one.position.set(s.x + Math.sin(s.yaw) * 0.62, s.y, s.z + Math.cos(s.yaw) * 0.62);
        this.one.rotation.set(0.16, s.yaw, 0, 'YXZ');
      }
    }
    if (this.running) host.peds.carrying = this.held ? 'bin' : null;
    this.help(dt, v, me);
    if ((this.wait -= dt) <= 0) {
      this.wait = 0.5;
      this.draw(me);
    }
    for (let i = 0; i < this.rings.count; i++) {
      this.rings.getMatrixAt(i, M);
      M.elements[13] = 1.55 + Math.sin(this.time * 4 + i) * 0.1;
      this.rings.setMatrixAt(i, M);
    }
    if (this.rings.count) this.rings.instanceMatrix.needsUpdate = true;
  }

  private draw(me: { x: number; z: number }): void {
    let n = 0, r = 0;
    if (this.out()) for (const b of this.bins) {
      if (Math.abs(b.x - me.x) > SEEN || Math.abs(b.z - me.z) > SEEN || this.gone.has(b) || n >= MOST) continue;
      M.makeRotationY(b.yaw).setPosition(b.x, this.host.world.floorHeight(b.x, b.z), b.z);
      this.crowd.setMatrixAt(n, M);
      this.crowd.setColorAt(n++, C.setHex(b.colour));
      if (this.due.has(b) && r < ROUND) this.rings.setMatrixAt(r++, M.makeTranslation(b.x, 1.55, b.z));
    }
    this.crowd.count = n;
    this.crowd.instanceMatrix.needsUpdate = true;
    if (this.crowd.instanceColor) this.crowd.instanceColor.needsUpdate = true;
    this.rings.count = r;
  }

  /** Fero: rides on the step, and takes the empty bins back to their gates. */
  private help(dt: number, v: Vehicle | null, me: { x: number; z: number }): void {
    const m = this.mate, near = Math.hypot(m.x - me.x, m.z - me.z);
    m.body.root.visible = near < 110;
    if (!this.running) {
      const p = v ? this.spot(v, 2.1, 2.6) : this.depot;
      // He goes home with the lorry when nobody looks
      if (near > 60 || Math.hypot(p.x - m.x, p.z - m.z) < 0.5 || !v) Object.assign(m, { ...p, yaw: this.depot.yaw + 1.6, back: true });
      if (!m.body.root.visible) return;
      m.body.setDetail(near < 14);
      m.body.root.position.set(m.x, this.host.world.floorHeight(m.x, m.z), m.z);
      m.body.root.rotation.set(0, near < 6 ? Math.atan2(me.x - m.x, me.z - m.z) : m.yaw, 0);
      m.body.walk(0, 0, dt);
      m.body.chat(this.time, near < 4 ? 0.7 : 0);
      return;
    }
    if (!v) return;
    m.body.setDetail(near < 14);
    if (m.bin) m.back = false;
    if (m.back) {
      v.mesh.updateMatrixWorld();
      this.at.set(REAR.step.x, REAR.step.y, REAR.step.z).applyMatrix4(v.mesh.matrixWorld);
      Object.assign(m, { x: this.at.x, z: this.at.z, yaw: v.yaw });
      m.body.root.position.copy(this.at);
      m.body.root.rotation.set(0, v.yaw, 0);
      m.body.walk(0, 0, dt);
      m.body.lift(0.1, this.time * Math.min(1, Math.abs(v.speed) / 4));
    } else {
      const to = m.bin ?? this.spot(v, REAR.step.x, REAR.stand + 0.5), dx = to.x - m.x, dz = to.z - m.z, d = Math.hypot(dx, dz), carries = m.bin !== null;
      // Left behind: then he has caught a lift
      if (Math.hypot(v.x - m.x, v.z - m.z) > 45) {
        if (m.bin) this.gone.delete(m.bin);
        m.bin = null;
        m.back = true;
        this.wait = 0;
        this.speak(tr('Nabudúce ma počkaj! Bežím ako na maratóne!', 'Wait for me next time! I am running a marathon here!'));
        return;
      }
      const v0 = Math.min(3.4, d * 3);
      m.speed += (v0 - m.speed) * Math.min(1, dt * 5);
      m.x += (dx / (d || 1)) * m.speed * dt;
      m.z += (dz / (d || 1)) * m.speed * dt;
      if (d > 0.2) m.yaw += turnTo(m.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 8);
      m.phase += dt * (1.6 + m.speed * 3.2);
      m.body.root.position.set(m.x, this.host.world.floorHeight(m.x, m.z), m.z);
      m.body.root.rotation.set(0, m.yaw, 0);
      m.body.walk(m.phase, m.speed, dt);
      if (carries && !this.held && !this.lifting) {
        this.one.visible = true;
        (this.one.material as THREE.MeshLambertMaterial).color.setHex(m.bin!.colour);
        this.one.position.set(m.x + Math.sin(m.yaw) * 0.6, 0, m.z + Math.cos(m.yaw) * 0.6);
        this.one.rotation.set(0.16, m.yaw, 0, 'YXZ');
      }
      if (d < 0.7) {
        if (m.bin) {
          this.gone.delete(m.bin);
          m.bin = null;
          this.wait = 0;
        } else m.back = true;
      }
    }
    if ((this.quiet -= dt) > 0 || this.said || near > 22) return;
    this.quiet = 9 + Math.random() * 9;
    const lines = Math.abs(v.speed) > 11 ? [tr('Spomaľ! Držím sa jednou rukou, v druhej mám rožok!', 'Slow down! I am holding on with one hand, there is a roll in the other!'), tr('Toto nie je formula!', 'This is not Formula One!')]
      : [tr('Podľa smetí poznám celú dedinu.', 'I know the whole village by its rubbish.'), tr('Tu mali včera oslavu. Počuješ tie fľaše?', 'They had a party here yesterday. Hear those bottles?'), tr('Triediť? Oni triedia: na teraz a na potom.', 'Sorting? They do sort: into now and later.'), tr('Tento smrdí po rybe. Fuj, od piatku!', 'This one smells of fish. Ugh, since Friday!'), tr('Moja mama chcela, aby som bol farár.', 'My mum wanted me to be a priest.'), tr('Smetiar je najčistejšie povolanie. Po ňom je čisto.', 'Dustman is the cleanest job. After him it is clean.')];
    this.speak(lines[Math.floor(Math.random() * lines.length)]);
  }

  public get goal(): { x: number; z: number } | null {
    if (!this.running) return null;
    const v = this.truck(), me = this.host.peds.state;
    if (this.held && v) return this.spot(v, 0, REAR.stand);
    let best: Bin | null = null, d = Infinity;
    for (const b of this.due) {
      const away = Math.hypot(b.x - me.x, b.z - me.z);
      if (away < d && !this.gone.has(b)) [best, d] = [b, away];
    }
    return best;
  }

  public panel(): PanelState | null {
    if (!this.running) return null;
    return { title: `${this.round[0]?.street ?? ''}`, line: `${this.round.length - this.due.size} / ${this.round.length} • €${this.earned}`, note: this.held ? tr('So smetiakom za auto, k zdviháku', 'Take the bin behind the lorry, to the lift') : this.lifting ? tr('Sype sa…', 'Emptying…') : tr('Zelené šípky ukazujú plné smetiaky. Fero ich vracia na miesto.', 'Green arrows show the full bins. Fero takes them back.') };
  }

  public speeches(me: { x: number; z: number }): Speech[] {
    const m = this.mate;
    return this.said && Math.hypot(m.x - me.x, m.z - me.z) < 30 ? [{ x: m.x, y: m.body.root.position.y + 2.05, z: m.z, text: this.said.text }] : [];
  }
}

const M = new THREE.Matrix4(), C = new THREE.Color();
