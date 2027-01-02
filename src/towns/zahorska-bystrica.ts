import { church } from '../world/landmarks/Churches';
import { shrine } from '../world/landmarks/Shrine';
import { ZAHORSKA_BYSTRICA } from '../world/places/ZahorskaBystrica';
import { VILLAGE } from './common';
import type { Town, TravelPlace } from './Town';

const SPAWNS: TravelPlace[] = [
  { id: 'square', icon: 'church', x: 8466, z: 25076.5, yaw: 1.2, sk: 'Námestie sv. Petra a Pavla', en: 'Square of Saints Peter and Paul' },
  { id: 'family', icon: 'office', x: 8440, z: 25315, yaw: 0, sk: 'Námestie rodiny a miestny úrad', en: 'Námestie rodiny and the borough office' },
  { id: 'studio', icon: 'radio', x: 7856, z: 25741, yaw: 1.3, sk: 'Pri televíznych štúdiách', en: 'By the television studios' },
];

/**
 * Bratislava – Záhorská Bystrica, a village with a parish fair that happens to lie in the capital. Ground, streets, houses, heights and plots are measured; the parish church has a model after the
 * map, the aerial photo and the lidar. The northernmost streets belong to the map of Marianka, the two overlap by a hundred metres.
 */
export const zahorskaBystrica: Town = {
  ...VILLAGE,
  id: 'zahorska-bystrica', area: [6900, 24900, 10100, 28600], map: 'zahorska-bystrica-map', name: 'Bratislava – Záhorská Bystrica', city: 'Bratislava', club: 'Záhorská Bystrica', into: 'do Bratislavy, do Záhorskej Bystrice', edge: 'Okraj Záhorskej Bystrice', board: 'MČ BRATISLAVA – ZÁHORSKÁ BYSTRICA', icon: 'church',
  spawns: SPAWNS,
  travel: [
    ...SPAWNS,
    { id: 'pub', icon: 'beer', x: 8669.5, z: 25070.8, yaw: 1.9, sk: 'Hostinec U Muchu', en: 'U Muchu pub' },
    { id: 'chapel', icon: 'church', x: 8814, z: 26329.5, yaw: 1.3, sk: 'Kaplnka sv. Jána Krstiteľa', en: 'Chapel of St John the Baptist' },
    { id: 'voms', icon: 'car', x: 8034, z: 26062, yaw: 1.2, sk: 'Čerpacia stanica VOMS', en: 'VOMS petrol station' },
  ],
  clinic: { x: 8440, z: 25312, yaw: 0 }, bench: { x: 8468, z: 25077 },
  hubs: [{ x: 8466, z: 25076.5 }, { x: 8440, z: 25315 }, { x: 8823, z: 25249 }],
  busy: ['Bratislavská', 'Hodonínska', 'Záhorská', 'Hargašova', 'Československých tankistov', 'Podkerepušky', 'Pútnická'], cars: 12, main: 'Bratislavská',
  links: [
    { to: 'devinska-nova-ves', x: 6900, z: 25507, km: 0.4, within: 12 },
    { to: 'marianka', x: 8177, z: 24900, km: 0.5, within: 20 },
    { to: 'lamac', x: 8599, z: 28600, km: 0.5 },
  ],
  zones: [{ id: 'voms', kind: 'fuel', name: 'VOMS — natankovať (€20, opraví aj auto)', en: 'VOMS — fill up (€20, mends the car too)', x: 8036, z: 26056 }],
  places: ZAHORSKA_BYSTRICA,
  landmarks: {
    // Nave with the tower standing in its broad front, and a narrower chancel: outline of the map; 35.4, 21 and 19.4 m from the lidar. White walls between ochre pilasters, windows, bands, red
    // roof and curved shoulders beside the tower are seen in four Street View pictures of May 2025; the cap stood behind scaffolding then and is estimated after the aerial photo
    49173429: church({
      front: [8498.1, 25077.3], altar: [8526, 25073.4], half: 7.05, eave: 11.1, ridge: 20.6, low: 11.1, tower: { at: [8501, 25076.8], half: 3.6, height: 24.5, cap: 'onion', capHeight: 9.5, colour: 0x7fb09a },
      arms: [[[8524.5, 25073.6], [8535.5, 25072.1], 5.75, 19.4, 5]], pilasters: { colour: 0xecd29a, apart: 7 }, shoulders: 16.5, inside: 'through', plaster: 0xf4f2ea, trim: 0xecd29a, roof: 0x7a3a30,
    }),
    135758713: shrine([9038.9, 25034]), 480563732: shrine([8812, 26329], 0xb8443a, 0xb0604f),
  },
};
