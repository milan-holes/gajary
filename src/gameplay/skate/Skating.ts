import * as THREE from 'three';
import type { Humanoid } from '../../entities/Humanoid';
import type { PlayerAndPeds } from '../../entities/PlayerAndPeds';
import { tr } from '../../i18n';
import { setSettings, settings, touchOn } from '../../settings';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import type { GajaryWorld } from '../../world/GajaryWorld';
import { fromPark, inPark, LETTERS, PARK, SIGN } from '../../world/SkatePark';
import { LIFT, skateboard, strapOn } from './Gear';
import { type Gear, GOALS, IDLE, type Pad, Rider, RUN, type SkateEvent, WORD, WORD_EUROS } from './SkateRules';

export interface SkateHost {
  earn(euros: number): void;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'pop' | 'land' | 'grind' | 'trick' | 'bail' | 'push' | 'done' | 'beep' | 'lace'): void;
  /** What the wheels sound like, each frame: metres a second on the ground, or 0. */
  rolling(speed: number, rough: boolean): void;
  /** Is a button held? `use` and its key are the grab. */
  held(what: 'use'): boolean;
  place(x: number, z: number, yaw: number): void;
  track(event: string, data?: Record<string, string | number>): void;
}

const NAME: Record<Gear, () => string> = { board: () => tr('SKEJTBORD', 'SKATEBOARD'), rollers: () => tr('KOLIESKOVÉ KORČULE', 'ROLLER SKATES') };
const UP = new THREE.Vector3(0, 1, 0);

/** The player on a skateboard or on roller skates, anywhere in the village, and the run for points between the ramps. */
export class Skating {
  public rider: Rider | null = null;
  private things: THREE.Object3D[] = [];
  private board: THREE.Object3D | null = null;
  private wearer: Humanoid | null = null;
  private pad: Pad = { ...IDLE };
  private time = 0;
  /** A run against the clock: seconds left, points, goals reached, letters found. */
  private run: { left: number; score: number; goals: number; found: boolean[] } | null = null;
  private last: { text: string; left: number } | null = null;
  private readonly letters: THREE.Object3D[] = [];
  private readonly rolls = new THREE.Quaternion();

  constructor(private readonly world: GajaryWorld, private readonly peds: PlayerAndPeds, private readonly host: SkateHost, private readonly group: THREE.Group) {}

  public get gear(): Gear | null {
    return this.rider?.gear ?? null;
  }

  public get running(): boolean {
    return this.run !== null;
  }

  /** Off the ground, sliding or lying: the use button is a grab now and opens no doors. */
  public get busy(): boolean {
    const r = this.rider;
    return r !== null && (r.air || r.balancing || r.down > 0);
  }

  /** Which way the camera likes to look; null while nothing rolls. */
  public get heading(): number | null {
    return this.rider && (this.rider.v > 1 || this.rider.air) ? this.rider.heading : null;
  }

  public take(gear: Gear): boolean {
    this.last = null;
    if (this.gear === gear) return this.putAway();
    this.putAway(true);
    const { state } = this.peds, w = this.world;
    if (this.peds.depth > 0.1 || w.roomAt(state.x, state.z)) {
      this.host.banner(NAME[gear](), tr('Tu nie, len vonku na suchom.', 'Not here, only outside in the dry.'), 1800);
      return false;
    }
    this.rider = new Rider(gear, {
      floor: (x, z) => w.floorHeight(x, z, state.y),
      rough: (x, z) => !w.onDeck(x, z, state.y) && w.pavingHeight(x, z, state.y) <= 0.055 && !w.index.nearestRoad(x, z, 9, () => true, 0),
      walls: (x, z, y) => {
        const to = w.resolveCircleCollision(x, z, 0.32, Math.max(0, y)), car = y < 1.2 ? this.peds.solid?.(to.x, to.z, 0.36, y) : null;
        return car ? { ...to, x: car.x, z: car.z, hit: true, nx: car.nx, nz: car.nz } : to;
      },
      edge: (x, z, y, but) => w.edgeAt(x, z, y, but),
    });
    this.rider.place(state.x, state.z, state.yaw);
    this.wear();
    this.peds.glide = (dt, turn, push, fast, crouch) => this.move(dt, turn, push, fast, crouch);
    this.host.sound('lace');
    this.host.track('skate', { gear });
    this.host.banner(NAME[gear](), touchOn()
      ? tr('Drž a pusť skok = ollie. Vo vzduchu: päsť = flip, použiť = grab, kopnutie = grind.', 'Hold and let go of jump = ollie. In the air: fist = flip, use = grab, kick = grind.')
      : tr('[Space] drž a pusť = ollie. Vo vzduchu: [Q] flip, [F] drž = grab, [A] [D] otočka. [L] grind po hrane, na zemi manual. [X] odložiť.', '[Space] hold and let go = ollie. In the air: [Q] flip, [F] hold = grab, [A] [D] spin. [L] grind an edge, on the ground a manual. [X] put away.'), 6500);
    return true;
  }

