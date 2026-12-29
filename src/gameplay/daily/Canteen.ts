import * as THREE from 'three';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { blob, join, paint } from '../../entities/Shapes';
import { tr } from '../../i18n';
import type { Hint } from '../../ui/Icons';
import type { PanelState } from '../../ui/GamePanel';
import type { Actor } from '../feasts/Scene';
import { isWeekend, weekday } from '../league/LeagueRules';
import { LUNCH, SOUPS, lunchOn, serving, type Bite, type Lunch } from './CanteenRules';
import { DailyScene, type DailyHost } from './DailyScene';
import { child } from './SchoolKids';

type Pt = [number, number];
const ID = 1459934438, HATCH = 18.4;
/** Tables of world/SchoolRooms.ts, in the frame of the house. */
const TABLES: Pt[] = [2.6, 6.55, 10.5].flatMap((x) => [2.6, 5.9, 9.2, 12.4].filter((z) => z < 12 || x === 6.55).map((z): Pt => [x, z]));
/** Seconds for one lunch, and how many spoonfuls that is. */
const EATING = 9, SPOONS = 6;

const CHINA = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

/** One dish, in the middle of its plate. */
function plateful(bites: Bite[]): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const disc = (r: number, h: number, x: number, y: number, z: number, c: number, n = 14) => parts.push(paint(new THREE.CylinderGeometry(r * 0.94, r, h, n).translate(x, y + h / 2, z), c));
  for (const [shape, c, x, z, size] of bites) {
    const dark = new THREE.Color(c).multiplyScalar(0.84).getHex();
    if (shape === 'pool') disc(size, 0.008, x, 0.012, z, c);
    else if (shape === 'heap') parts.push(blob(size, size * 0.55, size, [x, 0.014, z], c, 12));
    else if (shape === 'slices') for (let i = 0; i < 4; i++) parts.push(paint(new THREE.CylinderGeometry(size, size, 0.014, 14).rotateX(Math.PI / 2 - 0.35).translate(x, 0.035, z - 0.045 + i * 0.026), i % 2 ? c : 0xe2d9bf));
    else if (shape === 'cubes') for (let i = 0; i < 7; i++) parts.push(paint(new THREE.BoxGeometry(size * 0.5, size * 0.45, size * 0.5).rotateY(i).translate(x + Math.cos(i * 2.4) * size * 0.8, 0.02 + size * 0.2 + (i % 3) * 0.006, z + Math.sin(i * 2.4) * size * 0.8), i % 2 ? c : dark));
    else if (shape === 'rolls') for (let i = 0; i < 15; i++) parts.push(paint(new THREE.CapsuleGeometry(0.009, 0.034, 3, 7).rotateZ(Math.PI / 2).rotateY(i * 1.3).translate(x + Math.cos(i * 2.4) * size * (0.25 + (i % 4) * 0.22), 0.024 + (i % 3) * 0.013, z + Math.sin(i * 2.4) * size * (0.25 + (i % 4) * 0.22)), i % 2 ? c : dark));
    else if (shape === 'egg') parts.push(blob(size, size * 0.55, size * 0.8, [x, 0.022, z], c, 12), blob(size * 0.5, size * 0.3, size * 0.45, [x, 0.022 + size * 0.38, z], 0xf0a92a, 10));
    else if (shape === 'fillet') parts.push(paint(new THREE.BoxGeometry(size * 1.1, 0.018, size * 2.2).rotateY(0.2).translate(x, 0.022, z), c), paint(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 10).translate(x, 0.034, z), 0xf2e04a));
    else if (shape === 'buns') for (let i = 0; i < 7; i++) { const r = i ? size * 0.78 : 0; parts.push(blob(0.027, 0.023, 0.027, [x + Math.cos(i * 1.047) * r, 0.03, z + Math.sin(i * 1.047) * r], c, 9), blob(0.02, 0.008, 0.02, [x + Math.cos(i * 1.047) * r, 0.048, z + Math.sin(i * 1.047) * r], dark, 8)); }
    else for (let i = 0; i < 26; i++) { const r = size * Math.sqrt(((i * 7) % 26) / 26); parts.push(paint(new THREE.BoxGeometry(0.007, 0.006, 0.007).translate(x + Math.cos(i * 2.4) * r, 0.055 - r * 0.28, z + Math.sin(i * 2.4) * r), c)); }
  }
  return join(parts);
}

