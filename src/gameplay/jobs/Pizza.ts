import * as THREE from 'three';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { join, paint } from '../../entities/Shapes';
import type { Speech } from '../../entities/PlayerAndPeds';
import type { Vehicle } from '../../entities/VehicleSystem';
import { tr } from '../../i18n';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import type { Bell } from '../Doorbells';
import { FAR, NEAR, PIZZAS, coolsIn, tip } from './JobRules';
import type { JobHost } from './Job';

/** In front of the terrace of Pizzeria Kino. */
export const KINO = { x: -62.2, z: -15.6 };
const REACH = 2.6;
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const solid = () => new THREE.MeshLambertMaterial({ vertexColors: true });

interface Order { x: number; z: number; label: string; street: string; metres: number }

/** Pizza for real addresses: three boxes on a moped, a clock that makes them cold, and people at the door with something to say. */
export class Pizza {
  public readonly group = new THREE.Group();
  public running = false;
  private orders: Order[] = [];
  private done = 0;
  private earned = 0;
  /** Seconds the pizza of the present order has been on its way. */
  private under = 0;
  private boxes = 0;
  private moped: Vehicle | null = null;
  private crate: THREE.Object3D | null = null;
  private readonly carried: THREE.Mesh;
  private readonly board: THREE.Mesh;
  private customer: { body: Humanoid; at: { x: number; z: number; yaw: number }; paid: number; time: number } | null = null;
  private said: { text: string; left: number } | null = null;

  constructor(private readonly host: JobHost) {
    // Boxes ready to be collected on a small table, and the one in the hands
    this.carried = new THREE.Mesh(join([box(0.42, 0.045, 0.42, 0, 0, 0, 0xd9c39a), box(0.3, 0.004, 0.3, 0, 0.025, 0, 0xc23a2a)]), solid());
    this.carried.visible = false;
    this.board = new THREE.Mesh(join([box(0.7, 0.05, 0.6, 0, 0.74, 0, 0x7a5636), ...[-1, 1].flatMap((s) => [-1, 1].map((k) => box(0.05, 0.72, 0.05, s * 0.3, 0.36, k * 0.24, 0x5f4229))), ...[0, 1, 2, 3].map((i) => box(0.42, 0.045, 0.42, (i % 2) * 0.03, 0.79 + i * 0.05, 0, i % 2 ? 0xe4d2ac : 0xd9c39a))]), solid());
    this.board.position.set(KINO.x, 0, KINO.z);
    this.group.add(this.carried, this.board);
  }

  private bellOf(o: { x: number; z: number }): Bell | null {
    let best: Bell | null = null, d = 17;
    for (const b of this.host.world.bells) {
      const away = Math.hypot(b.x - o.x, b.z - o.z);
      if (away < d) [best, d] = [b, away];
    }
    return best;
  }

  /** Three houses that really exist and have a bell. */
  private choose(): Order[] {
    const out: Order[] = [], { list } = this.host.world.addresses;
    for (let guard = 0; guard < 400 && out.length < PIZZAS; guard++) {
      const a = list[Math.floor(Math.random() * list.length)], away = Math.hypot(a.x - KINO.x, a.z - KINO.z);
      if (!a.street || away < NEAR || away > FAR || out.some((o) => Math.hypot(o.x - a.x, o.z - a.z) < 60)) continue;
      const bell = this.bellOf(a);
      if (bell) out.push({ x: bell.x, z: bell.z, label: `${a.street} ${a.num}`, street: a.street, metres: 0 });
    }
    // One after the other without a detour
    const way: Order[] = [];
    let at: { x: number; z: number } = KINO;
    while (out.length) {
      out.sort((p, q) => Math.hypot(p.x - at.x, p.z - at.z) - Math.hypot(q.x - at.x, q.z - at.z));
      const o = out.shift()!;
      o.metres = Math.hypot(o.x - at.x, o.z - at.z);
      way.push(o);
      at = o;
    }
    return way;
  }

  public prompt(x: number, z: number): Hint | null {
    if (Math.hypot(x - KINO.x, z - KINO.z) < 2) {
      if (!this.running) return { use: 'pizza', text: tr('Brigáda: rozvoz pizze', 'Job: deliver pizza') };
      if (!this.boxes) return { use: 'pizza', text: tr('Vziať ďalšie tri pizze', 'Take the next three pizzas') };
    }
    const o = this.order;
    return o && !this.customer && Math.hypot(x - o.x, z - o.z) < REACH ? { use: 'pizza', text: `${tr('Odovzdať pizzu', 'Hand over the pizza')} — ${o.label}` } : null;
  }

  private get order(): Order | null {
    return this.running && this.boxes ? this.orders[this.done] ?? null : null;
  }

