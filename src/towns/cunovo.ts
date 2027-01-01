import { church } from '../world/landmarks/Churches';
import { danubiana, powerStation } from '../world/landmarks/Cunovo';
import { CUNOVO, KETTLE, MARINA, PAINTBALL, PITCH, START, TRACK } from '../world/places/Cunovo';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'church', icon: 'church', x: 20374, z: 48341, yaw: 1.5, sk: 'Kostol sv. Michala', en: 'Church of Saint Michael' },
  { id: 'danubiana', icon: 'eye', x: 22766, z: 48132.6, yaw: 2.4, sk: 'Galéria Danubiana', en: 'Danubiana gallery' },
  { id: 'rafting', icon: 'boat', x: START.x + 1.4, z: START.z - 3.4, yaw: -0.4, sk: 'Divoká voda', en: 'Wild water centre' },
];

/** The right-hand channel, from where the two part to where they meet again. */
const RAPIDS: [number, number][] = [[22479, 48522], [22510, 48553], [22531, 48576], [22549, 48606], [22562, 48630], [22577, 48647], [22593, 48661], [22614, 48671], [22637, 48696], [22656, 48715], [22680, 48730], [22702, 48734], [22712, 48726]];

/** The model of the ground is too coarse for a channel: water would run uphill in it. It falls evenly here, from the level of the reservoir nearly to that of the river; the shares are estimated. */
function fall(way: [number, number][], from: number, to: number): { x: number; z: number; r: number; soft: number; y: number }[] {
  const at = way.reduce<number[]>((all, p, i) => [...all, i ? all[i - 1] + Math.hypot(p[0] - way[i - 1][0], p[1] - way[i - 1][1]) : 0], []), long = at[at.length - 1], n = Math.round(long / 12);
  return Array.from({ length: n + 1 }, (_, k) => {
    const s = (long * k) / n, i = Math.max(1, at.findIndex((a) => a >= s - 0.01)), f = (s - at[i - 1]) / (at[i] - at[i - 1]);
    return { x: way[i - 1][0] + (way[i][0] - way[i - 1][0]) * f, z: way[i - 1][1] + (way[i][1] - way[i - 1][1]) * f, r: 0, soft: 22, y: from + ((to - from) * k) / n };
  });
}

/**
 * Bratislava – Čunovo: the smallest borough, at the border with Hungary, with the dam, the wild water centre and the gallery Danubiana on a tongue of land in the Danube. Ground, streets, houses, heights
 * and plots are measured; the level of the reservoir is published, those below the dam are estimated.
 */
export const cunovo: Town = {
  ...VILLAGE,
  id: 'cunovo', area: [18150, 47700, 23100, 50100], map: 'cunovo-map', name: 'Bratislava – Čunovo', city: 'Bratislava', club: 'Čunovo', into: 'do Bratislavy, do Čunova', edge: 'Okraj Čunova', board: 'MČ BRATISLAVA – ČUNOVO', icon: 'boat',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'hody', icon: 'pot', x: KETTLE.x + 1, z: KETTLE.z + 5, yaw: 3, sk: 'Čunovské hody', en: 'Feast of Čunovo' },
    { id: 'obecny', icon: 'dance', x: 20296, z: 48768.6, yaw: 1.1, sk: 'Obecný dom Čunovo', en: 'Čunovo village house' },
    { id: 'santino', icon: 'beer', x: 20301.6, z: 48665, yaw: 2.7, sk: 'Santino', en: 'Santino' },
    { id: 'zakladna', icon: 'target', x: 22590, z: 48480.3, yaw: -0.9, sk: 'Základňa Divoká voda', en: 'Wild water base' },
    { id: 'draha', icon: 'bicycle', x: TRACK.x + 1, z: TRACK.z + 3.6, yaw: 3, sk: 'Hlinená dráha', en: 'Dirt track' },
    { id: 'paintball', icon: 'target', x: PAINTBALL.x + 1, z: PAINTBALL.z + 2.6, yaw: 2.4, sk: 'Paintball', en: 'Paintball' },
    { id: 'marina', icon: 'boat', x: MARINA.x - 2, z: MARINA.z + 4, yaw: 2.6, sk: 'Prístav pri hrádzi', en: 'Marina by the dam' },
    { id: 'futbal', icon: 'ball', x: PITCH.x + 1, z: PITCH.z + 4, yaw: 2.7, sk: 'Ihrisko Čunovo', en: 'Čunovo football ground' },
  ],
  clinic: { x: 20222, z: 48774, yaw: 0 }, bench: { x: 20372, z: 48344 },
  hubs: [{ x: 20374, z: 48341 }, { x: 20332, z: 48790 }, { x: 22766, z: 48132.6 }, { x: 22614.4, z: 48653.6 }, { x: 20301.6, z: 48665 }, { x: 19680, z: 48748 }],
  busy: ['Hraničiarska', 'Petržalská', 'Na hrádzi', 'Schengenská', 'Záhumenná', 'Konopiská', 'Dlhá'], cars: 13, main: 'Hraničiarska',
  links: [
    { to: 'rusovce', x: 18150, z: 48984, km: 0.3, within: 14 },
    { to: 'rusovce', x: 18150, z: 48383, km: 0.3, within: 14 },
  ],
  rapids: RAPIDS,
  levels: fall(RAPIDS, 5.9, 1.2),
  zones: [],
  places: CUNOVO,
  landmarks: {
    // Second half of the 18th century (published). Nothing of it is higher than 11.9 m in the lidar, the little tower over the front included; eaves and windows are estimated
    49293383: church({ front: [20381.1, 48339.9], altar: [20396.6, 48342.9], half: 4.5, eave: 6.2, ridge: 10.6, low: 5, tower: { at: [20382.6, 48340.2], half: 1.3, height: 9.4, cap: 'helm', capHeight: 2.6, colour: 0x3f4a48 }, plaster: 0xf3ecd8, trim: 0xffffff, roof: 0x4a5654 }),
    417844729: danubiana,
    758785977: powerStation,
  },
};
