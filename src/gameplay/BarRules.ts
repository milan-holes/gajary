import type { Dish } from '../world/Venues';
import { BEER, WINE } from './Drinking';

/** What a counter sells: price in euros, what it does to the head and what it gives back. Prices are invented. */
export const MENU: Record<Dish, { sk: string; en: string; price: number; strong: number; hp: number }> = {
  beer: { sk: 'Pivo', en: 'Beer', price: 2, strong: BEER, hp: 0 },
  wine: { sk: 'Pohár vína', en: 'Glass of wine', price: 2, strong: WINE, hp: 0 },
  spirit: { sk: 'Borovička', en: 'Shot of borovička', price: 3, strong: 0.7, hp: 0 },
  kofola: { sk: 'Kofola', en: 'Kofola', price: 2, strong: -0.15, hp: 8 },
  sausage: { sk: 'Utopenec', en: 'Pickled sausage', price: 3, strong: -0.2, hp: 22 },
  pizza: { sk: 'Pizza', en: 'Pizza', price: 7, strong: -0.3, hp: 60 },
  coffee: { sk: 'Káva', en: 'Coffee', price: 2, strong: -0.4, hp: 6 },
  icecream: { sk: 'Zmrzlina', en: 'Ice cream', price: 2, strong: 0, hp: 10 },
  soup: { sk: 'Slepačí vývar', en: 'Chicken soup', price: 3, strong: -0.4, hp: 25 },
  schnitzel: { sk: 'Rezeň so zemiakovým šalátom', en: 'Schnitzel with potato salad', price: 8, strong: -0.3, hp: 65 },
  cheese: { sk: 'Vyprážaný syr s tatárkou', en: 'Fried cheese with tartare sauce', price: 7, strong: -0.3, hp: 55 },
  hotdog: { sk: 'Párok v rožku', en: 'Hot dog', price: 2, strong: -0.1, hp: 18 },
};

/** What one meal at home gives back, and how many the refrigerator holds a day. */
export const MEAL = 35, MEALS = 3;

/** When somebody who goes to bed at `hour` gets up again, counted from midnight of that day. */
export const morning = (hour: number): number => (hour < 5 ? 7 : 31);
