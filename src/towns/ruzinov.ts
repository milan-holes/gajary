import { church } from '../world/landmarks/Churches';
import { DZURILLA_RINK, RAPID, RUZINOV } from '../world/places/Ruzinov';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'miletic', icon: 'basket', x: 15730, z: 34951.5, yaw: 3.8, sk: 'Trhovisko Miletičova', en: 'Miletičova market' },
  { id: 'dzurilla', icon: 'skate', x: 16729, z: 34634.4, yaw: -1.57, sk: 'Zimný štadión Vladimíra Dzurillu', en: 'Vladimír Dzurilla ice arena' },
  { id: 'prievoz', icon: 'flag', x: 18322, z: 35266, yaw: 3.1, sk: 'Prievoz – bývalá radnica', en: 'Prievoz – former town hall' },
];

/**
 * Bratislava – Ružinov, the southern half of the borough: Nivy with the towers, the Miletičova market, the estates Štrkovec, Ostredky and Trávniky, the old village of Prievoz and the winter harbour
 * on the Danube. Streets, houses, heights and plots are measured.
 */
export const ruzinov: Town = {
  ...VILLAGE,
  id: 'ruzinov', area: [15400, 34600, 18800, 36560], map: 'ruzinov-map', name: 'Bratislava – Ružinov', city: 'Bratislava', club: 'Ružinov', into: 'do Bratislavy, do Ružinova', edge: 'Okraj Ružinova', board: 'MČ BRATISLAVA – RUŽINOV', icon: 'basket',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'delfin', icon: 'water', x: 16084, z: 35310.5, yaw: 2.8, sk: 'Kúpalisko Delfín', en: 'Delfín swimming pool' },
    { id: 'komin', icon: 'beer', x: 15688, z: 34842.5, yaw: 2.3, sk: 'Pivovar Komín', en: 'Komín brewery' },
    { id: 'hospital', icon: 'heart', x: 16832, z: 34785, yaw: 3.1, sk: 'Nemocnica Ružinov', en: 'Ružinov hospital' },
    { id: 'rapid', icon: 'ball', x: 18671, z: 35673, yaw: 1.2, sk: 'Ihrisko FK Rapid', en: 'FK Rapid football ground' },
    { id: 'harbour', icon: 'boat', x: 16242, z: 36332, yaw: 3.1, sk: 'Zimný prístav', en: 'Winter Harbour' },
  ],
  clinic: { x: 16832, z: 34785, yaw: 3.1 }, bench: { x: 15730, z: 34951.5 },
  hubs: [{ x: 15730, z: 34951.5 }, { x: 16729, z: 34634.4 }, { x: 18322, z: 35266 }, { x: 16084, z: 35310.5 }, { x: 16832, z: 34785 }, { x: 16242, z: 36332 }],
  busy: ['Ružinovská', 'Prievozská', 'Gagarinova', 'Bajkalská', 'Miletičova', 'Tomášikova', 'Záhradnícka', 'Košická', 'Mlynské nivy', 'Prístavná', 'Mierová'], cars: 22, main: 'Ružinovská',
  links: [
    { to: 'stare-mesto', x: 15413, z: 34733, km: 0.3, within: 14 },
    { to: 'stare-mesto', x: 15413, z: 34828, km: 0.3, within: 14 },
    { to: 'stare-mesto', x: 15412, z: 35348, km: 0.3, within: 14 },
    { to: 'stare-mesto', x: 15405, z: 35620, km: 0.3, within: 14 },
    { to: 'stare-mesto', x: 15405, z: 35656, km: 0.3, within: 14 },
    { to: 'stare-mesto', x: 15413, z: 35736, km: 0.3, within: 14 },
    { to: 'stare-mesto', x: 15413, z: 36124, km: 0.3, within: 12 },
    { to: 'stare-mesto', x: 15413, z: 36150, km: 0.3, within: 12 },
    { to: 'nove-mesto', x: 15430, z: 34610, km: 0.3, within: 14 },
    { to: 'nove-mesto', x: 15672, z: 34613, km: 0.3, within: 14 },
    { to: 'nove-mesto', x: 16009, z: 34602, km: 0.3, within: 14 },
    { to: 'nove-mesto', x: 16062, z: 34612, km: 0.3, within: 14 },
    { to: 'nove-mesto', x: 16098, z: 34602, km: 0.3, within: 14 },
    { to: 'nove-mesto', x: 16259, z: 34607, km: 0.3, within: 14 },
    { to: 'nove-mesto', x: 16333, z: 34612, km: 0.3, within: 11 },
    { to: 'nove-mesto', x: 16357, z: 34612, km: 0.3, within: 11 },
    { to: 'nove-mesto', x: 16404, z: 34612, km: 0.3, within: 14 },
    { to: 'trnavka', x: 17660, z: 34613, km: 0.3, within: 14 },
    { to: 'trnavka', x: 17931, z: 34613, km: 0.3, within: 14 },
    { to: 'trnavka', x: 18710, z: 34613, km: 0.3, within: 14 },
    { to: 'vrakuna', x: 18800, z: 35178, km: 0.3, within: 14 },
    { to: 'vrakuna', x: 18800, z: 35466, km: 0.3, within: 14 },
    { to: 'vrakuna', x: 18800, z: 35790, km: 0.3, within: 14 },
    { to: 'petrzalka', x: 16285, z: 36550, km: 0.4, within: 14 },
  ],
  zones: [],
  pitch: RAPID,
  rinks: [DZURILLA_RINK],
  places: RUZINOV,
  landmarks: {
    // Outline and total height are measured, which part of it is the tower is seen from the air; eaves and ridge are estimated
    60898127: church({ front: [18268.1, 35303.9], altar: [18265.3, 35322.4], half: 6.6, eave: 8, ridge: 13.4, low: 4, tower: { at: [18269.7, 35299.9], half: 3, height: 18.5, cap: 'helm', capHeight: 7, colour: 0x56707c }, plaster: 0xece3cc, trim: 0xffffff, roof: 0xae614b }),
  },
};
