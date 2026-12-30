import type { Icon } from './ui/Icons';
import { YARD } from './world/ShootingRange';

/** Places the player can start at or jump to. Each lies on free ground outside every wall; tests check that. */
export interface TravelPlace {
  id: string;
  icon: Icon;
  sk: string;
  en: string;
  x: number;
  z: number;
  /** Way the player looks on arrival; 0 is south. */
  yaw?: number;
}

/** Where the player wakes up after a lost fight: in front of the health centre on Skuteckého. */
export const CLINIC = { x: 65, z: -60, yaw: 0.4 };

/** One of the four real benches on the square in front of the church (OpenStreetMap): there whoever has no bed wakes up after far too much. */
export const BLACKOUT_BENCH = { x: -12.82, z: 37.63 };

/** The buttons on the start screen; `id` is the `data-spawn` of the button in index.html. */
export const SPAWNS: TravelPlace[] = [
  { id: 'church', icon: 'church', x: -24, z: 38, yaw: 0.4, sk: 'Kostol Zvestovania Pána & Hlavná', en: 'Church of the Annunciation & Hlavná' },
  { id: 'pizzeria', icon: 'pizza', x: -64, z: -10, yaw: 1.3, sk: 'Pizzeria Kino', en: 'Pizzeria Kino' },
  { id: 'stadium', icon: 'ball', x: -96, z: -538, yaw: Math.PI, sk: 'ŠK Gajary — futbalové ihrisko', en: 'ŠK Gajary — football ground' },
  { id: 'school', icon: 'school', x: 208.2, z: -9, yaw: -0.12, sk: 'Základná škola — vchod je otvorený', en: 'Primary school — the door is open' },
  { id: 'spek', icon: 'swim', x: -188, z: -779, yaw: 2.3, sk: 'Špek — nádrž, hrádza a mostíky', en: 'Špek — basin, dam and footbridges' },
  { id: 'coop', icon: 'basket', x: 88, z: 92, yaw: 0.4, sk: 'COOP Jednota & Obecný úrad', en: 'COOP Jednota & municipal office' },
  { id: 'hall', icon: 'dance', x: 77.6, z: -31.3, yaw: 1.33, sk: 'Spoločenský dom — dvere sú otvorené', en: 'Community hall — the door is open' },
  { id: 'bus', icon: 'bus', x: -824, z: 15.5, yaw: -1.2, sk: 'Garáže — konečná autobusu 260', en: 'Garáže — terminus of bus 260' },
  { id: 'haban', icon: 'rod', x: -985, z: 135, yaw: 1.6, sk: 'Rybníky Habán', en: 'Habán ponds' },
  { id: 'templ', icon: 'ride', x: -33, z: -181, yaw: 1.2, sk: 'Templ — kolotoče', en: 'Templ — the fair' },
  { id: 'morava', icon: 'boat', x: -4364, z: 178, yaw: -2.2, sk: 'Rieka Morava — prístav a lodenica', en: 'River Morava — harbour and boathouses' },
  { id: 'autocross', icon: 'flag', x: -1700, z: 515, yaw: -0.5, sk: 'Autokros — trať', en: 'Autocross track' },
  { id: 'home', icon: 'house', x: -601.5, z: 27.5, yaw: 3.05, sk: 'Tvoj dom na Pivovare', en: 'Your house in Pivovar' },
  { id: 'flat', icon: 'house', x: 114.8, z: 36.0, yaw: -1.9, sk: 'Tvoj byt pri spoločenskom dome', en: 'Your flat by the community hall' },
  { id: 'range', icon: 'target', ...YARD, sk: 'Strelnica Gajary', en: 'Gajary shooting range' },
  { id: 'bunker', icon: 'tank', x: -385, z: -632, yaw: 1.5, sk: 'WWII Bunker LV/147', en: 'WWII bunker LV/147' },
];