  public use(x: number, z: number): boolean {
    if (!this.prompt(x, z)) return false;
    if (this.order && Math.hypot(x - this.order.x, z - this.order.z) < REACH) this.hand(this.order);
    else this.load();
    return true;
  }

  private load(): void {
    const { host } = this;
    if (host.occupied) return host.banner(tr('NAJPRV DOKONČI, ČO ROBÍŠ', 'FINISH WHAT YOU ARE DOING FIRST'), tr('Pizza počká. Chvíľu.', 'The pizza can wait. A little.'), 1800);
    const first = !this.running;
    this.orders = this.choose();
    if (!this.orders.length) return;
    this.running = true;
    this.done = this.under = 0;
    if (first) this.earned = 0;
    this.boxes = this.orders.length;
    if (!this.moped || !host.vehicles.vehicles.includes(this.moped) || Math.hypot(this.moped.x - KINO.x, this.moped.z - KINO.z) > 30) this.fetchMoped();
    host.sound('pickup');
    host.track('pizza_start');
    this.next();
    host.banner(tr('ROZVOZ PIZZE 🍕', 'PIZZA DELIVERY 🍕'), tr(`${this.boxes} krabice sú v kufri. Kým je horúca, dávajú väčšie prepitné!`, `${this.boxes} boxes are in the case. While it is hot, the tips are better!`), 4200);
  }

  private fetchMoped(): void {
    const { vehicles, world } = this.host;
    if (this.moped && vehicles.vehicles.includes(this.moped) && !this.moped.isPlayer) vehicles.remove(this.moped);
    const p = world.resolveCircleCollision(KINO.x + 2.1, KINO.z + 0.6, 0.6);
    this.moped = vehicles.spawnVehicle('babetta', p.x, p.z, 0.6, 0xc23a2a, 'MA-314PZ');
    this.crate = new THREE.Mesh(join([box(0.5, 0.42, 0.5, 0, 0.98, -0.66, 0xc23a2a), box(0.52, 0.05, 0.52, 0, 1.2, -0.66, 0xf2efe6), box(0.505, 0.16, 0.36, 0, 0.98, -0.66, 0xf2efe6), box(0.22, 0.01, 0.22, 0, 1.23, -0.66, 0xe2a33a)]), solid());
    this.moped.mesh.add(this.crate);
    vehicles.park(this.moped);
  }

  private next(): void {
    const o = this.orders[this.done];
    this.under = 0;
    if (o) this.host.lead({ x: o.x, z: o.z, label: `🍕 ${o.label}`, street: o.street });
    else this.host.lead({ ...KINO, label: 'Pizzeria Kino' });
  }

  private get heat(): number {
    const o = this.order;
    return o ? Math.max(0, 1 - this.under / coolsIn(o.metres)) : 1;
  }

  /** The bell hangs on a wall or a post: free ground close to it, an arm's length from the player. */
  private beside(o: { x: number; z: number }, me: { x: number; z: number }): { x: number; z: number } {
    for (let r = 0.5; r < 2.6; r += 0.3) for (let i = 0; i < 16; i++) {
      const x = o.x + Math.sin(i * 0.3927) * r, z = o.z + Math.cos(i * 0.3927) * r;
      if (Math.hypot(x - me.x, z - me.z) > 0.85 && !this.host.world.resolveCircleCollision(x, z, 0.32).hit) return { x, z };
    }
    return { x: o.x, z: o.z };
  }

