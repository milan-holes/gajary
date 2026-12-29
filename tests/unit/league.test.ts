import { beforeEach, describe, expect, it, vi } from 'vitest';
import { forget, league, readTable } from '../../api/league';
import { SNAPSHOT, readAnswer } from '../../src/gameplay/league/Live';
import { Career } from '../../src/gameplay/league/Career';
import { CLUBS } from '../../src/gameplay/league/Clubs';
import { MISSED, SIGNING, benched, callsIn, drillPay, duties, firstSunday, fixtures, kickOff, opponent, pay, readScores, simulate, table, weekday, writeScores, WEEKDAYS } from '../../src/gameplay/league/LeagueRules';
import { CONES, SHOTS, score } from '../../src/gameplay/league/Training';
import { setSettings, settings } from '../../src/settings';

const strengths = CLUBS.map((c) => c.strength);

describe('the league', () => {
  it('lets everybody meet everybody else at home and away', () => {
    for (const n of [9, 10, CLUBS.length]) {
      const all = fixtures(n).flat();
      expect(all).toHaveLength(n * (n - 1));
      expect(new Set(all.map((p) => p.join('-'))).size).toBe(all.length);
      for (const r of fixtures(n)) expect(new Set(r.flat()).size).toBe(r.length * 2);
    }
  });

  it('lets us play from the first Sunday on', () => {
    const rounds = fixtures(7);
    expect(rounds.map((r) => r.flat().includes(0)).flatMap((us, i) => (us ? [] : i))).toEqual([6, 13]);
  });

  it('adds the table up from the results', () => {
    const rows = table(strengths, [[2, 1], [0, 0], [1, 3]], 2);
    expect(rows.reduce((s, r) => s + r.scored - r.against, 0)).toBe(0);
    for (const r of rows) {
      expect(r.won + r.drawn + r.lost).toBe(r.played);
      expect(r.points).toBe(r.won * 3 + r.drawn);
    }
    expect(rows.every((r, i) => !i || rows[i - 1].points >= r.points)).toBe(true);
    const rounds = fixtures(CLUBS.length), played = [0, 1, 2].filter((r) => opponent(rounds, r)).length;
    expect(rows.find((r) => r.club === 0)!.played).toBe(played);
  });

  it('gives the same result for the same match, and the stronger side wins more often', () => {
    expect(simulate(0.6, 0.4, 1, 2, 3)).toEqual(simulate(0.6, 0.4, 1, 2, 3));
    let edge = 0;
    for (let i = 0; i < 400; i++) { const [h, a] = simulate(0.8, 0.3, i); edge += Math.sign(h - a); }
    expect(edge).toBeGreaterThan(100);
  });

  it('remembers results as text', () => {
    expect(readScores(writeScores([[3, 1], null, [0, 0]]))).toEqual([[3, 1], null, [0, 0]]);
    expect(readScores('')).toEqual([]);
  });
});

describe('the week of a professional', () => {
  it('has a match every Sunday and two trainings between', () => {
    expect(WEEKDAYS[weekday(2)][1]).toBe('Sunday');
    expect(firstSunday(0, 9)).toBe(2);
    expect(firstSunday(2, 20)).toBe(9);
    const week = [...duties(2, 18, () => false, 2, 8)];
    expect(week.map((d) => [d.kind, WEEKDAYS[weekday(d.day)][1]])).toEqual([['match', 'Sunday'], ['training', 'Tuesday'], ['training', 'Thursday']]);
  });

  it('plays some rounds in the dark', () => {
    expect([kickOff(0), kickOff(1)].filter((h) => h >= 20)).toHaveLength(1);
  });

  it('puts whoever has been drinking on the bench', () => {
    const fine = { drink: 0, sober: 200, drilled: true, trust: 55 };
    expect(benched(fine)).toBeNull();
    expect(benched({ ...fine, drink: 1 })).toBe('drunk');
    expect(benched({ ...fine, sober: 12 })).toBe('hangover');
    expect(benched({ ...fine, drilled: false })).toBe('lazy');
    expect(benched({ ...fine, trust: 10 })).toBe('trust');
  });

  it('calls in sooner when we are losing and the player cheers, and hardly ever a drunk', () => {
    expect(callsIn('hangover', 2, 0)).toBeGreaterThan(callsIn('hangover', 0, 0));
    expect(callsIn('hangover', 0, 5)).toBeGreaterThan(callsIn('hangover', 0, 0));
    expect(callsIn('drunk', 0, 0)).toBeLessThan(callsIn('trust', 0, 0));
    for (const why of ['drunk', 'trust'] as const) for (const behind of [-5, 5]) expect(Math.abs(callsIn(why, behind, 99) - 0.475)).toBeLessThanOrEqual(0.4751);
  });

  it('pays more for more', () => {
    expect(pay(2, 0, true).euros).toBeGreaterThan(pay(1, 1, true).euros);
    expect(pay(2, 0, false).euros).toBeLessThan(pay(0, 2, true).euros);
    expect(score(CONES, SHOTS)).toBe(100);
    expect(drillPay(100).trust).toBeGreaterThan(drillPay(0).trust);
  });
});