/** The tray with plate, soup and tea; `food` shrinks while somebody eats. */
export function tray(lunch: Lunch, soup: number): { thing: THREE.Group; food: THREE.Object3D } {
  const thing = new THREE.Group(), round = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: number) => paint(new THREE.CylinderGeometry(r1, r0, h, 18).translate(x, y + h / 2, z), c);
  thing.add(new THREE.Mesh(join([
    paint(new THREE.BoxGeometry(0.42, 0.014, 0.31).translate(0, 0.007, 0), 0x9a6a42), ...[-1, 1].flatMap((s) => [paint(new THREE.BoxGeometry(0.42, 0.018, 0.012).translate(0, 0.018, s * 0.15), 0x865a36), paint(new THREE.BoxGeometry(0.012, 0.018, 0.31).translate(s * 0.205, 0.018, 0), 0x865a36)]),
    round(0.08, 0.125, 0.014, -0.06, 0.014, -0.01, 0xf6f7f7), round(0.045, 0.065, 0.04, 0.13, 0.014, 0.06, 0xf0f1ee), round(0.058, 0.058, 0.004, 0.13, 0.053, 0.06, soup),
    round(0.032, 0.036, 0.08, 0.14, 0.014, -0.08, 0xd8a24a), paint(new THREE.BoxGeometry(0.012, 0.004, 0.17).translate(-0.19, 0.02, 0), 0xc9ced2), paint(new THREE.BoxGeometry(0.016, 0.004, 0.17).translate(0.07, 0.02, -0.02), 0xc9ced2),
  ]), CHINA));
  const food = new THREE.Mesh(plateful(lunch.plate), CHINA);
  food.position.set(-0.06, 0.012, -0.01);
  thing.add(food);
  return { thing, food };
}

/** The school canteen at noon: a cook at the hatch, children at the tables, and a tray for whoever pays for a guest's lunch. */
export class Canteen extends DailyScene {
  private readonly at: (x: number, z: number) => Pt;
  private readonly yaw: number;
  private cook: Actor | null = null;
  private eaters: Actor[] = [];
  private readonly plates = new THREE.Group();
  /** Seats the children have left free. */
  private seats: { x: number; z: number; yaw: number; tx: number; tz: number }[] = [];
  private mine: { lunch: Lunch; thing: THREE.Group; food: THREE.Object3D; k: number | null } | null = null;
  private had = 0;
  private hadOn = -1;

  /** `pts`: outline of the canteen. */
  constructor(host: DailyHost, pts: Pt[]) {
    const nw = pts.reduce((a, b) => (b[1] < a[1] ? b : a)), ne = pts.filter((p) => p !== nw).reduce((a, b) => (b[1] < a[1] ? b : a)), yaw = Math.atan2(-(ne[1] - nw[1]), ne[0] - nw[0]), c = Math.cos(yaw), s = Math.sin(yaw);
    const at = (x: number, z: number): Pt => [nw[0] + x * c + z * s, nw[1] - x * s + z * c], [mx, mz] = at(6.5, 11);
    super(host, { x: mx, z: mz }, 32);
    [this.at, this.yaw] = [at, yaw];
    this.group.add(this.plates);
  }

  public static of(host: DailyHost): Canteen | null {
    const b = host.world.mapData.buildings.find((q) => q.id === ID);
    return b ? new Canteen(host, b.pts) : null;
  }

  public due(hour: number): boolean {
    return !isWeekend(this.host.day) && hour >= LUNCH.from - 1.5 && hour < LUNCH.to + 0.5;
  }

  public override away(me: { x: number; z: number }): number {
    return super.away(me) * 2.5;
  }

  /** A place in the frame of the house. */
  private local(x: number, z: number): Pt {
    const [ox, oz] = this.at(0, 0), c = Math.cos(this.yaw), s = Math.sin(this.yaw), dx = x - ox, dz = z - oz;
    return [dx * c - dz * s, dx * s + dz * c];
  }

