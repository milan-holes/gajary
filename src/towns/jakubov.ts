import { church } from '../world/landmarks/Churches';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'church', icon: 'church', x: 240, z: 5950, yaw: 2.4, sk: 'Kostol sv. Filipa a Jakuba', en: 'Church of St Philip and St James' },
  { id: 'square', icon: 'bus', x: 180, z: 5868, yaw: Math.PI, sk: 'Jakubovské námestie', en: 'Jakubovské námestie' },
  { id: 'school', icon: 'school', x: -470, z: 5706, yaw: -1.6, sk: 'Základná škola Jakubov', en: 'Jakubov primary school' },
];

/** Jakubov, south of Gajary. Everything here comes from the map or is estimated from the aerial photograph; nothing was seen from the street. */
export const jakubov: Town = {
  ...VILLAGE,
  id: 'jakubov', area: [-1040, 5190, 1220, 6240], map: 'jakubov-map', name: 'Jakubov', into: 'do Jakubova', edge: 'Okraj obce Jakubov', board: 'OBEC JAKUBOV', icon: 'church',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'hall', icon: 'dance', x: 126, z: 5985, sk: 'Kulturňák', en: 'Kulturňák' },
    { id: 'post', icon: 'office', x: 54.5, z: 5809, sk: 'Pošta Jakubov', en: 'Post office' },
  ],
  clinic: { x: 54.5, z: 5809, yaw: 0 }, bench: { x: 238, z: 5946 },
  hubs: [{ x: 175, z: 5868 }, { x: 240, z: 5950 }, { x: 126, z: 5985 }, { x: -255, z: 5832 }],
  busy: ['Jakubovská', 'Hlavná', 'Školská'], cars: 8, main: 'Hlavná',
  links: [{ to: 'kostoliste', x: 1220, z: 5660, km: 3 }],
  landmarks: {
    34722931: church({ front: [247.4, 5925.6], altar: [268.5, 5946.8], half: 5.2, eave: 8, ridge: 13.6, low: 4.2, tower: { at: [246.9, 5925.1], half: 2.8, height: 19, cap: 'spire', capHeight: 13, colour: 0xc9683c }, plaster: 0xf0e8d6, trim: 0xffffff, roof: 0xd07a45 }),
  },
};
