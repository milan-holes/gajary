import * as THREE from 'three';
import { Humanoid, villagerLook } from '../entities/Humanoid';
import type { Speech } from '../entities/PlayerAndPeds';
import { tr } from '../i18n';
import type { Hint } from '../ui/Icons';
import type { GajaryWorld } from '../world/GajaryWorld';
import type { ShopPlan } from '../world/Shops';
import { BASKET, Basket, WARES } from './ShopRules';

interface Counter {
  cash: number;
  heal(hp: number): void;
  addWanted(stars: number): void;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'take' | 'till'): void;
  track(event: string, data?: Record<string, string | number>): void;
}

/** Shopping in the COOP Jednota shops and at the butcher: take from the shelves, pay at the till. Whoever walks out without paying has the police after them. */
export class Shopping {
  public readonly group = new THREE.Group();
  public readonly basket = new Basket();
  /** The shop the player is in. */
  private inside: ShopPlan | null = null;
  private readonly clerks = new Map<ShopPlan, Humanoid>();
  private says = '';
  private saying = 0;
  private time = 0;

  constructor(private readonly world: GajaryWorld, private readonly host: Counter) {}

  private spot(x: number, z: number): ShopPlan['spots'][number] | null {
    return this.inside?.spots.find((s) => Math.hypot(s.x - x, s.z - z) < 1.5) ?? null;
  }

  private atTill(x: number, z: number): boolean {
    return this.inside !== null && Math.hypot(this.inside.till.x - x, this.inside.till.z - z) < 1.2;
  }

  public prompt(x: number, z: number): Hint | null {
    const { basket } = this, spot = this.spot(x, z);
    if (this.atTill(x, z) && basket.items.length) return { use: 'basket', text: `${tr('Zaplatiť nákup', 'Pay for the shopping')} (€${basket.total})` };
    if (!spot) return null;
    const w = WARES[spot.ware];
    return { use: 'basket', text: `${tr(w.sk, w.en)} — ${tr('do košíka', 'into the basket')} (€${w.price})${basket.items.length ? ` · ${basket.items.length} (€${basket.total})` : ''}` };
  }

  /** F in the shop. True if there was something to do here. */
  public use(x: number, z: number): boolean {
    const { basket, host } = this;
    if (this.atTill(x, z) && basket.items.length) {
      const count = basket.items.length, paid = basket.pay(host.cash);
      if (!paid) {
        host.banner(tr('MÁLO PEŇAZÍ', 'NOT ENOUGH MONEY'), tr('Tovar sa vrátil do regálov', 'The goods went back to the shelves'), 2200);
        basket.clear();
        return true;
      }
      host.cash -= paid.price;
      host.heal(paid.hp);
      host.sound('till');
      host.track('shopping', { items: count, euros: paid.price });
      host.banner(tr('NÁKUP HOTOVÝ', 'ALL PAID'), `- €${paid.price} • {heart} + ${paid.hp}`, 2000);
      this.say(tr('Ďakujeme, dovidenia!', 'Thank you, goodbye!'));
      return true;
    }
    const spot = this.spot(x, z);
    if (!spot) return false;
    if (basket.take(spot.ware)) host.sound('take');
    else host.banner(tr('PLNÝ KOŠÍK', 'THE BASKET IS FULL'), `${BASKET} ${tr('vecí stačí, poď k pokladni', 'things will do, off to the till')}`, 1800);
    return true;
  }

  private say(text: string): void {
    this.says = text;
    this.saying = 4;
  }

  public update(dt: number, me: { x: number; z: number; y?: number }): void {
    this.time += dt;
    this.saying -= dt;
    const room = this.world.roomAt(me.x, me.z)?.id, now = this.world.shops.find((s) => s.id === room && Math.abs(s.clerk.y - (me.y ?? s.clerk.y)) < 2) ?? null;
    if (now !== this.inside) {
      const left = this.inside;
      if (left && this.basket.items.length) {
        // Carried off by fast travel or to the doctor: nobody has stolen anything
        const near = Math.hypot(left.till.x - me.x, left.till.z - me.z) < 30;
        const hp = this.basket.clear();
        if (near) {
          this.host.heal(hp);
          this.host.addWanted(1);
          this.host.track('shoplifting');
          this.host.banner(tr('CHYŤTE ZLODEJA!', 'STOP THIEF!'), tr('Nezaplatený nákup, predavačka volá políciu', 'The shopping is not paid, the shop assistant calls the police'), 2800);
        }
      }
      this.inside = now;
      if (now) this.say(tr('Dobrý deň!', 'Good day!'));
    }
    for (const shop of this.world.shops) {
      const near = Math.hypot(shop.clerk.x - me.x, shop.clerk.z - me.z) < 45;
      let body = this.clerks.get(shop);
      if (!near && !body) continue;
      if (!body) {
        const look = villagerLook(shop.id === 'butcher' ? 72 : shop.id === 'coop' ? 81 : 87 + (this.world.town.home ? 0 : this.world.shops.indexOf(shop) * 4));
        body = new Humanoid(shop.look ? { ...look, ...shop.look } : shop.id === 'butcher'
          ? { ...look, build: 'm', girth: 1.2, top: 0xf2f2ee, accent: 0xc4232b, hairStyle: 'cap', sleeves: 'short', lower: 'trousers' }
          : { ...look, build: 'f', hairStyle: 'bun', beard: false, top: 0xc82829, accent: 0xf2f2ee, sleeves: 'short', lower: 'trousers' });
        body.root.position.set(shop.clerk.x, shop.clerk.y, shop.clerk.z);
        body.root.rotation.y = shop.clerk.yaw;
        this.clerks.set(shop, body);
        this.group.add(body.root);
      }
      body.root.visible = near;
      if (!near) continue;
      body.setDetail(shop === this.inside);
      body.walk(this.time, 0, dt);
    }
  }

  public speeches(): Speech[] {
    const s = this.inside;
    return s && this.saying > 0 ? [{ x: s.clerk.x, y: s.clerk.y + 2, z: s.clerk.z, text: this.says }] : [];
  }
}
