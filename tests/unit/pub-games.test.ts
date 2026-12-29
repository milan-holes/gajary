import { describe, expect, it } from 'vitest';
import { drawCard } from '../../src/gameplay/pub/CardArt';
import { aimFor, newLeg, nextUp, ORDER, place, scoreAt, sway, throwDart, wobble } from '../../src/gameplay/pub/DartsRules';
import { DOLNIK, HORNIK, KING, RED_SEVEN } from '../../src/gameplay/pub/FaraonRules';
import { draw, fojer, newRound, nextBank, OKO, stand, total, wantsMore, type Round } from '../../src/gameplay/pub/OkoRules';

const card = (suit: number, rank: number) => suit * 8 + rank;
/** The same numbers every time. */
function dice(seed: number): () => number {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

describe('darts', () => {
  it('counts every field of the board', () => {
    expect(scoreAt(0, 0)).toEqual({ points: 50, double: true, label: 'Bull' });
    expect(scoreAt(10, 0).points).toBe(25);
    expect(scoreAt(0, 103)).toEqual({ points: 60, double: false, label: 'T20' });
    expect(scoreAt(166, 0)).toEqual({ points: 12, double: true, label: 'D6' });
    expect(scoreAt(0, -130).points).toBe(3);
    expect(scoreAt(-130, 0).points).toBe(11);
    expect(scoreAt(0, 171).points).toBe(0);
    for (const n of ORDER) for (const ring of [1, 2, 3] as const) {
      const p = place(n, ring);
      expect(scoreAt(p.x, p.y)).toMatchObject({ points: n * ring, double: ring === 2 });
    }
  });
  it('finishes with a double only, and takes back a visit with too many', () => {
    const g = newLeg(2), hit = (n: number, ring: 1 | 2 | 3) => throwDart(g, scoreAt(place(n, ring).x, place(n, ring).y));
    g.left[0] = g.before = 40;
    expect(hit(20, 1)).toBe('on');
    expect(hit(20, 1)).toBe('bust');
    expect(g.left[0]).toBe(40);
    nextUp(g);
    expect([hit(20, 3), hit(20, 3), hit(20, 3)]).toEqual(['on', 'on', 'next']);
    expect(g.left[1]).toBe(121);
    nextUp(g);
    expect(hit(20, 2)).toBe('won');
    expect(g.winner).toBe(0);
  });
  it('lets the regulars finish, the good one sooner', () => {
    const visits = (spread: number) => {
      const rnd = dice(7);
      let n = 0;
      for (let game = 0; game < 40; game++) {
        const g = newLeg(1);
        for (let k = 0; g.winner === null && k < 400; k++) {
          n++;
          for (let d = 0; d < 3; d++) {
            const a = aimFor(g.left[0], 3 - d, spread), w = wobble(rnd);
            if (throwDart(g, scoreAt(a.x + w.x * spread, a.y + w.y * spread)) !== 'on') break;
          }
          if (g.winner === null) nextUp(g);
        }
        expect(g.winner).toBe(0);
      }
      return n / 40;
    };
    const master = visits(14), blind = visits(42);
    expect(master).toBeLessThan(14);
    expect(blind).toBeGreaterThan(master * 1.5);
    expect(blind).toBeLessThan(60);
  });
  it('steadies with waiting and one beer, not with four', () => {
    expect(sway(0, 2)).toBeLessThan(sway(0, 0));
    expect(sway(0.4, 2)).toBeLessThan(sway(0, 2));
    expect(sway(1.6, 2)).toBeGreaterThan(sway(0, 2) * 2);
  });
});

describe('oko', () => {
  it('counts the cards', () => {
    expect(total([card(1, DOLNIK), card(2, HORNIK), card(3, KING)])).toBe(4);
    expect(total([card(1, 0), card(1, 3)])).toBe(17);
    expect(fojer([card(0, 7), card(1, 7)])).toBe(true);
    expect(total([card(0, 7), card(1, 7)])).toBe(OKO);
    expect(total([card(0, 7), card(1, 7), card(1, DOLNIK)])).toBe(23);
    expect(total([RED_SEVEN, card(1, 3)])).toBe(OKO);
    expect(total([RED_SEVEN, card(1, 7)])).toBe(OKO);
    expect(total([RED_SEVEN, card(1, 3), card(2, DOLNIK)])).toBe(21);
  });
  const set = (hands: number[][]): Round => ({ hands, stakes: [10, 20, 0], bank: 2, turn: 0, phase: 'draw', deck: [card(3, 3), card(3, 2)], net: [0, 0, 0] });
  it('gives a draw to the bank and three times the stake back for oko', () => {
    const r = set([[card(0, 3), card(0, 1)], [card(1, 3), card(1, 1)], [card(2, 3), card(2, 1)]]);
    r.hands[0] = [card(0, 7), card(0, 3)];
    stand(r); stand(r); stand(r);
    expect(r.net).toEqual([20, -20, 0]);
    expect(nextBank(r)).toBe(0);
  });
  it('lets the oko of the bank beat everybody', () => {
    const r = set([[card(0, 7), card(0, 3)], [card(1, 3), card(1, 1)], [card(2, 7), card(2, 3)]]);
    stand(r); stand(r); stand(r);
    expect(r.net).toEqual([-10, -20, 30]);
  });
  it('is a fair game: nobody gets rich, nobody is robbed', () => {
    const rnd = dice(11);
    let sum = 0;
    for (let k = 0; k < 20000; k++) {
      const r = newRound([1, 1, 1], 2, rnd);
      while (r.phase !== 'over') if (wantsMore(r.hands[r.turn], 15)) draw(r); else stand(r);
      expect(r.net.reduce((a, b) => a + b, 0)).toBe(0);
      sum += r.net[0];
    }
    expect(Math.abs(sum / 20000)).toBeLessThan(0.05);
  });
});

describe('sedmové karty', () => {
  it('has 32 different faces, the same from either end', () => {
    const faces = new Set<string>();
    for (let s = 0; s < 4; s++) for (let r = 0; r < 8; r++) {
      const f = drawCard(s, r);
      expect(f).not.toMatch(/undefined|NaN/);
      expect(f).toContain('rotate(180 45 70)');
      faces.add(f);
    }
    expect(faces.size).toBe(32);
  });
});