/** Fast travel in the big map. */
export const TRAVEL: TravelPlace[] = [
  { id: 'church', icon: 'church', sk: 'Kostol Zvestovania Pána (dnu)', en: 'Church of the Annunciation (inside)', x: -24, z: 38 },
  { id: 'pizzeria', icon: 'pizza', sk: 'Pizzeria Kino (dnu)', en: 'Pizzeria Kino (inside)', x: -66, z: -12 },
  { id: 'home', icon: 'house', sk: 'Dom na Pivovare — na predaj, alebo už tvoj', en: 'House in Pivovar — for sale, or already yours', x: -601.5, z: 27.5, yaw: 3.05 },
  { id: 'flat', icon: 'house', sk: 'Byt pri spoločenskom dome — na predaj, alebo už tvoj', en: 'Flat by the community hall — for sale, or already yours', x: 114.8, z: 36.0, yaw: -1.9 },
  { id: 'cermak', icon: 'beer', sk: 'Hostinec U Čermáka (dnu)', en: 'U Čermáka pub (inside)', x: 381.8, z: 194.4, yaw: 2.91 },
  { id: 'fire', icon: 'hose', sk: 'DHZO Gajary (Hasiči)', en: 'DHZO Gajary (fire brigade)', x: 16.7, z: -39.8 },
  { id: 'office', icon: 'office', sk: 'Obecný úrad & Pošta', en: 'Municipal & post office', x: 81, z: 117.6 },
  { id: 'coop', icon: 'basket', sk: 'COOP Jednota Centrum', en: 'COOP Jednota Centre', x: 88, z: 92, yaw: 0.4 },
  { id: 'match', icon: 'ball', sk: 'ŠK Gajary — zahrať si zápas', en: 'ŠK Gajary — play a match', x: -115, z: -553, yaw: -2.15 },
  { id: 'school', icon: 'school', sk: 'Základná škola (dnu)', en: 'Primary school (inside)', x: 208.2, z: -9, yaw: -0.12 },
  { id: 'gym', icon: 'ball', sk: 'Telocvičňa ZŠ (dnu)', en: 'School gym (inside)', x: 228.6, z: 14.2, yaw: 1.29 },
  { id: 'tennis', icon: 'ball', sk: 'Tenisový kurt pri škole', en: 'Tennis court by the school', x: 214, z: 32, yaw: 1.29 },
  { id: 'canteen', icon: 'pot', sk: 'Školská jedáleň (dnu)', en: 'School canteen (inside)', x: 135.1, z: 12.3, yaw: 1.32 },
    { id: 'schoolyard', icon: 'school', sk: 'Školský dvor', en: 'Schoolyard', x: 193, z: 19.5, yaw: -1.86 },
    { id: 'schoolTrack', icon: 'flag', sk: 'Školský ovál a malé ihrisko', en: 'School track and small football pitch', x: 257.4, z: 30.6, yaw: 1.2 },
  { id: 'park', icon: 'tree', sk: 'Park pri kostole', en: 'Park by the church', x: 24, z: 38, yaw: 1 },
  { id: 'hall', icon: 'dance', sk: 'Spoločenský dom (dnu)', en: 'Community hall (inside)', x: 77.6, z: -31.3, yaw: 1.33 },
  { id: 'templ', icon: 'ride', sk: 'Templ — horská dráha, autodróm, reťazák, labute, Calypso', en: 'Templ — roller coaster, dodgems, chain carousel, swans, Calypso', x: -33, z: -181, yaw: 1.2 },
  { id: 'cemetery', icon: 'grave', sk: 'Cintorín a Dom smútku', en: 'Cemetery and funeral hall', x: 254, z: -333 },
  { id: 'bus', icon: 'bus', sk: 'Autobus Garáže (konečná)', en: 'Garáže bus terminus', x: -826, z: 16 },
  { id: 'busNaRiadku', icon: 'bus', sk: 'Autobus Na Riadku', en: 'Na Riadku bus stop', x: -613, z: -207 },
  { id: 'market', icon: 'basket', sk: 'Trh pri spoločenskom dome (niektoré dni 8:00 – 13:00)', en: 'Market by the community hall (some days 8:00 – 13:00)', x: 63.5, z: 9, yaw: -1.7 },
  { id: 'fields', icon: 'tractor', sk: 'Polia za obcou — orba, sejba, žatva', en: 'Fields behind the village — plough, sow, harvest', x: -335, z: -779, yaw: -1.6 },
  { id: 'spek', icon: 'swim', sk: 'Špek — nádrž, hrádza a mostíky', en: 'Špek — basin, dam and footbridges', x: -188, z: -779, yaw: 2.3 },
  { id: 'haban', icon: 'rod', sk: 'Rybníky Habán', en: 'Habán ponds', x: -985, z: 135 },
  { id: 'fireTrack', icon: 'hose', sk: 'Požiarny útok — trávnik pri Hlavnej', en: 'Fire attack — the green along Hlavná', x: -100.6, z: 24.6, yaw: 1.05 },
  { id: 'raja', icon: 'wrench', sk: 'RAJA PNEU (Pay & Spray)', en: 'RAJA PNEU (Pay & Spray)', x: 185, z: -222 },
  { id: 'garage', icon: 'wrench', sk: 'Autoservis Čermák', en: 'Čermák Garage', x: 365, z: 16 },
  { id: 'fabis', icon: 'beer', sk: 'Pohostinstvo Fabiš', en: 'Fabiš Pub', x: -385.8, z: -373.2 },
  { id: 'matelko', icon: 'beer', sk: 'Pohostinstvo Matelko (dnu)', en: 'Matelko Pub (inside)', x: -57.5, z: -589 },
  { id: 'race', icon: 'tractor', sk: 'Need for Tractor — preteky traktorov', en: 'Need for Tractor — tractor race', x: -175.6, z: -19 },
  { id: 'autocross', icon: 'flag', sk: 'Autokros — preteky a voľná jazda', en: 'Autocross — race and free driving', x: -1700, z: 515, yaw: -0.5 },
  { id: 'range', icon: 'target', sk: 'Strelnica Gajary — päť zbraní, terče na 25, 50 a 100 m', en: 'Gajary shooting range — five guns, targets at 25, 50 and 100 m', ...YARD },
  { id: 'morava', icon: 'boat', sk: 'Rieka Morava — prístav, lodenica, člny', en: 'River Morava — harbour, boathouses, boats', x: -4364, z: 178, yaw: -2.2 },
  { id: 'contest', icon: 'beer', sk: 'Posledný pri pive — súboj v Matelku', en: 'Last beer standing — contest in Matelko', x: -57.5, z: -589 },
  { id: 'bunker147', icon: 'tank', sk: 'WWII Bunker LV/147', en: 'WWII Bunker LV/147', x: -395, z: -644 },
  { id: 'bunker238', icon: 'tank', sk: 'WWII Bunker LV/238', en: 'WWII Bunker LV/238', x: 184, z: -992 },
];
