import { gendered } from '../entities/Characters';
import { tr } from '../i18n';
import { setSettings, settings } from '../settings';

/**
 * What the village thinks of the player: one number, -100 … 100, kept with the settings. All points are invented. Nobody forgets a deed at once, but each
 * kind counts only so much a day, and bad blood fades by itself.
 */
export type Deed =
  | 'mission' | 'custom' | 'pig' | 'fire' | 'wedding' | 'match' | 'duel' | 'dog' | 'rumour' | 'charm' | 'parents' | 'shake' | 'candle' | 'mass'
  | 'crime' | 'blow' | 'theft' | 'arrest' | 'drunk' | 'flowers' | 'rude' | 'spray';

/** Points for one deed, and the most that kind counts for on one day. */
export const WORTH: Record<Deed, { points: number; most: number }> = {
  mission: { points: 5, most: 15 }, custom: { points: 3, most: 9 }, pig: { points: 8, most: 8 }, fire: { points: 6, most: 6 }, wedding: { points: 4, most: 16 }, match: { points: 3, most: 6 },
  duel: { points: 2, most: 6 }, dog: { points: 1, most: 2 }, rumour: { points: 3, most: 6 }, charm: { points: 2, most: 4 }, parents: { points: 6, most: 6 }, shake: { points: 0.5, most: 3 }, candle: { points: 2, most: 4 }, mass: { points: 4, most: 4 },
  crime: { points: -4, most: 20 }, blow: { points: -3, most: 12 }, theft: { points: -2, most: 6 }, arrest: { points: -5, most: 10 }, drunk: { points: -3, most: 3 }, flowers: { points: -2, most: 6 }, rude: { points: -2, most: 6 }, spray: { points: -3, most: 9 },
};
/** Money of somebody who begins, and how far bad blood fades from one day to the next. */
export const POCKET = 500, FADES = 3;

const clamp = (v: number): number => Math.max(-100, Math.min(100, v));
/** What has been counted today, by kind. */
const today = new Map<Deed, number>();

/** Something the village has seen. Returns by how much it changed its mind. */
export function deed(what: Deed): number {
  const { points, most } = WORTH[what], had = today.get(what) ?? 0;
  const counts = Math.sign(points) * Math.min(Math.abs(points), Math.max(0, most - had));
  if (!counts) return 0;
  today.set(what, had + Math.abs(counts));
  const before = settings.respect;
  setSettings({ respect: clamp(before + counts), lastDeed: what });
  return settings.respect - before;
}

/** What the village holds against the player today, the worst first. */
export const sinned = (): Deed[] => [...today.keys()].filter((d) => WORTH[d].points < 0 && today.get(d)).sort((a, b) => WORTH[a].points - WORTH[b].points);

/** After confession: bad blood is gone and today's sins with it. Good deeds stay, and nobody gets better than unknown by it. */
export function absolved(): void {
  const bad = sinned();
  setSettings({ respect: Math.max(0, settings.respect), lastDeed: bad.includes(settings.lastDeed as Deed) ? '' : settings.lastDeed });
  for (const d of bad) today.set(d, 0);
}

/** A new morning: everything counts again, and the worst is forgiven. */
export function newDay(): void {
  today.clear();
  if (settings.respect < 0) setSettings({ respect: Math.min(0, settings.respect + FADES) });
}

export type Rank = 'terror' | 'lout' | 'nobody' | 'decent' | 'pride';
export const rank = (respect: number): Rank => (respect <= -50 ? 'terror' : respect <= -12 ? 'lout' : respect < 12 ? 'nobody' : respect < 50 ? 'decent' : 'pride');

export function rankName(r: Rank): string {
  return {
    terror: tr('Postrach dediny', 'Terror of the village'),
    lout: tr(gendered('Grázel', 'Grázelka'), 'Lout'),
    nobody: tr(gendered('Taký ten nový', 'Taká tá nová'), 'The new one'),
    decent: tr(gendered('Slušný chlapec', 'Slušné dievča'), gendered('Decent lad', 'Decent lass')),
    pride: tr('Pýcha Gajár', 'Pride of Gajary'),
  }[r];
}

/** What something costs for whoever the village likes, or does not like. */
export function priced(euros: number, respect = settings.respect): number {
  const r = rank(respect);
  if (r === 'terror') return Math.ceil(euros * 1.5);
  if (r === 'lout') return Math.ceil(euros * 1.2);
  return r === 'pride' ? Math.max(1, Math.floor(euros * 0.8)) : euros;
}

const one = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