  private hand(o: Order): void {
    const { host } = this, heat = this.heat, euros = tip(heat, o.metres), me = host.peds.state;
    const at = this.beside(o, me), yaw = Math.atan2(me.x - at.x, me.z - at.z), look = villagerLook(Math.floor(Math.random() * 9000));
    this.customer?.body.dispose();
    this.customer?.body.root.removeFromParent();
    // They come out as they are: in slippers and a vest
    const body = new Humanoid({ ...look, sleeves: 'short', top: [0xf2f0ea, 0x7aa0c4, 0xb87ba0, 0x8fa06a][Math.floor(Math.random() * 4)], lower: Math.random() < 0.5 ? 'shorts' : look.lower });
    body.attach('foreR', new THREE.Mesh(this.carried.geometry.clone().rotateX(1.3).translate(0, -0.36, 0.16), this.carried.material));
    body.root.position.set(at.x, host.world.floorHeight(at.x, at.z), at.z);
    this.group.add(body.root);
    this.customer = { body, at: { ...at, yaw }, paid: euros, time: 0 };
    const one = (l: string[]) => l[Math.floor(Math.random() * l.length)];
    this.said = { left: 4.5, text: one(heat > 0.6 ? [tr('Ešte horúca! Ty si na tom letel?', 'Still hot! Did you fly here?'), tr('Mama, pizza! Knedle si nechaj na zajtra!', 'Mum, pizza! Keep the dumplings for tomorrow!'), tr('Tu máš, kúp si pivo. Ale až po šichte!', 'Here you are, buy yourself a beer. But after work!')]
      : heat > 0 ? [tr('No, vlažná, ale aspoň sa nepopálim.', 'Well, lukewarm, at least I will not burn myself.'), tr('Išiel si cez Malacky?', 'Did you come by way of Malacky?'), tr('Kde je tá šunka? Pod syrom? Dobre teda.', 'Where is the ham? Under the cheese? All right then.')]
        : [tr('Studená ako dedkove nohy!', 'As cold as grandpa’s feet!'), tr('Dám ju do mikrovlnky. A teba by som tam dal tiež.', 'I will put it in the microwave. You too, if I could.'), tr('To už mohla babka upiecť buchty!', 'Gran could have baked buns by now!')]) };
    host.earn(euros);
    this.earned += euros;
    this.boxes--;
    this.done++;
    host.sound('chime');
    host.banner(`+ €${euros}`, heat > 0.6 ? tr('Horúca! Veľké prepitné.', 'Hot! A big tip.') : heat > 0 ? tr('Doručené', 'Delivered') : tr('Studená. Prepitné nič moc.', 'Cold. Not much of a tip.'), 1800);
    if (this.boxes) return this.next();
    host.sound('done');
    host.track('pizza_round');
    this.next();
    host.banner(tr('VŠETKO DORUČENÉ! 🍕', 'ALL DELIVERED! 🍕'), tr(`Zatiaľ €${this.earned} • ďalšie pizze čakajú v Kine`, `€${this.earned} so far • more pizzas are waiting at Kino`), 4200);
  }

  public stop(quiet = false): void {
    if (!this.running) return;
    this.running = this.carried.visible = false;
    this.boxes = 0;
    this.host.peds.carrying = null;
    this.host.lead(null);
    if (!quiet) this.host.banner(tr('KONIEC ŠICHTY', 'END OF THE SHIFT'), tr(`Zarobené €${this.earned}`, `Earned €${this.earned}`), 2400);
  }

  public update(dt: number, me: { x: number; z: number }): void {
    const { host } = this, o = this.order, c = this.customer;
    this.board.visible = Math.hypot(me.x - KINO.x, me.z - KINO.z) < 90;
    if (this.said && (this.said.left -= dt) <= 0) this.said = null;
    if (c) {
      c.time += dt;
      c.body.setDetail(true);
      c.body.root.rotation.y = c.at.yaw;
      c.body.walk(0, 0, dt);
      c.body.chat(c.time, c.time < 3.5 ? 1 : 0);
      if (c.time > 5 && Math.hypot(me.x - c.at.x, me.z - c.at.z) > 5 || c.time > 12) {
        c.body.root.removeFromParent();
        c.body.dispose();
        this.customer = null;
      }
    }
    if (!this.running) return;
    if (o) this.under += dt;
    // The box is in the hands near the door
    const near = o !== null && host.free && Math.hypot(me.x - o.x, me.z - o.z) < 28;
    this.carried.visible = near;
    host.peds.carrying = near ? 'box' : null;
    if (!near) return;
    const s = host.peds.state;
    this.carried.position.set(s.x + Math.sin(s.yaw) * 0.42, s.y + 1.27, s.z + Math.cos(s.yaw) * 0.42);
    this.carried.rotation.y = s.yaw;
  }

  public get goal(): { x: number; z: number } | null {
    return !this.running ? null : this.order ?? KINO;
  }

  public panel(): PanelState | null {
    if (!this.running) return null;
    const o = this.order, h = Math.round(this.heat * 100);
    return o ? { title: `🍕 ${this.done + 1} / ${this.orders.length} — ${o.label}`, line: `${h > 60 ? '🔥' : h > 0 ? '🌡️' : '🧊'} ${h} %`, note: tr('Pri dverách odovzdaj pizzu. Bicykel, kolobežka či auto — je to na tebe.', 'Hand it over at the door. Bicycle, scooter or car — it is up to you.') }
      : { title: `🍕 ${tr('Prázdny kufor', 'Empty case')}`, line: `€${this.earned}`, note: tr('Po ďalšie pizze do Kina, alebo šichtu ukonči', 'Back to Kino for more, or end the shift') };
  }

  public speeches(): Speech[] {
    return this.said && this.customer ? [{ x: this.customer.at.x, y: 2.15, z: this.customer.at.z, text: this.said.text }] : [];
  }
}