  public putAway(quiet = false): boolean {
    if (!this.rider) return false;
    this.endRun(true);
    for (const o of this.things) o.removeFromParent();
    this.things = [];
    this.board = null;
    this.rider = null;
    this.peds.glide = null;
    this.host.rolling(0, false);
    const { rotation } = this.peds.playerMesh;
    rotation.set(0, this.peds.state.yaw, 0, 'XYZ');
    if (!quiet) this.host.sound('lace');
    return true;
  }

  private wear(): void {
    for (const o of this.things) o.removeFromParent();
    this.wearer = this.peds.figure;
    if (this.gear === 'board') this.things = [(this.board = skateboard())];
    else this.things = strapOn(this.wearer);
    if (this.board) this.group.add(this.board);
  }

  /** Q in the air. */
  public flip(): boolean {
    if (this.rider) this.pad.flip = true;
    return this.rider !== null;
  }

  /** L: onto an edge, or up on two wheels. */
  public edge(): boolean {
    if (this.rider) this.pad.edge = true;
    return this.rider !== null;
  }

  private move(dt: number, turn: number, push: number, fast: boolean, crouch: boolean): boolean {
    const r = this.rider;
    if (!r) return false;
    const { state } = this.peds;
    // Somebody has put the player elsewhere
    if (Math.hypot(state.x - r.x, state.z - r.z) > 1) r.place(state.x, state.z, state.yaw);
    if ((r.y < 1 && this.world.lakes.depth(r.x, r.z) > 0.15) || this.world.roomAt(r.x, r.z)) {
      this.putAway();
      return false;
    }
    if (this.wearer !== this.peds.figure) this.wear();
    this.time += dt;
    Object.assign(this.pad, { turn, push, fast, crouch, grab: this.host.held('use') });
    for (const e of r.update(dt, this.pad)) this.tell(e);
    this.pad.flip = this.pad.edge = false;
    Object.assign(state, { x: r.x, y: r.y, z: r.z, vy: r.vy, yaw: r.yaw });
    this.host.rolling(r.air || r.down > 0 ? 0 : r.rail ? 14 : r.v, r.rail !== null || this.world.pavingHeight(r.x, r.z) <= 0.055);
    this.pose(dt, turn, push);
    return true;
  }

  private tell(e: SkateEvent): void {
    if (e.kind === 'combo') {
      const text = `${e.names.slice(-4).join(' + ')} × ${e.names.length}`;
      this.last = { text: `${text} = ${e.points}`, left: 3 };
      if (this.run) this.run.score += e.points;
      if (e.points > settings.bestTrick) {
        // A record is worth telling only once there is something to beat
        if (settings.bestTrick > 400) this.host.banner(tr('NOVÝ REKORD', 'NEW RECORD'), `${text} = ${e.points}`, 2200);
        setSettings({ bestTrick: e.points });
      }
      return;
    }
    this.host.sound(e.kind);
    if (e.kind === 'bail') this.last = { text: tr('Zem je tvrdá aj v Gajaroch', 'The ground is hard in Gajary too'), left: 2 };
  }

