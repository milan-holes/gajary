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
import { MEAL, MEALS, morning } from './BarRules';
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

/** One of the homes: its plan, what belongs to it, and its words. */
interface Place {
  plan: HomePlan;
  tv: Television;
  board: THREE.Group;
  /** Light in the windows of a flat. */
  sky: THREE.MeshBasicMaterial | null;
  key: 'house' | 'flat';
  sk: string;
  en: string;
}

const NIGHT = new THREE.Color(0x141d30), DAY = new THREE.Color(0xc4dcec);

/** The house and the flat one can buy, with bed, refrigerator and television, and how one wakes up after a night or after far too much to drink. */
export class Home {
  public readonly group = new THREE.Group();
  private readonly places: Place[];
  /** The one the player sits or lies in. */
  private here: Place | null = null;
  /** On the sofa, or lying in bed or on a bench in front of the church. */
  private doing: 'sofa' | 'lying' | null = null;
  private up = { x: 0, z: 0 };
  /** Falling asleep: what happens while it is dark. */
  private nap: { t: number; then: (() => void) | null } | null = null;
  private meals = { day: -1, eaten: 0 };
  private readonly shade = document.getElementById('nap');

  constructor(private readonly world: GajaryWorld, private readonly peds: PlayerAndPeds, private readonly host: Household) {
    this.places = [
      ...(world.home ? [this.furnish(world.home, 'house', 'Dom na Pivovare', 'House in Pivovar')] : []),
      ...(world.flat ? [this.furnish(world.flat, 'flat', 'Byt pri spoločenskom dome', 'Flat by the community hall')] : []),
    ];
  }

