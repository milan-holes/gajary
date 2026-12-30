/** The traditions of the village, one on each game day, so that two never fall on the same day. Free of drawing, so that it can be tested. */
import type { Icon } from '../ui/Icons';

export type FeastId = 'sibacka' | 'maj' | 'hasici' | 'hody' | 'ficak' | 'svadba' | 'halloween' | 'zabijacka' | 'silvester' | 'basa';

export interface Feast {
  id: FeastId;
  icon: Icon;
  sk: string;
  en: string;
  /** Day in the real calendar. */
  dateSk: string;
  dateEn: string;
  /** Hours of the game day it lasts from and to. The dates are real, the hours are shortened to fit a game day. */
  from: number;
  /** Above 24 it goes on past midnight. */
  to: number;
  season: 'spring' | 'summer' | 'autumn' | 'winter';
  /** Sunrise and sunset on that date in Gajary, rounded; without it the long day of summer. */
  sun?: [number, number];
  placeSk: string;
  placeEn: string;
  x: number;
  z: number;
  yaw: number;
  whatSk: string;
  whatEn: string;
}

/**
 * In the order of the year, beginning with Easter: a new player starts on such a morning. What happens at each feast comes from Gajarské noviny and
 * gajary.sk (see wiki/places/traditions.md); people, words and the exact spots are invented.
 */
