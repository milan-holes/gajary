/** The week, the fixtures and the table of the village league, and what the trainer thinks of the player. Clubs are real (Clubs.ts); every result, wage and point of trust in here is invented. */

/** Day 0 of a new game is a Friday, so that the first Sunday is not far away. */
export const WEEKDAYS: [sk: string, en: string][] = [['piatok', 'Friday'], ['sobota', 'Saturday'], ['nedeľa', 'Sunday'], ['pondelok', 'Monday'], ['utorok', 'Tuesday'], ['streda', 'Wednesday'], ['štvrtok', 'Thursday']];
export const weekday = (day: number): number => ((Math.floor(day) % 7) + 7) % 7;
/** No school and no canteen. */
export const isWeekend = (day: number): boolean => weekday(day) === 1 || weekday(day) === SUNDAY;
export const isSunday = (day: number): boolean => weekday(day) === SUNDAY;
const SUNDAY = 2, TRAINING = [4, 6];

/** Training begins at this hour. Every other match is played in the evening, under the lights. */
export const TRAINS_AT = 18;
export const kickOff = (round: number): number => (round % 2 ? 20 : 16);
/** Hours before and after the set time in which the trainer still lets one take part. */
const EARLY = 1.5, LATE = 2;

/** The first Sunday on which there is still time to come. */
export function firstSunday(day: number, hour: number): number {
  const d = day + ((SUNDAY - weekday(day) + 7) % 7);
  return d === day && hour > kickOff(0) ? d + 7 : d;
}

/** Everybody against everybody, twice. For each round the pairs, home side first; with an odd number of clubs one is free each round. */
export function fixtures(clubs: number): [number, number][][] {
  const n = clubs + (clubs % 2), ring = Array.from({ length: n - 1 }, (_, i) => i + 1), half: [number, number][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const all = [0, ...ring], pairs: [number, number][] = [];
    for (let i = 0; i < n / 2; i++) {
      const [a, b] = [all[i], all[n - 1 - i]];
      if (a < clubs && b < clubs) pairs.push((r + i) % 2 ? [b, a] : [a, b]);
    }
    half.push(pairs);
    ring.unshift(ring.pop()!);
  }
  // Club 0, ours, is the one that is free in the first round: that one goes last
  if (clubs % 2) half.push(half.shift()!);
  return [...half, ...half.map((p) => p.map(([a, b]): [number, number] => [b, a]))];
}

const noise = (...seed: number[]): number => {
  const v = Math.sin(seed.reduce((s, n, i) => s + (n + 1) * [12.9898, 78.233, 37.719, 9.151][i % 4], 0)) * 43758.5453;
  return v - Math.floor(v);
};

/** Goals of a side that shoots `mean` a match on average, for a number 0 … 1. */
function goals(mean: number, luck: number): number {
  let n = 0, p = Math.exp(-mean), sum = p;
  while (luck > sum && n < 9) sum += p *= mean / ++n;
  return n;
}

/** A match nobody watches. `strength` 0 … 1; the same seed always gives the same result. */
export function simulate(home: number, away: number, ...seed: number[]): [number, number] {
  const edge = (home - away) * 1.9;
  return [goals(Math.max(0.35, 1.95 + edge), noise(...seed, 1)), goals(Math.max(0.35, 1.6 - edge), noise(...seed, 2))];
}

export interface Row { club: number; played: number; won: number; drawn: number; lost: number; scored: number; against: number; points: number }

/** One of ours: what the pitch has shown, or `null` on a free Sunday. */
export type Result = [number, number] | null;

export const readScores = (text: string): Result[] => (text ? text.split(',').map((s) => { const m = /^(\d+):(\d+)$/.exec(s); return m ? [+m[1], +m[2]] : null; }) : []);
export const writeScores = (r: Result[]): string => r.map((s) => (s ? `${s[0]}:${s[1]}` : '-')).join(',');

/** Whom we (club 0) play in a round; `null` when we are free. */
export function opponent(rounds: [number, number][][], round: number): { club: number; home: boolean } | null {
  const p = rounds[round]?.find((q) => q.includes(0));
  return p ? { club: p[0] === 0 ? p[1] : p[0], home: p[0] === 0 } : null;
}

