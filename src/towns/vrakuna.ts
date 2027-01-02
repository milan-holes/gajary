import { shrine } from '../world/landmarks/Shrine';
import { boatChurch } from '../world/landmarks/Vrakuna';
import { BANK, GRILL, HALT, PITCH, VRAKUNA } from '../world/places/Vrakuna';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'church', icon: 'church', x: 20917, z: 35581, yaw: 2.9, sk: 'Kostol Mena Panny Márie', en: 'Church of the Name of Mary' },
  { id: 'lesopark', icon: 'tree', x: GRILL.x + 5, z: GRILL.z - 9, yaw: 0.9, sk: 'Lesopark s rozhľadňou', en: 'Forest park with the lookout tower' },
  { id: 'station', icon: 'train', x: HALT.x, z: HALT.z, yaw: 0.5, sk: 'Zastávka Bratislava-Vrakuňa', en: 'Bratislava-Vrakuňa halt' },
];

/**
 * Bratislava – Vrakuňa: both banks of the Little Danube, old village street and housing estates. Ground, streets, houses, heights and plots are measured; level and depth of the river are
 * estimated.
 */
export const vrakuna: Town = {
  ...VILLAGE,
  id: 'vrakuna', area: [18800, 34600, 22100, 36900], map: 'vrakuna-map', name: 'Bratislava – Vrakuňa', city: 'Bratislava', club: 'ŠK Vrakuňa', into: 'do Bratislavy, do Vrakune', edge: 'Okraj Vrakune', board: 'MČ BRATISLAVA – VRAKUŇA', icon: 'boat',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'hat', icon: 'rod', x: BANK.x + 3, z: BANK.z + 4, yaw: -2.2, sk: 'Hať na Malom Dunaji', en: 'Weir on the Little Danube' },
    { id: 'lipy', icon: 'beer', x: 20452.6, z: 35084, yaw: 2.5, sk: 'Hostinec pod Lipami', en: 'Pub Under the Lime Trees' },
    { id: 'parohaci', icon: 'beer', x: 20971, z: 36330.6, yaw: 0.2, sk: 'Hostinec U Paroháčov', en: 'Pub At the Antlers' },
    { id: 'kniznica', icon: 'school', x: 20970.6, z: 36658, yaw: 0.6, sk: 'Knižnica a detské centrum', en: 'Library and children’s centre' },
    { id: 'dopravar', icon: 'dance', x: 21055.6, z: 35731.4, yaw: -1.6, sk: 'Tanečné centrum Železničná', en: 'Dance centre Železničná' },
    { id: 'futbal', icon: 'ball', x: PITCH.x, z: PITCH.z - 6, yaw: 0, sk: 'Ihrisko ŠK Vrakuňa', en: 'Ground of ŠK Vrakuňa' },
  ],
  clinic: { x: 20591, z: 36592, yaw: 0 }, bench: { x: 20917, z: 35582.5 },
  hubs: [{ x: 20917, z: 35581 }, { x: HALT.x, z: HALT.z }, { x: 20452.6, z: 35084 }, { x: 21040, z: 36700 }, { x: GRILL.x + 5, z: GRILL.z - 9 }],
  busy: ['Hradská', 'Poľnohospodárska', 'Dudvážska', 'Kazanská', 'Gagarinova', 'Železničná', 'Podunajská'], cars: 18, main: 'Hradská',
  links: [
    { to: 'ruzinov', x: 18803, z: 35183, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 18800, z: 35466, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 18800, z: 35790, km: 0.3, within: 14 },
    { to: 'trnavka', x: 19827, z: 34600, km: 0.3, within: 14 },
    { to: 'trnavka', x: 19565, z: 34600, km: 0.3, within: 14 },
    { to: 'trnavka', x: 19025, z: 34600, km: 0.3, within: 14 },
    { to: 'podunajske-biskupice', x: 19896, z: 36900, km: 0.3, within: 14 },
    { to: 'podunajske-biskupice', x: 19991, z: 36900, km: 0.3, within: 14 },
    { to: 'podunajske-biskupice', x: 20309, z: 36900, km: 0.3, within: 14 },
    { to: 'podunajske-biskupice', x: 20563, z: 36900, km: 0.3, within: 14 },
    { to: 'podunajske-biskupice', x: 20845, z: 36900, km: 0.3, within: 14 },
    { to: 'podunajske-biskupice', x: 20945, z: 36900, km: 0.3, within: 14 },
    { to: 'podunajske-biskupice', x: 21080, z: 36900, km: 0.3, within: 14 },
    { to: 'podunajske-biskupice', x: 21712, z: 36900, km: 0.3, within: 14 },
  ],
  // One track; timetables have trains both ways on it
  rail: {
    station: 'Bratislava-Vrakuňa',
    ways: [
      { to: 'Bratislava hl. st.', town: 'stare-mesto', past: ['nove-mesto'], km: 13, platform: [HALT.x, HALT.z], via: [[21799.3, 36960], [21353.7, 35872], [19796.7, 34540]] },
      { to: 'Dunajská Streda', town: 'podunajske-biskupice', km: 2, platform: [HALT.x, HALT.z], via: [[19796.7, 34540], [21353.7, 35872], [21799.3, 36960]] },
    ],
  },
  zones: [
    { id: 'orlen', kind: 'fuel', name: 'Orlen — natankovať (€20, opraví aj auto)', en: 'Orlen — fill up (€20, mends the car too)', x: 19909, z: 34721 },
    { id: 'omv', kind: 'fuel', name: 'OMV — natankovať (€20, opraví aj auto)', en: 'OMV — fill up (€20, mends the car too)', x: 19935, z: 36651 },
    { id: 'shell', kind: 'fuel', name: 'Shell — natankovať (€20, opraví aj auto)', en: 'Shell — fill up (€20, mends the car too)', x: 19880, z: 36335 },
  ],
  places: VRAKUNA,
  landmarks: {
    64977390: boatChurch,
    64978847: shrine([20703, 35335.5]),
  },
};
