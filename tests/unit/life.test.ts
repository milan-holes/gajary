import { beforeEach, describe, expect, it } from 'vitest';
import { daysUntil, decree, FEASTS, feastOn } from '../../src/gameplay/Calendar';
import { accepted, charm, COURT, danced, expected, invited, QUESTIONS, SWEETHEARTS } from '../../src/gameplay/dating/Sweethearts';
import { CAMPAIGN, count, counted, gain, mayorOn, pledge, PLEDGES, register, running, startSupport, wins } from '../../src/gameplay/election/ElectionRules';
import { pigPace } from '../../src/gameplay/feasts/Zabijacka';
import { after, Ransom, type WeddingAct } from '../../src/gameplay/feasts/WeddingRules';
import { ATTACK, Attack, placeOf, ranking, TEAMS } from '../../src/gameplay/fire/FireRules';
import { Dance, Fill, Steady, Swing } from '../../src/gameplay/Knacks';
import { conscience } from '../../src/gameplay/daily/Confession';
import { deed, greeting, newDay, POCKET, priced, rank, rumourOf, startAgain, WORTH, type Deed, absolved, sinned } from '../../src/gameplay/Standing';
import { setSettings, settings } from '../../src/settings';

const DT = 1 / 30;
beforeEach(() => startAgain());

describe('reputation', () => {
  it('counts each kind of deed only so much a day, and again tomorrow', () => {
    for (let i = 0; i < 20; i++) deed('dog');
    expect(settings.respect).toBe(WORTH.dog.most);
    newDay();
    expect(deed('dog')).toBe(1);
  });

  it('stays within its limits, and bad blood fades', () => {
    for (let d = 0; d < 30; d++) {
      for (const w of ['crime', 'blow', 'arrest', 'theft'] as Deed[]) for (let i = 0; i < 9; i++) deed(w);
      newDay();
    }
    expect(settings.respect).toBeGreaterThanOrEqual(-100);
    expect(rank(settings.respect)).toBe('terror');
    for (let d = 0; d < 60; d++) newDay();
    expect(settings.respect).toBe(0);
  });

  it('makes things dearer or cheaper, never for nothing', () => {
    expect([priced(2, -80), priced(2, -20), priced(2, 0), priced(10, 80), priced(1, 80)]).toEqual([3, 3, 2, 8, 1]);
  });

  it('is what people greet with, and what the old ladies remember', () => {
    for (const r of ['terror', 'lout', 'nobody', 'decent', 'pride'] as const) for (const m of [false, true]) expect(greeting(r, m, 12)).not.toBe('');
    for (const d of Object.keys(WORTH)) {
      const r = rumourOf(d);
      expect(r === null || r.length > 5).toBe(true);
    }
    expect(rumourOf('')).toBeNull();
  });

  it('is forgiven in confession: bad blood and the sins of the day go, good deeds stay', () => {
    startAgain();
    deed('blow');
    deed('rude');
    expect(sinned()[0]).toBe('blow');
    const list = conscience(3);
    expect(list).toHaveLength(3);
    expect(new Set(list.map(([sin]) => sin)).size).toBe(3);
    expect(settings.respect).toBeLessThan(0);
    absolved();
    expect(settings).toMatchObject({ respect: 0, lastDeed: '' });
    expect(sinned()).toEqual([]);
    setSettings({ respect: 30 });
    absolved();
    expect(settings.respect).toBe(30);
    // A clear conscience still finds something
    expect(conscience(8)).toHaveLength(3);
    setSettings({ respect: 0 });
  });

  it('starts again from the first morning, with records and settings kept', () => {
    setSettings({ cash: 9, respect: 40, house: true, flat: true, pair: true, mayor: 4, bestFire: 18 });
    startAgain();
    expect(settings).toMatchObject({ cash: POCKET, respect: 0, house: false, flat: false, pair: false, mayor: -1, bestFire: 18 });
  });
});

describe('knacks', () => {
  it('a swing is good in the middle and nothing beside the green', () => {
    const s = new Swing(2, 0.3);
    s.mark = 0;
    expect(s.press()).toBe(1);
    s.mark = 0.31;
    expect(s.press()).toBe(-1);
  });

  it('a sausage let go too early is thin, held too long it bursts', () => {
    const run = (seconds: number) => {
      const f = new Fill(1, 0.1);
      for (let t = 0; t < seconds; t += DT) {
        const r = f.update(DT, true);
        if (r) return r;
      }
      return f.update(DT, false);
    };
    expect([run(0.5), run(1), run(3)]).toEqual(['thin', 'good', 'burst']);
  });

  it('whoever leans falls over without help, and stays up when it is balanced', () => {
    const run = (push: (s: Steady) => number) => {
      let seed = 3;
      const s = new Steady(0.55, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let t = 0; t < 30; t += DT) if (!s.update(DT, push(s))) return false;
      return true;
    };
    expect(run(() => 0)).toBe(false);
    expect(run((s) => -Math.sign(Math.round(s.mark * 12)))).toBe(true);
  });

  it('a dance counts one step a beat, and ends', () => {
    const d = new Dance(2.6, 0.34, 12);
    let steps = 0;
    while (!d.update(DT) && steps++ < 2000) if (Math.abs(d.swing.mark) < 0.2) d.press();
    expect(d.beat).toBe(12);
    expect(d.grace).toBeGreaterThan(0.9);
    expect(d.grace).toBeLessThanOrEqual(1);
  });
});

