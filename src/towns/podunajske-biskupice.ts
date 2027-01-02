import { church } from '../world/landmarks/Churches';
import { shrine } from '../world/landmarks/Shrine';
import { GROUND, PLAZA, PODUNAJSKE_BISKUPICE, STATION } from '../world/places/PodunajskeBiskupice';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'square', icon: 'office', x: PLAZA.x + 4, z: PLAZA.z + 4, yaw: 0.9, sk: 'Trojičné námestie', en: 'Trinity Square' },
  { id: 'museum', icon: 'office', x: 20725.2, z: 37602, yaw: 2.7, sk: 'Múzeum obchodu', en: 'Museum of Trade' },
  { id: 'station', icon: 'train', x: STATION.x, z: STATION.z, yaw: 0.3, sk: 'Stanica Podunajské Biskupice', en: 'Podunajské Biskupice station' },
];

/**
 * Bratislava – Podunajské Biskupice: a village of the archbishops of Esztergom that became the largest borough by area. The map covers the built-up part; the woods by the Danube in the south are not
 * in it. Ground, streets, houses, heights and plots are measured.
 */
export const podunajskeBiskupice: Town = {
  ...VILLAGE,
  id: 'podunajske-biskupice', area: [19300, 36900, 22500, 39300], map: 'podunajske-biskupice-map', name: 'Bratislava – Podunajské Biskupice', city: 'Bratislava', club: 'Podunajské Biskupice', into: 'do Bratislavy, do Podunajských Biskupíc', edge: 'Okraj Podunajských Biskupíc', board: 'MČ BRATISLAVA – PODUNAJSKÉ BISKUPICE', icon: 'pot',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'church', icon: 'church', x: 21077, z: 38123, yaw: 2.1, sk: 'Kostol sv. Mikuláša', en: 'Church of Saint Nicholas' },
    { id: 'pivovar', icon: 'beer', x: 20743.4, z: 37606, yaw: 0.6, sk: 'Múzejný pivovar', en: 'Museum brewery' },
    { id: 'vetvar', icon: 'dance', x: 20881, z: 37754.3, yaw: 2.6, sk: 'Dom kultúry Vetvár', en: 'Vetvár culture house' },
    { id: 'hviezda', icon: 'beer', x: 21411, z: 37395.8, yaw: -1.03, sk: 'Piváreň Hviezda', en: 'Beer house Hviezda' },
    { id: 'ihrisko', icon: 'ball', x: GROUND.x + 2, z: GROUND.z + 5, yaw: -2.1, sk: 'Futbalové ihrisko', en: 'Football ground' },
  ],
  clinic: { x: 20936, z: 37664, yaw: 0 }, bench: { x: PLAZA.x + 5, z: PLAZA.z + 2 },
  hubs: [{ x: PLAZA.x + 4, z: PLAZA.z + 4 }, { x: 21077, z: 38123 }, { x: STATION.x, z: STATION.z }, { x: 20881, z: 37754.3 }, { x: 21085, z: 36925 }],
  busy: ['Biskupická', 'Kazanská', 'Ulica svornosti', 'Korytnická', 'Trojičné námestie', 'Vetvárska', 'Krajinská', 'Uzbecká'], cars: 17, main: 'Biskupická',
  links: [
    { to: 'vrakuna', x: 19896, z: 36900, km: 0.3, within: 14 },
    { to: 'vrakuna', x: 19991, z: 36900, km: 0.3, within: 14 },
    { to: 'vrakuna', x: 20309, z: 36900, km: 0.3, within: 14 },
    { to: 'vrakuna', x: 20563, z: 36900, km: 0.3, within: 14 },
    { to: 'vrakuna', x: 20845, z: 36900, km: 0.3, within: 14 },
    { to: 'vrakuna', x: 20945, z: 36900, km: 0.3, within: 14 },
    { to: 'vrakuna', x: 21080, z: 36900, km: 0.3, within: 14 },
    { to: 'vrakuna', x: 21712, z: 36900, km: 0.3, within: 14 },
  ],
  rail: {
    ways: [
      { to: 'Bratislava hl. st.', town: 'stare-mesto', past: ['vrakuna', 'nove-mesto'], km: 15, platform: [21899.2, 37299.6], via: [[22560, 38628.4], [21911.5, 37331.6], [21756.4, 36840]] },
      { to: 'Dunajská Streda', platform: [21894.9, 37300.5], via: [[21751.3, 36840], [21896.3, 37315.1], [22560, 38628.4]] },
    ],
  },
  zones: [
    { id: 'slovnaft', kind: 'fuel', name: 'Slovnaft — natankovať (€20, opraví aj auto)', en: 'Slovnaft — fill up (€20, mends the car too)', x: 20998, z: 37284 },
    { id: 'omv', kind: 'fuel', name: 'OMV — natankovať (€20, opraví aj auto)', en: 'OMV — fill up (€20, mends the car too)', x: 20017, z: 37585 },
    { id: 'slovnaft-svornosti', kind: 'fuel', name: 'Slovnaft — natankovať (€20, opraví aj auto)', en: 'Slovnaft — fill up (€20, mends the car too)', x: 19954, z: 37569 },
  ],
  places: PODUNAJSKE_BISKUPICE,
  landmarks: {
    // Parts of the roof, their tops and the tower (34 m with its pale cap) from the lidar and the aerial photo; eaves and windows are estimated
    238308128: church({
      front: [21086.5, 38117.3], altar: [21110.5, 38103.9], half: 4.5, eave: 12, ridge: 18, low: 9.5,
      arms: [[[21095.8, 38126.4], [21088.9, 38130.3], 6, 21, 4.5], [[21095.8, 38126.4], [21102.7, 38122.5], 6, 21, 4.5], [[21087, 38107.5], [21079.8, 38112], 3.8, 14.5, 3], [[21087, 38107.5], [21094.2, 38103], 3.8, 14.5, 3]],
      tower: { at: [21083.5, 38119], half: 3.4, height: 25, cap: 'helm', capHeight: 8.5, colour: 0xd9dedd }, plaster: 0xf2e6c4, trim: 0xffffff, roof: 0xb8603a,
    }),
    // Church of the convent, now among the buildings of the hospital: green copper roof with a turret up to 24.4 m, pink walls beside it
    67839361: church({ front: [21010.8, 37926.8], altar: [20993.5, 37911.2], half: 6.8, eave: 9.4, ridge: 16, low: 7, tower: { at: [21007.2, 37923.6], half: 0.95, height: 18, cap: 'spire', capHeight: 6, colour: 0x5f8f80 }, plaster: 0xf0dcd0, trim: 0xffffff, roof: 0x6fa08e }),
    266536214: church({ front: [20579.75, 37103.8], altar: [20596.9, 37092.3], half: 2.9, eave: 6.6, ridge: 10.8, low: 4.4, arms: [[[20593, 37095], [20590.2, 37089.4], 2.5, 8.4], [[20593, 37095], [20597.5, 37100.2], 2.3, 7.4]], tower: { at: [20582.8, 37101.8], half: 0.9, height: 11.4, cap: 'helm', capHeight: 2.4, colour: 0x3f4244 }, plaster: 0xf3e6c0, trim: 0xffffff, roof: 0xc8683c }),
    67841465: shrine([21543.7, 37994.3]),
    67841390: shrine([21586.8, 38416]),
    786112181: shrine([21950.5, 39055.4]),
    67836005: shrine([20260.3, 37455.2]),
  },
};
