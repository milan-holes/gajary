import { church } from '../world/landmarks/Churches';
import { calvary } from '../world/landmarks/Calvary';
import { plainSynagogue } from '../world/landmarks/Synagogue';
import { STUPAVA } from '../world/places/Stupava';
import { PAVED } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'church', icon: 'church', x: 8050, z: 21543, yaw: 1.65, sk: 'Kostol sv. Štefana', en: "St Stephen's church" },
  { id: 'chateau', icon: 'house', x: 8006, z: 21440, yaw: 1.9, sk: 'Kaštieľ Stupava', en: 'Stupava château' },
  { id: 'station', icon: 'bus', x: 7851, z: 21028, yaw: 2.6, sk: 'Autobusová stanica', en: 'Bus station' },
  { id: 'culture', icon: 'dance', x: 7610.5, z: 21625, yaw: -1.1, sk: 'Kultúrne centrum', en: 'Culture centre' },
];

/**
 * Stupava, between Malacky and Bratislava, with the former Croatian village of Mást. Streets, houses, heights and plots are measured; churches, synagogue and
 * château have measured outlines and heights. Colours, floors and fronts of some hundred houses were seen in Street View in January 2027. The ground is flat here; the real town climbs towards the hills in the east.
 */
export const stupava: Town = {
  id: 'stupava', area: [6380, 19550, 10300, 23500], map: 'stupava-map', name: 'Stupava', club: 'FK Stupava', into: 'do Stupavy', edge: 'Okraj mesta Stupava', board: 'MESTO STUPAVA', icon: 'pot', home: false,
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'kostka', icon: 'pot', x: 7752.2, z: 20995.6, yaw: -0.7, sk: 'Múzeum Ferdiša Kostku', en: 'Ferdiš Kostka museum' },
    { id: 'billa', icon: 'basket', x: 7933, z: 21821, yaw: -1.4, sk: 'Billa', en: 'Billa' },
    { id: 'hall', icon: 'ball', x: 8088.5, z: 22197, yaw: 1.7, sk: 'Športová hala', en: 'Sports hall' },
    { id: 'stadium', icon: 'ball', x: 8640, z: 20988, yaw: 1.6, sk: 'Futbalový štadión', en: 'Football stadium' },
    { id: 'amphitheatre', icon: 'party', x: 8686, z: 21447, yaw: 2.9, sk: 'Amfiteáter Borník', en: 'Borník amphitheatre' },
    { id: 'pond', icon: 'tree', x: 8085, z: 21361, yaw: 1.6, sk: 'Kaštieľsky park', en: 'Château park' },
    { id: 'pub', icon: 'beer', x: 7793, z: 20988.5, yaw: -2, sk: 'Stupavská krčma', en: 'Stupavská krčma pub' },
    { id: 'synagogue', icon: 'church', x: 7883, z: 21498, yaw: 1.4, sk: 'Synagóga', en: 'Synagogue' },
    { id: 'mast', icon: 'church', x: 7878, z: 22374, yaw: 1.5, sk: 'Kostol sv. Šebastiána, Mást', en: "St Sebastian's church, Mást" },
    { id: 'post', icon: 'office', x: 7962, z: 21678, sk: 'Pošta Stupava', en: 'Post office' },
  ],
  clinic: { x: 7741, z: 22026, yaw: 1.3 }, bench: { x: 8047, z: 21552 },
  hubs: [{ x: 8048, z: 21545 }, { x: 7851, z: 21028 }, { x: 7962, z: 21678 }, { x: 7933, z: 21821 }, { x: 7912, z: 22075 }, { x: 7895, z: 22765 }],
  busy: ['Hlavná', 'Hviezdoslavova', 'Mlynská', 'Školská', 'Devínska cesta', 'Ružová', 'Marianska', 'Nová', 'Dlhá', 'Karpatská'], cars: 20, main: 'Hlavná',
  streets: {}, plain: PAVED,
  links: [{ to: 'malacky', x: 7877, z: 19550, km: 14 }, { to: 'marianka', x: 7856, z: 23500, km: 1 }],
  zones: [
    { id: 'rapid', kind: 'repair', name: 'Autoservis Rapid — Pay & Spray (Oprava + Zrušiť Políciu €100)', en: 'Rapid garage — Pay & Spray (repair + lose the police, €100)', x: 7010, z: 21856 },
    { id: 'ambulancia', kind: 'heal', name: 'Zdravotné stredisko Stupava — Plné zdravie HP', en: 'Stupava health centre — full health', x: 7741, z: 22024 },
    { id: 'as24', kind: 'fuel', name: 'AS 24 — natankovať (€20, opraví aj auto)', en: 'AS 24 — fill up (€20, mends the car too)', x: 7850.6, z: 23441.8 },
  ],
  ramps: [], crowns: [],
  pitch: { x: 8673.3, z: 20988.3, yaw: 0.091, halfLength: 52.5, halfWidth: 34, shelters: [[8638.3, 21001.6, 4.4], [8636.5, 20981.6, 4.4]] },
  places: STUPAVA,
  landmarks: {
    // 45.2 m and the ridge of 19.7 m are measured; dark cap with a lantern, tent roofs of the two chapels and the yellow edges were seen in Street View (2025)
    147538870: church({ front: [8068, 21540.4], altar: [8104.4, 21537.3], half: 7.6, eave: 11.6, ridge: 19.5, low: 8.6, tower: { at: [8064.5, 21540.7], half: 3.35, height: 29.5, cap: 'lantern', capHeight: 14, colour: 0x45423f }, inside: 'through', rounds: [[[8085, 21522.5], 4, 14], [[8089.2, 21555], 4, 14]], plaster: 0xf6ecd0, trim: 0xe6c888, roof: 0xd07a50 }),
    664653146: church({ front: [7883.4, 22373.2], altar: [7908.4, 22370.4], half: 6, eave: 9.4, ridge: 17.8, low: 5, tower: { at: [7886.4, 22372.9], half: 2.3, height: 24, cap: 'helm', capHeight: 8.4, colour: 0x8b959a }, niches: true, plaster: 0xf5e7bd, trim: 0xe0b25c, roof: 0xd07a50 }),
    147541573: plainSynagogue,
    147543196: calvary,
  },
};
