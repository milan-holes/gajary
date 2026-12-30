import { describe, expect, it } from 'vitest';
import { BLOWS, Duel, FULL, IDLE, POWER, Rival, throughEyes, WINS, type Input, type Told } from '../../src/gameplay/duel/DuelRules';

const DT = 1 / 60;
const go = (d: Duel, seconds: number, a: Partial<Input> = {}, b: Partial<Input> = {}): Told[] => {
  const out: Told[] = [];
  for (let t = 0; t < seconds; t += DT) out.push(...d.step(DT, [{ ...IDLE, ...a, press: t === 0 ? (a.press ?? null) : null }, { ...IDLE, ...b, press: t === 0 ? (b.press ?? null) : null }]));
  return out;
};
const started = (gap = 1): Duel => {
  const d = new Duel();
  go(d, 2.3);
  d.both[0].x = -gap / 2;
  d.both[1].x = gap / 2;
  return d;
};
const chance = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe('through the player\'s own eyes', () => {
  it('goes forward to the opponent on either side, and ducks sideways', () => {
    expect(throughEyes(0, 1, 1)).toEqual({ x: 1, duck: false });
    expect(throughEyes(0, 1, -1)).toEqual({ x: -1, duck: false });
    expect(throughEyes(0, -1, 1)).toEqual({ x: -1, duck: false });
    for (const x of [-1, 1]) expect(throughEyes(x, 0.3, 1)).toEqual({ x: 0, duck: true });
    // A thumb is never quite straight
    expect(throughEyes(0.55, 0.8, 1)).toEqual({ x: 0.8, duck: false });
  });
});

describe('a fair fight', () => {
  it('begins at the gong and not before', () => {
    const d = new Duel();
    expect(d.step(DT, [{ ...IDLE, x: 1 }, IDLE])).toEqual([{ what: 'round', n: 1 }]);
    expect(d.both[0].x).toBe(-1.5);
    expect(go(d, 2.3)).toContainEqual({ what: 'fight' });
  });

  it('strings punches together, each weaker than the last', () => {
    const d = started();
    const told: Told[] = [];
    for (let i = 0; i < 12; i++) told.push(...go(d, 0.1, { press: 'punch' }));
    const hits = told.filter((t) => t.what === 'hit');
    expect(hits.slice(0, 3).map((h) => h.blow)).toEqual(['jab', 'cross', 'hook']);
    expect(hits[2].combo).toBe(3);
    expect(hits.slice(0, 3).map((h) => h.damage < BLOWS[h.blow].damage)).toEqual([false, true, true]);
  });

  it('is stopped by raised arms, by stepping back, by ducking and by distance', () => {
    const hurt = (you: Partial<Input>, me: Partial<Input> = { press: 'punch' }, gap = 1) => {
      const d = started(gap);
      go(d, 0.1, {}, { ...you, x: 0 });
      go(d, 0.4, me, you);
      return FULL - d.both[1].hp;
    };
    expect(hurt({})).toBeCloseTo(5);
    expect(hurt({ block: true })).toBeLessThan(1.5);
    expect(hurt({ x: 1 })).toBeLessThan(1.5);
    expect(hurt({ duck: true })).toBe(0);
    expect(hurt({}, { press: 'punch' }, 2.4)).toBe(0);
    // A sweep goes under arms held up standing, not under a crouching block
    expect(hurt({ block: true }, { press: 'kick', duck: true })).toBeCloseTo(7);
    expect(hurt({ block: true, duck: true }, { press: 'kick', duck: true })).toBeLessThan(2);
  });

  it('throws the other one down with an uppercut, who cannot be hit while lying', () => {
    const d = started();
    expect(go(d, 0.4, { press: 'punch', duck: true })).toContainEqual({ what: 'down', who: 1 });
    const hp = d.both[1].hp;
    d.both[0].x = d.both[1].x - 1;
    go(d, 0.4, { press: 'kick' });
    expect(d.both[1].hp).toBe(hp);
    go(d, 1.5);
    expect(d.both[1].doing).toBe('free');
  });

  it('gives the special blow only for power', () => {
    const d = started(2);
    go(d, 0.3, { press: 'special' });
    expect(d.both[0].doing).toBe('free');
    d.both[0].power = POWER;
    expect(go(d, 0.6, { press: 'special' })).toContainEqual(expect.objectContaining({ what: 'hit', blow: 'special' }));
    expect(d.both[0].power).toBeLessThan(POWER);
  });

  it('takes two rounds, and the last blow in style', () => {
    const d = started();
    d.both[1].hp = 1;
    expect(go(d, 0.4, { press: 'punch' })).toContainEqual({ what: 'won', who: 0, flawless: true, last: false, finished: false });
    go(d, 5.2);
    expect(d.round).toBe(2);
    d.both[0].x = d.both[1].x - 1;
    d.both[1].hp = 1;
    expect(go(d, 0.4, { press: 'punch' })).toContainEqual({ what: 'finish', who: 0 });
    d.both[0].x = d.both[1].x - 1;
    expect(go(d, 0.6, { press: 'punch', duck: true })).toContainEqual({ what: 'won', who: 0, flawless: true, last: true, finished: true });
    go(d, 5);
    expect(d.winner).toBe(0);
    expect(d.both[0].wins).toBe(WINS);
  });

  it('is decided by strength left when the time is up', () => {
    const d = started(3);
    d.left = 0.05;
    d.both[0].hp = 40;
    expect(go(d, 0.2)).toContainEqual(expect.objectContaining({ what: 'won', who: 1 }));
  });

  it('is won by the better of two computers, and nobody leaves the arena', () => {
    const play = (a: number, b: number, seed: number): number => {
      const d = new Duel(), r = chance(seed), one = new Rival(a, r), two = new Rival(b, r);
      for (let i = 0; i < 60 * 400 && d.winner === null; i++) {
        d.step(DT, [one.think(DT, d.both[0], d.both[1], d.phase), two.think(DT, d.both[1], d.both[0], d.phase)]);
        for (const f of d.both) if (!(Math.abs(f.x) <= 4.21 && f.y >= 0 && f.hp >= 0)) throw new Error('out of the arena');
      }
      return d.winner!;
    };
    const wins = Array.from({ length: 30 }, (_, i) => play(0.9, 0.05, i * 77 + 5)).filter((w) => w === 0).length;
    expect(wins).toBeGreaterThan(22);
  });
});
