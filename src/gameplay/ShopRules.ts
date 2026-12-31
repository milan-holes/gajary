import { priced } from './Standing';
import type { Ware } from '../world/Shops';

/** Goods of the shops: price in euros and what eating them gives back. Prices are invented, rounded to whole euros. */
export const WARES: Record<Ware, { sk: string; en: string; price: number; hp: number }> = {
  roll: { sk: 'Rožky', en: 'Bread rolls', price: 1, hp: 8 },
  apples: { sk: 'Jablká', en: 'Apples', price: 2, hp: 12 },
  kofola: { sk: 'Kofola', en: 'Kofola', price: 2, hp: 14 },
  wafer: { sk: 'Keksík', en: 'Wafer bar', price: 1, hp: 6 },
  sausage: { sk: 'Klobása', en: 'Sausage', price: 4, hp: 35 },
  baguette: { sk: 'Bageta', en: 'Baguette', price: 4, hp: 30 },
  coffee: { sk: 'Káva z automatu', en: 'Coffee from the machine', price: 2, hp: 8 },
  milk: { sk: 'Mlieko', en: 'Milk', price: 1, hp: 10 },
  beans: { sk: 'Fazuľa v konzerve', en: 'Tinned beans', price: 2, hp: 20 },
};

/** What fits into the basket. */
export const BASKET = 8;

/** One visit to a shop: things go into the basket, are paid at the till, or are carried out past it. */
export class Basket {
  public readonly items: Ware[] = [];

  public get total(): number {
    // What the village thinks of the customer shows at the till, not on the shelf
    return priced(this.items.reduce((sum, w) => sum + WARES[w].price, 0));
  }

  /** False when the basket is full. */
  public take(ware: Ware): boolean {
    if (this.items.length >= BASKET) return false;
    this.items.push(ware);
    return true;
  }

  /** Empties the basket. Returns what eating it all gives back, or null if the money is short. */
  public pay(cash: number): { price: number; hp: number } | null {
    const price = this.total;
    if (price > cash) return null;
    return { price, hp: this.clear() };
  }

  public clear(): number {
    const hp = this.items.reduce((sum, w) => sum + WARES[w].hp, 0);
    this.items.length = 0;
    return hp;
  }
}
