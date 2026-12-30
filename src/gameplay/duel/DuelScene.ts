import { picture, rich } from '../../ui/Rich';
import * as THREE from 'three';
import { Humanoid, villagerLook, type Look } from '../../entities/Humanoid';
import { tr } from '../../i18n';
import { setSettings, settings, touchOn } from '../../settings';
import type { GajaryWorld } from '../../world/GajaryWorld';
import type { Move } from '../Fight';
import { BLOWS, Duel, EDGE, FULL, POWER, Rival, throughEyes, type Blow, type Duelist, type Input, type Told } from './DuelRules';

/** Somebody to fight against. */
export interface Foe { name: string; look: Look; skill: number; strength: number; blow: [sk: string, en: string] }

export interface DuelSound {
  gong(): void;
  swing(): void;
  hit(force: number, foot: boolean): void;
  block(): void;
  thud(): void;
  voice(what: 'hurt' | 'effort' | 'down' | 'laugh', woman: boolean): void;
  cheer(): void;
}

/** Middle of the arena and the direction that is to the right on the screen. */
export interface Arena { x: number; z: number; ux: number; uz: number }

const [LYING, UPRIGHT, EULER, UP] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3(0, 1, 0)];
const [EYE, FOE] = [new THREE.Vector3(), new THREE.Vector3()];
/** Which movement of the body stands for a blow. */
const SHAPE: Record<Blow, Move> = { jab: 'jab', cross: 'cross', hook: 'hook', uppercut: 'uppercut', kick: 'kick', sweep: 'kick', flying: 'kick', special: 'cross' };
/** The picture stands still for a moment when a blow lands: that is what makes it heavy. */
const FREEZE = 0.055;

/** Look for level ground around a place, with room for the fighters and for the camera beside them. */
export function findArena(world: GajaryWorld, x: number, z: number, taken: (x: number, z: number) => boolean): Arena | null {
  const free = (px: number, pz: number, r: number) => {
    const c = world.resolveCircleCollision(px, pz, r);
    return Math.hypot(c.x - px, c.z - pz) < 0.01 && !taken(px, pz);
  };
  const level = world.floorHeight(x, z);
  for (let r = 0; r <= 32; r += 4) for (let k = 0, n = r ? 8 : 1; k < n; k++) {
    const cx = x + Math.sin((k / n) * Math.PI * 2) * r, cz = z + Math.cos((k / n) * Math.PI * 2) * r;
    if (!free(cx, cz, 0.5) || Math.abs(world.floorHeight(cx, cz) - level) > 0.3) continue;
    for (let i = 0; i < 12; i++) {
      const w = (i / 12) * Math.PI * 2, ux = Math.cos(w), uz = -Math.sin(w), nx = -uz, nz = ux;
      let ok = true;
      for (let s = -EDGE - 0.5; ok && s <= EDGE + 0.5; s += 1) ok = free(cx + ux * s, cz + uz * s, 0.45) && Math.abs(world.floorHeight(cx + ux * s, cz + uz * s) - level) < 0.12;
      for (let d = 1.2; ok && d <= 7.6; d += 1.1) for (const s of [-0.42, 0, 0.42]) ok &&= free(cx + nx * d + ux * s * (8 - d), cz + nz * d + uz * s * (8 - d), 0.3);
      if (ok) return { x: cx, z: cz, ux, uz };
    }
  }
  return null;
}

/** One fight: two people on a line, a camera beside them, a few onlookers behind. The village stands still meanwhile. */
export class DuelScene {
  public readonly group = new THREE.Group();
  public duel: Duel | null = null;
  private rival: Rival | null = null;
  private arena: Arena = { x: 0, z: 0, ux: 1, uz: 0 };
  private bodies: Humanoid[] = [];
  private crowd: Humanoid[] = [];
  private foe: Foe | null = null;
  private press: Input['press'] = null;
  private jump = false;
  private held = false;
  private time = 0;
  private freeze = 0;
  private shake = 0;
  private slow = 0;
  private floor = 0;
  /** Through the player's eyes: where they are, how far the head leans, and where they look; all of it follows a little late, so that nobody gets sick. */
  private readonly view = { eye: new THREE.Vector3(), at: new THREE.Vector3(), lean: 0, dt: 0, fresh: true };
  private ended: ((won: boolean) => void) | null = null;
  private readonly hud = document.getElementById('duel')!;
  private readonly call = document.getElementById('duel-call')!;
  private readonly count = document.getElementById('duel-combo')!;
  private readonly clock = document.getElementById('duel-time')!;
  private readonly sides = [...this.hud.querySelectorAll('.duel-side')].map((e) => ({
    name: e.querySelector('b')!, hp: e.querySelector<HTMLElement>('.duel-hp i')!, late: e.querySelector<HTMLElement>('.duel-hp s')!, power: e.querySelector<HTMLElement>('.duel-power')!, wins: e.querySelector('.duel-wins')!,
  }));
  private shown = 0;
  private counted = 0;

