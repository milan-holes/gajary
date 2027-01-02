import { church } from '../world/landmarks/Churches';
import { roundBank } from '../world/landmarks/RoundBank';
import { shrine } from '../world/landmarks/Shrine';
import { DEVINSKA_NOVA_VES } from '../world/places/DevinskaNovaVes';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'station', icon: 'train', x: 3927, z: 27617, yaw: -2, sk: 'Stanica Devínska Nová Ves', en: 'Devínska Nová Ves station' },
  { id: 'spirit', icon: 'church', x: 3744, z: 28880, yaw: 1.5, sk: 'Kostol Ducha Svätého', en: 'Church of the Holy Spirit' },
  { id: 'sandberg', icon: 'eye', x: 3690, z: 29646, yaw: 2.4, sk: 'Sandberg', en: 'Sandberg' },
];

/**
 * Bratislava – Devínska Nová Ves: the old village of the Croats, the housing estates, the car works and the station where the line to Malacky and that to Marchegg part. Ground, streets, houses,
 * heights and plots are measured; the bridge over the Morava is drawn after the aerial photo.
 */
export const devinskaNovaVes: Town = {
  ...VILLAGE,
  id: 'devinska-nova-ves', area: [2550, 25240, 7000, 30500], map: 'devinska-nova-ves-map', name: 'Bratislava – Devínska Nová Ves', city: 'Bratislava', club: 'Devínska Nová Ves', into: 'do Bratislavy, do Devínskej Novej Vsi', edge: 'Okraj Devínskej', board: 'MČ BRATISLAVA – DEVÍNSKA NOVÁ VES', icon: 'bicycle',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'bridge', icon: 'bicycle', x: 3356, z: 28507, yaw: -1.7, sk: 'Cyklomost slobody', en: 'Freedom cycle bridge' },
    { id: 'museum', icon: 'flag', x: 3691, z: 28330, yaw: 0, sk: 'Múzeum kultúry Chorvátov', en: 'Museum of Croatian culture' },
    { id: 'jumba', icon: 'beer', x: 3612, z: 28969.5, yaw: 0, sk: 'Piváreň u Jumba', en: 'Beer hall U Jumba' },
    { id: 'pub64', icon: 'beer', x: 3657.5, z: 28351.3, yaw: 1.6, sk: 'Pub 64', en: 'Pub 64' },
    { id: 'works', icon: 'wrench', x: 4917, z: 25586, yaw: 0, sk: 'Automobilka – zastávka VW2', en: 'Car works – stop VW2' },
  ],
  clinic: { x: 3978, z: 29152.6, yaw: 0 }, bench: { x: 3741, z: 28884 },
  hubs: [{ x: 3927, z: 27617 }, { x: 3744, z: 28880 }, { x: 3690, z: 29646 }, { x: 3691, z: 28330 }, { x: 4917, z: 25586 }],
  busy: ['Eisnerova', 'Istrijská', 'Opletalova', 'Jána Jonáša', 'Mlynská', 'Ivana Bukovčana', 'Kremeľská', 'Milana Marečka', 'Tomislava P. Kolakoviča'], cars: 18, main: 'Istrijská',
  links: [
    { to: 'devin', x: 3846, z: 30500, km: 0.3, within: 20 },
    { to: 'lamac', x: 7000, z: 28964, km: 0.3, within: 14 },
    { to: 'lamac', x: 7000, z: 29105, km: 0.3, within: 14 },
    { to: 'lamac', x: 7000, z: 28802, km: 0.3, within: 15 },
    { to: 'lamac', x: 7000, z: 29443, km: 0.3, within: 15 },
    { to: 'zahorska-bystrica', x: 7000, z: 25737, km: 0.4, within: 14 },
  ],
  // Direction of each track as trains keep to the right; both stop at the narrow platform between them, the only one of the map with a track on either side
  rail: {
    station: 'Devínska Nová Ves',
    ways: [
      { to: 'Malacky', town: 'malacky', km: 23, platform: [3870.7, 27583.8], via: [[7060, 29287], [3864.84, 27565.99], [2923, 25180]] },
      { to: 'Bratislava hl. st.', town: 'stare-mesto', past: ['lamac'], km: 13, platform: [3870.7, 27583.8], via: [[2919, 25180], [3860.32, 27568], [7060, 29291]] },
    ],
  },
  zones: [{ id: 'slovnaft', kind: 'fuel', name: 'Slovnaft — natankovať (€20, opraví aj auto)', en: 'Slovnaft — fill up (€20, mends the car too)', x: 4588, z: 28967 }],
  places: DEVINSKA_NOVA_VES,
  landmarks: {
    // Tower of 21.8 m before the nave, ridge 14.2 m from the lidar; white tower with a pale metal cap and orange tiles in the aerial photo, eaves and windows are estimated
    170458693: church({ front: [3757, 28877.3], altar: [3782, 28881], half: 5.3, eave: 7.6, ridge: 14, low: 5.4, tower: { at: [3754, 28877.7], half: 2.5, height: 15.6, cap: 'onion', capHeight: 6.2, colour: 0xc9d2d6 }, plaster: 0xfaf7ee, trim: 0xffffff, roof: 0xb0603c }),
    // White chapel with a gable on a rosy base, its steps come up from the pavement of Eisnerova: seen in Street View in May 2025
    245995124: shrine([3924.8, 29040], 0x8a5a44, 0xd9d4c8),
    52675856: roundBank,
  },
};
