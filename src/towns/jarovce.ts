import { church } from '../world/landmarks/Churches';
import { JAROVCE, LAKE, PITCH, TREES, YARD } from '../world/places/Jarovce';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'church', icon: 'church', x: TREES.x + 5, z: TREES.z + 3, yaw: -2, sk: 'Kostol sv. Mikuláša', en: 'Church of Saint Nicholas' },
  { id: 'kultura', icon: 'dance', x: 13955.4, z: 44727, yaw: -2.2, sk: 'Dom kultúry Jarovce', en: 'Jarovce culture house' },
  { id: 'futbal', icon: 'ball', x: PITCH.x + 3, z: PITCH.z + 5, yaw: 0.9, sk: 'Ihrisko FC Jarovce', en: 'Ground of FC Jarovce' },
];

/**
 * Bratislava – Jarovce (Hrvatski Jandrof): a village of Croats by the Austrian border, and the new estate towards Petržalka. Ground, streets, houses, heights and plots are measured.
 */
export const jarovce: Town = {
  ...VILLAGE,
  id: 'jarovce', area: [12700, 41800, 15650, 45600], map: 'jarovce-map', name: 'Bratislava – Jarovce', city: 'Bratislava', club: 'FC Jarovce', into: 'do Bratislavy, do Jaroviec', edge: 'Okraj Jaroviec', board: 'MČ BRATISLAVA – JAROVCE', icon: 'bell',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'krampus', icon: 'pumpkin', x: YARD.x + 3, z: YARD.z + 4, yaw: -2.5, sk: 'Krampusi pri dome kultúry', en: 'Krampuses by the culture house' },
    { id: 'viecha', icon: 'wine', x: 14266.2, z: 44188.4, yaw: 0, sk: 'Viecha Jarovce', en: 'Viecha wine tavern' },
    { id: 'bufet', icon: 'beer', x: 14301.5, z: 44740, yaw: -2, sk: 'Bufet Štadión', en: 'Stadium snack bar' },
    { id: 'jazero', icon: 'rod', x: LAKE.x + 1, z: LAKE.z - 3.4, yaw: -0.3, sk: 'Jarovské jazero', en: 'Jarovce lake' },
  ],
  clinic: { x: 13978, z: 44706, yaw: 0 }, bench: { x: TREES.x + 3, z: TREES.z + 4 },
  hubs: [{ x: TREES.x + 5, z: TREES.z + 3 }, { x: 13955.4, z: 44727 }, { x: PITCH.x + 3, z: PITCH.z + 5 }, { x: 14266.2, z: 44188.4 }, { x: 14763, z: 42228 }],
  busy: ['Mandľová', 'Palmová', 'Jantárová', 'Azúrová', 'Žltá', 'Balkánska', 'Trnková', 'Kôstková'], cars: 15, main: 'Palmová',
  links: [
    { to: 'petrzalka', x: 14620, z: 41800, km: 0.3, within: 14 },
    { to: 'petrzalka', x: 12908, z: 41800, km: 0.3, within: 20 },
    { to: 'rusovce', x: 15650, z: 43722, km: 0.3, within: 18 },
    { to: 'rusovce', x: 15650, z: 45417, km: 0.3, within: 14 },
    { to: 'rusovce', x: 15650, z: 43183, km: 0.3, within: 20 },
  ],
  zones: [
    { id: 'omv', kind: 'fuel', name: 'OMV — natankovať (€20, opraví aj auto)', en: 'OMV — fill up (€20, mends the car too)', x: 12991, z: 42363 },
    { id: 'viva', kind: 'fuel', name: 'Viva — natankovať (€20, opraví aj auto)', en: 'Viva — fill up (€20, mends the car too)', x: 12851.4, z: 42198.5 },
  ],
  places: JAROVCE,
  landmarks: {
    // Late baroque nave of 1763–1765; the tower was blown up in the war and built anew in 1970 (published). Ridge of 16.4 m and 24.2 m of the tower are from the lidar, eaves and windows are estimated
    58127319: church({ front: [13817.7, 44637.6], altar: [13798.5, 44628.7], half: 6.1, eave: 9, ridge: 16.2, low: 5.6, arms: [[[13801, 44629.9], [13794.4, 44626.8], 4.6, 13.5, 4]], tower: { at: [13819.05, 44638.25], half: 2.55, height: 16.4, cap: 'helm', capHeight: 7.4, colour: 0x8a5448 }, plaster: 0xf2e9d2, trim: 0xffffff, roof: 0xd0703c }),
  },
};