describe('fire attack', () => {
  it('goes from the couplings over the run to two targets, and the time stops', () => {
    const a = new Attack(), down: number[] = [];
    let along = 0;
    for (let i = 0; i < 3000 && a.phase !== 'done'; i++) {
      if (a.phase === 'couple' && Math.abs(a.swing.mark) < 0.2) a.press();
      if (a.phase === 'run') along += 7 * DT;
      const off = (ATTACK.targets[a.next] ?? 0) - a.aim, hit = a.update(DT, along, a.phase === 'aim' ? Math.sign(off) * Math.min(1, Math.abs(off)) : 0, true);
      if (hit !== null) down.push(hit);
    }
    expect(down.sort()).toEqual([0, 1]);
    expect(a.time).toBeGreaterThan(8);
    expect(a.time).toBeLessThan(25);
  });

  it('a coupling that slips costs time, and the hose does not run off without the player', () => {
    const a = new Attack();
    a.swing.mark = 1;
    expect(a.press()).toBe('slip');
    expect(a.press()).toBeNull();
    a.update(2, 99, 0, false);
    expect(a.phase).toBe('couple');
  });

  it('places the player among the teams, and friends by their times', () => {
    expect([placeOf(5), placeOf(TEAMS[0].time + 0.1), placeOf(99)]).toEqual([1, 2, 4]);
    expect(ranking([{ name: 'a', time: null }, { name: 'b', time: 20 }, { name: 'c', time: 18 }]).map((r) => r.name)).toEqual(['c', 'b', 'a']);
  });
});

describe('feasts', () => {
  it('the ransom grows until they have had enough', () => {
    const r = new Ransom(() => 0);
    expect([r.more(), r.offer, r.more(), r.offer, r.more()]).toEqual([true, 15, true, 25, false]);
  });

  it('the wedding goes on act by act and comes to an end', () => {
    const seen: WeddingAct[] = ['rope'];
    while (seen.at(-1) !== 'over') seen.push(after(seen.at(-1)!));
    expect(seen).toEqual(['rope', 'guard', 'dance', 'uncle', 'brawl', 'over']);
  });

  it('the pig is faster than a runner at first, and slower once out of breath', () => {
    expect(pigPace(1)).toBeGreaterThan(6);
    expect(pigPace(4)).toBeLessThan(4);
  });

  it('a mayor can move a feast to another day, and the calendar counts with it', () => {
    decree('4:svadba');
    expect(feastOn(4).id).toBe('svadba');
    expect(feastOn(5)).toBe(FEASTS[5]);
    for (const f of FEASTS) expect(feastOn(3 + daysUntil(f, 3, 12))).toBe(f);
    decree('nonsense');
    expect(feastOn(4)).toBe(FEASTS[4]);
  });
});

describe('courting', () => {
  it('two good dances and a bouquet are enough to be asked home, one dance is not', () => {
    charm('katka', danced(1));
    expect(invited(3)).toBe(false);
    charm('katka', danced(1));
    charm('katka', COURT.bouquet);
    expect(invited(3)).toBe(true);
    expect([expected(3, 12), expected(4, 12), expected(4, 20)]).toEqual([false, true, false]);
  });

  it('turning to somebody else begins at nothing', () => {
    charm('katka', 50);
    expect(charm('jano', 10)?.id).toBe('katka');
    expect(settings).toMatchObject({ sweet: 'jano', love: 10, pair: false });
  });

  it('the parents can be won and lost, whatever they ask', () => {
    const best = QUESTIONS.reduce((n, q) => n + Math.max(...q.answers.map((a) => a.points)), 0), worst = QUESTIONS.reduce((n, q) => n + Math.min(...q.answers.map((a) => a.points)), 0);
    expect([accepted(best), accepted(worst)]).toEqual([true, false]);
    expect(SWEETHEARTS.filter((s) => s.woman)).toHaveLength(2);
  });
});

describe('election', () => {
  const effort = () => {
    for (const p of [...PLEDGES].sort((a, b) => b.votes - a.votes).slice(0, 3)) pledge(p.id);
    gain(CAMPAIGN.stewVotes * 2 + CAMPAIGN.shakes * 2 - CAMPAIGN.mud);
  };

  it('is lost by whoever only signs up, and won with some effort', () => {
    register(2, 0);
    expect(running()).toBe(true);
    expect([counted(2, 23), counted(3, 19), counted(3, 20)]).toEqual([false, false, true]);
    expect(count(3).won).toBe(false);
    register(4, 0);
    effort();
    expect(count(5).won).toBe(true);
    expect([mayorOn(5), mayorOn(5 + CAMPAIGN.term), mayorOn(6 + CAMPAIGN.term)]).toEqual([true, true, false]);
    expect(running()).toBe(false);
  });

  it('the terror of the village does not win even so', () => {
    setSettings({ respect: -100 });
    register(1, -100);
    effort();
    expect(count(2).won).toBe(false);
    expect(wins(startSupport(100))).toBe(false);
  });

  it('takes three promises and none twice', () => {
    register(1, 0);
    expect([pledge('beer'), pledge('beer'), pledge('walk'), pledge('metro'), pledge('beach')]).toEqual([true, false, true, true, false]);
  });
});
