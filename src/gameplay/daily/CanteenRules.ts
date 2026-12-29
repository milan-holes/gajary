import { weekday } from '../league/LeagueRules';

/** What lies on a plate: heaps, slices and so on, drawn by `plateful` in Canteen.ts. */
export type Bite = [shape: 'heap' | 'pool' | 'slices' | 'cubes' | 'rolls' | 'egg' | 'fillet' | 'buns' | 'dots', colour: number, x: number, z: number, size: number];
export interface Lunch { sk: string; en: string; hp: number; plate: Bite[] }

/** Euros for a guest, and the hours of the hatch. All invented; what the real canteen cooks and when was not to be found out. */
export const LUNCH = { price: 2, from: 10.5, to: 14.5, most: 3 } as const;

const POTATO = 0xe8cf7c, DUMPLING = 0xf1ead6;
/** Two dishes for each weekday, as everybody who went to a Czechoslovak school knows them. The key is that of LeagueRules.WEEKDAYS: 0 is Friday. */
export const WEEK: Record<number, [Lunch, Lunch]> = {
  3: [
    { sk: 'Segedínsky guláš s knedľou', en: 'Szeged goulash with dumplings', hp: 30, plate: [['pool', 0xd8803a, 0.03, 0.01, 0.07], ['cubes', 0x9a5a38, 0.03, 0.01, 0.045], ['slices', DUMPLING, -0.055, 0, 0.034]] },
    { sk: 'Šúľance s makom', en: 'Potato noodles with poppy seeds', hp: 28, plate: [['rolls', 0xe9dcb8, 0, 0, 0.075], ['dots', 0x33343c, 0, 0, 0.08]] },
  ],
  4: [
    { sk: 'Rybie filé so zemiakovou kašou', en: 'Breaded fish with mashed potato', hp: 30, plate: [['fillet', 0xc98a34, 0.045, 0, 0.05], ['heap', 0xf0dc94, -0.045, 0.01, 0.05]] },
    { sk: 'Krupicová kaša s kakaom', en: 'Semolina pudding with cocoa', hp: 24, plate: [['pool', 0xf5ecd4, 0, 0, 0.1], ['pool', 0x6a4026, 0, 0, 0.055], ['cubes', 0xf0cf50, 0.02, 0.01, 0.014]] },
  ],
  5: [
    { sk: 'Buchtičky s krémom', en: 'Little buns with vanilla custard', hp: 32, plate: [['pool', 0xf4d774, 0, 0, 0.105], ['buns', 0xc98a45, 0, 0, 0.065]] },
    { sk: 'Kuracie rizoto so syrom', en: 'Chicken risotto with cheese', hp: 28, plate: [['heap', 0xf0e6cc, 0, 0, 0.08], ['dots', 0xe8883a, 0, 0, 0.07], ['dots', 0x6fa04a, 0.01, 0.01, 0.07], ['dots', 0xf6d766, 0, 0.005, 0.045]] },
  ],
  6: [
    { sk: 'Špenát s vajcom a zemiakmi', en: 'Spinach with egg and potatoes', hp: 26, plate: [['pool', 0x3f6b32, 0.04, 0.02, 0.06], ['egg', 0xfdfcf6, 0.03, -0.045, 0.034], ['cubes', POTATO, -0.055, 0.01, 0.045]] },
    { sk: 'Slivkové guľky', en: 'Plum dumplings', hp: 28, plate: [['buns', 0xefe3c6, 0, 0, 0.07], ['dots', 0x8a5a32, 0, 0, 0.075]] },
  ],
  0: [
    { sk: 'Kôprová omáčka s vajcom a knedľou', en: 'Dill sauce with egg and dumplings', hp: 27, plate: [['pool', 0xe6e8b8, 0.02, 0, 0.085], ['egg', 0xfdfcf6, 0.045, 0, 0.034], ['slices', DUMPLING, -0.055, 0, 0.034]] },
    { sk: 'Parené buchty s čučoriedkami', en: 'Steamed buns with blueberries', hp: 30, plate: [['pool', 0x4a2f63, 0, 0, 0.095], ['heap', 0xf6efdc, 0, 0, 0.06]] },
  ],
};
/** Soup by the same key. */
export const SOUPS: Record<number, [sk: string, en: string, colour: number]> = {
  3: ['Vývar s abecedou', 'Broth with alphabet pasta', 0xe0b848], 4: ['Hrášková s krutónmi', 'Pea soup with croutons', 0x8faf55], 5: ['Šošovicová', 'Lentil soup', 0x8a6238],
  6: ['Paradajková s ryžou', 'Tomato soup with rice', 0xd0532c], 0: ['Rascová s vajcom', 'Caraway soup with egg', 0xc9a25a],
};

/** What is cooked today; nothing on Saturday and Sunday. */
export const lunchOn = (day: number): [Lunch, Lunch] | null => WEEK[weekday(day)] ?? null;
export const serving = (day: number, hour: number): boolean => lunchOn(day) !== null && hour >= LUNCH.from && hour < LUNCH.to;