  constructor(private readonly world: GajaryWorld, private readonly sound: DuelSound) {}

  public get running(): boolean {
    return this.duel !== null;
  }

  /** The player has the power for the special blow. */
  public get charged(): boolean {
    return (this.duel?.both[0].power ?? 0) >= POWER;
  }

  public start(arena: Arena, me: { name: string; look: Look }, foe: Foe, ended: (won: boolean) => void): void {
    this.clear();
    this.arena = arena;
    this.foe = foe;
    this.ended = ended;
    this.floor = this.world.floorHeight(arena.x, arena.z);
    this.duel = new Duel([1, foe.strength]);
    this.rival = new Rival(foe.skill);
    this.bodies = [new Humanoid(me.look), new Humanoid(foe.look)];
    this.crowd = Array.from({ length: 7 }, (_, i) => new Humanoid(villagerLook(1700 + i * 5)));
    this.lineUp();
    for (const b of [...this.bodies, ...this.crowd]) {
      b.setDetail(true, true);
      this.group.add(b.root);
    }
    this.sides[0].name.textContent = me.name;
    this.sides[1].name.textContent = foe.name;
    this.explain();
    this.hud.classList.remove('hidden');
    document.body.classList.add('dueling');
  }

  /** Where the onlookers stand: all behind the fighters, or for the player's own eyes round about, so that there is somebody behind the opponent. */
  private lineUp(): void {
    const { arena } = this;
    this.crowd.forEach((b, i) => {
      const w = (i / this.crowd.length) * Math.PI * 2 + 0.2, eyes = settings.duelEyes;
      const s = eyes ? Math.cos(w) * (EDGE + 1.5) : (i - 3) * 1.35 + Math.sin(i * 7) * 0.3, d = eyes ? Math.sin(w) * 2.6 : 2.3 + Math.abs(Math.sin(i * 3)) * 1.1, x = arena.x + arena.ux * s + arena.uz * d, z = arena.z + arena.uz * s - arena.ux * d;
      const c = this.world.resolveCircleCollision(x, z, 0.3);
      b.root.visible = Math.hypot(c.x - x, c.z - z) < 0.05;
      b.root.position.set(x, this.world.floorHeight(x, z), z);
      b.root.rotation.y = Math.atan2(arena.x - x, arena.z - z);
    });
  }

  private explain(): void {
    const eyes = settings.duelEyes;
    rich(document.getElementById('duel-keys')!, touchOn()
      ? eyes ? tr('Nabok = uhnúť · nabok + úder = hák · nabok + kop = podrazenie', 'Sideways = duck · sideways + punch = uppercut · sideways + kick = sweep') : tr('Dozadu = kryt · dole + úder = hák · dole + kop = podrazenie', 'Back = block · down + punch = uppercut · down + kick = sweep')
      : eyes ? tr('[W][S] k nemu a od neho · [A][D] uhnúť · medzerník skok · [Q] úder · [L] kop · [A]+[Q] hák · [A]+[L] podrazenie · [F] špeciál · [C] pohľad · [X] vzdať', '[W][S] closer and back · [A][D] duck · space jump · [Q] punch · [L] kick · [A]+[Q] uppercut · [A]+[L] sweep · [F] special · [C] view · [X] give up') : tr('[A][D] pohyb, dozadu = kryt · [W] skok · [S] podrep · [Q] úder · [L] kop · [S]+[Q] hák · [S]+[L] podrazenie · [F] špeciál · [C] pohľad · [X] vzdať', '[A][D] move, back = block · [W] jump · [S] duck · [Q] punch · [L] kick · [S]+[Q] uppercut · [S]+[L] sweep · [F] special · [C] view · [X] give up'));
  }

