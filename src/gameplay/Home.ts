import * as THREE from 'three';
import type { PlayerAndPeds } from '../entities/PlayerAndPeds';
import { tr } from '../i18n';
import { setSettings, settings, touchOn } from '../settings';
import type { PanelState } from '../ui/GamePanel';
import type { Hint } from '../ui/Icons';
import { alongBench } from '../entities/Drunks';
import { BLACKOUT_BENCH } from '../places';
import type { GajaryWorld } from '../world/GajaryWorld';
import { Kit } from '../world/Kit';
import { lettering } from '../world/Lettering';
import type { HomePlan } from '../world/Venues';
import { HOUSE, MEAL, MEALS, morning } from './BarRules';
import { Television, type Outlook } from './Television';

interface Household {
  cash: number;
  readonly hour: number;
  readonly day: number;
  readonly outlook: Outlook;
  setHour(hour: number): void;
  sober(): void;
  place(x: number, z: number, yaw?: number): void;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'done' | 'eat' | 'click'): void;
  track(event: string): void;
}

/** A place the player can buy. Whatever comes to be for sale belongs into `Home.estates`, then both maps show it. */
export interface Estate {
  x: number;
  z: number;
  sk: string;
  en: string;
  price: number;
  own: boolean;
}

/** Seconds until the picture is black, and until it is back. */
const DARK = 0.9, LIGHT = 2.4;

/** The house one can buy, with bed, refrigerator and television, and how one wakes up after a night or after far too much to drink. */
export class Home {
  public readonly group = new THREE.Group();
  private readonly tv: Television | null = null;
  private readonly board = new THREE.Group();
  private readonly plan: HomePlan | null;
  /** On the sofa, or lying in bed or on a bench in front of the church. */
  private doing: 'sofa' | 'lying' | null = null;
  private up = { x: 0, z: 0 };
  /** Falling asleep: what happens while it is dark. */
  private nap: { t: number; then: (() => void) | null } | null = null;
  private meals = { day: -1, eaten: 0 };
  private readonly shade = document.getElementById('nap');

