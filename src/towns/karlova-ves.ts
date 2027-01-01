import { church } from '../world/landmarks/Churches';
import { KARLOVA_VES } from '../world/places/KarlovaVes';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'zoo', icon: 'tree', x: 11082, z: 34124, yaw: -1.6, sk: 'Zoo – pavilón primátov', en: 'Zoo – the house of the apes' },
  { id: 'francis', icon: 'church', x: 9432, z: 34240, yaw: 2.4, sk: 'Námestie sv. Františka', en: 'St Francis Square' },
  { id: 'arm', icon: 'water', x: 10560, z: 35612, yaw: 0, sk: 'Karloveské rameno Dunaja', en: 'Karlova Ves arm of the Danube' },
];

/**
 * Bratislava – Karlova Ves with Dlhé diely, Mlynská dolina, the zoo, the botanical garden and Patrónka: where the capital studies, swims and looks at monkeys. Ground, streets, houses, heights
 * and plots are measured. The map reaches 150 m into that of Staré Mesto, so that the junction at Patrónka is whole.
 */
export const karlovaVes: Town = {
  ...VILLAGE,
  id: 'karlova-ves', area: [8150, 32900, 11450, 36560], map: 'karlova-ves-map', name: 'Bratislava – Karlova Ves', city: 'Bratislava', club: 'Karlova Ves', into: 'do Bratislavy, do Karlovej Vsi', edge: 'Okraj Karlovej Vsi', board: 'MČ BRATISLAVA – KARLOVA VES', icon: 'tree',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'club', icon: 'beer', x: 10515.6, z: 34352.6, yaw: 0.9, sk: 'Internáty Mlyny – Klub 39', en: 'Mlyny dormitories – Klub 39' },
    { id: 'television', icon: 'radio', x: 10985, z: 34585, yaw: -2.6, sk: 'Výšková budova televízie', en: 'The television tower block' },
    { id: 'garden', icon: 'weeds', x: 11060, z: 35700, yaw: 2.2, sk: 'Botanická záhrada', en: 'Botanical garden' },
    { id: 'michael', icon: 'church', x: 10176, z: 35156, yaw: -2.6, sk: 'Kostol sv. Michala archanjela', en: 'Church of St Michael the Archangel' },
    { id: 'patronka', icon: 'bus', x: 11245, z: 33150, yaw: 0, sk: 'Patrónka', en: 'Patrónka' },
  ],
  clinic: { x: 9432, z: 34240, yaw: 2.4 }, bench: { x: 9434, z: 34243 },
  hubs: [{ x: 11082, z: 34124 }, { x: 9432, z: 34240 }, { x: 10560, z: 35612 }, { x: 10515.6, z: 34352.6 }, { x: 11060, z: 35700 }],
  busy: ['Karloveská', 'Mlynská dolina', 'Botanická', 'Devínska cesta', 'Majerníkova', 'Lamačská cesta', 'Hany Meličkovej', 'Kuklovská', 'Nábrežie arm. gen. Ludvíka Svobodu'], cars: 20, main: 'Karloveská',
  links: [
    { to: 'devin', x: 8150, z: 35114, km: 1.2, within: 20 },
    { to: 'stare-mesto', x: 11450, z: 35843, km: 0.3, within: 20 },
    { to: 'koliba', x: 11450, z: 33352, km: 0.3, within: 15 },
    { to: 'koliba', x: 11450, z: 33381, km: 0.3, within: 15 },
    { to: 'lamac', x: 10946, z: 32900, km: 0.3, within: 15 },
    { to: 'lamac', x: 9254, z: 32900, km: 0.3, within: 15 },
    { to: 'lamac', x: 9275, z: 32900, km: 0.3, within: 15 },
    { to: 'lamac', x: 9319, z: 32900, km: 0.3, within: 15 },
  ],
  zones: [],
  places: KARLOVA_VES,
  landmarks: {
    // Small church of the old village: outline of the map, 19.2 m to the top of the turret over the front from the lidar, the rest estimated
    62030627: church({ front: [10172.6, 35150.4], altar: [10163.6, 35134], half: 4.8, eave: 6.6, ridge: 11.8, low: 5.4, tower: { at: [10171.4, 35148.2], half: 1.7, height: 12.6, cap: 'helm', capHeight: 5.6, colour: 0x7a4a3a }, plaster: 0xf3ebd2, trim: 0xffffff, roof: 0x9a4a34 }),
  },
};