  /** From the side or through the player's own eyes; remembered for the next fight. */
  private turnView(): void {
    setSettings({ duelEyes: !settings.duelEyes });
    this.view.fresh = true;
    this.lineUp();
    this.explain();
  }

  /** A key or a button; true if it belongs to the fight. */
  public command(code: string): boolean {
    if (!this.duel) return false;
    if (code === 'KeyQ') this.press = 'punch';
    else if (code === 'KeyL') this.press = 'kick';
    else if (code === 'KeyF' || code === 'KeyE') this.press = 'special';
    else if (code === 'KeyC') this.turnView();
    else if (code === 'KeyX') this.finish(false);
    // Settings may be opened, everything else has to wait
    return code !== 'KeyO';
  }

  /** `x`: -1 left … 1 right on the screen, `y`: 1 up. Through the player's eyes up is towards the opponent, and sideways ducks out of the way. */
  public update(dt: number, x: number, y: number, jump: boolean, block: boolean): void {
    const { duel, rival } = this;
    if (!duel || !rival) return;
    this.time += dt;
    this.view.dt = dt;
    if ((this.freeze -= dt) > 0) return this.draw(0);
    const slow = this.slow > 0 ? 0.35 : 1;
    this.slow -= dt;
    const [me, you] = duel.both, eyes = settings.duelEyes, up = jump || (!eyes && y > 0.6);
    this.view.lean += ((eyes && Math.abs(x) > 0.5 && me.duck ? Math.sign(x) : 0) - this.view.lean) * Math.min(1, dt * 12);
    this.jump ||= up && !this.held;
    this.held = up;
    const mine: Input = { ...(eyes ? throughEyes(x, y, Math.sign(you.x - me.x) || 1) : { x: Math.abs(x) > 0.25 ? x : 0, duck: y < -0.5 }), jump: this.jump, block, press: this.press };
    const told = duel.step(dt * slow, [mine, rival.think(dt * slow, you, me, duel.phase)]);
    this.press = null;
    this.jump = false;
    duel.cheer();
    for (const t of told) this.tell(t);
    this.draw(dt * slow);
    if (duel.winner !== null) this.finish(duel.winner === 0);
  }

  private finish(won: boolean): void {
    const { ended } = this;
    this.clear();
    ended?.(won);
  }

  private clear(): void {
    for (const b of [...this.bodies, ...this.crowd]) {
      this.group.remove(b.root);
      b.dispose();
    }
    this.bodies = this.crowd = [];
    this.duel = this.rival = this.foe = this.ended = null;
    this.press = null;
    this.view.fresh = true;
    this.view.lean = 0;
    this.freeze = this.slow = this.shake = this.shown = this.counted = 0;
    this.hud.classList.add('hidden');
    document.body.classList.remove('dueling');
  }

  private announce(text: string, small = '', bad = false, seconds = 1.4): void {
    this.call.replaceChildren(text);
    if (small) {
      const s = document.createElement('small');
      s.textContent = small;
      this.call.append(s);
    }
    this.call.classList.toggle('bad', bad);
    this.shown = seconds;
  }

