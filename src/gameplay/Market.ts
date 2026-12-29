import { priced } from './Standing';
import * as THREE from 'three';
import { Humanoid, villagerLook } from '../entities/Humanoid';
import type { Speech } from '../entities/PlayerAndPeds';
import { tr } from '../i18n';
import type { ColliderBox } from '../types';
import type { Hint } from '../ui/Icons';
import type { GajaryWorld } from '../world/GajaryWorld';
import { Kit } from '../world/Kit';
import { lettering } from '../world/Lettering';
import { CRATE, MARKET, STALLS, goodAt, marketOpen, place, stallAt, type Good } from './MarketRules';

interface Purse {
  cash: number;
  heal(hp: number): void;
  banner(title: string, text: string, ms: number): void;
  sound(): void;
  track(event: string, data?: Record<string, string | number>): void;
}

interface Person { body: Humanoid; x: number; z: number; yaw: number; talks: number }

/** Stalls with fruit and vegetables in the park by the community hall, on some mornings only. */
export class Market {
  public readonly group = new THREE.Group();
  private walls: ColliderBox[] | null = null;
  private people: Person[] = [];
  private open = false;
  private time = 0;
  private says: { who: Person; text: string; left: number } | null = null;
  private line = 0;

  constructor(private readonly world: GajaryWorld, private readonly purse: Purse) {
    this.group.visible = false;
  }

  public get isOpen(): boolean {
    return this.open;
  }

