import { church } from '../world/landmarks/Churches';
import { chateau, nothing, synagogue } from '../world/landmarks/Synagogue';
import { PAVED } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'station', icon: 'train', x: 7284, z: 3768, yaw: 1.5, sk: 'Železničná stanica Malacky', en: 'Malacky railway station' },
  { id: 'church', icon: 'church', x: 6966, z: 3408, yaw: 1.7, sk: 'Kostol a františkánsky kláštor', en: 'Franciscan church and monastery' },
  { id: 'synagogue', icon: 'church', x: 7128, z: 3255, yaw: 1.4, sk: 'Synagóga', en: 'Synagogue' },
  { id: 'chateau', icon: 'house', x: 7880, z: 3012, yaw: 2, sk: 'Pálffyovský kaštieľ', en: 'Pálffy château' },
  { id: 'centre', icon: 'office', x: 7068, z: 3386, yaw: 0, sk: 'Centrum mesta', en: 'Town centre' },
];

/** Malacky, the district town. Streets, houses and tracks are mapped; heights are estimated, and only the synagogue was modelled after photographs. */
export const malacky: Town = {
  id: 'malacky', area: [5540, 1560, 8480, 5380], map: 'malacky-map', name: 'Malacky', into: 'do Malaciek', edge: 'Okraj mesta Malacky', board: 'MESTO MALACKY', icon: 'train', home: false,
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'trinity', icon: 'church', x: 6478, z: 2916, yaw: 2, sk: 'Kostol Najsvätejšej Trojice', en: 'Church of the Holy Trinity' },
    { id: 'malina', icon: 'dance', x: 7131, z: 3111, sk: 'Kultúrne centrum Malina', en: 'Malina culture centre' },
    { id: 'hospital', icon: 'heart', x: 8060, z: 2968, sk: 'Nemocnica Malacky', en: 'Malacky hospital' },
    { id: 'fire', icon: 'hose', x: 7437, z: 3095, sk: 'Hasičský a záchranný zbor', en: 'Fire and rescue station' },
    { id: 'kaufland', icon: 'basket', x: 6418, z: 2690, sk: 'Kaufland', en: 'Kaufland' },
    { id: 'malavia', icon: 'basket', x: 7700, z: 3790, sk: 'OC Malavia', en: 'Malavia shopping centre' },
    { id: 'post', icon: 'office', x: 7292, z: 3295.5, sk: 'Pošta Malacky 1', en: 'Post office Malacky 1' },
    { id: 'speed', icon: 'wrench', x: 7555, z: 2188, sk: 'Autoservis SPEED', en: 'SPEED garage' },
  ],
  clinic: { x: 8060, z: 2968, yaw: 0 }, bench: { x: 7070, z: 3392 },
  hubs: [{ x: 7280, z: 3765 }, { x: 7068, z: 3386 }, { x: 6966, z: 3408 }, { x: 6900, z: 3215 }, { x: 7020, z: 3250 }, { x: 7131, z: 3111 }, { x: 6420, z: 2690 }, { x: 7700, z: 3790 }],
  busy: ['Záhorácka', 'Štefánikova', 'Stupavská', 'Pezinská', 'Radlinského', 'Zámocká', 'Družstevná', 'Sasinkova', 'Duklianskych hrdinov'], cars: 22, main: 'Štefánikova',
  streets: {}, plain: PAVED,
  links: [{ to: 'kostoliste', x: 5540, z: 2506, km: 1 }],
  // Mapped as a bridge; the height is what trains under wires need, not measured
  flyovers: [{ road: 727695423, height: 6.7 }],
  zones: [
    { id: 'speed', kind: 'repair', name: 'Autoservis SPEED — Pay & Spray (Oprava + Zrušiť Políciu €100)', en: 'SPEED Garage — Pay & Spray (repair + lose the police, €100)', x: 7555, z: 2186 },
    { id: 'nemocnica', kind: 'heal', name: 'Nemocnica Malacky — Plné zdravie HP', en: 'Malacky hospital — full health', x: 8062, z: 2972 },
  ],
  ramps: [], crowns: [],
  landmarks: {
    162141501: synagogue,
    9000000396322: chateau, 19000000396322: nothing,
    // Renaissance and baroque, with the monastery behind it, since 1653 (e-obce.sk): one wide hall without a tower
    61520509: church({ front: [6984, 3411.9], altar: [7012, 3417.4], half: 14.6, eave: 11.5, ridge: 19.5, low: 6, plaster: 0xf0e4c8, trim: 0xfffaf0, roof: 0xd9703e }),
    61517894: church({ front: [6485.2, 2901.8], altar: [6505.6, 2915.8], half: 5, eave: 7.8, ridge: 12.8, low: 4.6, tower: { at: [6488.6, 2911.6], half: 3, height: 19, cap: 'helm', capHeight: 7.5, colour: 0x4b4e54 }, plaster: 0xf3efe5, trim: 0xffffff, roof: 0xa84f38 }),
  },
};