  private tell(t: Told): void {
    const { sound } = this, woman = (i: number) => this.lookOf(i).build === 'f', name = (i: number) => this.sides[i].name.textContent ?? '';
    if (t.what === 'round') {
      const last = this.duel!.both.every((d) => d.wins === 1);
      this.announce(last ? tr('Posledné kolo', 'Final round') : `${tr('Kolo', 'Round')} ${t.n}`, t.n === 1 ? `${name(0)} × ${name(1)}` : '', false, 1.8);
    } else if (t.what === 'fight') {
      sound.gong();
      this.announce(tr('Na férovku!', 'Fight!'), '', true, 0.9);
    } else if (t.what === 'swing') {
      sound.swing();
      if (t.blow === 'special') {
        sound.voice('effort', woman(t.who));
        this.announce(t.who ? tr(...this.foe!.blow) : tr('GAJARSKÁ ŠUPA', 'GAJARY WALLOP'), '', t.who === 1, 0.9);
      }
    } else if (t.what === 'hit') {
      const heavy = t.blow === 'special' || t.blow === 'uppercut';
      sound.hit(0.7 + t.damage * 0.05, t.blow === 'kick' || t.blow === 'flying' || t.blow === 'sweep');
      if (heavy || t.combo % 3 === 1) sound.voice('hurt', woman(t.who));
      this.freeze = heavy ? FREEZE * 2 : FREEZE;
      this.shake = heavy ? 0.13 : 0.05;
      if (t.combo > 1) {
        this.count.textContent = `${t.combo}× ${tr('kombo', 'combo')}`;
        this.count.className = t.who ? 'one' : 'two';
        this.counted = 1.2;
      }
    } else if (t.what === 'block') sound.block();
    else if (t.what === 'down') sound.thud();
    else if (t.what === 'finish') this.announce(tr('Doraz to!', 'Finish it!'), '', true, 3.4);
    else if (t.what === 'draw') this.announce(tr('Nerozhodne', 'Draw'));
    else if (t.what === 'won') {
      sound.thud();
      sound.voice('down', woman(1 - t.who));
      if (t.finished) this.slow = 1.1;
      if (t.last) sound.cheer();
      this.announce(`${tr('Vyhráva', 'The winner is')} ${name(t.who)}`, t.finished && t.last ? tr('NA LOPATKY!', 'KNOCKED OUT COLD!') : t.flawless ? tr('Bez škrabanca!', 'Flawless victory!') : '', t.who === 1, 2.8);
    }
  }

  private lookOf(i: number): Look {
    return i ? this.foe!.look : this.bodies[0].style;
  }

  private draw(dt: number): void {
    const { duel, arena } = this;
    if (!duel) return;
    duel.both.forEach((d, i) => {
      const body = this.bodies[i], you = duel.both[1 - i], side = Math.sign(you.x - d.x) || (i ? -1 : 1), yaw = Math.atan2(arena.ux * side, arena.uz * side);
      body.root.position.set(arena.x + arena.ux * d.x, this.floor + d.y, arena.z + arena.uz * d.x);
      body.root.rotation.set(0, yaw, 0);
      this.pose(body, d, side, yaw, dt);
      const s = this.sides[i], hp = `scaleX(${Math.max(0, d.hp / FULL)})`;
      s.hp.style.transform = s.late.style.transform = hp;
      (s.power.firstElementChild as HTMLElement).style.transform = `scaleX(${d.power / FULL})`;
      s.power.classList.toggle('full', d.power >= POWER);
      if (s.wins.childElementCount !== d.wins) s.wins.replaceChildren(...Array.from({ length: d.wins }, () => picture('trophy')));
    });
    const hot = duel.phase === 'over' || duel.both.some((d) => d.hp < 25);
    this.crowd.forEach((b, i) => {
      const t = this.time + i * 1.7;
      b.walk(0, 0, dt);
      if (hot) b.dance(t, true);
      else if (i % 2) b.clap(t);
      else b.chat(t, Math.max(0, Math.sin(t * 2)));
    });
    const left = String(Math.ceil(duel.left));
    if (this.clock.textContent !== left) this.clock.textContent = left;
    if ((this.shown -= dt) <= 0 && this.call.firstChild) this.call.replaceChildren();
    if ((this.counted -= dt) <= 0) this.count.textContent = '';
  }

