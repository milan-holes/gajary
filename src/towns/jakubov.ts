import { church } from '../world/landmarks/Churches';
import { JAKUBOV } from '../world/places/Jakubov';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'church', icon: 'church', x: 240, z: 5950, yaw: 2.4, sk: 'Kostol sv. Filipa a Jakuba', en: 'Church of St Philip and St James' },
  { id: 'square', icon: 'bus', x: 180, z: 5868, yaw: Math.PI, sk: 'Jakubovské námestie', en: 'Jakubovské námestie' },
  { id: 'school', icon: 'school', x: -470, z: 5706, yaw: -1.6, sk: 'Základná škola Jakubov', en: 'Jakubov primary school' },
];

/** Jakubov, south of Gajary. Streets, houses and heights are from the map, lidar and aerial photo; road alignment, church, Kulturňák, municipal office, post office and school checked against Google Street View (2022–2026). */
export const jakubov: Town = {
  ...VILLAGE,
  id: 'jakubov', area: [-1040, 5190, 1220, 6240], map: 'jakubov-map', name: 'Jakubov', club: 'TJ Záhoran Jakubov', into: 'do Jakubova', edge: 'Okraj obce Jakubov', board: 'OBEC JAKUBOV', icon: 'church',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'hall', icon: 'dance', x: 126, z: 5985, sk: 'Kulturňák', en: 'Kulturňák' },
    { id: 'ground', icon: 'ball', x: -619, z: 5554, yaw: -0.6, sk: 'Futbalový štadión Jakubov', en: 'Jakubov football ground' },
    { id: 'gym', icon: 'school', x: -497.5, z: 5658, yaw: 2.9, sk: 'Telocvičňa školy', en: 'School gym' },
    { id: 'post', icon: 'office', x: 74, z: 5797, sk: 'Pošta Jakubov', en: 'Post office' },
  ],
  clinic: { x: 74, z: 5797, yaw: 0 }, bench: { x: 238, z: 5946 },
  hubs: [{ x: 175, z: 5868 }, { x: 240, z: 5950 }, { x: 126, z: 5985 }, { x: -255, z: 5832 }],
  busy: ['Jakubovská', 'Hlavná', 'Školská'], cars: 8, main: 'Hlavná',
  links: [{ to: 'kostoliste', x: 1220, z: 5660, km: 3 }],
  pitch: { x: -597.7, z: 5525.5, yaw: 4.105, halfLength: 50.5, halfWidth: 32, shelters: [[-594.5, 5480.5, 4.4], [-565.5, 5501.5, 4.4]] },
  places: JAKUBOV,
  landmarks: {
    34722931: church({ front: [247.4, 5925.6], altar: [268.5, 5946.8], half: 5.2, eave: 9, ridge: 15.2, low: 4.2, tower: { at: [246.9, 5925.1], half: 2.8, height: 21, cap: 'spire', capHeight: 14, colour: 0x7a2436 }, inside: 'through', plaster: 0xf3d9b4, trim: 0xe09a6e, roof: 0xd07a45 }),
  },
};
