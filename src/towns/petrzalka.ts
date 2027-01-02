import { PETRZALKA } from '../world/places/Petrzalka';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'aupark', icon: 'basket', x: 13608, z: 37112, yaw: -2.2, sk: 'Aupark a Sad Janka Kráľa', en: 'Aupark and the Janko Kráľ park' },
  { id: 'station', icon: 'train', x: 12915, z: 38425, yaw: -2, sk: 'Stanica Petržalka', en: 'Petržalka station' },
  { id: 'lake', icon: 'water', x: 13770, z: 40080, yaw: 2.6, sk: 'Veľký Draždiak', en: 'Veľký Draždiak lake' },
];

/** Bratislava – Petržalka, the largest housing estate of the country, on the flat right bank of the Danube. Streets, blocks, heights and plots are measured. */
export const petrzalka: Town = {
  ...VILLAGE,
  id: 'petrzalka', area: [11700, 36560, 16100, 41800], map: 'petrzalka-map', name: 'Bratislava – Petržalka', city: 'Bratislava', club: 'Petržalka', into: 'do Bratislavy, do Petržalky', edge: 'Okraj Petržalky', board: 'MČ BRATISLAVA – PETRŽALKA', icon: 'office',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'ufo', icon: 'eye', x: 13350, z: 36745, yaw: -2.5, sk: 'Vyhliadka UFO na Moste SNP', en: 'UFO viewpoint on the SNP bridge' },
    { id: 'park', icon: 'weeds', x: 13990, z: 37030, yaw: 1.5, sk: 'Sad Janka Kráľa – gotická vežička', en: 'Janko Kráľ park – the Gothic spire' },
    { id: 'office', icon: 'office', x: 13791, z: 39562, yaw: 3.1, sk: 'Miestny úrad Petržalka', en: 'Petržalka borough office' },
    { id: 'block', icon: 'house', x: 13600, z: 39300, yaw: 0, sk: 'Sídlisko Háje', en: 'Háje housing estate' },
    { id: 'culture', icon: 'radio', x: 13440, z: 40080, yaw: 0, sk: 'Dom kultúry Zrkadlový háj', en: 'Zrkadlový háj culture house' },
    { id: 'races', icon: 'ride', x: 14640, z: 39050, yaw: 1.5, sk: 'Závodisko', en: 'Racecourse' },
    { id: 'aupark-mall', icon: 'basket', x: 13676.6, z: 37155.4, yaw: 0.12, sk: 'Aupark', en: 'Aupark' },
    { id: 'galeria-mall', icon: 'basket', x: 12805.1, z: 39822.6, yaw: -1.58, sk: 'Galéria Petržalka', en: 'Galéria Petržalka' },
  ],
  clinic: { x: 14195, z: 40727, yaw: 0 }, bench: { x: 13612, z: 37108 },
  hubs: [{ x: 13608, z: 37112 }, { x: 12915, z: 38425 }, { x: 13770, z: 40080 }, { x: 13512, z: 39068 }, { x: 13600, z: 39300 }, { x: 13791, z: 39562 }],
  busy: ['Einsteinova', 'Rusovská cesta', 'Panónska cesta', 'Jantárová cesta', 'Romanova', 'Kutlíkova', 'Námestie hraničiarov', 'Dolnozemská cesta', 'Bratská'], cars: 20, main: 'Rusovská cesta',
  links: [{ to: 'stare-mesto', x: 13328, z: 36573, km: 0.5 }, { to: 'stare-mesto', x: 15073, z: 36573, km: 0.5 }, { to: 'ruzinov', x: 16091, z: 36770, km: 0.4, within: 14 }, { to: 'jarovce', x: 14620, z: 41800, km: 0.3, within: 14 }, { to: 'jarovce', x: 12908, z: 41800, km: 0.3, within: 20 }],
  // Trains to Rusovce and Hungary stop here. The one towards Nové Mesto only passes: between the two maps lies a stretch over the Danube that neither has
  rail: {
    station: 'Bratislava-Petržalka',
    ways: [
      { to: 'Rusovce', town: 'rusovce', km: 10, platform: [12914, 38444], via: [[16160, 36707], [12909, 38441], [13213, 41860]] },
      { to: 'Bratislava-Nové Mesto', town: 'nove-mesto', km: 13, platform: [12971, 38429], via: [[13213, 41860], [12969, 38432], [16160, 36698]] },
    ],
  },
  zones: [{ id: 'omv', kind: 'fuel', name: 'OMV — natankovať (€20, opraví aj auto)', en: 'OMV — fill up (€20, mends the car too)', x: 13648, z: 37350 }],
  places: PETRZALKA,
  landmarks: {},
};
