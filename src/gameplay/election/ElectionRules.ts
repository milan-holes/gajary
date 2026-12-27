import { settings, setSettings } from '../../settings';
import { rank } from '../Standing';

/** Election of the mayor, invented from beginning to end: rivals, promises and numbers. The village has a real mayor, who does not appear in the game. */
export const RIVALS = [{ sk: 'Ing. Kandidát „Zmena“', en: 'Mr “Change” Candidate', part: 0.56 }, { sk: 'Večný kandidát', en: 'The eternal candidate', part: 0.32 }] as const;

export interface Pledge { id: string; icon: string; sk: string; en: string; votes: number }
export const PLEDGES: readonly Pledge[] = [
  { id: 'beer', icon: '🍺', sk: 'Pivo bude lacnejšie (nevedno ako)', en: 'Cheaper beer (nobody knows how)', votes: 7 }, { id: 'walk', icon: '🚶', sk: 'Chodník na každej ulici, aj v poli', en: 'A pavement in every street, even in the fields', votes: 6 },
  { id: 'quiet', icon: '🐓', sk: 'Kohúti začnú kikiríkať až o siedmej', en: 'Roosters will not crow before seven', votes: 5 }, { id: 'metro', icon: '🚇', sk: 'Metro Gajary – Malacky', en: 'An underground line Gajary – Malacky', votes: 3 },
  { id: 'beach', icon: '🏖️', sk: 'Pláž na Morave s dovezeným morom', en: 'A beach on the Morava with imported sea', votes: 4 }, { id: 'nothing', icon: '🤷', sk: 'Nesľubujem nič. A to aj splním.', en: 'I promise nothing. And I will keep it.', votes: 8 },
];
export const CAMPAIGN = { pledges: 3, stew: 80, stewVotes: 5, shakes: 6, voteHour: 20, term: 10, salary: 100, mud: 6 };

/** What one starts with: the village remembers. */
export const startSupport = (respect: number): number => Math.max(3, Math.min(35, 10 + respect / 4));
/** Share of each rival, in per cent. The rest stays at home. */
export const rivals = (support: number): number[] => RIVALS.map((r) => (100 - support) * r.part);
export const wins = (support: number): boolean => support > Math.max(...rivals(support));

export const running = (): boolean => settings.run >= 0;
export const mayorOn = (day: number): boolean => settings.mayor >= 0 && day <= settings.mayor;
export const promised = (): string[] => settings.pledges.split(',').filter(Boolean);

export function gain(votes: number): void {
  if (running()) setSettings({ support: Math.max(0, Math.min(95, settings.support + votes)) });
}

export function register(day: number, respect: number): void {
  setSettings({ run: day, support: startSupport(respect), pledges: '' });
}

/** True if it counts: three promises, and none twice. */
export function pledge(id: string): boolean {
  const had = promised(), p = PLEDGES.find((q) => q.id === id);
  if (!p || !running() || had.length >= CAMPAIGN.pledges || had.includes(id)) return false;
  setSettings({ pledges: [...had, id].join(',') });
  // Nobody believes a word the terror of the village says
  gain(rank(settings.respect) === 'terror' ? p.votes / 2 : p.votes);
  return true;
}

/** Votes are counted in the evening of the day after one has signed up. */
export const counted = (day: number, hour: number): boolean => running() && (day > settings.run + 1 || (day === settings.run + 1 && hour >= CAMPAIGN.voteHour));

export function count(day: number): { won: boolean; support: number; others: number[] } {
  const support = settings.support, won = wins(support);
  setSettings({ run: -1, support: 0, ...(won ? { mayor: day + CAMPAIGN.term, paid: day } : {}) });
  return { won, support, others: rivals(support) };
}
