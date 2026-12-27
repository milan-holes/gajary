import * as THREE from 'three';
import { Humanoid, villagerLook } from '../entities/Humanoid';
import { gunModel } from '../entities/Guns';
import type { PlayerAndPeds, Speech } from '../entities/PlayerAndPeds';
import { tr } from '../i18n';
import { setSettings, settings, touchOn } from '../settings';
import type { PanelState } from '../ui/GamePanel';
import type { Hint } from '../ui/Icons';
import { Sights } from '../ui/Sights';
import type { GajaryWorld } from '../world/GajaryWorld';
import { CARD, LEDGE, LINE, RANGE, RING, ROWS, SIDE, STANDS } from '../world/ShootingRange';
import { FEE, GUNS, points, prize, readBest, wander, writeBest, type Gun, type GunId } from './RangeRules';

export interface RangeHost {
  cash: number;
  /** How much the player has drunk. */
  readonly drunk: number;
  place(x: number, z: number, yaw: number): void;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'pick' | 'done' | 'click'): void;
  shot(loud: number, smoke: boolean): void;
  track(event: string, data?: Record<string, string | number>): void;
}

/** Eyes of the shooter above the ground. */
const EYE = 1.52, AFTER = 1.9;

/** The shooting range: choose a gun at one of the stands, pay for a series, and shoot at the target opposite. */
export class Range {
  public readonly group = new THREE.Group();
  private stand: number | null = null;
  private phase: 'choose' | 'shoot' | 'over' = 'choose';
  private pick = 0;
  /** Where the sights point without the trembling, metres from the middle of the target, x to the right. */
  private aim = { x: 0, y: 0 };
  /** Rings the recoil has thrown the aim up, falling back to nothing. */
  private climb = 0;
  private holes: { x: number; y: number; points: number }[] = [];
  private loading = 0;
  private smoke = 0;
  private flash = 0;
  private held: number | null = null;
  private time = 0;
  private wait = 0;
  private readonly models = new Map<GunId, THREE.Group>();
  private readonly marks: THREE.Mesh[] = [];
  private keeper: Humanoid | null = null;
  private says = '';
  private saying = 0;
  private greeted = false;
  private sights: Sights | null = null;

  constructor(private readonly world: GajaryWorld, private readonly peds: PlayerAndPeds, private readonly host: RangeHost, private readonly random: () => number = Math.random) {}

  public get on(): boolean {
    return this.stand !== null;
  }

  public get aiming(): boolean {
    return this.on && this.phase !== 'choose';
  }

  public get gun(): Gun {
    return GUNS[this.pick];
  }