describe('a career', () => {
  beforeEach(() => setSettings({ pro: -1, season: -1, scores: '', trust: 0, drilled: -1, drankAt: -1000 }));

  it('goes from the contract to the first match and into the table', () => {
    const c = new Career();
    expect(c.next(0, 10)).toBeNull();
    expect(c.sign(0, 10)).toBe(SIGNING.euros);
    const first = c.next(0, 10)!;
    expect(first).toMatchObject({ kind: 'match', round: 0, day: 2 });
    expect(c.open(2, 10)).toBeNull();
    expect(c.open(2, 15.5)).toEqual(first);
    expect(c.bench(2, 15.5, 0)).toBeNull();
    c.drank(2, 2);
    expect(c.bench(2, 15.5, 0)).toBe('hangover');
    c.done(first);
    c.record([4, 0], 2);
    expect(c.tick(2, 20, false)).toEqual([]);
    expect(c.rows.find((r) => r.club === 0)).toMatchObject({ played: 1, won: 1, points: 3, scored: 4 });
    expect(c.next(2, 20)).toMatchObject({ kind: 'training', day: 4 });
  });

  it('loses the trust of the trainer with everything missed, and in the end the contract', () => {
    const c = new Career();
    c.sign(0, 10);
    const [news] = c.tick(2, 23, false);
    expect(news).toMatchObject({ what: 'missed', duty: { kind: 'match' } });
    expect(settings.trust).toBe(SIGNING.trust + MISSED.match);
    expect(c.scores).toHaveLength(1);
    expect(c.tick(2, 23.5, false)).toEqual([]);
    const later = c.tick(16, 23, false);
    expect(later.at(-1)).toEqual({ what: 'sacked' });
    expect(c.signed).toBe(false);
  });

  it('closes the season after the last round and begins another', () => {
    const c = new Career(), all = fixtures(CLUBS.length).length;
    c.sign(0, 10);
    setSettings({ scores: writeScores(Array.from({ length: all }, () => [5, 0])), drilled: 900 });
    const day = 2 + (all - 1) * 7 + 1, news = c.tick(day, 9, false);
    expect(news.at(-1)).toMatchObject({ what: 'season', place: 1 });
    expect(c.scores).toEqual([]);
    expect(settings.season).toBeGreaterThan(day);
  });
});

describe('the real table', () => {
  /** In the form in which the page of Futbalnet carried it on 2026-12-29. */
  const club = (name: string, n: number[]) => `{\\"id\\":\\"6a3e\\",\\"key\\":\\"part-results-6a3e${name.length}\\",\\"name\\":\\"${name}\\",\\"logo\\":{\\"src\\":\\"https://x/logo\\",\\"alt\\":\\"${name}\\"},\\"link\\":\\"dospeli-m-a\\",\\"played\\":${n[0]},\\"won\\":${n[1]},\\"draw\\":${n[2]},\\"lost\\":${n[3]},\\"score\\":\\"${n[4]}:${n[5]}\\",\\"points\\":${n[6]},\\"teamCondition\\":[{\\"key\\":\\"team-condition\\",\\"score\\":\\"7:2\\"}]}`;
  const page = `<script>self.__next_f.push([1,"{\\"results\\":[${SNAPSHOT.map((r) => club(r.name, [r.played, r.won, r.drawn, r.lost, r.scored, r.against, r.points])).join(',')}]}"])</script>`;
  const asks = (body: string, status = 200) => vi.fn(() => Promise.resolve(new Response(body, { status })));
  const get = () => new Request('http://x/api/league');
  beforeEach(forget);

  it('is read from the page, and has the clubs of the game', () => {
    expect(readTable(page)).toEqual(SNAPSHOT);
    expect(SNAPSHOT.map((r) => r.name).sort()).toEqual(CLUBS.map((c) => c.name).sort());
    for (const r of SNAPSHOT) expect(r.won + r.drawn + r.lost).toBe(r.played);
    expect(readTable('<html>something else</html>')).toEqual([]);
  });

  it('is asked for once an hour, and an old one is kept when the page is away', async () => {
    const ask = asks(page), t = 1e12;
    const first = await league(get(), ask, t);
    expect(readAnswer(await first.json())?.rows).toEqual(SNAPSHOT);
    await league(get(), ask, t + 1000);
    expect(ask).toHaveBeenCalledTimes(1);
    const later = await league(get(), asks('', 503), t + 7_200_000);
    expect(later.status).toBe(200);
    forget();
    expect((await league(get(), asks('', 503), t)).status).toBe(502);
    expect((await league(new Request('http://x', { method: 'POST' }), ask, t)).status).toBe(405);
  });

  it('is not believed when it makes no sense', () => {
    expect(readAnswer(null)).toBeNull();
    expect(readAnswer({ rows: [{ name: 1 }, {}, {}, {}], at: '2026-12-29' })).toBeNull();
  });
});
