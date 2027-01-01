import { tr } from '../i18n';
import { devin } from './devin';
import { devinskaNovaVes } from './devinska-nova-ves';
import { gajary } from './gajary';
import { jakubov } from './jakubov';
import { karlovaVes } from './karlova-ves';
import { koliba } from './koliba';
import { noveMesto } from './nove-mesto';
import { kostoliste } from './kostoliste';
import { lamac } from './lamac';
import { malacky } from './malacky';
import { marianka } from './marianka';
import { stupava } from './stupava';
import { cunovo } from './cunovo';
import { jarovce } from './jarovce';
import { rusovce } from './rusovce';
import { petrzalka } from './petrzalka';
import { ruzinov } from './ruzinov';
import { trnavka } from './trnavka';
import { raca } from './raca';
import { vajnory } from './vajnory';
import { vrakuna } from './vrakuna';
import { podunajskeBiskupice } from './podunajske-biskupice';
import { stareMesto } from './stare-mesto';
import { zahorskaBystrica } from './zahorska-bystrica';
import type { Town, TownId } from './Town';

export type { Link, Town, TownId, TravelPlace } from './Town';

export const TOWNS: Record<TownId, Town> = { gajary, kostoliste, jakubov, malacky, stupava, marianka, 'zahorska-bystrica': zahorskaBystrica, lamac, 'devinska-nova-ves': devinskaNovaVes, devin, 'karlova-ves': karlovaVes, koliba, 'nove-mesto': noveMesto, ruzinov, trnavka, raca, vajnory, vrakuna, 'podunajske-biskupice': podunajskeBiskupice, 'stare-mesto': stareMesto, petrzalka, jarovce, rusovce, cunovo };

/** The place a map belongs to; the map of Gajary is older than all this and names none. */
export const townOf = (meta: { place?: string }): Town => TOWNS[meta.place as TownId] ?? gajary;

export const isTown = (id: string): id is TownId => id in TOWNS;

/** "do Malaciek" */
export const into = (t: Town): string => tr(t.into, `to ${t.name}`);
