import { LAMAC } from '../world/places/Lamac';
import { church } from '../world/landmarks/Churches';
import { holySpirit, rink, rosalia, stageTower } from '../world/landmarks/Lamac';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'station', icon: 'train', x: 9327, z: 31347, yaw: 0.8, sk: 'Stanica Bratislava-Lamač', en: 'Bratislava-Lamač station' },
  { id: 'margaret', icon: 'church', x: 9341, z: 30556, yaw: 2.8, sk: 'Lamač – Kostol sv. Margity', en: 'Lamač – Church of St Margaret' },
  { id: 'saratov', icon: 'basket', x: 8166, z: 30500, yaw: -1.3, sk: 'Dúbravka – OD Saratov', en: 'Dúbravka – Saratov department store' },
];

/**
 * Bratislava – Lamač and Dúbravka: two boroughs on one map, because the border between them, the motorway, runs askew through the middle. Ground, streets, houses, heights and plots are
 * measured; three old churches have models after map, aerial photo and lidar. From the station trains go on to Malacky and to the main station; whoever rides between those two passes Lamač without
 * a stop, so that the game loads only once.
 */
export const lamac: Town = {
  ...VILLAGE,
  id: 'lamac', area: [7000, 28600, 10900, 32900], map: 'lamac-map', name: 'Bratislava – Lamač a Dúbravka', city: 'Bratislava', club: 'Lamač', into: 'do Bratislavy, do Lamača', edge: 'Okraj Lamača', board: 'MČ BRATISLAVA – LAMAČ', icon: 'train',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'rosalia', icon: 'church', x: 9264, z: 30925, yaw: 1.9, sk: 'Kaplnka sv. Rozálie', en: 'Chapel of St Rosalia' },
    { id: 'square', icon: 'office', x: 9430, z: 30262, yaw: 1, sk: 'Malokarpatské námestie', en: 'Malokarpatské námestie' },
    { id: 'cosmas', icon: 'church', x: 7463, z: 31386, yaw: -1.5, sk: 'Dúbravka – Kostol sv. Kozmu a Damiána', en: 'Dúbravka – Church of Saints Cosmas and Damian' },
    { id: 'culture', icon: 'radio', x: 8434, z: 31232, yaw: 1.4, sk: 'Dom kultúry Dúbravka', en: 'Dúbravka culture house' },
    { id: 'eagle', icon: 'beer', x: 9002.5, z: 31813.7, yaw: 2.26, sk: 'Eagle’s Pub', en: 'Eagle’s Pub' },
    { id: 'bory', icon: 'basket', x: 7985, z: 29050, yaw: 1, sk: 'Bory Mall', en: 'Bory Mall' },
    { id: 'hospital', icon: 'office', x: 7925, z: 28886, yaw: 2.7, sk: 'Nemocnica Bory', en: 'Bory hospital' },
    { id: 'bory-mall', icon: 'basket', x: 8226.8, z: 29052.5, yaw: -1.07, sk: 'Bory Mall – vchod', en: 'Bory Mall – entrance' },
  ],
  clinic: { x: 7925, z: 28886, yaw: 2.7 }, bench: { x: 9345, z: 30558 },
  hubs: [{ x: 9327, z: 31347 }, { x: 9341, z: 30556 }, { x: 8166, z: 30500 }, { x: 9430, z: 30262 }, { x: 8434, z: 31232 }, { x: 7985, z: 29050 }],
  busy: ['Lamačská cesta', 'M. Schneidra Trnavského', 'Saratovská', 'Hodonínska', 'Harmincova', 'Agátová', 'Podháj', 'Janka Alexyho', 'Studenohorská'], cars: 20, main: 'Saratovská',
  links: [
    { to: 'devinska-nova-ves', x: 7000, z: 28964, km: 0.3, within: 15 },
    { to: 'devinska-nova-ves', x: 7000, z: 29105, km: 0.3, within: 14 },
    { to: 'devinska-nova-ves', x: 7000, z: 28802, km: 0.3, within: 15 },
    { to: 'devinska-nova-ves', x: 7000, z: 29443, km: 0.3, within: 15 },
    { to: 'zahorska-bystrica', x: 8599, z: 28600, km: 0.5 },
    { to: 'karlova-ves', x: 10900, z: 32862, km: 0.3, within: 20 },
    { to: 'karlova-ves', x: 9272, z: 32900, km: 0.3, within: 20 },
    { to: 'karlova-ves', x: 9315, z: 32900, km: 0.3, within: 15 },
  ],
  // Direction of each track as trains keep to the right; the platforms are those of the map
  rail: {
    station: 'Bratislava-Lamač',
    ways: [
      { to: 'Malacky', town: 'malacky', past: ['devinska-nova-ves'], km: 28, platform: [9418, 31434], via: [[10960, 32496], [9699, 31644], [9401, 31413.9], [9138, 31021], [6940, 29280]] },
      { to: 'Bratislava hl. st.', town: 'stare-mesto', km: 8, platform: [9371, 31396], via: [[6940, 29284], [9133, 31023], [9717, 31661], [10960, 32501]] },
    ],
  },
  zones: [],
  places: LAMAC,
  landmarks: {
    // Axis and ridge of 23.3 m from the lidar. Tower of 29.8 m beside the door at the north end, towards the street: Street View of April 2025 and the floors in Overture Maps
    // agree on it. Eaves, cap and windows are estimated
    61818039: church({ front: [9358.9, 30522.2], altar: [9350.6, 30546.6], half: 5.6, eave: 12.6, ridge: 22.8, low: 6.6, tower: { at: [9351.6, 30523.4], half: 2.5, height: 20.6, cap: 'spire', capHeight: 9, colour: 0x66717a }, plaster: 0xefe3c2, trim: 0xfffaf0, roof: 0x8f4a36 }),
    149465137: holySpirit,
    25055971: rink,
    8000003988: stageTower,
    25340244: rosalia,
    // Broad nave, tower of 29.5 m before its east end
    34371782: church({ front: [7451, 31383.6], altar: [7427.6, 31386.9], half: 7.4, eave: 11, ridge: 21.4, low: 9.4, tower: { at: [7452.9, 31383.4], half: 2.9, height: 20.5, cap: 'onion', capHeight: 7.6, colour: 0x86b8a4 }, plaster: 0xf2dfa6, trim: 0xfffaf0, roof: 0x9a4a34 }),
  },
};
