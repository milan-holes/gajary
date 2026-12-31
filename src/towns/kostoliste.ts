import { church } from '../world/landmarks/Churches';
import { KOSTOLISTE } from '../world/places/Kostoliste';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'church', icon: 'church', x: 4655, z: 2188, yaw: Math.PI, sk: 'Kostol sv. Martina', en: "St Martin's church" },
  { id: 'benka', icon: 'house', x: 4403.5, z: 2418, yaw: 2.2, sk: 'Rodný dom Martina Benku', en: 'Birthplace of the painter Martin Benka' },
  { id: 'bus', icon: 'bus', x: 4757, z: 2206, yaw: Math.PI, sk: 'Autobus Kostolište, Kostol', en: 'Bus stop Kostolište, Kostol' },
];

/** Kostolište, between Gajary and Malacky. Streets, houses and heights are from the map, lidar and aerial photo; road alignment and key landmarks (church, Benka house, Pizzeria Žaba) checked against July 2026 Google Street View. */
export const kostoliste: Town = {
  ...VILLAGE,
  id: 'kostoliste', area: [3380, 1760, 5200, 3400], map: 'kostoliste-map', name: 'Kostolište', club: 'TJ Záhoran Kostolište', into: 'do Kostolišťa', edge: 'Okraj obce Kostolište', board: 'OBEC KOSTOLIŠTE', icon: 'church',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'pub', icon: 'beer', x: 4770, z: 2222, sk: 'Pub na Hrišti', en: 'Pub na Hrišti' },
    { id: 'pizza', icon: 'pizza', x: 4496.5, z: 2415.5, yaw: 0.8, sk: 'Pizzeria Žaba', en: 'Pizzeria Žaba' },
    { id: 'ground', icon: 'ball', x: 4909, z: 2336, yaw: Math.PI, sk: 'Futbalové ihrisko a klubovňa', en: 'Football ground and clubhouse' },
    { id: 'jakos', icon: 'tractor', x: 3710, z: 2786.5, yaw: -2.24, sk: 'Jakos — kravín', en: 'Jakos — cowshed' },
    { id: 'post', icon: 'office', x: 4564.5, z: 2432, sk: 'Pošta Kostolište', en: 'Post office' },
    { id: 'west', icon: 'bus', x: 3795, z: 2296, sk: 'Autobus Martina Benku', en: 'Bus stop Martina Benku' },
  ],
  clinic: { x: 4564.5, z: 2432, yaw: 0 }, bench: { x: 4650, z: 2184 },
  hubs: [{ x: 4655, z: 2184 }, { x: 4770, z: 2214 }, { x: 4498.5, z: 2437 }, { x: 4550, z: 2430 }, { x: 4029, z: 2558.5 }],
  busy: ['Hlavná', 'Družstevná', 'Gajarská', 'Jakubovská', 'Martina Benku'], cars: 10, main: 'Hlavná',
  links: [
    { to: 'gajary', x: 3380, z: 1997, km: 2 },
    { to: 'malacky', x: 5200, z: 2345, km: 1 },
    { to: 'jakubov', x: 3412, z: 3400, km: 3 },
  ],
  pitch: { x: 4927, z: 2364, yaw: 1.617, halfLength: 53.5, halfWidth: 31, shelters: [[4910, 2399.6, 4.4], [4941, 2398.4, 4.4]] },
  places: KOSTOLISTE,
  landmarks: {
    // Gothic at first, tower added in the 17th century and renewed in 1775 (e-obce.sk); colours checked against July 2026 Street View (pano hvvIL6GqDUNfkOOnmOKMqQ)
    152780460: church({ front: [4649.5, 2162.6], altar: [4668.5, 2161], half: 4.9, eave: 8.6, ridge: 13.9, low: 4.4, tower: { at: [4655.2, 2168.4], half: 2.9, height: 20.2, cap: 'onion', capHeight: 9.2, colour: 0x4b6a5d }, inside: 'direct', plaster: 0xebe7d8, trim: 0xffffff, roof: 0xc55a36 }),
  },
};