  protected people(): void {
    const { host } = this, menu = lunchOn(host.day), soup = SOUPS[weekday(host.day)]?.[2] ?? 0xe0b848;
    const [cx, cz] = this.at(6.2, HATCH + 0.8);
    this.cook = this.actor(new Humanoid({ ...villagerLook(1451), build: 'f', height: 1.66, girth: 1.24, hairStyle: 'scarf', top: 0xf4f4f0, accent: 0xf4f4f0, sleeves: 'short', bottoms: 0xdfe6ea, lower: 'skirt' }), cx, cz, this.yaw + Math.PI, 'stand');
    this.cook.pose = (b, t) => b.ladle(t);
    this.eaters = [];
    this.seats = [];
    this.plates.clear();
    TABLES.forEach(([tx, tz], t) => [-0.6, 0, 0.6].forEach((e, i) => [-1, 1].forEach((side) => {
      const k = t * 6 + i * 2 + (side > 0 ? 1 : 0), [x, z] = this.at(tx + e, tz + side * 0.72), yaw = this.yaw + (side > 0 ? Math.PI : 0), [px, pz] = this.at(tx + e, tz + side * 0.2);
      // Those who eat sit together at the tables by the window
      if (!menu || (k * 5 + 1) % 7 > 1 || !serving(host.day, host.hour)) return void this.seats.push({ x, z, yaw, tx: px, tz: pz });
      const a = this.actor(child(160 + k, false, 1.25 + ((k * 3) % 5) * 0.06), x, z, yaw, 'sit');
      a.pose = (b, time) => { if (Math.floor(time / 7 + k) % 4) b.spoon((time * 0.45 + k * 0.3) % 1); };
      this.eaters.push(a);
      const { thing } = tray(menu[k % 2], soup);
      thing.position.set(px, host.world.floorHeight(px, pz) + 0.75, pz);
      thing.rotation.y = yaw + Math.PI;
      this.plates.add(thing);
    })));
  }

  protected step(dt: number): void {
    const { mine, host } = this;
    if (!mine) return;
    if (mine.k === null) {
      // Carried off by something else: the tray stays behind
      if (host.peds.carrying !== 'box' || !mine.thing.parent) this.drop();
      return;
    }
    if (!this.held) return this.drop();
    if (mine.k >= 1) return;
    const before = Math.floor(mine.k * SPOONS);
    mine.k = Math.min(1, mine.k + dt / EATING);
    mine.food.scale.setScalar(Math.max(0.02, 1 - mine.k));
    if (Math.floor(mine.k * SPOONS) !== before && before % 2) host.sound('clink');
    if (mine.k < 1) return;
    this.had++;
    host.heal(mine.lunch.hp);
    host.sound('done');
    host.banner(this.had < 2 ? tr('NAJEDENÝ AKO ZA MLADA', 'FED LIKE A SCHOOLCHILD') : tr('A DUPĽA!', 'AND SECONDS!'), `${tr(mine.lunch.sk, mine.lunch.en)} • {heart} + ${mine.lunch.hp}`, 3200);
    if (this.cook) this.say(this.cook, this.had < 2 ? tr('Chutilo? Príď si po dupľu, tá je zadarmo!', 'Did you like it? Come for seconds, they are free!') : tr('To je radosť, takto keď niekto je!', 'What a joy to see somebody eat like that!'), 4);
  }

  private drop(): void {
    if (this.host.peds.carrying === 'box') this.host.peds.carrying = null;
    this.mine?.thing.removeFromParent();
    this.mine = null;
  }

  public override get busy(): boolean {
    return this.held;
  }

  public override leave(): void {
    if (this.held) this.free();
    this.drop();
  }

  public override panel(): PanelState | null {
    const m = this.mine;
    if (!m || m.k === null) return null;
    return { title: tr('Školský obed', 'School lunch'), line: tr(m.lunch.sk, m.lunch.en), note: m.k < 1 ? tr('Lyžica za mamu, lyžica za ocka…', 'One spoon for mum, one spoon for dad…') : tr('Prázdny tanier. Zajtra bude pekne.', 'A clean plate. Tomorrow the sun will shine.') };
  }

  /** The dish the player stands in front of at the hatch: the left half of it is the first one. */
  private hatch(x: number, z: number): 0 | 1 | null {
    const [lx, lz] = this.local(x, z);
    if (lx < 4 || lx > 9.8 || lz < HATCH - 1.9 || lz > HATCH) return null;
    return lx < 6.9 ? 0 : 1;
  }

