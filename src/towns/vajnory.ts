import { church } from '../world/landmarks/Churches';
import { CLUB, MEADOW, STATION, VAJNORY } from '../world/places/Vajnory';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'florian', icon: 'flag', x: 20991, z: 29129.5, yaw: -2.4, sk: 'Socha sv. Floriána', en: 'Statue of Saint Florian' },
  { id: 'church', icon: 'church', x: 20826, z: 28988, yaw: -2.3, sk: 'Kostol Sedembolestnej Panny Márie', en: 'Church of Our Lady of Sorrows' },
  { id: 'station', icon: 'train', x: STATION.x, z: STATION.z + 1.6, yaw: 0.6, sk: 'Stanica Bratislava-Vajnory', en: 'Bratislava-Vajnory station' },
];

/**
 * Bratislava – Vajnory: a village of painted houses that became a borough, with the meadow of the first airfield of Slovakia and the marshalling yard beside it. Ground, streets, houses,
 * heights and plots are measured.
 */
export const vajnory: Town = {
  ...VILLAGE,
  id: 'vajnory', area: [19000, 27000, 22300, 30700], map: 'vajnory-map', name: 'Bratislava – Vajnory', city: 'Bratislava', club: 'FK Vajnory', into: 'do Bratislavy, do Vajnor', edge: 'Okraj Vajnor', board: 'MČ BRATISLAVA – VAJNORY', icon: 'flower',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'dom', icon: 'house', x: 21019.6, z: 29067, yaw: -0.7, sk: 'Vajnorský ľudový dom', en: 'Vajnory folk house' },
    { id: 'hangair', icon: 'jump', x: 19937, z: 29878.4, yaw: -2.5, sk: 'Hangair', en: 'Hangair trampoline hall' },
    { id: 'bakchus', icon: 'wine', x: 20867.6, z: 29049, yaw: 2.4, sk: 'Bakchus Vila', en: 'Bakchus Vila' },
    { id: 'letisko', icon: 'sun', x: MEADOW.x, z: MEADOW.z - 3, yaw: 0.3, sk: 'Staré letisko', en: 'Old airfield' },
    { id: 'modelari', icon: 'rocket', x: CLUB.x + 2, z: CLUB.z + 3, yaw: -2.4, sk: 'Modelárske letisko', en: 'Airfield of the model fliers' },
  ],
  clinic: { x: 20964, z: 29152, yaw: 0 }, bench: { x: 20990, z: 29127 },
  hubs: [{ x: 20991, z: 29129.5 }, { x: 20826, z: 28988 }, { x: 20902, z: 29000 }, { x: STATION.x, z: STATION.z + 1.6 }, { x: 19937, z: 29878.4 }],
  busy: ['Roľnícka', 'Rybničná', 'Pri starom letisku', 'Príjazdná', 'Osloboditeľská', 'Čierny chodník', 'Koniarkova'], cars: 14, main: 'Roľnícka',
  links: [
    { to: 'raca', x: 19000, z: 27514, km: 0.3, within: 14 },
    { to: 'raca', x: 19000, z: 30094, km: 0.3, within: 14 },
    { to: 'raca', x: 19000, z: 30429, km: 0.3, within: 14 },
    { to: 'trnavka', x: 19230, z: 30700, km: 0.3, within: 15 },
    { to: 'trnavka', x: 20077, z: 30700, km: 0.3, within: 14 },
  ],
  // One platform between the two tracks, the only one of the map; trains keep to the right
  rail: {
    station: 'Bratislava-Vajnory',
    ways: [
      { to: 'Bratislava hl. st.', town: 'stare-mesto', past: ['koliba'], km: 14, platform: [20910.4, 30264], via: [[22360, 29988.1], [18940, 30572.2]] },
      { to: 'Galanta', platform: [20910.4, 30264], via: [[18940, 30576.3], [22360, 29992.3]] },
    ],
  },
  zones: [
    { id: 'omv', kind: 'fuel', name: 'OMV — natankovať (€20, opraví aj auto)', en: 'OMV — fill up (€20, mends the car too)', x: 19681, z: 28073 },
    { id: 'slovnaft', kind: 'fuel', name: 'Slovnaft — natankovať (€20, opraví aj auto)', en: 'Slovnaft — fill up (€20, mends the car too)', x: 20112, z: 29079 },
  ],
  places: VAJNORY,
  landmarks: {
    // Tower 25.6 m and nave 19 m from the lidar; pale cap, red-brown tiles and cream walls in the aerial photo, eaves and windows are estimated
    26503832: church({ front: [20794, 28979.8], altar: [20824.7, 28962.4], half: 6.5, eave: 9.5, ridge: 18.6, low: 6, tower: { at: [20795.5, 28977.3], half: 2.9, height: 19.4, cap: 'helm', capHeight: 6.2, colour: 0xc9cfd0 }, plaster: 0xf5ecd2, trim: 0xffffff, roof: 0xa8604a }),
  },
};
