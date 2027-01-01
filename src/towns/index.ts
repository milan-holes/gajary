import { tr } from '../i18n';
import { gajary } from './gajary';
import { jakubov } from './jakubov';
import { kostoliste } from './kostoliste';
import { malacky } from './malacky';
import { marianka } from './marianka';
import { stupava } from './stupava';
import { petrzalka } from './petrzalka';
import { stareMesto } from './stare-mesto';
import type { Town, TownId } from './Town';

export type { Link, Town, TownId, TravelPlace } from './Town';

export const TOWNS: Record<TownId, Town> = { gajary, kostoliste, jakubov, malacky, stupava, marianka, 'stare-mesto': stareMesto, petrzalka };

/** The place a map belongs to; the map of Gajary is older than all this and names none. */
export const townOf = (meta: { place?: string }): Town => TOWNS[meta.place as TownId] ?? gajary;

export const isTown = (id: string): id is TownId => id in TOWNS;

/** "do Malaciek" */
export const into = (t: Town): string => tr(t.into, `to ${t.name}`);
