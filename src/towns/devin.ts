import { church } from '../world/landmarks/Churches';
import { lookout } from '../world/landmarks/Devin';
import { DEVIN } from '../world/places/Devin';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'square', icon: 'wine', x: 4637.5, z: 32645, yaw: -1.2, sk: 'Námestie sv. Cyrila a Metoda', en: 'Square of Saints Cyril and Methodius' },
  { id: 'castle', icon: 'castle', x: 4001, z: 32592, yaw: -1.2, sk: 'Hrad Devín', en: 'Devín Castle' },
  { id: 'lookout', icon: 'eye', x: 5266, z: 30866, yaw: 2.2, sk: 'Rozhľadňa na Devínskej Kobyle', en: 'Lookout tower on Devínska Kobyla' },
];

/**
 * Bratislava – Devín, where the Morava runs into the Danube, with its castle and the hill Devínska Kobyla. Ground, streets, houses, heights and plots are measured; so are the walls of the castle
 * and the rock below them, from the lidar.
 */
export const devin: Town = {
  ...VILLAGE,
  id: 'devin', area: [3400, 30500, 7000, 34900], map: 'devin-map', name: 'Bratislava – Devín', city: 'Bratislava', club: 'Devín', into: 'do Bratislavy, na Devín', edge: 'Okraj Devína', board: 'MČ BRATISLAVA – DEVÍN', icon: 'castle',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'terrace', icon: 'eye', x: 3938, z: 32546, yaw: -2, sk: 'Hrad Devín – horný hrad', en: 'Devín Castle – the upper castle' },
    { id: 'maiden', icon: 'flower', x: 3856, z: 32571, yaw: 1.6, sk: 'Panenská veža a sútok Moravy s Dunajom', en: 'Maiden Tower and the confluence' },
    { id: 'inn', icon: 'beer', x: 4140.6, z: 32431.2, yaw: 1.57, sk: 'Reštaurácia Devín', en: 'Restaurant Devín' },
    { id: 'church', icon: 'church', x: 4654, z: 32650, yaw: 1.8, sk: 'Kostol sv. Kríža', en: 'Church of the Holy Cross' },
  ],
  clinic: { x: 4637.5, z: 32645, yaw: -1.2 }, bench: { x: 4640, z: 32644 },
  hubs: [{ x: 4637.5, z: 32645 }, { x: 4001, z: 32592 }, { x: 4140.6, z: 32431.2 }, { x: 5266, z: 30866 }],
  busy: ['Kremeľská', 'Slovanské nábrežie', 'Devínska cesta', 'Kameňolom', 'Štítová', 'Lomnická'], cars: 11, main: 'Kremeľská',
  links: [
    { to: 'devinska-nova-ves', x: 3846, z: 30500, km: 0.3, within: 20 },
    { to: 'karlova-ves', x: 7000, z: 34703, km: 1.2, within: 20 },
  ],
  zones: [],
  places: DEVIN,
  landmarks: {
    // Tower of 36.1 m before the nave, ridge of the choir 14.8 m, side aisles 9.8 and 13.1 m from the lidar; axis after map and aerial photo, eaves, cap and windows are estimated
    59424102: church({ front: [4662.5, 32642.6], altar: [4692, 32636.3], half: 4.8, eave: 9, ridge: 15.4, low: 8, tower: { at: [4659.7, 32642.3], half: 2.5, height: 27, cap: 'helm', capHeight: 9.1, colour: 0x7a4a3a }, plaster: 0xf3ead2, trim: 0xfffaf0, roof: 0xb0603c }),
    1009375340: lookout,
  },
};
