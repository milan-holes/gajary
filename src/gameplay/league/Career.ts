import { setSettings, settings } from '../../settings';
import { CLUBS } from './Clubs';
import { MISSED, SIGNING, benched, duties, firstSunday, fixtures, opponent, prize, readScores, roundResults, simulate, table, writeScores, type Duty, type Reason, type Result, type Row } from './LeagueRules';

/** What has happened while the clock went on. */
export type News = { what: 'missed'; duty: Duty; score: [number, number] | null } | { what: 'sacked' } | { what: 'season'; place: number; euros: number };

const STRENGTHS = CLUBS.map((c) => c.strength), ROUNDS = fixtures(CLUBS.length);
const free = (round: number): boolean => opponent(ROUNDS, round) === null;

/** The player as a professional of ŠK Gajary: contract, results and trust, all kept in the settings. */
export class Career {
  /** Duties already done or missed, up to and with this one: day and hour in one number. */
  private seen = -1;

  public get signed(): boolean {
    return settings.pro >= 0;
  }

  public get scores(): Result[] {
    return readScores(settings.scores);
  }

  /** The round to be played next. */
  public get round(): number {
    return this.scores.length;
  }

  public get rounds(): number {
    return ROUNDS.length;
  }

  public sign(day: number, hour: number): number {
    this.seen = day * 24 + hour;
    // Whoever comes back within a season goes on with it
    const goes = settings.season >= 0 && this.round < ROUNDS.length && day <= settings.season + this.round * 7;
    setSettings({ pro: day, trust: SIGNING.trust, drilled: day, ...(goes ? {} : { season: firstSunday(day, hour), scores: '' }) });
    return SIGNING.euros;
  }

  public quit(): void {
    setSettings({ pro: -1 });
  }

  public trusts(points: number): void {
    setSettings({ trust: Math.max(0, Math.min(100, settings.trust + points)) });
  }

  /** Too much to drink, now. Written down once an hour. */
  public drank(day: number, hour: number): void {
    const at = day * 24 + Math.floor(hour);
    if (settings.drankAt !== at) setSettings({ drankAt: at });
  }

  /** The next thing the club wants, or what is on right now. */
  public next(day: number, hour: number): Duty | null {
    if (!this.signed) return null;
    const now = day * 24 + hour;
    for (const d of duties(settings.season, ROUNDS.length, free, day, day + 15)) if (d.day * 24 + d.closes > now && this.owed(d)) return d;
    return null;
  }

  /** Neither done nor missed yet. */
  private owed(d: Duty): boolean {
    return d.day * 24 + d.at > this.seen && (d.kind === 'training' ? d.day > settings.drilled : d.round >= this.round);
  }

  public open(day: number, hour: number): Duty | null {
    const d = this.next(day, hour);
    return d && d.day === day && hour >= d.opens ? d : null;
  }

  public opponent(round = this.round): (typeof CLUBS)[number] | null {
    const o = opponent(ROUNDS, round);
    return o && CLUBS[o.club];
  }

  /** Would the trainer leave the player on the bench? */
  public bench(day: number, hour: number, drink: number): Reason {
    return benched({ drink, sober: day * 24 + hour - settings.drankAt, drilled: settings.drilled >= day - 6, trust: settings.trust });
  }

  /** A duty is done. */
  public done(d: Duty): void {
    this.seen = d.day * 24 + d.at;
    if (d.kind === 'training') setSettings({ drilled: d.day });
  }

  public record(score: [number, number], goals = 0): void {
    setSettings({ scores: writeScores([...this.scores, score]), proGoals: settings.proGoals + goals });
  }

  /** Let the time pass that has passed. `busy`: a match or a training of the club is running, which is not missed then. */
  public tick(day: number, hour: number, busy: boolean): News[] {
    if (!this.signed || busy) return [];
    const now = day * 24 + hour, news: News[] = [];
    if (this.seen < 0) this.seen = settings.pro === day ? now : now - 4;
    // Free Sundays pass by themselves, and so do matches from before this visit
    const settle = (round: number, played: boolean): [number, number] | null => {
      const o = opponent(ROUNDS, round);
      // Without their professional they are a little weaker
      const score = o && (played ? null : simulate(STRENGTHS[0] - 0.12, STRENGTHS[o.club], settings.season, round, 77));
      setSettings({ scores: writeScores([...this.scores, score]) });
      return score;
    };
    for (let guard = 0; guard < 60 && this.signed; guard++) {
      const r = this.round;
      if (r < ROUNDS.length && free(r) && now > (settings.season + r * 7) * 24 + 20) {
        settle(r, true);
        continue;
      }
      const late = [...duties(settings.season, ROUNDS.length, free, Math.floor(this.seen / 24), day)].find((d) => d.day * 24 + d.closes <= now && this.owed(d));
      if (!late) break;
      this.seen = late.day * 24 + late.at;
      news.push({ what: 'missed', duty: late, score: late.kind === 'match' ? settle(late.round, false) : null });
      this.trusts(MISSED[late.kind]);
      if (settings.trust > 0) continue;
      this.quit();
      news.push({ what: 'sacked' });
    }
    if (this.signed && this.round >= ROUNDS.length) {
      const place = this.place;
      news.push({ what: 'season', place, euros: prize(place) });
      setSettings({ season: firstSunday(day + 1, 0), scores: '' });
    }
    return news;
  }

  public get rows(): Row[] {
    return table(STRENGTHS, this.scores, settings.season);
  }

  public get place(): number {
    return this.rows.findIndex((r) => r.club === 0) + 1;
  }

  public last(): { pair: [number, number]; score: [number, number] }[] {
    const r = this.round - 1;
    return r < 0 ? [] : roundResults(STRENGTHS, ROUNDS, r, this.scores[r], settings.season);
  }

  public coming(): [number, number][] {
    return ROUNDS[this.round] ?? [];
  }
}