  /** Body, board and all their turning, from what the rules say. */
  private pose(dt: number, turn: number, push: number): void {
    const r = this.rider!, { playerMesh: mesh } = this.peds, body = this.peds.figure, lift = LIFT[r.gear], flip = r.flip, crouch = Math.max(r.charge, r.air ? 0.35 : 0);
    const tilt = r.balancing ? r.lean * 0.45 : r.air ? 0 : -turn * Math.min(1, r.v / 8) * 0.26;
    let yaw = r.yaw, pitch = 0, roll = 0;
    if (r.down > 0) {
      // On the back, then up again
      const k = Math.min(1, (1.5 - r.down) * 5, r.down * 2.4);
      body.walk(0, 0, dt);
      body.crouch(k * 0.7);
      mesh.rotation.set(-k * 1.45, yaw, 0, 'YXZ');
      mesh.position.set(r.x, r.y + k * 0.16, r.z);
      if (this.board) {
        // The board rolls on without its rider
        const on = Math.min(1, (1.5 - r.down) * 1.2) * 1.5 * Math.min(1, r.down * 2);
        this.board.position.set(r.x + Math.sin(r.heading) * on, r.y + lift, r.z + Math.cos(r.heading) * on);
        this.board.quaternion.setFromAxisAngle(UP, r.heading);
      }
      return;
    }
    if (r.gear === 'board') {
      // Sideways on the board, the left shoulder in front
      body.board({ time: this.time, crouch, push: r.stride ? Math.max(0, Math.sin(r.stride * Math.PI * 2)) : 0, balance: r.balancing ? r.lean : 0, grab: r.grab, air: r.air, nose: r.manual || r.rail !== null });
      yaw -= Math.PI / 2;
      pitch = -tilt;
      if (r.rail?.across) yaw += Math.PI / 2;
    } else {
      body.skate(this.time * 7.5, r.air || r.balancing ? 0 : push > 0.05 ? 1 : 0, dt, false);
      if (r.air) body.airborne(THREE.MathUtils.clamp(r.vy / 6, -1, 1));
      if (crouch > 0) body.crouch(crouch);
      if (r.balancing) body.balance(r.lean, r.manual);
      if (r.grab) body.reach(r.grab);
      roll = tilt;
      if (r.rail) yaw += r.rail.across ? Math.PI / 2 : 0.5;
      if (flip) {
        const k = flip.k * flip.k * (3 - 2 * flip.k) * Math.PI * 2;
        pitch += (flip.trick.pitch ?? 0) * k;
        roll += (flip.trick.roll ?? 0) * k;
      }
    }
    mesh.rotation.set(pitch, yaw, roll, 'YXZ');
    mesh.position.set(r.x, r.y + lift, r.z);
    if (r.gear === 'rollers' && flip) {
      // Heels over head about the hips, not about the feet
      const at = new THREE.Vector3(0, 0.95, 0);
      mesh.position.add(at).sub(at.clone().applyEuler(mesh.rotation));
    }
    const { board } = this;
    if (!board) return;
    board.position.set(r.x, r.y + lift + (r.manual ? 0.03 : 0), r.z);
    board.rotation.set(r.manual ? -0.24 : r.charge ? -0.03 : 0, r.yaw + (r.rail?.across ? Math.PI / 2 : 0), tilt, 'YXZ');
    if (r.air && r.airborneFor < 0.18) board.rotation.x = -0.5 * Math.sin((r.airborneFor / 0.18) * Math.PI);
    if (flip) {
      const k = flip.k * Math.PI * 2, t = flip.trick;
      board.position.y += -0.1 - Math.sin(flip.k * Math.PI) * 0.12;
      board.quaternion.multiply(this.rolls.setFromEuler(new THREE.Euler((t.pitch ?? 0) * k, (t.yaw ?? 0) * k, (t.roll ?? 0) * k, 'YXZ')));
    }
  }

  /** At the board with the name: borrow one, or start the run. */
  private bySign(x: number, z: number): boolean {
    const p = inPark(x, z);
    return Math.hypot(p.x - SIGN.x, p.z - SIGN.z) < 2.6;
  }

  public prompt(x: number, z: number): Hint | null {
    if (this.busy || this.run || !this.bySign(x, z)) return null;
    if (!this.rider) return { use: 'board', text: tr('Požičať si skejtbord', 'Borrow a skateboard') };
    return { use: 'board', text: `${tr('Jazda na body (2 min)', 'A run for points (2 min)')}${settings.bestSkate ? ` — ${tr('rekord', 'best')} ${settings.bestSkate}` : ''}` };
  }

  public use(x: number, z: number): boolean {
    if (this.busy) return true;
    if (!this.prompt(x, z)) return false;
    if (!this.rider) return this.take('board') || true;
    const at = fromPark(0.4, -11.4);
    this.host.place(at.x, at.z, PARK.yaw);
    this.rider.place(at.x, at.z, PARK.yaw);
    this.run = { left: RUN, score: 0, goals: 0, found: LETTERS.map(() => false) };
    this.showLetters();
    this.host.sound('beep');
    this.host.track('skate_run');
    this.host.banner(tr('DVE MINÚTY!', 'TWO MINUTES!'), tr(`Zbieraj body a písmená G-A-J-A-R-Y. Séria trikov sa násobí ich počtom.`, 'Collect points and the letters G-A-J-A-R-Y. A series of tricks is multiplied by their number.'), 4200);
    return true;
  }

