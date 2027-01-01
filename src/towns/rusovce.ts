import { church } from '../world/landmarks/Churches';
import { manor, RUINS } from '../world/landmarks/Rusovce';
import { BEACH, PITCH, PLATFORM, QUAY, RUSOVCE, SITE } from '../world/places/Rusovce';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'kastiel', icon: 'castle', x: 16704, z: 46128, yaw: 1.9, sk: 'Rusovský kaštieľ', en: 'Rusovce manor' },
  { id: 'gerulata', icon: 'office', x: 16581.6, z: 45797.8, yaw: 2.6, sk: 'Antická Gerulata', en: 'Ancient Gerulata' },
  { id: 'station', icon: 'train', x: PLATFORM.x, z: PLATFORM.z, yaw: 0.8, sk: 'Stanica Rusovce', en: 'Rusovce station' },
];

/**
 * Bratislava – Rusovce: Roman camp, manor with an English park, three churches, a bathing lake and houseboats on an arm of the Danube. Ground, streets, houses, heights and plots are measured; the
 * level of the Danube is the published one of the reservoir, its depth is estimated.
 */
export const rusovce: Town = {
  ...VILLAGE,
  id: 'rusovce', area: [15650, 42500, 18150, 49300], map: 'rusovce-map', name: 'Bratislava – Rusovce', city: 'Bratislava', club: 'MFK Rusovce', into: 'do Bratislavy, do Rusoviec', edge: 'Okraj Rusoviec', board: 'MČ BRATISLAVA – RUSOVCE', icon: 'castle',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'vit', icon: 'church', x: 16790, z: 46428, yaw: 1.2, sk: 'Kostol sv. Víta', en: 'Church of Saint Vitus' },
    { id: 'tabor', icon: 'bell', x: RUINS.x - 8.6, z: RUINS.z + 2, yaw: 1.6, sk: 'Múry rímskeho tábora', en: 'Walls of the Roman camp' },
    { id: 'stavba', icon: 'wrench', x: SITE.x - 4, z: SITE.z + 7, yaw: 2.4, sk: 'Stavba na nádvorí kaštieľa', en: 'Building site in the manor courtyard' },
    { id: 'sluk', icon: 'dance', x: 16686.2, z: 45975.2, yaw: 0.66, sk: 'Sála SĽUK-u', en: 'SĽUK rehearsal hall' },
    { id: 'mufuza', icon: 'beer', x: 16405.4, z: 45818.6, yaw: -2.2, sk: 'Mufuza Pub', en: 'Mufuza Pub' },
    { id: 'jazero', icon: 'swim', x: BEACH.x, z: BEACH.z - 2, yaw: 0, sk: 'Rusovské jazero', en: 'Rusovce lake' },
    { id: 'hausboty', icon: 'boat', x: QUAY.x + 1, z: QUAY.z + 4, yaw: 2.8, sk: 'Hausbóty na Jarovskom ramene', en: 'Houseboats on the Jarovce arm' },
    { id: 'futbal', icon: 'ball', x: PITCH.x + 2, z: PITCH.z + 4, yaw: 3, sk: 'Štadión MFK Rusovce', en: 'Ground of MFK Rusovce' },
  ],
  clinic: { x: 16452, z: 45905, yaw: 0 }, bench: { x: 16585, z: 45800 },
  hubs: [{ x: 16452, z: 45905 }, { x: 16704, z: 46128 }, { x: 16790, z: 46428 }, { x: PLATFORM.x, z: PLATFORM.z }, { x: 16350, z: 45640 }, { x: 17110, z: 47110 }],
  busy: ['Balkánska', 'Maďarská', 'Gerulatská', 'Vývojová', 'Kovácsova', 'Irkutská', 'Starorímska', 'Keltská'], cars: 16, main: 'Balkánska',
  links: [
    { to: 'jarovce', x: 15650, z: 43726, km: 0.3, within: 14 },
    { to: 'jarovce', x: 15650, z: 45417, km: 0.3, within: 14 },
    { to: 'jarovce', x: 15650, z: 43183, km: 0.3, within: 20 },
    { to: 'cunovo', x: 18150, z: 48984, km: 0.3, within: 14 },
    { to: 'cunovo', x: 18150, z: 48383, km: 0.3, within: 14 },
  ],
  // The line to Hungary has one track here; the timetable has trains both ways on it
  rail: {
    station: 'Rusovce',
    ways: [
      { to: 'Bratislava-Petržalka', town: 'petrzalka', km: 10, platform: [PLATFORM.x, PLATFORM.z], via: [[18210, 49143], [16748, 46742], [15590, 45006]] },
      { to: 'Rajka', platform: [PLATFORM.x, PLATFORM.z], via: [[15590, 45006], [16748, 46742], [18210, 49143]] },
    ],
  },
  zones: [],
  places: RUSOVCE,
  landmarks: {
    50248830: manor,
    // Outlines from the map; tops of the towers and ridges from the lidar, as far as its outlines are clear; eaves, windows and the split between tower and cap are estimated
    50248825: church({ front: [16799, 46423], altar: [16807.4, 46433.8], half: 3.85, eave: 5.6, ridge: 11, low: 4.6, arms: [[[16806.5, 46432.6], [16812.4, 46440], 3.1, 9, 2.8]], tower: { at: [16798.1, 46421.9], half: 1.65, height: 10.8, cap: 'helm', capHeight: 4.1, colour: 0x5a5f60 }, plaster: 0xf6f2e6, trim: 0xe6dcc4, roof: 0xd0703c }),
    50380120: church({ front: [16566.5, 45803.2], altar: [16585.5, 45815.7], half: 6.7, eave: 10.5, ridge: 18.5, low: 7.5, arms: [[[16584, 45814.7], [16591.8, 45819.8], 5, 16, 4]], tower: { at: [16565.6, 45802], half: 2.9, height: 25, cap: 'spire', capHeight: 12, colour: 0x6a6f70 }, plaster: 0xf4e8c8, trim: 0xffffff, roof: 0xd0703c }),
    50380043: church({ front: [16577.6, 45906.2], altar: [16564.9, 45918.6], half: 4.6, eave: 6.6, ridge: 11.5, low: 5, tower: { at: [16579.4, 45904.3], half: 1.7, height: 14.3, cap: 'spire', capHeight: 6, colour: 0x6a4a44 }, plaster: 0xf3ead8, trim: 0xffffff, roof: 0x7a4a40 }),
  },
};
