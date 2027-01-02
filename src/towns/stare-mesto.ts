import { blueChurch, blumental, castle, cathedral, michaelsGate, radio, sigismund, slavin, townHall } from '../world/landmarks/Bratislava';
import { STARE_MESTO } from '../world/places/StareMesto';
import { nothing } from '../world/landmarks/Synagogue';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'station', icon: 'train', x: 13441, z: 34347, yaw: 0.5, sk: 'Hlavná stanica', en: 'Main railway station' },
  { id: 'square', icon: 'office', x: 13611, z: 35966, yaw: 1.2, sk: 'Hlavné námestie', en: 'Main Square' },
  { id: 'castle', icon: 'castle', x: 12997, z: 36174, yaw: 3.1, sk: 'Bratislavský hrad', en: 'Bratislava Castle' },
];

/**
 * Bratislava – Staré Mesto, the first borough of the capital: one map for one borough, so that only its own houses are in memory. Ground, streets, houses, heights and plots are
 * measured; castle, cathedral, St Michael's Gate, Blue Church, Slavín and the radio pyramid have models of their own after the map, the aerial photo and published figures.
 */
export const stareMesto: Town = {
  ...VILLAGE,
  id: 'stare-mesto', area: [11300, 33800, 15400, 36560], map: 'stare-mesto-map', name: 'Bratislava – Staré Mesto', city: 'Bratislava', club: 'Staré Mesto', into: 'do Bratislavy, do Starého Mesta', edge: 'Okraj Starého Mesta', board: 'MČ BRATISLAVA – STARÉ MESTO', icon: 'castle',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'gate', icon: 'church', x: 13489, z: 35806, yaw: 3.1, sk: 'Michalská brána', en: 'St Michael’s Gate' },
    { id: 'cathedral', icon: 'church', x: 13393, z: 36157, yaw: -1.2, sk: 'Katedrála svätého Martina', en: 'St Martin’s Cathedral' },
    { id: 'cumil', icon: 'eye', x: 13634.5, z: 36052, yaw: 3, sk: 'Čumil', en: 'Čumil, the Peeper' },
    { id: 'theatre', icon: 'radio', x: 13700, z: 36120, yaw: 1.2, sk: 'Slovenské národné divadlo', en: 'Slovak National Theatre' },
    { id: 'blue', icon: 'church', x: 14243, z: 36003, yaw: -1.9, sk: 'Modrý kostolík', en: 'Blue Church' },
    { id: 'snp', icon: 'office', x: 13799, z: 35786, yaw: 0.5, sk: 'Námestie SNP', en: 'SNP Square' },
    { id: 'palace', icon: 'office', x: 13566, z: 35375, yaw: 3.1, sk: 'Prezidentský palác', en: 'Presidential Palace' },
    { id: 'slavin', icon: 'trophy', x: 12966, z: 34834, yaw: 3.1, sk: 'Slavín', en: 'Slavín' },
    { id: 'radio', icon: 'radio', x: 14105, z: 34815, yaw: -1.6, sk: 'Slovenský rozhlas – obrátená pyramída', en: 'Slovak Radio – the upside-down pyramid' },
    { id: 'pub', icon: 'beer', x: 13899.9, z: 35427.2, yaw: 3, sk: 'Slovak Pub na Obchodnej', en: 'Slovak Pub in Obchodná' },
    { id: 'eurovea', icon: 'basket', x: 14751, z: 36424, yaw: 3.1, sk: 'Eurovea a nábrežie Dunaja', en: 'Eurovea and the Danube embankment' },
    { id: 'nivy', icon: 'bus', x: 14930, z: 35590, yaw: 1.5, sk: 'Autobusová stanica Nivy', en: 'Nivy bus station' },
    { id: 'eurovea-mall', icon: 'basket', x: 14853.2, z: 36314.5, yaw: -0.11, sk: 'Eurovea – nákupné centrum', en: 'Eurovea shopping centre' },
    { id: 'nivy-mall', icon: 'basket', x: 15056.7, z: 35665.1, yaw: 2.99, sk: 'Nivy – nákupné centrum', en: 'Nivy shopping centre' },
  ],
  clinic: { x: 14211, z: 35134, yaw: 0 }, bench: { x: 13613, z: 35975 },
  hubs: [{ x: 13611, z: 35968 }, { x: 13489, z: 35830 }, { x: 13441, z: 34345 }, { x: 13636, z: 36052 }, { x: 13799, z: 35786 }, { x: 13680, z: 36150 }, { x: 13892, z: 35437 }, { x: 14874, z: 36420 }, { x: 12997, z: 36174 }],
  busy: ['Štefánikova', 'Staromestská', 'Obchodná', 'Špitálska', 'Dostojevského rad', 'Rázusovo nábrežie', 'Račianska', 'Šancová', 'Karadžičova', 'Panenská', 'Palisády', 'Mlynské nivy'], cars: 22, main: 'Štefánikova',
  links: [{ to: 'petrzalka', x: 13328, z: 36547, km: 0.5 }, { to: 'petrzalka', x: 15073, z: 36547, km: 0.5 }, { to: 'karlova-ves', x: 11300, z: 35747, km: 0.3, within: 15 }, { to: 'karlova-ves', x: 11300, z: 35724, km: 0.3, within: 15 }, { to: 'koliba', x: 12592, z: 33800, km: 0.3, within: 20 }, { to: 'koliba', x: 12651, z: 33800, km: 0.3, within: 20 }, { to: 'koliba', x: 14147, z: 33800, km: 0.3, within: 20 }, { to: 'koliba', x: 14810, z: 33800, km: 0.3, within: 25 }, { to: 'koliba', x: 14996, z: 33800, km: 0.3, within: 20 },
    { to: 'nove-mesto', x: 15393, z: 33814, km: 0.3, within: 12 }, { to: 'nove-mesto', x: 15393, z: 33840, km: 0.3, within: 12 }, { to: 'nove-mesto', x: 15400, z: 34307, km: 0.3, within: 25 }, { to: 'nove-mesto', x: 15400, z: 34573, km: 0.3, within: 20 },
    { to: 'ruzinov', x: 15387, z: 34738, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 15387, z: 34834, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 15388, z: 35357, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 15395, z: 35644, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 15395, z: 35681, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 15387, z: 35732, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 15387, z: 36123, km: 0.3, within: 12 },
  ],
  // Tracks with a platform each that do not cross on the map, the one to Malacky on the right; which ones the real trains take is a guess
  rail: {
    station: 'Bratislava hl. st.',
    ways: [
      { to: 'Malacky', town: 'malacky', past: ['lamac', 'devinska-nova-ves'], km: 35, platform: [13482, 34241], via: [[14285.6, 33740], [13440.6, 34218.8], [12479.6, 33740]] },
      { to: 'Trnava', town: 'koliba', past: ['nove-mesto', 'raca', 'vajnory', 'vrakuna', 'podunajske-biskupice'], km: 5, also: [{ to: 'Bratislava-Nové Mesto', town: 'nove-mesto', km: 7 }], platform: [13469, 34261], via: [[12350, 33740], [13495.9, 34282.7], [14304.1, 33740]] },
    ],
  },
  zones: [],
  places: STARE_MESTO,
  landmarks: { 9000014610630: castle, 19000014610630: nothing, 9000016609274: cathedral, 39391573: michaelsGate, 37409838: sigismund, 8000011210: townHall, 39962221: blueChurch, 5215475: radio, 43375091: slavin, 75219636: blumental },
};