export const FEASTS: Feast[] = [
  {
    id: 'sibacka', icon: 'egg', sk: 'Šibačka (šlahačka)', en: 'Šibačka (Easter whipping)', dateSk: 'Veľkonočný pondelok', dateEn: 'Easter Monday', from: 7, to: 13, season: 'spring',
    placeSk: 'domy na Skuteckého pri spoločenskom dome', placeEn: 'houses on Skuteckého near the community hall', x: 60, z: -44, yaw: -2.4,
    whatSk: 'Šohaji v kroji chodia s korbáčmi z vŕbového prútia od domu k domu, povedia vinš a dostanú maľované vajcia a koláče. Pridaj sa k nim a obíď všetky domy.',
    whatEn: 'Boys in folk dress go from house to house with whips plaited from willow, say a rhyme and are given painted eggs and cakes. Join them and call at every house.',
  },
  {
    id: 'maj', icon: 'maypole', sk: 'Stavanie mája', en: 'Raising the maypole', dateSk: '30. apríla', dateEn: '30 April', from: 15, to: 21, season: 'spring',
    placeSk: 'park pri spoločenskom dome', placeEn: 'park by the community hall', x: 59, z: 0.5, yaw: -1.6,
    whatSk: 'Dievčatá ozdobia vrchovec stuhami a chlapi máj zdvihnú žrďami. Hrá sa, tancuje a pečie sa mäso. Podopri máj aj ty!',
    whatEn: 'Girls tie ribbons to the top and the men raise the maypole with poles. There is music, dancing and roast meat. Lend a hand!',
  },
  {
    id: 'hasici', icon: 'hose', sk: 'Hasičská súťaž', en: 'Contest of the firemen', dateSk: 'sobota v júni', dateEn: 'a Saturday in June', from: 9, to: 18, season: 'summer',
    placeSk: 'trávnik pri Hlavnej západne od kostola', placeEn: 'the green along Hlavná west of the church', x: -101.5, z: 23.2, yaw: 1.05,
    whatSk: 'Požiarny útok: spoj hadice, prebehni s prúdnicou na čiaru a zhoď prúdom vody oba terče. Kto porazí veteránov, dorast aj susedov, berie pohár. Dá sa súťažiť aj s kamarátmi.',
    whatEn: 'The fire attack: couple the hoses, run to the line with the nozzle and knock down both targets with the jet. Whoever beats the veterans, the youth and the neighbours takes the cup. You can also compete with friends.',
  },
  {
    id: 'hody', icon: 'ride', sk: 'Hody', en: 'Parish feast', dateSk: 'posledná augustová nedeľa', dateEn: 'last Sunday in August', from: 12, to: 22, season: 'summer',
    placeSk: 'Templ', placeEn: 'Templ', x: -33, z: -181, yaw: 1.2,
    whatSk: 'Na Templ prídu kolotočári a s nimi celá dedina. Kolotoče, horská dráha aj autodróm: jazda za €2. A od ôsmej večera do druhej v noci je v spoločenskom dome diskotéka s DJ-om.',
    whatEn: 'The fair comes to Templ, and the whole village with it. Carousels, a roller coaster and dodgems: €2 a ride. And from eight in the evening until two at night there is a disco with a DJ in the community hall.',
  },
  {
    id: 'ficak', icon: 'flag', sk: 'Gajarský Fičák', en: 'Gajarský Fičák', dateSk: 'sobota v septembri', dateEn: 'a Saturday in September', from: 9, to: 19, season: 'autumn',
    placeSk: 'pred spoločenským domom', placeEn: 'in front of the community hall', x: 69, z: -13, yaw: -1.2,
    whatSk: 'Zraz veteránov, o 11:00 spanilá jazda obcou, popoludní súťaž Gajarský silák: ťahanie kamióna, Herkulove stĺpy a kamene. Na pódiu hrajú Duo Yamaha, Tip Top Band a Ilona Csáková. Nasadni do veterána, ukradni si ho alebo si zmeraj sily.',
    whatEn: 'A meeting of vintage cars, a parade through the village at 11:00, and in the afternoon the Strongman of Gajary: pulling a lorry, the pillars of Hercules and stones. Duo Yamaha, Tip Top Band and Ilona Csáková play on the podium. Take a seat in a vintage car, steal one, or try your strength.',
  },
  {
    id: 'svadba', icon: 'ring', sk: 'Svadba', en: 'A wedding', dateSk: 'sobota v októbri', dateEn: 'a Saturday in October', from: 13, to: 24, season: 'autumn', sun: [6.9, 18],
    placeSk: 'pred spoločenským domom a v sále', placeEn: 'in front of the community hall and inside it', x: 58, z: 10.5, yaw: 0.5,
    whatSk: 'Celá dedina je pozvaná. Zatiahni svadobčanom cestu a vypýtaj výkupné, ustráž nevestu pred únoscami, zatancuj si redový, odprevaď strýka na stoličku. A keď sa povie „vaša strana“, vyhrň si rukávy.',
    whatEn: 'The whole village is invited. Block the road for the wedding party and ask for a ransom, guard the bride from kidnappers, dance with her for a coin, walk the uncle to his chair. And once somebody says “your side of the family”, roll up your sleeves.',
  },
  {
    id: 'halloween', icon: 'pumpkin', sk: 'Halloween', en: 'Halloween', dateSk: '31. októbra', dateEn: '31 October', from: 17, to: 22, season: 'autumn', sun: [6.6, 16.6],
    placeSk: 'ulice celej obce', placeEn: 'streets all over the village', x: 60, z: -44, yaw: -2.4,
    whatSk: 'Deti v maskách chodia po uliciach s vyrezávanými tekvicami. Zazvoň pri dverách, kde svieti tekvica: „Sladkosť, alebo psota!“ A malým strašidlám daj cukrík.',
    whatEn: 'Children in masks walk the streets with carved pumpkins. Ring at the doors where a pumpkin glows: “Trick or treat!” And give the little ghosts a sweet.',
  },
  {
    id: 'zabijacka', icon: 'pig', sk: 'Zabíjačka', en: 'Pig feast', dateSk: 'sobota pred Vianocami', dateEn: 'the Saturday before Christmas', from: 9, to: 16, season: 'winter', sun: [7.6, 16],
    placeSk: 'park pri kostole', placeEn: 'park by the church', x: 48, z: 33.5, yaw: 3.3,
    whatSk: 'Prasa Karolína ušla! Chyť ju, dostane milosť a mäso sa dovezie od mäsiara. Potom miešaj v kotle, plň jaternice a nalej každému, kto sa „len na skok“ zastavil.',
    whatEn: 'Karolína the pig has escaped! Catch her: she is pardoned, and the meat comes from the butcher. Then stir the cauldron, fill the sausages and pour a glass for everybody who has “just dropped in”.',
  },
  {
    id: 'silvester', icon: 'rocket', sk: 'Silvester', en: 'New Year\'s Eve', dateSk: '31. decembra', dateEn: '31 December', from: 20, to: 25.5, season: 'winter', sun: [7.7, 16.1],
    placeSk: 'pred spoločenským domom', placeEn: 'in front of the community hall', x: 69, z: -13, yaw: -1.2,
    whatSk: 'Celý večer nad obcou praskajú rakety na pódiu sa striedajú kapely a o polnoci príde veľký ohňostroj. Zohrej sa vareným vínom, odpáľ vlastné rakety a odpočítaj s dedinou posledné sekundy roka.',
    whatEn: 'Rockets burst over the village all evening, bands take turns on the podium, and at midnight come the big fireworks. Warm up with mulled wine, light rockets of your own and count down the last seconds of the year with everybody.',
  },
  {
    id: 'basa', icon: 'bass', sk: 'Pochovávanie basy', en: 'Burial of the double bass', dateSk: 'fašiangový utorok', dateEn: 'Shrove Tuesday', from: 17, to: 23, season: 'winter', sun: [6.9, 17.3],
    placeSk: 'sála spoločenského domu', placeEn: 'in the community hall', x: 94, z: -15.6, yaw: 1.35,
    whatSk: 'Koniec fašiangov: „farár“, „kostelník“ a plačky pochovajú basu, až do Veľkej noci sa nebude hrať. Poplač si s nimi, dostaneš šišku.',
    whatEn: 'The end of carnival: a mock priest, a sexton and wailing women bury the double bass; no music until Easter. Weep with them and you get a doughnut.',
  },
];

