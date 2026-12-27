import type { Dish } from '../world/Venues';
import { BEER, WINE } from './Drinking';

/** What a counter sells: price in euros, what it does to the head and what it gives back. Prices are invented. */
export const MENU: Record<Dish, { sk: string; en: string; price: number; strong: number; hp: number; icon: string }> = {
  beer: { sk: 'Pivo', en: 'Beer', price: 2, strong: BEER, hp: 0, icon: '🍺' },
  wine: { sk: 'Pohár vína', en: 'Glass of wine', price: 2, strong: WINE, hp: 0, icon: '🍷' },
  spirit: { sk: 'Borovička', en: 'Shot of borovička', price: 3, strong: 0.7, hp: 0, icon: '🥃' },
  kofola: { sk: 'Kofola', en: 'Kofola', price: 2, strong: -0.15, hp: 8, icon: '🥤' },
  sausage: { sk: 'Utopenec', en: 'Pickled sausage', price: 3, strong: -0.2, hp: 22, icon: '🌭' },
  pizza: { sk: 'Pizza', en: 'Pizza', price: 7, strong: -0.3, hp: 60, icon: '🍕' },
};

/** What the house costs, what one meal at home gives back, and how many the refrigerator holds a day. */
export const HOUSE = 1200, MEAL = 35, MEALS = 3;

/** When somebody who goes to bed at `hour` gets up again, counted from midnight of that day. */
export const morning = (hour: number): number => (hour < 5 ? 7 : 31);
