import { church } from '../world/landmarks/Churches';
import { holyWell } from '../world/landmarks/HolyWell';
import { shrine } from '../world/landmarks/Shrine';
import { MARIANKA } from '../world/places/Marianka';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'basilica', icon: 'church', x: 10364.5, z: 24333, yaw: 1.35, sk: 'Bazilika Narodenia Panny Márie', en: 'Basilica of the Nativity of the Virgin Mary' },
  { id: 'well', icon: 'water', x: 10706, z: 24391, yaw: 1.5, sk: 'Svätá studňa', en: 'Holy Well' },
  { id: 'square', icon: 'bus', x: 10207, z: 24211, yaw: 1.5, sk: 'Námestie 4. apríla', en: 'Námestie 4. apríla' },
];

/**
 * Marianka, the oldest place of pilgrimage in the country, with the northern edge of Záhorská Bystrica. Streets, houses, heights and plots are measured; basilica, Holy
 * Well, shrines and Way of the Cross after the map, the aerial photo and published descriptions. The real village lies in a valley of the Little Carpathians; the ground here is flat.
 */
export const marianka: Town = {
  ...VILLAGE,
  id: 'marianka', area: [7750, 23500, 11500, 25000], map: 'marianka-map', name: 'Marianka', club: 'ŠK Marianka', into: 'do Marianky', edge: 'Okraj obce Marianka', board: 'OBEC MARIANKA', icon: 'church',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'grotto', icon: 'candle', x: 10441, z: 24399.5, yaw: 2.9, sk: 'Lurdská jaskyňa', en: 'Lourdes grotto' },
    { id: 'cross', icon: 'church', x: 10670, z: 24412, yaw: -1.2, sk: 'Krížová cesta', en: 'Way of the Cross' },
    { id: 'mill', icon: 'beer', x: 10233.5, z: 24222.5, yaw: 1.2, sk: 'Pútnický mlyn', en: 'Pútnický mlyn inn' },
    { id: 'tree', icon: 'beer', x: 10125, z: 24280.5, yaw: 0.3, sk: 'Hostinec U zeleného stromu', en: 'U zeleného stromu pub' },
    { id: 'office', icon: 'office', x: 9858, z: 24153.5, sk: 'Obecný úrad Marianka', en: 'Municipal office' },
    { id: 'ground', icon: 'ball', x: 10630, z: 24120, yaw: -1.9, sk: 'Futbalové ihrisko', en: 'Football pitch' },
    { id: 'slovnaft', icon: 'car', x: 8163, z: 24622, sk: 'Slovnaft (Záhorská Bystrica)', en: 'Slovnaft petrol station' },
    { id: 'kaufland', icon: 'basket', x: 8139, z: 24862, yaw: -1.5, sk: 'Kaufland (Záhorská Bystrica)', en: 'Kaufland (Záhorská Bystrica)' },
  ],
  clinic: { x: 9858, z: 24153, yaw: 0 }, bench: { x: 10206, z: 24208 },
  hubs: [{ x: 10207, z: 24212 }, { x: 10363, z: 24332 }, { x: 10705, z: 24391 }, { x: 10237, z: 24250 }, { x: 8139, z: 24862 }],
  busy: ['Stupavská', 'Školská', 'Bratislavská', 'Karpatská', 'Záhumenská', 'Budovateľská'], cars: 10, main: 'Bratislavská',
  links: [{ to: 'stupava', x: 7856, z: 23500, km: 1 }, { to: 'zahorska-bystrica', x: 8205, z: 25000, km: 0.5 }],
  zones: [{ id: 'slovnaft', kind: 'fuel', name: 'Slovnaft — natankovať (€20, opraví aj auto)', en: 'Slovnaft — fill up (€20, mends the car too)', x: 8181.5, z: 24613 }],
  pitch: { x: 10609.6, z: 24139, yaw: -0.33, halfLength: 42, halfWidth: 27, shelters: [[10577.8, 24140.8, 4.4], [10585.6, 24118, 4.4]] },
  places: MARIANKA,
  /** The outdoor altar with its benches and the grotto stand on one terrace. */
  levels: [{ x: 10441, z: 24398, r: 14, soft: 24 }],
  landmarks: {
    // Tower before the west end of the nave under a low copper cap: aerial photo; 34.3 m and the ridge of 18.7 m are measured
    62086339: church({ front: [10374.7, 24335.2], altar: [10410.8, 24343.6], half: 7.8, eave: 10.8, ridge: 18.6, low: 6, tower: { at: [10371.4, 24334.5], half: 3.35, height: 26.4, cap: 'helm', capHeight: 7, colour: 0x7fb09a }, inside: 'through', plaster: 0xf6eedb, trim: 0xffffff, roof: 0xd08a64 }),
    702806716: holyWell,
    // The shrines look at the path that passes them
    62086964: shrine([10454, 24334]), 62086565: shrine([10509, 24362], 0xb8443a), 62087013: shrine([10550, 24381]), 62086935: shrine([10593, 24394], 0xd8b04a), 62086982: shrine([10640, 24397]), 62086979: shrine([10681, 24388], 0xf4f1e6), 480566461: shrine([9135, 24798]),
  },
};