/** What people in the street say when the player comes by. */
export function greeting(r: Rank, mayor: boolean, hour: number): string {
  if (mayor && r !== 'terror' && Math.random() < 0.6) return one([
    tr(gendered('Pán starosta, kedy bude chodník?', 'Pani starostka, kedy bude chodník?'), gendered('Mr Mayor, when do we get the pavement?', 'Madam Mayor, when do we get the pavement?')),
    tr(gendered('Úcta, pán starosta!', 'Úcta, pani starostka!'), gendered('My respects, Mr Mayor!', 'My respects, Madam Mayor!')),
    tr('Volili sme ťa, tak sa snaž!', 'We voted for you, so make an effort!'),
  ]);
  const day = hour < 9 ? tr('Dobré ráno!', 'Good morning!') : hour < 18 ? tr('Dobrý deň!', 'Good day!') : tr('Dobrý večer!', 'Good evening!');
  return one({
    terror: [tr('Mami, zamkni!', 'Mum, lock the door!'), tr('Tu máš peňaženku, len odíď!', 'Take my wallet, just go away!'), tr('Volám políciu, stačí jedno slovo!', 'One word and I call the police!')],
    lout: [tr('Zase ty? Bež preč!', 'You again? Get lost!'), tr('Hanba! Celá dedina o tebe vie.', 'Shame! The whole village knows about you.'), tr('Na teba si dám pozor.', 'I have got my eye on you.')],
    nobody: [day, tr('A ty si čí?', 'And whose are you?'), tr('Ty nie si odtiaľto, však?', 'You are not from here, are you?')],
    decent: [day, tr('Ako sa má mama?', 'How is your mum?'), tr('Zastav sa na koláč!', 'Drop in for some cake!'), tr('Také deti by mal mať každý!', 'Everybody should have children like you!')],
    pride: [`${day} ${tr('Česť práci!', 'Honour to your work!')}`, tr('O tebe by mali napísať v novinách!', 'They should write about you in the paper!'), tr('Pre teba vždy, čo len chceš!', 'Anything for you, any time!')],
  }[r]);
}

/** The old ladies on the benches have heard about it. */
export function rumourOf(what: string): string | null {
  const lines: Partial<Record<Deed, string>> = {
    mission: tr(`Vraj ${gendered('pomáhal', 'pomáhala')}, ani za to nechcel${gendered('', 'a')} veľa.`, 'They say you helped, and did not even ask for much.'),
    custom: tr('Zvyky drží, to sa dnes už nevidí!', 'Keeps up the customs, one hardly sees that today!'), pig: tr(gendered('To je ten blázon, čo naháňal Karolínu po parku!', 'To je tá bláznivá, čo naháňala Karolínu po parku!'), 'That is the fool who chased Karolína round the park!'),
    fire: tr('Keby horelo, tak volám rovno teba!', 'If there is a fire, I will call you at once!'), wedding: tr(`Na tej svadbe si vraj ${gendered('nevynechal', 'nevynechala')} ani jednu polievku.`, 'They say you did not miss a single soup at that wedding.'),
    duel: tr('Bije sa, ale na férovku. To sa ráta.', 'Fights, but fairly. That counts.'), charm: tr('A kto to s kým tancoval, há?', 'And who was dancing with whom, eh?'), parents: tr('Vraj už sedí u nich v kuchyni!', 'Already sits in their kitchen, they say!'),
    crime: tr('Ja som nič nevidela, ale videla som všetko!', 'I saw nothing, but I saw it all!'), blow: tr('Bije ľudí! Po kom to má?', 'Hits people! Who does that come from?'), theft: tr('Zamkni si bicykel, už ide!', 'Lock your bicycle, here it comes!'),
    arrest: tr(`V putách ${gendered('ho', 'ju')} viedli, cez celú Hlavnú!`, 'Led away in handcuffs, along the whole of Hlavná!'), drunk: tr(`Na lavičke ${gendered('spal', 'spala')}! Pred kostolom!`, 'Slept on the bench! In front of the church!'), spray: tr('Kto pomaľoval tú stenu? Môj vnuk má štyri roky a kreslí krajšie.', 'Who painted that wall? My grandson is four and draws better.'), flowers: tr('Kto mi obtrhal muškáty? Ja viem kto!', 'Who picked my geraniums? I know who!'),
  };
  return lines[what as Deed] ?? null;
}

/** Everything one has earned or done, back to the first morning. Records, songs and settings stay. */
export function startAgain(): void {
  today.clear();
  setSettings({ cash: POCKET, respect: 0, lastDeed: '', crowns: '', mission: 0, house: false, flat: false, duel: 0, sweet: '', love: 0, pair: false, wooed: -1, run: -1, support: 0, pledges: '', mayor: -1, decree: '', paid: -1, pro: -1, season: -1, scores: '', trust: 0, drilled: -1, proGoals: 0, drankAt: -1000, tags: '', mown: '' });
}
