import { TRNAVKA } from '../world/places/Trnavka';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'airport', icon: 'rocket', x: 20331.5, z: 33016.5, yaw: 0.8, sk: 'Letisko M. R. Štefánika', en: 'M. R. Štefánik Airport' },
  { id: 'piesky', icon: 'sun', x: 19438, z: 31294.5, yaw: 0.6, sk: 'Zlaté piesky', en: 'Zlaté piesky lake' },
  { id: 'dk', icon: 'party', x: 17751, z: 34579, yaw: 3.1, sk: 'Dom kultúry Ružinov', en: 'Ružinov House of Culture' },
];

/**
 * Bratislava – Trnávka and Ostredky: the upper half of the borough of Ružinov with the airport, the shopping centres along Ivanská cesta and Rožňavská and the lake Zlaté piesky. Streets, houses,
 * heights and plots are measured.
 */
export const trnavka: Town = {
  ...VILLAGE,
  id: 'trnavka', area: [17600, 30700, 20800, 34600], map: 'trnavka-map', name: 'Bratislava – Trnávka', city: 'Bratislava', club: 'Trnávka', into: 'do Bratislavy, na Trnávku', edge: 'Okraj Trnávky', board: 'MČ BRATISLAVA – RUŽINOV', icon: 'rocket',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'ikea', icon: 'house', x: 19116.1, z: 33291.9, yaw: 2.1, sk: 'IKEA', en: 'IKEA' },
    { id: 'avion', icon: 'bag', x: 18800, z: 33397, yaw: 3, sk: 'Avion Shopping Park', en: 'Avion Shopping Park' },
    { id: 'k2', icon: 'climb', x: 18757, z: 32866.8, yaw: -2.5, sk: 'Lezecká stena K2', en: 'K2 climbing wall' },
    { id: 'slide', icon: 'ride', x: 19224.5, z: 31487.5, yaw: 1.45, sk: 'Tobogan na Zlatých pieskoch', en: 'Water slide at Zlaté piesky' },
    { id: 'avion-mall', icon: 'basket', x: 18859.6, z: 33434.6, yaw: 0.44, sk: 'Avion Shopping Park – vchod', en: 'Avion Shopping Park – entrance' },
    { id: 'helicopter', icon: 'helicopter', x: 20481.5, z: 33112, yaw: 2.3, sk: 'Vrtuľník na letisku', en: 'Helicopter at the airport' },
  ],
  clinic: { x: 17751, z: 34579, yaw: 3.1 }, bench: { x: 19438, z: 31294.5 },
  hubs: [{ x: 20331.5, z: 33016.5 }, { x: 19438, z: 31294.5 }, { x: 17751, z: 34579 }, { x: 19116.1, z: 33291.9 }, { x: 18800, z: 33397 }],
  busy: ['Rožňavská', 'Ivanská cesta', 'Galvaniho', 'Tomášikova', 'Cesta na Senec', 'Trnavská cesta', 'Bulharská', 'Na križovatkách', 'Vrakunská cesta'], cars: 22, main: 'Ivanská cesta',
  links: [
    { to: 'raca', x: 17928, z: 30700, km: 0.3, within: 14 },
    { to: 'vajnory', x: 19230, z: 30700, km: 0.3, within: 15 },
    { to: 'vajnory', x: 20077, z: 30700, km: 0.3, within: 14 },
    { to: 'nove-mesto', x: 17613, z: 34406, km: 0.3, within: 9 },
    { to: 'nove-mesto', x: 17613, z: 34426, km: 0.3, within: 9 },
    { to: 'nove-mesto', x: 17613, z: 33588, km: 0.3, within: 14 },
    { to: 'nove-mesto', x: 17611, z: 32655, km: 0.3, within: 9 },
    { to: 'nove-mesto', x: 17612, z: 31609, km: 0.3, within: 10 },
    { to: 'nove-mesto', x: 17612, z: 31631, km: 0.3, within: 10 },
    { to: 'vrakuna', x: 19827, z: 34600, km: 0.3, within: 14 },
    { to: 'vrakuna', x: 19565, z: 34600, km: 0.3, within: 14 },
    { to: 'vrakuna', x: 19029, z: 34592, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 17657, z: 34587, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 17928, z: 34587, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 18720, z: 34587, km: 0.3, within: 14 },
  ],
  // Invented, a wish of the user: at the edge of the apron, where the footway from the terminal ends
  helicopters: [{ x: 20486, z: 33108, yaw: 0.8, colour: 0xc0392b }],
  zones: [],
  places: TRNAVKA,
  landmarks: {},
};