  private near(x: number, z: number): number | null {
    let best = 1.7, found: number | null = null;
    this.world.range?.stands.forEach((s, i) => {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < best) [best, found] = [d, i];
    });
    return found;
  }

  public prompt(x: number, z: number): Hint | null {
    const i = this.near(x, z);
    return i === null ? null : { use: 'target', text: `${tr('Stanovište', 'Stand')} ${this.world.range!.stands[i].no} — ${tr('vybrať zbraň a strieľať', 'choose a gun and shoot')}` };
  }

  /** F: take the stand; there: pay and begin; while shooting: put the gun down. */
  public use(x: number, z: number): boolean {
    if (this.on) {
      if (this.phase === 'choose') this.begin();
      else this.back();
      return true;
    }
    const i = this.near(x, z), plan = this.world.range;
    if (i === null || !plan) return false;
    const s = plan.stands[i];
    this.stand = i;
    this.phase = 'choose';
    this.holes = [];
    plan.clear(i, this.gun.distance);
    this.host.place(s.x, s.z, plan.yaw);
    this.host.sound('pick');
    this.say(tr('Vyberte si zbraň. Hlaveň vždy smerom k terčom!', 'Choose your gun. Barrel towards the targets at all times!'));
    return true;
  }

  /** Space, or a number: another gun. */
  public choose(n?: number): void {
    if (!this.on || this.phase !== 'choose') return;
    this.pick = n === undefined ? (this.pick + 1) % GUNS.length : Math.max(0, Math.min(GUNS.length - 1, n));
    this.world.range?.clear(this.stand, this.gun.distance);
    this.host.sound('click');
  }

  private begin(): void {
    const { host, gun } = this;
    if (host.cash < FEE) return host.banner(tr('MÁLO PEŇAZÍ', 'NOT ENOUGH MONEY'), tr(`Položka stojí €${FEE}`, `A series costs €${FEE}`), 2000);
    host.cash -= FEE;
    this.phase = 'shoot';
    this.holes = [];
    this.aim = { x: (this.random() - 0.5) * 5 * RING, y: -4 * RING };
    this.loading = 0.7;
    this.climb = this.smoke = 0;
    this.held = null;
    host.sound('pick');
    host.track('range_start', { gun: gun.id });
    this.say(tr('Dráha je voľná. Páľ!', 'The range is clear. Fire!'));
  }

  private back(): void {
    this.phase = 'choose';
    this.loading = this.smoke = 0;
  }

  /** X, or something else has carried the player away. */
  public leave(): void {
    this.world.range?.clear(null, 25);
    this.stand = null;
    this.back();
    for (const m of this.marks) m.visible = false;
    this.sights?.show(null);
  }

  /** The mouse or the finger moves the sights, not the camera. `turn`: radians that would have been. */
  public look(right: number, down: number): boolean {
    if (!this.on) return false;
    if (this.phase !== 'shoot') return true;
    const k = ROWS[this.gun.distance] * THREE.MathUtils.degToRad(this.gun.fov) * 0.62;
    this.aim.x = THREE.MathUtils.clamp(this.aim.x + right * k, -0.7, 0.7);
    this.aim.y = THREE.MathUtils.clamp(this.aim.y - down * k, -0.7, 0.7);
    return true;
  }

  /** Middle of the sights on the target right now. */
  public get point(): { x: number; y: number } {
    const w = wander(this.gun, this.time, this.held, this.host.drunk);
    return { x: this.aim.x + w.x, y: this.aim.y + w.y + this.climb * RING };
  }

  /** Q, the left button or the fist. True if the press was meant for the range. */
  public shoot(): boolean {
    if (!this.on) return false;
    if (this.phase === 'choose') this.begin();
    if (this.phase !== 'shoot' || this.loading > 0) return true;
    const { gun, host } = this, p = this.point, a = this.random() * 6.283, r = Math.sqrt(-2 * Math.log(1 - this.random() * 0.98)) * gun.spread * RING * 0.6;
    const hole = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r };
    this.holes.push({ ...hole, points: points(hole.x, hole.y) });
    this.mark(this.holes.length - 1, hole);
    this.climb += gun.kick;
    this.flash = 1;
    if (gun.smoke) this.smoke = 1;
    host.shot(gun.bang, gun.smoke);
    if (this.holes.length < gun.shots) this.loading = gun.load;
    else [this.phase, this.wait] = ['over', AFTER];
    return true;
  }

  private get sum(): number {
    return this.holes.reduce((n, h) => n + h.points, 0);
  }

  private finish(): void {
    const { gun, host, sum } = this, most = gun.shots * 10, won = prize(sum, gun), best = readBest(settings.bestShots), record = sum > (best[gun.id] ?? 0);
    if (record) setSettings({ bestShots: writeBest({ ...best, [gun.id]: sum }) });
    host.cash += won;
    host.track('range_end', { gun: gun.id, points: sum });
    if (won) host.sound('done');
    host.banner(sum >= most * 0.95 ? tr('MAJSTROVSKÁ RUKA!', 'A MASTER SHOT!') : `${sum} / ${most} ${tr('bodov', 'points')}`,
      `${tr(gun.sk, gun.en)} • ${sum} / ${most}${won ? ` • + €${won}` : ''}${record ? ` • ${tr('REKORD!', 'YOUR BEST!')}` : ''}`, 4200);
    this.say(sum >= most * 0.85 ? tr('No toto! Hlásim vás do klubu.', 'Look at that! You should join the club.') : sum >= most * 0.5 ? tr('Slušné. Dýchajte pokojne.', 'Decent. Breathe calmly.') : tr('Terč je ten papier vpredu…', 'The target is that paper over there…'));
    this.back();
  }

  /** The hole in the real card, for everyone who looks there. */
  private mark(i: number, h: { x: number; y: number }): void {
    if (this.stand === null || Math.abs(h.x) > CARD.w / 2 || Math.abs(h.y) > CARD.h / 2) return;
    let m = this.marks[i];
    if (!m) {
      m = this.marks[i] = new THREE.Mesh(new THREE.CircleGeometry(0.0085, 10), new THREE.MeshBasicMaterial({ color: 0xf4f1e4 }));
      this.group.add(m);
    }
    m.position.copy(this.world.range!.at(STANDS[this.stand] - SIDE[this.gun.distance] - h.x, CARD.y + h.y, ROWS[this.gun.distance] - 0.012));
    m.rotation.y = RANGE.yaw + Math.PI;
    m.visible = true;
  }

  private say(text: string): void {
    this.says = text;
    this.saying = 4.5;
  }

  /** Where the eyes are, what they look at and through how narrow a view. */
  public get eye(): { from: THREE.Vector3; to: THREE.Vector3; fov: number } | null {
    const plan = this.world.range;
    if (this.stand === null || !plan) return null;
    const x = STANDS[this.stand];
    if (this.phase === 'choose') return { from: plan.at(x, 1.78, -1.1), to: plan.at(x, LEDGE, -0.33), fov: 58 };
    const p = this.point;
    return { from: plan.at(x, EYE, LINE + 0.95), to: plan.at(x - SIDE[this.gun.distance] - p.x, CARD.y + p.y, ROWS[this.gun.distance]), fov: this.gun.fov };
  }

  public update(dt: number, me: { x: number; z: number }, breathless: boolean): void {
    const { range: plan } = this.world;
    if (!plan) return;
    this.time += dt;
    this.saying -= dt;
    const away = Math.hypot(plan.keeper.x - me.x, plan.keeper.z - me.z);
    if (away < 60 && !this.keeper) {
      this.keeper = new Humanoid({ ...villagerLook(77), build: 'm', hairStyle: 'cap', beard: true, top: 0x3f5a3c, accent: 0xe8622c, sleeves: 'long', lower: 'trousers', bottoms: 0x4a4a3c });
      this.keeper.root.position.set(plan.keeper.x, plan.keeper.y, plan.keeper.z);
      this.keeper.root.rotation.y = plan.keeper.yaw;
      this.group.add(this.keeper.root);
    }
    if (this.keeper) {
      this.keeper.root.visible = away < 60 && !this.aiming;
      if (away < 60) {
        this.keeper.setDetail(away < 14);
        this.keeper.walk(this.time, 0, dt);
      }
    }
    const inside = this.world.roomAt(me.x, me.z)?.id === 'range';
    if (inside && !this.greeted) this.say(tr('Vitajte na strelnici! Postavte sa na stanovište.', 'Welcome to the range! Take a stand.'));
    this.greeted = inside;
    // Fast travel, a fight, an arrest
    if (this.stand !== null && Math.hypot(plan.stands[this.stand].x - me.x, plan.stands[this.stand].z - me.z) > 2.5) this.leave();
    this.lay();
    if (this.stand === null) return;
    this.peds.state.yaw = plan.yaw;
    this.held = breathless && this.phase === 'shoot' ? (this.held ?? 0) + dt : null;
    this.loading = Math.max(0, this.loading - dt);
    this.climb *= Math.exp(-dt * 4.2);
    this.smoke = Math.max(0, this.smoke - dt / 2.2);
    this.flash = Math.max(0, this.flash - dt * 6);
    if (this.phase === 'over' && (this.wait -= dt) <= 0) this.finish();
    this.sights ??= new Sights();
    this.sights.show(this.phase === 'choose' ? null : {
      scope: this.gun.scope, ring: RING / (2 * (ROWS[this.gun.distance] - LINE - 0.95) * Math.tan(THREE.MathUtils.degToRad(this.gun.fov / 2))), kick: this.flash, smoke: this.smoke ** 0.6,
      load: this.loading, holes: this.holes, left: this.gun.shots - this.holes.length,
    });
  }

  /** The chosen gun on the ledge. */
  private lay(): void {
    const id = this.stand !== null && this.phase === 'choose' ? this.gun.id : null;
    if (id && !this.models.has(id)) {
      const m = gunModel(id);
      this.models.set(id, m);
      this.group.add(m);
    }
    for (const [k, m] of this.models) {
      m.visible = k === id;
      if (!m.visible || this.stand === null) continue;
      const long = this.gun.distance !== 25;
      m.position.copy(this.world.range!.at(STANDS[this.stand] + (long ? 0.02 : 0), LEDGE + 0.02, -0.33));
      m.rotation.y = RANGE.yaw + 1.1;
      m.scale.setScalar(long ? 1 : 1.5);
    }
  }

  public panel(): PanelState | null {
    if (!this.on) return null;
    const { gun } = this, best = readBest(settings.bestShots)[gun.id], touch = touchOn();
    if (this.phase === 'choose') return {
      title: `🎯 ${tr(gun.sk, gun.en)}`, line: `${gun.distance} m • ${gun.shots} ${gun.shots < 5 ? tr('rany', 'rounds') : tr('rán', 'rounds')}${best ? ` • ${tr('rekord', 'best')} ${best}` : ''}`,
      note: touch ? tr(`Skok = iná zbraň • päsť = strieľať za €${FEE}`, `Jump = another gun • fist = shoot for €${FEE}`) : tr(`[Space] alebo [1]–[5] iná zbraň • [F] strieľať za €${FEE} • [X] odísť`, `[Space] or [1]–[5] another gun • [F] shoot for €${FEE} • [X] leave`),
    };
    const last = this.holes.at(-1);
    return {
      title: `🎯 ${tr(gun.sk, gun.en)} • ${gun.distance} m`, line: `${this.sum}${last ? `  (${last.points ? `+${last.points}` : tr('vedľa', 'a miss')})` : ''}`,
      note: this.loading > 0.5 ? tr('Nabíjam…', 'Loading…') : touch ? tr('Päsť = výstrel • beh = zadržať dych', 'Fist = fire • run = hold your breath') : tr('Ľavé tlačidlo = výstrel • [Shift] zadržať dych • [F] odložiť', 'Left button = fire • [Shift] hold your breath • [F] put it down'),
    };
  }

  public get leaving(): Hint | null {
    if (!this.on) return null;
    return this.phase === 'choose' ? { use: 'target', text: tr('Strieľať', 'Shoot') } : { use: 'hand', text: tr('Odložiť zbraň', 'Put the gun down') };
  }

  public speeches(): Speech[] {
    const k = this.world.range?.keeper;
    return k && this.keeper?.root.visible && this.saying > 0 ? [{ x: k.x, y: k.y + 2, z: k.z, text: this.says }] : [];
  }
}
