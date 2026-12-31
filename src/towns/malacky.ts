import { church } from '../world/landmarks/Churches';
import { chateau, nothing, synagogue } from '../world/landmarks/Synagogue';
import { ARENA_RINK, MALACKY } from '../world/places/Malacky';
import { PAVED } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'station', icon: 'train', x: 7284, z: 3768, yaw: 1.5, sk: 'Železničná stanica Malacky', en: 'Malacky railway station' },
  { id: 'church', icon: 'church', x: 6966, z: 3408, yaw: 1.7, sk: 'Kostol a františkánsky kláštor', en: 'Franciscan church and monastery' },
  { id: 'synagogue', icon: 'church', x: 7128, z: 3255, yaw: 1.4, sk: 'Synagóga', en: 'Synagogue' },
  { id: 'chateau', icon: 'house', x: 7880, z: 3012, yaw: 2, sk: 'Pálffyovský kaštieľ', en: 'Pálffy château' },
  { id: 'centre', icon: 'office', x: 7068, z: 3386, yaw: 0, sk: 'Centrum mesta', en: 'Town centre' },
];

/** Malacky, the district town. Streets, houses, heights and tracks are measured or mapped; only the synagogue was modelled after photographs. */
export const malacky: Town = {
  id: 'malacky', area: [5540, 1560, 8480, 5380], map: 'malacky-map', name: 'Malacky', club: 'FC Žolík Malacky', into: 'do Malaciek', edge: 'Okraj mesta Malacky', board: 'MESTO MALACKY', icon: 'train', home: false,
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'trinity', icon: 'church', x: 6478, z: 2916, yaw: 2, sk: 'Kostol Najsvätejšej Trojice', en: 'Church of the Holy Trinity' },
    { id: 'malina', icon: 'swim', x: 7152.6, z: 3134.5, yaw: Math.PI, sk: 'Športová hala Malina', en: 'Malina sports hall' },
    { id: 'arena', icon: 'skate', x: 7378, z: 3432, yaw: 1.6, sk: 'Šport aréna', en: 'Sports arena' },
    { id: 'stadium', icon: 'ball', x: 7679, z: 3189, yaw: 1.9, sk: 'Futbalový štadión', en: 'Football stadium' },
    { id: 'park', icon: 'tree', x: 7852, z: 3096, yaw: Math.PI, sk: 'Zámocký park', en: 'Château park' },
    { id: 'billa', icon: 'basket', x: 7278, z: 3140, yaw: -1.6, sk: 'Billa', en: 'Billa' },
    { id: 'lidl', icon: 'basket', x: 7160, z: 3222, yaw: 1.6, sk: 'Lidl', en: 'Lidl' },
    { id: 'atrium', icon: 'key', x: 7125, z: 3278, yaw: -0.67, sk: 'Hotel Atrium', en: 'Hotel Atrium' },
    { id: 'police', icon: 'lock', x: 7193.4, z: 3273.8, yaw: -2.7, sk: 'Polícia', en: 'Police' },
    { id: 'benzina', icon: 'car', x: 6516, z: 2646, sk: 'Benzina Orlen (Brnianska)', en: 'Benzina Orlen petrol station' },
    { id: 'slovnaft', icon: 'car', x: 8001, z: 3966, sk: 'Slovnaft (Pezinská)', en: 'Slovnaft petrol station' },
    { id: 'shell', icon: 'car', x: 8303, z: 4206, sk: 'Shell (Pezinská)', en: 'Shell petrol station' },
    { id: 'hospital', icon: 'heart', x: 8064, z: 2889, yaw: 1.5, sk: 'Nemocnica Malacky', en: 'Malacky hospital' },
    { id: 'fire', icon: 'hose', x: 7437, z: 3095, sk: 'Hasičský a záchranný zbor', en: 'Fire and rescue station' },
    { id: 'kaufland', icon: 'basket', x: 6418, z: 2690, sk: 'Kaufland', en: 'Kaufland' },
    { id: 'malavia', icon: 'basket', x: 7703, z: 3722, yaw: 0.8, sk: 'OC Malavia', en: 'Malavia shopping centre' },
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
    { id: 'benzina', kind: 'fuel', name: 'Benzina Orlen — natankovať (€20, opraví aj auto)', en: 'Benzina Orlen — fill up (€20, mends the car too)', x: 6509.2, z: 2638.5 },
    { id: 'benzina2', kind: 'wash', name: 'Autoumyvárka (€8)', en: 'Car wash (€8)', x: 6537, z: 2633 },
    { id: 'slovnaft', kind: 'fuel', name: 'Slovnaft — natankovať (€20, opraví aj auto)', en: 'Slovnaft — fill up (€20, mends the car too)', x: 7993.5, z: 3964 },
    { id: 'stopcafe', kind: 'fuel', name: 'Orlen Stop Cafe — natankovať (€20, opraví aj auto)', en: 'Orlen Stop Cafe — fill up (€20, mends the car too)', x: 8055.6, z: 4094.4 },
    { id: 'shell', kind: 'fuel', name: 'Shell — natankovať (€20, opraví aj auto)', en: 'Shell — fill up (€20, mends the car too)', x: 8306, z: 4189 },
    { id: 'tam', kind: 'fuel', name: 'TAM Autohof — natankovať (€20, opraví aj auto)', en: 'TAM Autohof — fill up (€20, mends the car too)', x: 8414, z: 4175.4 },
  ],
  ramps: [], crowns: [],
  pitch: { x: 7720, z: 3178.6, yaw: 0.312, halfLength: 51, halfWidth: 33, shelters: [[7689.6, 3205.1, 6], [7679.8, 3174.6, 6]] }, track: 6,
  rinks: [ARENA_RINK], places: MALACKY,
  landmarks: {
    162141501: synagogue,
    9000000396322: chateau, 19000000396322: nothing,
    // Renaissance and baroque, with the monastery behind it, since 1653 (e-obce.sk): one wide hall without a tower
    61520509: church({ front: [6984, 3411.9], altar: [7012, 3417.4], half: 14.6, eave: 14, ridge: 23.6, low: 6, plaster: 0xf0e4c8, trim: 0xfffaf0, roof: 0xd9703e }),
    61517894: church({ front: [6485.2, 2901.8], altar: [6505.6, 2915.8], half: 5, eave: 7.8, ridge: 13, low: 4.6, tower: { at: [6488.6, 2911.6], half: 3, height: 25, cap: 'helm', capHeight: 10, colour: 0x4b4e54 }, plaster: 0xf3efe5, trim: 0xffffff, roof: 0xa84f38 }),
  },
};