  private showLetters(): void {
    if (!this.letters.length) for (const [i, p] of LETTERS.entries()) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d')!;
      g.font = '900 118px Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 14;
      g.strokeStyle = '#2b1a10';
      g.strokeText(WORD[i], 64, 70);
      g.fillStyle = '#f2c230';
      g.fillText(WORD[i], 64, 70);
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide })), at = fromPark(p.x, p.z);
      m.position.set(at.x, p.y, at.z);
      this.letters.push(m);
      this.group.add(m);
    }
    this.letters.forEach((m) => (m.visible = true));
  }

  private endRun(quiet = false): void {
    const { run } = this;
    if (!run) return;
    this.run = null;
    this.letters.forEach((m) => (m.visible = false));
    if (quiet && !run.score) return;
    const best = run.score > settings.bestSkate, euros = GOALS.slice(0, run.goals).reduce((s, g) => s + g.euros, 0) + (run.found.every(Boolean) ? WORD_EUROS : 0);
    if (best) setSettings({ bestSkate: run.score });
    this.host.sound('done');
    this.host.track('skate_run_end', { score: run.score, euros });
    this.host.banner(`${run.score} ${tr('BODOV', 'POINTS')}`, `${best ? tr('Nový rekord!', 'A new record!') : `${tr('Rekord', 'Best')} ${settings.bestSkate}`}${euros ? ` • ${tr('spolu', 'in all')} €${euros}` : ''}`, 4500);
  }

  public leave(): boolean {
    if (this.run) {
      this.endRun();
      return true;
    }
    return this.putAway();
  }

  /** Every frame, also while the player drives or lies about. `free`: on foot and on the feet. */
  public update(dt: number, free: boolean): void {
    if (this.last && (this.last.left -= dt) <= 0) this.last = null;
    if (this.rider && !free) this.putAway(true);
    const { run, rider: r } = this;
    if (!run || !r) return;
    run.left -= dt;
    const mid = inPark(r.x, r.z);
    if (Math.abs(mid.z) > PARK.along + 22 || Math.abs(mid.x) > PARK.across + 22) {
      this.host.banner(tr('UTIEKOL SI Z PARKU', 'OUT OF THE PARK'), tr('Jazda sa skončila', 'The run is over'), 2000);
      return this.endRun(true);
    }
    LETTERS.forEach((p, i) => {
      this.letters[i].rotation.y = this.time * 1.6 + i;
      if (run.found[i] || Math.hypot(p.x - mid.x, p.z - mid.z) > 0.85 || Math.abs(r.y + 1 - p.y) > 0.95) return;
      run.found[i] = true;
      this.letters[i].visible = false;
      run.score += 200;
      this.host.sound('beep');
      if (!run.found.every(Boolean)) return;
      this.host.earn(WORD_EUROS);
      this.host.sound('done');
      this.host.banner('G-A-J-A-R-Y!', `+ €${WORD_EUROS}`, 2400);
    });
    while (run.goals < GOALS.length && run.score >= GOALS[run.goals].score) {
      const g = GOALS[run.goals++];
      this.host.earn(g.euros);
      this.host.sound('done');
      this.host.banner(tr(g.sk, g.en).toUpperCase(), `${g.score} ${tr('bodov', 'points')} • + €${g.euros}`, 2600);
    }
    // The last series may be finished after the bell
    if (run.left <= 0 && !this.busy) this.endRun();
  }

  public panel(): PanelState | null {
    const { rider: r, run } = this;
    if (!r) return null;
    const now = r.running, left = run ? Math.max(0, Math.ceil(run.left)) : 0;
    const goal = run && run.goals < GOALS.length ? `${tr('cieľ', 'goal')} ${GOALS[run.goals].score}` : '';
    const word = run ? WORD.split('').map((c, i) => (run.found[i] ? c : '·')).join(' ') : '';
    if (!run && !now.times && !this.last) return null;
    return {
      title: run ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}  •  ${run.score}` : NAME[r.gear](),
      line: now.times ? `${now.names.slice(-3).join(' + ')} — ${now.points} × ${now.times}` : this.last?.text ?? word,
      note: r.balancing ? (touchOn() ? tr('Vyrovnávaj páčkou', 'Keep your balance with the stick') : tr('Vyrovnávaj [A] [D]', 'Keep your balance with [A] [D]')) : run ? [goal, now.times || this.last ? word : ''].filter(Boolean).join('  •  ') : '',
      gauge: r.balancing ? { mark: Math.max(-1, Math.min(1, r.lean)), zone: 0.6, ready: true } : undefined,
    };
  }
}
