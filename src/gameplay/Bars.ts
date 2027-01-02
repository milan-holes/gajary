import { priced } from './Standing';
import * as THREE from 'three';
import { Humanoid, villagerLook } from '../entities/Humanoid';
import type { Speech } from '../entities/PlayerAndPeds';
import { tr } from '../i18n';
import type { Hint } from '../ui/Icons';
import type { GajaryWorld } from '../world/GajaryWorld';
import type { BarPlan, Dish } from '../world/Venues';
import { MENU } from './BarRules';

/** The landlord behind the counter of U Čermáka and Pizzeria Kino, and what one gets there. All of them are invented. */
export class Bars {
  public readonly group = new THREE.Group();
  private inside: BarPlan | null = null;
  private readonly keepers = new Map<BarPlan, Humanoid>();
  private says = '';
  private saying = 0;
  private time = 0;

  constructor(private readonly world: GajaryWorld) {}

  /** What is served where the player stands. */
  public at(x: number, z: number): Dish | null {
    let best = 1.15, dish: Dish | null = null;
    for (const s of this.inside?.spots ?? []) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < best) [best, dish] = [d, s.dish];
    }
    return dish;
  }

  public prompt(x: number, z: number): Hint | null {
    const dish = this.at(x, z);
    if (!dish) return null;
    const m = MENU[dish];
    return { use: m.strong > 0 ? 'beer' : 'basket', text: `${tr(m.sk, m.en)} (€${priced(m.price)})` };
  }

  /** The landlord comments on what goes over the counter. */
  public served(dish: Dish, level: number): void {
    this.say(level > 2.3 ? tr('Už máš dosť, choď radšej domov!', 'You have had enough, better go home!')
      : level > 1.2 ? tr('Hej, pomaly s tým!', 'Hey, easy with that!')
        : dish === 'pizza' ? tr('Dobrú chuť!', 'Enjoy your meal!') : tr('Nech sa páči, na zdravie!', 'Here you are, cheers!'));
  }

  private say(text: string): void {
    this.says = text;
    this.saying = 4;
  }

  public update(dt: number, me: { x: number; z: number; y?: number }): void {
    this.time += dt;
    this.saying -= dt;
    const room = this.world.roomAt(me.x, me.z)?.id, now = this.world.bars.find((b) => b.id === room && Math.abs(b.keeper.y - (me.y ?? b.keeper.y)) < 2) ?? null;
    if (now !== this.inside) {
      this.inside = now;
      if (now) this.say(now.hello ? tr(...now.hello) : now.id === 'kino' ? tr('Dobrý deň! Dáte si pizzu?', 'Good day! Would you like a pizza?') : tr('Vitaj! Čo to bude?', 'Welcome! What will it be?'));
    }
    this.world.bars.forEach((bar, i) => {
      const { keeper } = bar, near = Math.hypot(keeper.x - me.x, keeper.z - me.z) < 45;
      let body = this.keepers.get(bar);
      if (!near && !body) return;
      if (!body) {
        const look = villagerLook(61 + i * 9);
        body = new Humanoid(bar.look ? { ...look, ...bar.look } : bar.id === 'kino'
          ? { ...look, build: 'f', hairStyle: 'bun', beard: false, top: 0x1d1e20, accent: 0xc82829, sleeves: 'short', lower: 'trousers' }
          : { ...look, build: 'm', girth: 1.15, hairStyle: 'short', beard: true, top: 0xf2efe9, accent: 0x6e2b2a, sleeves: 'short', lower: 'trousers' });
        body.root.position.set(keeper.x, keeper.y, keeper.z);
        body.root.rotation.y = keeper.yaw;
        this.keepers.set(bar, body);
        this.group.add(body.root);
      }
      body.root.visible = near;
      if (!near) return;
      body.setDetail(bar === this.inside);
      body.walk(this.time, 0, dt);
    });
  }

  public speeches(): Speech[] {
    const b = this.inside;
    return b && this.saying > 0 ? [{ x: b.keeper.x, y: b.keeper.y + 2, z: b.keeper.z, text: this.says }] : [];
  }
}