  private furnish(plan: HomePlan, key: Place['key'], sk: string, en: string): Place {
    const tv = new Television(plan.tv.w, plan.tv.h), board = new THREE.Group();
    tv.mesh.position.set(plan.tv.x, plan.tv.y, plan.tv.z);
    tv.mesh.rotation.y = plan.tv.yaw;
    board.position.set(plan.board.x, 0, plan.board.z);
    board.rotation.y = plan.board.yaw;
    const wood = new THREE.MeshLambertMaterial({ color: 0x7a5636 });
    for (const x of [-0.6, 0.6]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.7, 0.08), wood);
      post.position.set(x, 0.85, -0.05);
      board.add(post);
    }
    const g = new Kit().at(0, 0, 0);
    lettering(board, g, [key === 'flat' ? 'BYT NA PREDAJ' : 'NA PREDAJ'], 1.5, 0.42, 0, 1.3, 0, '#f4f1e8', '#b3202c');
    lettering(board, g, [`€${plan.price}`], 1.5, 0.36, 0, 0.94, 0, '#b3202c', '#ffffff');
    this.group.add(tv.mesh, board);
    const sky = plan.panes ? new THREE.MeshBasicMaterial() : null;
    for (const p of plan.panes ?? []) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), sky!);
      pane.position.set(p.x, p.y, p.z);
      pane.rotation.y = p.yaw;
      this.group.add(pane);
    }
    return { plan, tv, board, sky, key, sk, en };
  }

  /** What there is to buy, or already belongs to the player, for the maps. */
  public get estates(): Estate[] {
    return this.places.map(({ plan: { board, price }, key, sk, en }) => ({ x: board.x, z: board.z, sk, en, price, own: settings[key] }));
  }

  /** The nearest home that belongs to the player. */
  private own(): Place | null {
    const { x, z } = this.peds.state, away = (p: Place) => Math.hypot(p.plan.board.x - x, p.plan.board.z - z);
    return this.places.filter((p) => settings[p.key]).sort((a, b) => away(a) - away(b))[0] ?? null;
  }

  public get busy(): boolean {
    return this.doing !== null || this.nap !== null;
  }

  /** Where the camera stands while the player watches television. */
  public get eye(): { from: THREE.Vector3Like; to: THREE.Vector3Like } | null {
    if (this.doing !== 'sofa' || !this.here) return null;
    const { x, y, z, yaw } = this.here.plan.tv;
    return { from: { x: x + Math.sin(yaw) * 1.25, y: y + 0.05, z: z + Math.cos(yaw) * 1.25 }, to: { x, y, z } };
  }

  /** What there is to do at a place, and in which home. */
  private thing(x: number, z: number): { place: Place; what: 'board' | 'bed' | 'fridge' | 'sofa' | 'street' | 'hall' } | null {
    const near = (p: { x: number; z: number }, r: number) => Math.hypot(p.x - x, p.z - z) < r, room = this.world.roomAt(x, z)?.id;
    for (const place of this.places) {
      const { plan, key } = place;
      if (!settings[key] && near(plan.board, 1.8)) return { place, what: 'board' };
      if (plan.way && near(plan.way.street, 1.5) && room === undefined) return { place, what: 'street' };
      if (room !== plan.id) continue;
      if (plan.way && near(plan.way.hall, 0.8)) return { place, what: 'hall' };
      const what = near(plan.bed.up, 1.4) || near(plan.bed, 1.4) ? 'bed' : near(plan.fridge, 0.95) ? 'fridge' : near(plan.sofa, 1.7) ? 'sofa' : null;
      if (what) return { place, what };
    }
    return null;
  }

  public prompt(x: number, z: number): Hint | null {
    const at = this.thing(x, z);
    if (!at) return null;
    const { place: { plan, key }, what } = at, flat = key === 'flat';
    if (what === 'board') return { use: 'key', text: `${flat ? tr('Kúpiť byt', 'Buy the flat') : tr('Kúpiť dom', 'Buy the house')} (€${plan.price})` };
    if (!settings[key]) return { use: 'key', text: flat ? tr('Byt na druhom poschodí je na predaj — tabuľa stojí vedľa', 'The flat on the second floor is for sale — the board is beside the door') : tr('Dom je na predaj — tabuľa stojí pred ním', 'The house is for sale — the board is in front of it') };
    if (what === 'street') return { use: 'house', text: tr('Hore do svojho bytu', 'Up to your flat') };
    if (what === 'hall') return { use: 'exit', text: tr('Dolu pred bytovku', 'Down to the street') };
    if (what === 'bed') return { use: 'wake', text: tr('Vyspať sa do rána', 'Sleep until morning') };
    if (what === 'fridge') return { use: 'basket', text: tr('Najesť sa', 'Have something to eat') };
    return { use: 'tv', text: tr('Pozerať telku', 'Watch TV') };
  }

  /** F. True if there was something to do here. */
  public use(x: number, z: number): boolean {
    const { host } = this;
    if (this.nap) return true;
    if (this.doing) return this.rise();
    const at = this.thing(x, z);
    if (!at) return false;
    const { place, what } = at, { plan, key } = place;
    if (what === 'board') this.buy(place);
    else if (!settings[key]) host.banner(tr('NIE JE TVOJ', 'NOT YOURS'), key === 'flat'
      ? tr(`Kľúče dostaneš pri tabuli za €${plan.price}. Teta z prízemia ťa už sleduje.`, `You get the keys at the board for €${plan.price}. The lady on the ground floor is already watching you.`)
      : tr(`Kúpiš ho pri tabuli pred domom za €${plan.price}`, `You can buy it at the board outside for €${plan.price}`), 2400);
    else if (what === 'street' || what === 'hall') this.stairs(plan.way![what === 'street' ? 'hall' : 'street'], what === 'street');
    else if (what === 'bed') this.sleep(() => {
      host.setHour(morning(host.hour));
      this.here = place;
      this.lie(plan.bed, plan.bed.up);
      host.banner(tr('DOBRÉ RÁNO!', 'GOOD MORNING!'), tr('Doma sa spí najlepšie • {heart} 100', 'There is no bed like your own • {heart} 100'), 2600);
    });
    else if (what === 'fridge') this.eat();
    else {
      this.doing = 'sofa';
      this.here = place;
      this.up = plan.sofa.up;
      this.peds.chair = { x: plan.sofa.x, z: plan.sofa.z, y: plan.sofa.y, yaw: plan.sofa.yaw, sip: 0 };
      host.sound('click');
      host.track('tv');
    }
    return true;
  }

  /** The staircase is dark, and the lift has been out of order since 1987: nobody sees more of it. */
  private stairs(to: { x: number; z: number; yaw: number }, up: boolean): void {
    this.host.sound('click');
    this.fade(() => {
      this.put(to.x, to.z, to.yaw);
      this.host.banner(up ? tr('DRUHÉ POSCHODIE', 'SECOND FLOOR') : tr('PRED BYTOVKOU', 'IN THE STREET'), up ? tr('Výťah nejde od roku 1987', 'The lift has been out of order since 1987') : tr('Suseda zavrela okno. Pomaly.', 'A neighbour closed her window. Slowly.'), 2200);
    });
  }

  /** On the floor there, however high it is. */
  private put(x: number, z: number, yaw?: number): void {
    this.host.place(x, z, yaw);
    this.peds.state.y = this.world.floorHeight(x, z);
  }

  private buy({ plan: { price }, key }: Place): void {
    const { host } = this, flat = key === 'flat';
    if (host.cash < price) return host.banner(tr('MÁLO PEŇAZÍ', 'NOT ENOUGH MONEY'), flat
      ? tr(`Byt stojí €${price}. Banka ti hypotéku nedá, poznajú ťa.`, `The flat costs €${price}. The bank will not give you a mortgage, they know you.`)
      : tr(`Dom stojí €${price}. Zarobíš si na misiách, na poli aj na pretekoch.`, `The house costs €${price}. Missions, field work and races pay.`), 3000);
    host.cash -= price;
    setSettings(flat ? { flat: true } : { house: true });
    host.sound('done');
    host.track(key);
    if (flat) host.banner(tr('BYT JE TVOJ!', 'THE FLAT IS YOURS!'), tr('Druhé poschodie, okná na školu. Vojdi hnedými dverami.', 'Second floor, windows towards the school. Go in by the brown door.'), 4000);
    else host.banner(tr('DOM JE TVOJ!', 'THE HOUSE IS YOURS!'), tr('Vyspi sa, najedz sa, pozri si telku', 'Sleep, eat, watch TV'), 4000);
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
      const home = this.here = this.own();
      if (home) this.lie(home.plan.bed, home.plan.bed.up);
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
    this.put(bed.x, bed.z, bed.yaw);
    this.peds.bed = { x: bed.x, y: bed.y, z: bed.z, yaw: bed.yaw };
    this.doing = 'lying';
    this.up = up;
  }

  /** Off the sofa, out of bed. */
  private rise(): true {
    this.leave();
    this.put(this.up.x, this.up.z);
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
    this.here?.tv.zap(1);
    this.host.sound('click');
  }

  public get leaving(): Hint | null {
    return this.doing && !this.nap ? { use: 'exit', text: tr('Vstať', 'Get up') } : null;
  }

  public get watching(): boolean {
    return this.doing === 'sofa';
  }

  public panel(): PanelState | null {
    if (this.doing !== 'sofa' || !this.here) return null;
    return { title: tr('TELKA', 'TELEVISION'), line: this.here.tv.now, note: touchOn() ? tr('Skok = iný program', 'Jump = another channel') : tr('[Space] iný program • [F] vstať', '[Space] another channel • [F] get up') };
  }

  public update(dt: number, me: { x: number; z: number }, moving: boolean): void {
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
    for (const { tv, board, sky, key } of this.places) {
      board.visible = !settings[key];
      sky?.color.lerpColors(NIGHT, DAY, Math.max(0, Math.min(1, (6.8 - Math.abs(this.host.hour - 13)) / 1.6)));
      tv.update(dt, Math.hypot(tv.mesh.position.x - me.x, tv.mesh.position.z - me.z) < 30, settings[key], this.host.outlook);
    }
  }
}
