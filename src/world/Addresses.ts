import type { BuildingData, GajaryMapData } from '../types';

/** A street and house number that really exist: both come from the state register of addresses by way of OpenStreetMap. */
export interface Address { x: number; z: number; street: string; num: string; reg: string }

const plain = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();

export const addressOf = (b: BuildingData): string => (b.street ? `${b.street} ${b.num}` : `č. ${b.num}`);

export class Addresses {
  public readonly list: Address[];
  private readonly cells = new Map<string, Address[]>();

  constructor(map: Pick<GajaryMapData, 'buildings'>) {
    this.list = map.buildings.filter((b) => b.num).map((b) => ({ x: b.cx, z: b.cz, street: b.street, num: b.num, reg: b.reg ?? '' }));
    for (const a of this.list) {
      const k = `${Math.floor(a.x / 40)},${Math.floor(a.z / 40)}`;
      this.cells.set(k, [...(this.cells.get(k) ?? []), a]);
    }
  }

  /** The house nearest to a place, no further than 40 m. */
  public near(x: number, z: number, street?: string, most = 30): Address | null {
    let best: Address | null = null, d = most;
    const [cx, cz] = [Math.floor(x / 40), Math.floor(z / 40)];
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) for (const a of this.cells.get(`${cx + i},${cz + k}`) ?? []) {
      const away = Math.hypot(a.x - x, a.z - z);
      if (away < d && (street === undefined || a.street === street)) [best, d] = [a, away];
    }
    return best;
  }

  /** "hlavna 64", "sturova", or a register number alone; accents do not matter. */
  public find(text: string, most = 12): Address[] {
    const words = plain(text).split(' ').filter(Boolean);
    if (!words.length) return [];
    const last = words[words.length - 1], num = /^\d/.test(last) && words.length > 1 ? last : null, name = (num ? words.slice(0, -1) : words).join(' ');
    const number = (a: Address): number => parseInt(a.num, 10);
    // A street whose own name begins with a number, "1. mája"
    const street = (a: Address): boolean => plain(a.street).startsWith(name);
    const hits = num ? this.list.filter((a) => street(a) && plain(a.num).startsWith(num)) : [];
    const whole = hits.length ? hits : this.list.filter((a) => plain(a.street).startsWith(words.join(' ')) || (words.length === 1 && a.reg === words[0]));
    return whole.sort((p, q) => Number(q.num === num) - Number(p.num === num) || p.street.localeCompare(q.street, 'sk') || number(p) - number(q)).slice(0, most);
  }
}