  private build(): void {
    const kit = new Kit(), g = kit.at(MARKET.x, MARKET.z, MARKET.yaw), wood = 0x8a5d38;
    STALLS.forEach((s, i) => {
      const x = stallAt(i);
      g.box(2.8, 0.06, 1, x, 0.78, 0.25, wood).box(2.7, 0.6, 0.02, x, 0.16, 0.73, s.roof[0]);
      for (const a of [-1.35, 1.35]) for (const b of [-0.75, 0.75]) g.bar([x + a, 0, b], [x + a, b > 0 ? 2.15 : 2.45, b], 0.03, 0xb9bdc1, 5);
      // Striped cloth, a little lower in front
      for (let k = 0; k < 7; k++) g.box(0.43, 0.03, 2, x - 1.29 + k * 0.43, 2.3, 0.05, s.roof[k % 2], 0.17).box(0.43, 0.2, 0.02, x - 1.29 + k * 0.43, 1.95, 1.03, s.roof[k % 2]);
      s.goods.forEach((w, k) => {
        const c = x + (k - 1) * CRATE;
        g.box(0.76, 0.14, 0.8, c, 0.84, 0.25, 0xc79a63, 0.12);
        const n = Math.max(2, Math.floor(0.33 / w.size)), step = 0.66 / n;
        for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) g.ball(w.size, c - 0.33 + step * (a + 0.5), 1.02 - (b / n) * 0.09 + ((a * 7 + b * 3) % 3) * 0.012, -0.08 + step * (b + 0.5), w.colour, w.size > 0.1 ? 0.75 : 1, 6);
        g.box(0.2, 0.12, 0.015, c, 1.06, 0.68, 0xfdfbf2, -0.25);
      });
      // Scales, and crates behind the stall
      g.box(0.24, 0.12, 0.24, x + 1.22, 0.84, -0.1, 0xdfe2e4).box(0.28, 0.02, 0.28, x + 1.22, 0.97, -0.1, 0xb9bdc1);
      for (let k = 0; k < 2; k++) g.box(0.6, 0.28, 0.4, x - 0.9, k * 0.29, -1.6, 0xb98a55, 0, k * 0.2);
      lettering(this.group, g, [s.sign], 2, 0.32, x, 2.42, 0.9, '#fdfbf2', '#2a2320');
    });
    this.group.add(kit.build(1, true));
    this.walls = STALLS.map((_, i) => {
      const p = place(stallAt(i) - 1.3, 0.25), q = place(stallAt(i) + 1.3, 0.25);
      return this.world.addWall(p.x, p.z, q.x, q.z, 0.95, 2.4);
    });
    const person = (seed: number, a: number, b: number, turn: number, talks: number, apron?: number) => {
      const look = villagerLook(seed), body = new Humanoid(apron === undefined ? look : { ...look, accent: apron, lower: look.build === 'f' ? 'skirt' : 'trousers' });
      // Warm clothes yes, but under the roof of the stall nobody needs an umbrella
      body.outside = body.handsFull = true;
      const at = place(a, b), y = this.world.floorHeight(at.x, at.z), yaw = MARKET.yaw + turn;
      body.root.position.set(at.x, y, at.z);
      body.root.rotation.y = yaw;
      this.group.add(body.root);
      this.people.push({ body, ...at, yaw, talks });
    };
    STALLS.forEach((s, i) => person(201 + i * 3, stallAt(i) + 0.2, -0.95, 0, 0.5, s.roof[0]));
    person(231, stallAt(0) - 0.6, 1.9, Math.PI, 0.8);
    person(238, stallAt(1) + 1.7, 2.3, Math.PI + 0.5, 0.3);
    person(245, stallAt(1) + 2.6, 2.5, -Math.PI / 2, 0.9);
    person(253, stallAt(3) + 0.5, 1.9, Math.PI, 0.4);
  }

  private at(x: number, z: number): Good | null {
    let best = 0.95, found: Good | null = null;
    if (this.open) STALLS.forEach((s, i) => s.goods.forEach((w, k) => {
      const p = goodAt(i, k), d = Math.hypot(p.x - x, p.z - z);
      if (d < best) [best, found] = [d, w];
    }));
    return found;
  }

  public prompt(x: number, z: number): Hint | null {
    const w = this.at(x, z);
    return w && { use: 'basket', text: `${tr(w.sk, w.en)} — ${tr('kúpiť', 'buy')} (€${priced(w.price)})` };
  }

  /** F at a crate. */
  public use(x: number, z: number): boolean {
    const w = this.at(x, z), { purse } = this;
    if (!w) return false;
    if (purse.cash < priced(w.price)) {
      purse.banner(tr('MÁLO PEŇAZÍ', 'NOT ENOUGH MONEY'), tr('Trhovník krúti hlavou', 'The seller shakes their head'), 1600);
      return true;
    }
    purse.cash -= priced(w.price);
    purse.heal(w.hp);
    purse.sound();
    purse.track('market');
    purse.banner(`${tr(w.sk, w.en).toUpperCase()}`, `- €${priced(w.price)} • {heart} + ${w.hp}`, 1500);
    this.speak(x, z, [tr('Zdravé, z vlastnej záhrady!', 'Healthy, from my own garden!'), tr('Ďakujem, príď aj nabudúce!', 'Thank you, come again!'), tr('Tu máš jedno navyše.', 'Here is one more for you.')]);
    return true;
  }

  private speak(x: number, z: number, lines: string[]): void {
    const who = this.people.slice(0, STALLS.length).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0];
    if (who) this.says = { who, text: lines[this.line++ % lines.length], left: 4 };
  }

  /** `true` in the moment the market opens. */
  public update(dt: number, day: number, hour: number, me: { x: number; z: number }): boolean {
    const before = this.open, d = Math.hypot(MARKET.x - me.x, MARKET.z - me.z);
    this.open = marketOpen(day, hour);
    if (this.open && !this.walls) this.build();
    if (this.open !== before) for (const w of this.walls ?? []) w.off = !this.open;
    this.group.visible = this.open && d < 260;
    if (!this.open) this.says = null;
    if (!this.group.visible) return this.open && !before;
    this.time += dt;
    if (this.says && (this.says.left -= dt) <= 0) this.says = null;
    if (!this.says && d < 9 && this.time % 11 < dt) this.speak(me.x, me.z, [tr('Paradajky, papriky, všetko čerstvé!', 'Tomatoes, peppers, everything fresh!'), tr('Ochutnaj, toto v obchode nekúpiš!', 'Have a taste, you will not get this in a shop!'), tr('Dobré ráno! Čo si dáš?', 'Good morning! What would you like?')]);
    this.people.forEach((p, i) => {
      p.body.root.visible = d < 90;
      if (d >= 90) return;
      p.body.setDetail(d < 16);
      p.body.walk(this.time + i * 1.7, 0, dt);
      p.body.chat(this.time + i * 2.3, p.talks);
    });
    return this.open && !before;
  }

  public speeches(): Speech[] {
    const s = this.says;
    return s ? [{ x: s.who.x, y: 2.1, z: s.who.z, text: s.text }] : [];
  }
}