  private seat(x: number, z: number): Canteen['seats'][number] | null {
    let best = 1, found: Canteen['seats'][number] | null = null;
    for (const s of this.seats) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < best) [best, found] = [d, s];
    }
    return found;
  }

  private get price(): number {
    return this.hadOn === this.host.day && this.had === 1 ? 0 : LUNCH.price;
  }

  public prompt(x: number, z: number): Hint | null {
    if (this.mine) return this.mine.k === null && this.seat(x, z) ? { use: 'pot', text: tr('Sadnúť si a najesť sa', 'Sit down and eat') } : null;
    const h = this.hatch(x, z);
    if (h === null) return null;
    const { day, hour } = this.host, menu = lunchOn(day);
    if (!menu || !serving(day, hour)) return { use: 'pot', text: tr('Výdaj obedov 10:30 – 14:30', 'Lunch is served 10:30 – 14:30') };
    return { use: 'pot', text: `${tr('Obed', 'Lunch')} ${h + 1}: ${tr(menu[h].sk, menu[h].en)} (${this.price ? `€${this.price}` : tr('dupľa zadarmo', 'seconds for free')})` };
  }

  public use(x: number, z: number): boolean {
    const { host, mine } = this;
    if (this.held) {
      this.leave();
      return true;
    }
    if (mine) {
      const s = this.seat(x, z);
      if (!s) return false;
      host.peds.carrying = null;
      mine.k = 0;
      this.group.add(mine.thing);
      mine.thing.position.set(s.tx, host.world.floorHeight(s.tx, s.tz) + 0.75, s.tz);
      mine.thing.rotation.set(0, s.yaw + Math.PI, 0);
      this.hold(s.x, s.z, s.yaw, (body, time) => { body.sit(time, 0.47); if (this.mine && this.mine.k! < 1) body.spoon((this.mine.k! * SPOONS) % 1); });
      return true;
    }
    const h = this.hatch(x, z);
    if (h === null) return false;
    const menu = lunchOn(host.day);
    if (!menu || !serving(host.day, host.hour)) {
      host.banner(tr('VÝDAJ JE ZATVORENÝ', 'THE HATCH IS CLOSED'), tr('Navarené je v pracovné dni od 10:30 do 14:30.', 'Lunch is ready on weekdays from 10:30 to 14:30.'), 2200);
      return true;
    }
    if (this.hadOn !== host.day) [this.had, this.hadOn] = [0, host.day];
    const { price } = this;
    if (this.had >= LUNCH.most) {
      if (this.cook) this.say(this.cook, tr('Zlatko, tri obedy stačili. Nechaj aj deťom!', 'Darling, three lunches were enough. Leave some for the children!'));
      return true;
    }
    if (host.peds.carrying) return false;
    if (!host.pay(price)) {
      host.banner(tr('NEMÁŠ NA OBED', 'YOU CANNOT PAY FOR LUNCH'), tr(`Lístok stojí €${price}.`, `A ticket is €${price}.`), 1800);
      return true;
    }
    const dish = menu[h], made = tray(dish, SOUPS[weekday(host.day)][2]);
    this.mine = { lunch: dish, ...made, k: null };
    made.thing.position.set(0, 0.02, 0.36);
    host.peds.carrying = 'box';
    host.peds.figure.attach('spine', made.thing);
    host.sound('clink');
    if (this.cook) this.say(this.cook, this.had ? tr('Dupľa! Vedela som, že prídeš.', 'Seconds! I knew you would come.') : tr('Nech sa páči, zlatko. A zjesť všetko!', 'Here you are, darling. And eat it all up!'), 3.6);
    host.banner(tr(dish.sk, dish.en).toUpperCase(), tr('Vezmi si podnos a sadni si k stolu.', 'Take the tray and sit down at a table.'), 2200);
    return true;
  }

  protected lines(): { who: Actor; text: string }[] {
    const [a, b, c] = this.eaters.filter((e) => !e.away), out: { who: Actor; text: string }[] = [], menu = lunchOn(this.host.day);
    const add = (who: Actor | null | undefined, text: string) => { if (who) out.push({ who, text }); };
    add(this.cook, tr('Ďalší! A nepchajte sa v rade!', 'Next! And no pushing in the queue!'));
    if (menu) add(a, tr(`Jéj, ${menu[0].sk.toLowerCase()}!`, `Yay, ${menu[0].en.toLowerCase()}!`));
    add(b, tr('Vymením polievku za čaj!', 'I will swap my soup for your tea!'));
    add(this.cook, tr('Kto nedoje, nejde na dvor!', 'Whoever does not finish does not go out to play!'));
    add(c, tr('Teta kuchárka, ešte krém prosím!', 'Miss, some more custard please!'));
    return out;
  }
}
