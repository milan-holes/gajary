import { KUCHAJDA_RINK, NEPELA_RINK, NOVE_MESTO, TEHELNE_POLE } from '../world/places/NoveMesto';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'stadium', icon: 'ball', x: 15785.5, z: 33820, yaw: -2.1, sk: 'Národný futbalový štadión', en: 'National Football Stadium' },
  { id: 'kuchajda', icon: 'water', x: 16183, z: 32922, yaw: 0.5, sk: 'Jazero Kuchajda', en: 'Kuchajda lake' },
  { id: 'station', icon: 'train', x: 16384, z: 32878, yaw: 2.6, sk: 'Stanica Bratislava-Nové Mesto', en: 'Bratislava-Nové Mesto station' },
];

/**
 * Bratislava – Nové Mesto, the flat lower half of the borough with Tehelné pole, where the whole country goes to shout: national stadium, ice arena, Pasienky and the lake Kuchajda. Streets, houses,
 * heights and plots are measured.
 */
export const noveMesto: Town = {
  ...VILLAGE,
  id: 'nove-mesto', area: [15400, 31500, 17600, 34600], map: 'nove-mesto-map', name: 'Bratislava – Nové Mesto', city: 'Bratislava', club: 'Nové Mesto', into: 'do Bratislavy, do Nového Mesta', edge: 'Okraj Nového Mesta', board: 'MČ BRATISLAVA – NOVÉ MESTO', icon: 'ball',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'arena', icon: 'skate', x: 15584, z: 34167.8, yaw: 2.1, sk: 'Zimný štadión Ondreja Nepelu', en: 'Ondrej Nepela ice arena' },
    { id: 'belasi', icon: 'beer', x: 15815, z: 33403, yaw: 1, sk: 'Šport Pub U Belasých', en: 'U Belasých sports pub' },
    { id: 'vivo', icon: 'basket', x: 15846, z: 33283, yaw: 2.5, sk: 'Vivo!, predtým Polus', en: 'Vivo!, formerly Polus' },
    { id: 'office', icon: 'office', x: 15799, z: 33333, yaw: 3, sk: 'Miestny úrad Nové Mesto', en: 'Nové Mesto borough office' },
    { id: 'vivo-mall', icon: 'basket', x: 16036.1, z: 33240.1, yaw: -1.3, sk: 'Vivo! – vchod do obchodného centra', en: 'Vivo! – into the shopping centre' },
  ],
  clinic: { x: 16183, z: 32922, yaw: 0.5 }, bench: { x: 15799, z: 33333 },
  hubs: [{ x: 15785.5, z: 33820 }, { x: 15584, z: 34167.8 }, { x: 16183, z: 32922 }, { x: 15846, z: 33283 }, { x: 16384, z: 32878 }, { x: 15799, z: 33333 }],
  busy: ['Vajnorská', 'Trnavská cesta', 'Bajkalská', 'Tomášikova', 'Jarošova', 'Riazanská', 'Ružinovská', 'Rožňavská', 'Junácka'], cars: 22, main: 'Vajnorská',
  links: [
    { to: 'koliba', x: 15400, z: 32787, km: 0.3, within: 20 },
    { to: 'koliba', x: 15400, z: 33352, km: 0.3, within: 20 },
    { to: 'stare-mesto', x: 15400, z: 33816, km: 0.3, within: 25 },
    { to: 'stare-mesto', x: 15400, z: 34307, km: 0.3, within: 25 },
    { to: 'stare-mesto', x: 15400, z: 34573, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 15414, z: 34590, km: 0.3, within: 10 },
    { to: 'ruzinov', x: 15668, z: 34587, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 16035, z: 34598, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 16124, z: 34598, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 16266, z: 34587, km: 0.3, within: 14 },
    { to: 'ruzinov', x: 16323, z: 34588, km: 0.3, within: 11 },
    { to: 'ruzinov', x: 16347, z: 34588, km: 0.3, within: 11 },
    { to: 'ruzinov', x: 16410, z: 34587, km: 0.3, within: 14 },
    { to: 'trnavka', x: 17587, z: 34409, km: 0.3, within: 9 },
    { to: 'trnavka', x: 17587, z: 34429, km: 0.3, within: 9 },
    { to: 'trnavka', x: 17587, z: 33588, km: 0.3, within: 14 },
    { to: 'trnavka', x: 17590, z: 32656, km: 0.3, within: 11 },
    { to: 'trnavka', x: 17592, z: 32680, km: 0.3, within: 11 },
    { to: 'trnavka', x: 17588, z: 31620, km: 0.3, within: 10 },
    { to: 'trnavka', x: 17588, z: 31643, km: 0.3, within: 10 },
  ],
  rail: {
    station: 'Bratislava-Nové Mesto',
    ways: [
      { to: 'Bratislava hl. st.', town: 'stare-mesto', km: 7, platform: [16427, 32834], via: [[17660, 33576.5], [16425, 32828], [15340, 32058.3]] },
      { to: 'Dunajská Streda', town: 'vrakuna', km: 6, also: [{ to: 'Bratislava-Petržalka', town: 'petrzalka', km: 13 }], platform: [16447, 32803], via: [[15376.4, 31834.3], [16442, 32804], [17660, 33567.7]] },
    ],
  },
  zones: [],
  pitch: TEHELNE_POLE,
  rinks: [KUCHAJDA_RINK, NEPELA_RINK],
  places: NOVE_MESTO,
  landmarks: {},
};