  private pose(body: Humanoid, d: Duelist, side: number, yaw: number, dt: number): void {
    const forward = d.walk * side;
    body.walk(d.x * 2.6 * side, d.doing === 'free' && d.y === 0 ? Math.abs(d.walk) : 0, dt);
    if (d.doing === 'free') {
      if (d.y > 0) body.airborne(d.vy > 0 ? 0.5 : 0.2);
      body.guard(this.time, d.block);
      if (d.duck) body.crouch(1.15);
      if (forward < 0) body.root.rotation.x = -0.05;
    } else if (d.doing === 'blow') {
      const spec = BLOWS[d.blow!], k = Math.min(1, d.t / spec.time), shape = SHAPE[d.blow!];
      // The movements arrive at 0.42 of their time, the blows when the table says
      const at = spec.hit / spec.time, t = k < at ? (k / at) * 0.42 : 0.42 + ((k - at) / (1 - at)) * 0.58;
      if (d.blow === 'sweep') body.slideTackle(Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.6);
      else body.blow(d.blow === 'flying' ? Math.min(t, d.y > 0 ? 0.5 : 1) : t, shape);
      if (d.blow === 'special') body.root.rotation.x = Math.sin(k * Math.PI) * 0.35;
    } else if (d.doing === 'hurt') body.hurt(Math.max(0, 1 - d.t / d.stun), SHAPE[d.by]);
    else if (d.doing === 'blocked') body.guard(this.time, true);
    else if (d.doing === 'dazed') {
      body.root.rotation.z = Math.sin(this.time * 3) * 0.09;
      body.hurt(0.35 + Math.sin(this.time * 2.4) * 0.1, 'jab');
    } else if (d.doing === 'won') body.dance(this.time, true);
    else {
      // Up again in the last third of a second, unless this was the end
      const k = Math.min(Math.min(1, d.t / 0.45), d.hp > 0 ? Math.max(0, (1.05 - d.t) / 0.3) : 1);
      body.fall(k);
      body.root.position.y += 0.16 * k;
      body.root.quaternion.slerpQuaternions(UPRIGHT.setFromEuler(EULER.set(0, yaw, 0)), LYING.setFromEuler(EULER.set(-Math.PI / 2, 0, yaw)), k);
    }
  }

  /** Through the player's own eyes. The head follows what the body does, softened; without its own head in the picture. */
  private look(camera: THREE.PerspectiveCamera): void {
    const { view, arena } = this, [me, you] = this.duel!.both, side = Math.sign(you.x - me.x) || 1, k = view.fresh ? 1 : Math.min(1, view.dt * 14);
    const [fx, fz] = [arena.ux * side, arena.uz * side], body = this.bodies[0].eyes(EYE), foe = this.bodies[1].eyes(FOE);
    // To the right of somebody who looks along (fx, fz)
    const lean = view.lean * 0.22, down = me.doing === 'fall';
    EYE.set(body.x + fx * 0.06 - fz * lean, Math.max(this.floor + 0.3, body.y), body.z + fz * 0.06 + fx * lean);
    // At the face, but not so steep that nothing of the body is left when they stand close
    FOE.y = Math.max(this.floor + 0.35, foe.y - (you.doing === 'fall' ? 0 : 0.2));
    view.eye.lerp(EYE, k);
    view.at.lerp(FOE, k);
    view.fresh = false;
    camera.fov = camera.aspect < 1 ? 82 : 70;
    camera.near = 0.05;
    camera.up.copy(UP);
    camera.position.copy(view.eye);
    camera.lookAt(view.at);
    this.shake *= 0.86;
    const jolt = Math.sin(this.time * 90) * this.shake * 0.4;
    camera.rotateX(jolt);
    camera.rotateZ(-view.lean * 0.12 + jolt * 0.5 + (down ? 0.35 : 0));
    camera.updateProjectionMatrix();
  }

  /** From the side, near enough that both are just in the picture; or through the player's eyes. */
  public film(camera: THREE.PerspectiveCamera): void {
    const { duel, arena } = this;
    if (!duel) return;
    this.bodies[0].hideHead(settings.duelEyes);
    if (settings.duelEyes) return this.look(camera);
    const [a, b] = duel.both, mid = (a.x + b.x) / 2, gap = Math.abs(a.x - b.x), wide = Math.tan((42 / 2) * (Math.PI / 180)) * camera.aspect;
    const away = Math.max(4.1, Math.min(7.6, (gap / 2 + 1.1) / wide));
    this.shake *= 0.86;
    const jolt = Math.sin(this.time * 90) * this.shake, nx = -arena.uz, nz = arena.ux;
    camera.fov = 42;
    camera.near = 0.2;
    camera.up.copy(UP);
    camera.position.set(arena.x + arena.ux * mid + nx * away, this.floor + 1.3 + jolt, arena.z + arena.uz * mid + nz * away);
    camera.lookAt(arena.x + arena.ux * mid, this.floor + 1.12 + jolt * 0.5 + Math.max(a.y, b.y) * 0.2, arena.z + arena.uz * mid);
    camera.updateProjectionMatrix();
  }
}

