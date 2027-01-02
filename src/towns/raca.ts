import { church } from '../world/landmarks/Churches';
import { RACA, STOP, VINES } from '../world/places/Raca';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'church', icon: 'church', x: 16472, z: 28351, yaw: -1.2, sk: 'Kostol sv. Filipa a Jakuba', en: 'Church of Saints Philip and James' },
  { id: 'station', icon: 'train', x: STOP.x, z: STOP.z, yaw: 2.2, sk: 'Stanica Bratislava-Rača', en: 'Bratislava-Rača station' },
  { id: 'museum', icon: 'train', x: 17468, z: 29749, yaw: -2.4, sk: 'Železničné múzeum', en: 'Railway museum' },
];

/**
 * Bratislava – Rača: the village of wine growers under the Little Carpathians, its housing estates, the vineyards on the slopes and the marshalling yard with the railway museum. Ground,
 * streets, houses, heights and plots are measured, and so are the vineyards and the way their rows run.
 */
export const raca: Town = {
  ...VILLAGE,
  id: 'raca', area: [14400, 27000, 19000, 30700], map: 'raca-map', name: 'Bratislava – Rača', city: 'Bratislava', club: 'FK Rača', into: 'do Bratislavy, do Rače', edge: 'Okraj Rače', board: 'MČ BRATISLAVA – RAČA', icon: 'wine',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'kuria', icon: 'wine', x: 16811, z: 28131.4, yaw: 2.6, sk: 'Koloničova kúria', en: 'Kolonič manor' },
    { id: 'abel', icon: 'beer', x: 16961, z: 28026, yaw: 2.6, sk: 'Pivovar U Ábela', en: 'Brewery U Ábela' },
    { id: 'nkd', icon: 'dance', x: 16676, z: 28743, yaw: -2.4, sk: 'Nemecký kultúrny dom', en: 'German culture house' },
    { id: 'amfi', icon: 'party', x: 16304, z: 28091, yaw: 0.6, sk: 'Amfiteáter v Knižkovej doline', en: 'Amphitheatre in Knižková dolina' },
    { id: 'vines', icon: 'weeds', x: VINES.x, z: VINES.z, yaw: 0.5, sk: 'Vinohrady', en: 'Vineyards' },
    { id: 'peklo', icon: 'pot', x: 17261.5, z: 28509, yaw: 0.5, sk: 'Reštaurácia Peklo', en: 'Restaurant Hell' },
  ],
  clinic: { x: 17463, z: 27932, yaw: 0 }, bench: { x: 16474, z: 28348 },
  hubs: [{ x: 16472, z: 28351 }, { x: 16811, z: 28131.4 }, { x: STOP.x, z: STOP.z }, { x: 17468, z: 29749 }, { x: 16304, z: 28091 }],
  busy: ['Račianska', 'Púchovská', 'Žitná', 'Kadnárova', 'Barónka', 'Detvianska', 'Alstrova', 'Pekná cesta', 'Rybničná', 'Východná', 'Hečkova'], cars: 22, main: 'Púchovská',
  links: [
    { to: 'koliba', x: 15874, z: 30700, km: 0.7, within: 14 },
    { to: 'trnavka', x: 17928, z: 30700, km: 0.3, within: 14 },
    { to: 'vajnory', x: 19000, z: 27514, km: 0.3, within: 14 },
    { to: 'vajnory', x: 19000, z: 30094, km: 0.3, within: 14 },
    { to: 'vajnory', x: 19000, z: 30429, km: 0.3, within: 14 },
  ],
  // Trains keep to the right; each way has a platform of its own, and which track they really take there is a guess
  rail: {
    station: 'Bratislava-Rača',
    ways: [
      { to: 'Bratislava hl. st.', town: 'stare-mesto', past: ['koliba'], km: 10, platform: [17534.8, 28601.8], via: [[19060, 27266], [17477.17, 28685.52], [15986, 30760]] },
      { to: 'Trnava', platform: [17543.7, 28628.4], via: [[15992, 30760], [17672.23, 28464.95], [19060, 27271]] },
    ],
  },
  zones: [
    { id: 'slovnaft', kind: 'fuel', name: 'Slovnaft — natankovať (€20, opraví aj auto)', en: 'Slovnaft — fill up (€20, mends the car too)', x: 18122.7, z: 27784 },
    { id: 'omv', kind: 'fuel', name: 'OMV — natankovať (€20, opraví aj auto)', en: 'OMV — fill up (€20, mends the car too)', x: 16627, z: 29301 },
  ],
  places: RACA,
  landmarks: {
    // Axes and towers read off the aerial photo, tops from the lidar (29.5, 26.4 and 14.3 m); eaves, caps and windows are estimated
    289893824: church({ front: [16464.6, 28356.3], altar: [16431.2, 28361.1], half: 5.6, eave: 10, ridge: 17, low: 6, tower: { at: [16461.5, 28356.5], half: 2.6, height: 20.5, cap: 'onion', capHeight: 9, colour: 0x56606a }, plaster: 0xf3ead2, trim: 0xffffff, roof: 0x505a64 }),
    222550097: church({ front: [16359.9, 28543], altar: [16341.2, 28536.3], half: 6.2, eave: 8.4, ridge: 14, low: 5, tower: { at: [16361.2, 28543.4], half: 2.1, height: 18.6, cap: 'helm', capHeight: 7.8, colour: 0x6a7276 }, plaster: 0xf4ecd6, trim: 0xffffff, roof: 0x666b66 }),
    116625378: church({ front: [17115.4, 28514.3], altar: [17129.8, 28536.6], half: 3.6, eave: 5.6, ridge: 10.5, low: 4, tower: { at: [17116.2, 28515.6], half: 0.9, height: 10.6, cap: 'helm', capHeight: 3.7, colour: 0x5f7a68 }, plaster: 0xf6f1e2, trim: 0xffffff, roof: 0x5f7a68 }),
  },
};