const wrap = (day: number): number => ((Math.floor(day) % FEASTS.length) + FEASTS.length) % FEASTS.length;

/** What a mayor has set for one day, see gameplay/election. */
let decreed: { day: number; id: FeastId } | null = null;
export function decree(what: string): void {
  const [day, id] = what.split(':');
  decreed = FEASTS.some((f) => f.id === id) && /^\d+$/.test(day) ? { day: +day, id: id as FeastId } : null;
}

/** What the village celebrates on that game day: exactly one thing. */
export const feastOn = (day: number): Feast => (decreed && decreed.day === Math.floor(day) ? FEASTS.find((f) => f.id === decreed!.id)! : FEASTS[wrap(day)]);

/** The feast going on now, if any, with the day it began on and the hour counted from there: after midnight more than 24. */
export const feastAt = (day: number, hour: number): { feast: Feast; day: number; hour: number } | null => {
  for (const [d, h] of [[day, hour], [day - 1, hour + 24]]) {
    const f = feastOn(d);
    if (h >= f.from && h < f.to) return { feast: f, day: d, hour: h };
  }
  return null;
};

/** Hours of the disco in the community hall on the evening of the parish feast; after midnight it is still the same night. */
export const DISCO = { from: 20, to: 26 };
export const discoOn = (day: number, hour: number): boolean => (hour >= DISCO.from && feastOn(day).id === 'hody') || (hour < DISCO.to - 24 && feastOn(day - 1).id === 'hody');

export const feastNow = (day: number, hour: number): Feast | null => feastAt(day, hour)?.feast ?? null;

/** Days until the next time; 0 if it is still to come or going on today. */
export const daysUntil = (f: Feast, day: number, hour: number): number => {
  if (feastNow(day, hour) === f) return 0;
  let n = hour >= f.to ? 1 : 0;
  while (feastOn(day + n) !== f) n++;
  return n;
};

const clock = (h: number): string => `${Math.floor(h) % 24}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
export const hours = (f: Feast): string => `${clock(f.from)} – ${clock(f.to)}`;