  constructor(private readonly world: GajaryWorld, private readonly peds: PlayerAndPeds, private readonly host: Household) {
    this.plan = world.home;
    if (!this.plan) return;
    const { tv, board } = this.plan;
    this.tv = new Television(tv.w, tv.h);
    this.tv.mesh.position.set(tv.x, tv.y, tv.z);
    this.tv.mesh.rotation.y = tv.yaw;
    this.board.position.set(board.x, 0, board.z);
    this.board.rotation.y = board.yaw;
    const wood = new THREE.MeshLambertMaterial({ color: 0x7a5636 });
    for (const x of [-0.6, 0.6]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.7, 0.08), wood);
      post.position.set(x, 0.85, -0.05);
      this.board.add(post);
    }
    const g = new Kit().at(0, 0, 0);
    lettering(this.board, g, ['NA PREDAJ'], 1.5, 0.42, 0, 1.3, 0, '#f4f1e8', '#b3202c');
    lettering(this.board, g, [`€${HOUSE}`], 1.5, 0.36, 0, 0.94, 0, '#b3202c', '#ffffff');
    this.group.add(this.tv.mesh, this.board);
  }

  /** What there is to buy, or already belongs to the player, for the maps. */
  public get estates(): Estate[] {
    if (!this.plan) return [];
    const { x, z } = this.plan.board;
    return [{ x, z, sk: 'Dom na Pivovare', en: 'House in Pivovar', price: HOUSE, own: settings.house }];
  }

  public get busy(): boolean {
    return this.doing !== null || this.nap !== null;
  }

  /** Where the camera stands while the player watches television. */
  public get eye(): { from: THREE.Vector3Like; to: THREE.Vector3Like } | null {
    if (this.doing !== 'sofa' || !this.plan) return null;
    const { x, y, z, yaw } = this.plan.tv;
    return { from: { x: x + Math.sin(yaw) * 1.25, y: y + 0.05, z: z + Math.cos(yaw) * 1.25 }, to: { x, y, z } };
  }

  private inside(x: number, z: number): boolean {
    return this.world.roomAt(x, z)?.id === 'home';
  }

  private thing(x: number, z: number): 'board' | 'bed' | 'fridge' | 'sofa' | null {
    const { plan } = this, near = (p: { x: number; z: number }, r: number) => Math.hypot(p.x - x, p.z - z) < r;
    if (!plan) return null;
    if (!settings.house && near(plan.board, 1.8)) return 'board';
    if (!this.inside(x, z)) return null;
    return near(plan.bed.up, 1.4) || near(plan.bed, 1.4) ? 'bed' : near(plan.fridge, 0.95) ? 'fridge' : near(plan.sofa, 1.7) ? 'sofa' : null;
  }

  public prompt(x: number, z: number): Hint | null {
    const at = this.thing(x, z);
    if (at === 'board') return { use: 'key', text: `${tr('Kúpiť dom', 'Buy the house')} (€${HOUSE})` };
    if (at && !settings.house) return { use: 'key', text: tr('Dom je na predaj — tabuľa stojí pred ním', 'The house is for sale — the board is in front of it') };
    if (at === 'bed') return { use: 'wake', text: tr('Vyspať sa do rána', 'Sleep until morning') };
    if (at === 'fridge') return { use: 'basket', text: tr('Najesť sa', 'Have something to eat') };
    if (at === 'sofa') return { use: 'tv', text: tr('Pozerať telku', 'Watch TV') };
    return null;
  }

  /** F. True if there was something to do here. */
  public use(x: number, z: number): boolean {
    const { host, plan } = this;
    if (this.nap) return true;
    if (this.doing) return this.rise();
    const at = this.thing(x, z);
    if (!at || !plan) return false;
    if (at === 'board') this.buy();
    else if (!settings.house) host.banner(tr('NIE JE TVOJ', 'NOT YOURS'), tr(`Kúpiš ho pri tabuli pred domom za €${HOUSE}`, `You can buy it at the board outside for €${HOUSE}`), 2400);
    else if (at === 'bed') this.sleep(() => {
      host.setHour(morning(host.hour));
      this.lie(plan.bed, plan.bed.up);
      host.banner(tr('DOBRÉ RÁNO!', 'GOOD MORNING!'), tr('Doma sa spí najlepšie • {heart} 100', 'There is no bed like your own • {heart} 100'), 2600);
    });
    else if (at === 'fridge') this.eat();
    else {
      this.doing = 'sofa';
      this.up = plan.sofa.up;
      this.peds.chair = { x: plan.sofa.x, z: plan.sofa.z, y: plan.sofa.y, yaw: plan.sofa.yaw, sip: 0 };
      host.sound('click');
      host.track('tv');
    }
    return true;
  }

  private buy(): void {
    const { host } = this;
    if (host.cash < HOUSE) return host.banner(tr('MÁLO PEŇAZÍ', 'NOT ENOUGH MONEY'), tr(`Dom stojí €${HOUSE}. Zarobíš si na misiách, na poli aj na pretekoch.`, `The house costs €${HOUSE}. Missions, field work and races pay.`), 3000);
    host.cash -= HOUSE;
    setSettings({ house: true });
    host.sound('done');
    host.track('house');
    host.banner(tr('DOM JE TVOJ!', 'THE HOUSE IS YOURS!'), tr('Vyspi sa, najedz sa, pozri si telku', 'Sleep, eat, watch TV'), 4000);
  }

  private eat(): void {
    const { host, meals } = this;
    if (meals.day !== host.day) [meals.day, meals.eaten] = [host.day, 0];
    if (meals.eaten >= MEALS) return host.banner(tr('PRÁZDNA CHLADNIČKA', 'THE REFRIGERATOR IS EMPTY'), tr('Zajtra bude zas plná', 'It will be full again tomorrow'), 2000);
    meals.eaten++;
    this.peds.state.hp = Math.min(100, this.peds.state.hp + MEAL);
    host.sound('eat');
    host.banner(tr('DOBRÚ CHUŤ!', 'ENJOY YOUR MEAL!'), `${[tr('Chlieb s masťou a cibuľou', 'Bread with lard and onion'), tr('Zemiakové placky', 'Potato pancakes'), tr('Párky s horčicou', 'Sausages with mustard')][meals.eaten - 1]} • {heart} + ${MEAL}`, 2000);
  }

  /** Far too much to drink: hours later in one's own bed, or on the table in front of the church. */
  public blackout(done: () => void): void {
    this.sleep(() => {
      done();
      if (settings.house && this.plan) this.lie(this.plan.bed, this.plan.bed.up);
      else {
        const bench = alongBench(this.world.index, [BLACKOUT_BENCH.x, BLACKOUT_BENCH.z]);
        this.lie(bench, bench.up);
      }
    });
  }

  /** The picture goes dark, `then` happens, and it is light again: for a ride nobody has to watch. */
  public fade(then: () => void): void {
    this.nap = { t: 0, then };
  }

  private sleep(then: () => void): void {
    this.nap = { t: 0, then: () => { this.host.sober(); this.peds.state.hp = 100; then(); } };
  }

  private lie(bed: { x: number; y: number; z: number; yaw: number }, up: { x: number; z: number }): void {
    this.host.place(bed.x, bed.z, bed.yaw);
    this.peds.bed = { x: bed.x, y: bed.y, z: bed.z, yaw: bed.yaw };
    this.doing = 'lying';
    this.up = up;
  }

  /** Off the sofa, out of bed. */
  private rise(): true {
    this.leave();
    this.host.place(this.up.x, this.up.z);
    return true;
  }

  /** Something else has carried the player away, or they get up. */
  public leave(): void {
    if (this.doing) this.peds.chair = this.peds.bed = null;
    this.doing = null;
  }

  /** Space on the sofa. */
  public zap(): void {
    if (this.doing !== 'sofa') return;
    this.tv?.zap(1);
    this.host.sound('click');
  }

  public get leaving(): Hint | null {
    return this.doing && !this.nap ? { use: 'exit', text: tr('Vstať', 'Get up') } : null;
  }

  public get watching(): boolean {
    return this.doing === 'sofa';
  }

  public panel(): PanelState | null {
    if (this.doing !== 'sofa' || !this.tv) return null;
    return { title: tr('TELKA', 'TELEVISION'), line: this.tv.now, note: touchOn() ? tr('Skok = iný program', 'Jump = another channel') : tr('[Space] iný program • [F] vstať', '[Space] another channel • [F] get up') };
  }

  public update(dt: number, me: { x: number; z: number }, moving: boolean): void {
    this.board.visible = !settings.house;
    const { nap } = this;
    if (nap) {
      nap.t += dt;
      if (nap.t >= DARK && nap.then) {
        const { then } = nap;
        nap.then = null;
        then();
      }
      if (nap.t >= LIGHT) this.nap = null;
    }
    if (this.shade) this.shade.style.opacity = nap ? String(Math.max(0, Math.min(1, nap.t / DARK, (LIGHT - nap.t) / (LIGHT - DARK) * 1.4))) : '0';
    if (this.doing === 'lying' && moving && !this.nap) this.rise();
    const spot = this.doing === 'sofa' ? this.peds.chair : this.peds.bed;
    // Fast travel
    if (this.doing && !nap && (!spot || Math.hypot(spot.x - me.x, spot.z - me.z) > 3)) this.leave();
    this.tv?.update(dt, Math.hypot(this.tv.mesh.position.x - me.x, this.tv.mesh.position.z - me.z) < 30, settings.house, this.host.outlook);
  }
}