/** All results of a round that has been played: ours from the pitch, the others worked out. */
export function roundResults(strengths: number[], rounds: [number, number][][], round: number, ours: Result, season: number): { pair: [number, number]; score: [number, number] }[] {
  return rounds[round].map((pair) => {
    if (!pair.includes(0) || !ours) return { pair, score: simulate(strengths[pair[0]], strengths[pair[1]], season, round, pair[0], pair[1]) };
    return { pair, score: pair[0] === 0 ? [ours[0], ours[1]] : [ours[1], ours[0]] };
  });
}

/** The table after as many rounds as we have results for: points, then goal difference, then goals. */
export function table(strengths: number[], ours: Result[], season: number): Row[] {
  const rounds = fixtures(strengths.length), rows = strengths.map((_, club): Row => ({ club, played: 0, won: 0, drawn: 0, lost: 0, scored: 0, against: 0, points: 0 }));
  ours.slice(0, rounds.length).forEach((mine, r) => {
    for (const { pair, score } of roundResults(strengths, rounds, r, mine, season)) for (const i of [0, 1]) {
      const row = rows[pair[i]], [f, a] = [score[i], score[1 - i]];
      row.played++;
      row.scored += f;
      row.against += a;
      if (f > a) row.won++;
      else if (f === a) row.drawn++;
      else row.lost++;
      row.points += f > a ? 3 : f === a ? 1 : 0;
    }
  });
  return rows.sort((p, q) => q.points - p.points || q.scored - q.against - (p.scored - p.against) || q.scored - p.scored || p.club - q.club);
}

/** Something the club expects the player at. */
export interface Duty { kind: 'training' | 'match'; day: number; at: number; opens: number; closes: number; round: number }

const duty = (kind: Duty['kind'], day: number, at: number, round: number): Duty => ({ kind, day, at, opens: at - EARLY, closes: at + LATE, round });

/** Everything between two moments, from the day of signing on. `season`: the day of the first match; `free`: rounds without an opponent. */
export function* duties(season: number, rounds: number, free: (round: number) => boolean, from: number, to: number): Generator<Duty> {
  for (let d = from; d <= to; d++) {
    const w = weekday(d), r = (d - season) / 7;
    if (TRAINING.includes(w)) yield duty('training', d, TRAINS_AT, -1);
    else if (w === SUNDAY && r >= 0 && r < rounds && !free(r)) yield duty('match', d, kickOff(r), r);
  }
}

/** Why somebody begins on the bench; `null`: they play. */
export type Reason = 'drunk' | 'hangover' | 'lazy' | 'trust' | null;
/** Hours after which the trainer has forgotten the pub, the drink he smells, and the trust one needs to play from the start. */
export const FORGETS = 20, SMELLS = 0.35, TRUSTED = 30;

/** `sober`: hours since the player last had too much; `drilled`: whether they were at a training since the last match. */
export function benched(s: { drink: number; sober: number; drilled: boolean; trust: number }): Reason {
  if (s.drink > SMELLS) return 'drunk';
  if (s.sober < FORGETS) return 'hangover';
  if (!s.drilled) return 'lazy';
  return s.trust < TRUSTED ? 'trust' : null;
}

/** Seconds on the bench before the trainer first thinks about it, between two thoughts, and before the end when it is too late. */
export const THINKS = { first: 25, every: 12, late: 25 };

/** How likely he is to call the player in when he thinks about it. */
export function callsIn(why: Reason, behind: number, cheers: number): number {
  const base = why === 'drunk' ? 0.06 : why === 'hangover' ? 0.2 : 0.34;
  return Math.max(0, Math.min(0.95, base + Math.max(-1, Math.min(2, behind)) * 0.16 + Math.min(6, cheers) * 0.045));
}

/** What a match brings: euros and trust. `on`: the player has been on the pitch. */
export function pay(us: number, them: number, on: boolean): { euros: number; trust: number } {
  if (!on) return { euros: 40, trust: 1 };
  return us > them ? { euros: 280, trust: 7 } : us === them ? { euros: 170, trust: 3 } : { euros: 120, trust: -2 };
}

/** A training worth `score` points of a hundred. */
export const drillPay = (score: number): { euros: number; trust: number } => ({ euros: 30 + Math.round(score * 0.3), trust: 4 + Math.round(score * 0.1) });

export const MISSED = { training: -9, match: -25, walkedOff: -20 };
export const SIGNING = { euros: 150, trust: 55 };
/** For the final place. */
export const prize = (place: number): number => [2000, 1000, 500][place - 1] ?? 100;
