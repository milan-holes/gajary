import { kamzik } from '../world/landmarks/Koliba';
import { KOLIBA } from '../world/places/Koliba';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'kamzik', icon: 'eye', x: 12642, z: 31652, yaw: -2.2, sk: 'Kamzík – televízna veža', en: 'Kamzík – the television tower' },
  { id: 'buda', icon: 'beer', x: 13172.5, z: 32904.6, yaw: 0, sk: 'Koliba – Slamená búda', en: 'Koliba – Slamená búda inn' },
  { id: 'station', icon: 'train', x: 15300, z: 31264, yaw: 2, sk: 'Stanica Bratislava-Vinohrady', en: 'Bratislava-Vinohrady station' },
];

/**
 * Bratislava – Koliba, Kramáre and the Kamzík hill: the upper half of the borough of Nové Mesto, from the hospital up through villas and woods to the television tower. Ground, streets, houses,
 * heights and plots are measured.
 */
export const koliba: Town = {
  ...VILLAGE,
  id: 'koliba', area: [11450, 30900, 15520, 33800], map: 'koliba-map', name: 'Bratislava – Koliba', city: 'Bratislava', club: 'Koliba', into: 'do Bratislavy, na Kolibu', edge: 'Okraj Koliby', board: 'MČ BRATISLAVA – NOVÉ MESTO', icon: 'eye',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'lift', icon: 'ride', x: 12756.5, z: 31292.5, yaw: 2.8, sk: 'Lanovka na Železnú studničku', en: 'Chairlift to Železná studnička' },
    { id: 'buffet', icon: 'pot', x: 12911, z: 31515, yaw: 3.1, sk: 'Bufet Kamzík', en: 'Kamzík buffet' },
    { id: 'film', icon: 'photo', x: 13129.6, z: 32746, yaw: 2.8, sk: 'Filmári na Brečtanovej', en: 'Film crew in Brečtanová' },
    { id: 'hospital', icon: 'heart', x: 12312, z: 33362, yaw: -1.5, sk: 'Nemocnica na Kramároch', en: 'Kramáre hospital' },
  ],
  clinic: { x: 12312, z: 33362, yaw: -1.5 }, bench: { x: 13172.5, z: 32904.6 },
  hubs: [{ x: 13172.5, z: 32904.6 }, { x: 12911, z: 31515 }, { x: 12642, z: 31652 }, { x: 12312, z: 33362 }, { x: 15300, z: 31264 }],
  busy: ['Račianska', 'Brnianska', 'Pražská', 'Limbová', 'Jeséniova', 'Vajnorská', 'Jarošova', 'Kukučínova', 'Podkolibská'], cars: 18, main: 'Račianska',
  links: [
    { to: 'karlova-ves', x: 11450, z: 33352, km: 0.3, within: 15 },
    { to: 'karlova-ves', x: 11450, z: 33381, km: 0.3, within: 15 },
    { to: 'stare-mesto', x: 12592, z: 33800, km: 0.3, within: 20 },
    { to: 'stare-mesto', x: 12651, z: 33800, km: 0.3, within: 20 },
    { to: 'stare-mesto', x: 14147, z: 33800, km: 0.3, within: 20 },
    { to: 'stare-mesto', x: 14810, z: 33800, km: 0.3, within: 25 },
    { to: 'stare-mesto', x: 14996, z: 33800, km: 0.3, within: 20 },
    { to: 'raca', x: 15520, z: 31231, km: 0.7, within: 9 },
    { to: 'nove-mesto', x: 15520, z: 32861, km: 0.3, within: 20 },
    { to: 'nove-mesto', x: 15520, z: 33433, km: 0.3, within: 20 },
  ],
  rail: {
    station: 'Bratislava-Vinohrady',
    ways: [
      { to: 'Bratislava hl. st.', town: 'stare-mesto', km: 5, platform: [15380, 31196], via: [[15580, 31146.4], [14233.8, 33860]] },
      { to: 'Trnava', town: 'raca', km: 5, also: [{ to: 'Galanta', town: 'vajnory', km: 9 }], platform: [15380, 31206], via: [[14238.3, 33860], [15580, 31150.6]] },
    ],
  },
  zones: [],
  places: KOLIBA,
  landmarks: { 230944086: kamzik },
};
