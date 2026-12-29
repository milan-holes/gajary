import { describe, expect, it } from 'vitest';
import { choose, ending, fromFen, keyOf, moves, play, start, type Position } from '../../src/gameplay/pub/ChessRules';
import { ACE, act, alive, deal, DOLNIK, GREEN_DOLNIK, HORNIK, leave, mayPlay, newGame, RED_SEVEN, SEVEN, think, viewOf, type Faraon } from '../../src/gameplay/pub/FaraonRules';

function dice(seed: number): () => number {
  return () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
}

/** Hands and the table as wanted. */
function table(hands: number[][], top: number): Faraon {
  const g = newGame(hands.length, dice(3));
  g.seats.forEach((s, i) => (s.hand = [...hands[i]]));
  Object.assign(g, { pile: [top], suit: top >> 3, turn: 0, deck: Array.from({ length: 32 }, (_, i) => i).filter((c) => c !== top && !hands.flat().includes(c)) });
  return g;
}
const card = (suit: number, rank: number) => suit * 8 + rank;

describe('faraón', () => {
  it('asks for the same suit or the same rank', () => {
    const t = { suit: 0, draw: 0, wait: false, top: card(0, 2) };
    expect(mayPlay(t, card(0, 6))).toBe(true);
    expect(mayPlay(t, card(3, 2))).toBe(true);
    expect(mayPlay(t, card(3, 3))).toBe(false);
    expect(mayPlay(t, card(3, HORNIK))).toBe(true);
    expect(mayPlay(t, GREEN_DOLNIK)).toBe(true);
    expect(mayPlay(t, card(3, DOLNIK))).toBe(false);
  });

  it('adds up sevens, and the green dolník takes them back', () => {
    const g = table([[card(0, SEVEN), 9], [card(1, SEVEN), 10], [card(2, 6), 11]], card(0, 3));
    act(g, 0, { do: 'play', cards: [card(0, SEVEN)] }, dice(1));
    expect(act(g, 1, { do: 'play', cards: [10] }, dice(1)), 'only a seven helps').toBe(false);
    act(g, 1, { do: 'play', cards: [card(1, SEVEN)] }, dice(1));
    act(g, 2, { do: 'draw' }, dice(1));
    expect(g.seats[2].hand).toHaveLength(8);
    expect(g.draw).toBe(0);
    const h = table([[card(0, SEVEN), 9], [GREEN_DOLNIK, 10]], card(0, 3));
    act(h, 0, { do: 'play', cards: [card(0, SEVEN)] }, dice(1));
    act(h, 1, { do: 'play', cards: [GREEN_DOLNIK] }, dice(1));
    expect(h.draw).toBe(0);
    expect(h.suit).toBeNull();
  });

  it('makes the next one wait after an ace', () => {
    const g = table([[card(0, ACE), 9], [card(0, 1), 10]], card(0, 3));
    act(g, 0, { do: 'play', cards: [card(0, ACE)] }, dice(1));
    expect(act(g, 1, { do: 'play', cards: [card(0, 1)] }, dice(1))).toBe(false);
    act(g, 1, { do: 'draw' }, dice(1));
    expect(g.seats[1].hand).toHaveLength(2);
    expect(g.turn).toBe(0);
  });

  it('lets the horník name a suit, and only with a suit', () => {
    const g = table([[card(2, HORNIK), 9], [card(0, 1), 10]], card(0, 3));
    expect(act(g, 0, { do: 'play', cards: [card(2, HORNIK)] }, dice(1))).toBe(false);
    expect(act(g, 0, { do: 'play', cards: [card(2, HORNIK)], suit: 3 }, dice(1))).toBe(true);
    expect(g.suit).toBe(3);
  });

  it('gives the loser of a round one card fewer, down to none', () => {
    const g = table([[card(0, 1)], [8, 9]], card(0, 3));
    act(g, 0, { do: 'play', cards: [card(0, 1)] }, dice(1));
    expect(g.phase).toBe('dealt');
    expect(g.seats.map((s) => s.limit)).toEqual([5, 4]);
    deal(g, g.turn, dice(2));
    expect(g.seats.map((s) => s.hand.length)).toEqual([5, 4]);
    g.seats[1].limit = 1;
    g.seats[0].hand = [g.suit! * 8 + 1];
    g.turn = 0;
    act(g, 0, { do: 'play', cards: [g.seats[0].hand[0]] }, dice(1));
    expect(g.phase).toBe('over');
    expect(g.events.at(-1)).toEqual({ what: 'won', who: 0 });
  });

  it('lets cards of one rank go down together, the first has to fit and the last is on top', () => {
    const g = table([[card(0, 2), card(2, 2), card(3, 2), 9], [10, 11]], card(0, 3));
    expect(act(g, 0, { do: 'play', cards: [card(2, 2), card(0, 2)] }, dice(1)), 'bells do not go on hearts').toBe(false);
    expect(act(g, 0, { do: 'play', cards: [card(0, 2), 9] }, dice(1)), 'another rank').toBe(false);
    expect(act(g, 0, { do: 'play', cards: [card(0, 2), card(0, 2)] }, dice(1)), 'one card twice').toBe(false);
    expect(act(g, 0, { do: 'play', cards: [card(0, 2), card(1, 2)] }, dice(1)), 'not in the hand').toBe(false);
    expect(g.seats[0].hand).toHaveLength(4);
    expect(act(g, 0, { do: 'play', cards: [card(0, 2), card(3, 2), card(2, 2)] }, dice(1))).toBe(true);
    expect([g.suit, g.pile.at(-1), g.seats[0].hand, g.turn]).toEqual([2, card(2, 2), [9], 1]);
  });

  it('counts every seven of a handful, and goes on after four of a kind', () => {
    const g = table([[card(1, SEVEN), card(2, SEVEN), 9], [10, 11], [12, 13]], card(1, 3));
    act(g, 0, { do: 'play', cards: [card(1, SEVEN), card(2, SEVEN)] }, dice(1));
    expect(g.draw).toBe(6);
    const four = [0, 1, 2, 3].map((s) => card(s, SEVEN)), h = table([[...four, card(3, 1)], [10, 11]], card(0, 3));
    act(h, 0, { do: 'play', cards: four }, dice(1));
    expect([h.draw, h.suit, h.turn]).toEqual([0, null, 0]);
    expect(act(h, 0, { do: 'play', cards: [card(3, 1)] }, dice(1)), 'anything goes').toBe(true);
    expect(h.phase).toBe('dealt');
  });

  it('fetches back with the red seven whoever has just finished, and only then', () => {
    const g = table([[card(0, 1)], [RED_SEVEN, 9], [10, 11]], card(0, 3));
    act(g, 0, { do: 'play', cards: [card(0, 1)] }, dice(1));
    act(g, 1, { do: 'play', cards: [RED_SEVEN] }, dice(1));
    expect([g.seats[0].hand.length, g.draw, g.turn]).toEqual([3, 0, 2]);
    // One turn later it is too late: an ordinary seven
    const h = table([[card(0, 1)], [card(0, 2), 9], [RED_SEVEN, 11]], card(0, 3));
    act(h, 0, { do: 'play', cards: [card(0, 1)] }, dice(1));
    act(h, 1, { do: 'play', cards: [card(0, 2)] }, dice(1));
    act(h, 2, { do: 'play', cards: [RED_SEVEN] }, dice(1));
    expect([h.seats[0].hand.length, h.draw, h.turn]).toEqual([0, 3, 1]);
  });

  it('leaves the last one a chance with the red seven', () => {
    const start = () => table([[card(0, 1)], [RED_SEVEN, 9]], card(0, 3)), g = start();
    act(g, 0, { do: 'play', cards: [card(0, 1)] }, dice(1));
    expect([g.phase, g.turn]).toEqual(['play', 1]);
    expect(think(viewOf(g, 1), dice(1))).toMatchObject({ do: 'play', cards: [RED_SEVEN] });
    act(g, 1, { do: 'play', cards: [RED_SEVEN] }, dice(1));
    expect([g.phase, g.turn, g.seats[0].hand.length]).toEqual(['play', 0, 3]);
    const h = start();
    act(h, 0, { do: 'play', cards: [card(0, 1)] }, dice(1));
    act(h, 1, { do: 'draw' }, dice(1));
    expect([h.phase, h.seats[1].limit]).toEqual(['dealt', 4]);
  });

  it('always comes to an end, with every card in one place', () => {
    const wins = [0, 0, 0, 0];
    for (let seed = 1; seed <= 120; seed++) {
      const random = dice(seed * 77), n = 2 + (seed % 3), g = newGame(n, random);
      let turns = 0;
      while (g.phase !== 'over') {
        if (g.phase === 'dealt') deal(g, g.turn, random);
        expect(++turns).toBeLessThan(6000);
        expect(act(g, g.turn, think(viewOf(g, g.turn), random), random)).toBe(true);
        if (g.phase === 'play') expect([...g.deck, ...g.pile, ...g.seats.flatMap((s) => s.hand)].sort((a, b) => a - b)).toEqual(Array.from({ length: 32 }, (_, i) => i));
      }
      wins[alive(g)[0]]++;
    }
    expect(Math.max(...wins)).toBeLessThan(75);
  });

  it('goes on without somebody who leaves', () => {
    const g = newGame(3, dice(5));
    leave(g, g.turn);
    expect(alive(g)).toHaveLength(2);
    expect(g.seats[g.turn].hand.length).toBeGreaterThan(0);
    leave(g, g.turn);
    expect(g.phase).toBe('over');
  });

  it('tells nobody the cards of the others', () => {
    const g = table([[1, 2], [17, 18]], 3), v = JSON.stringify(viewOf(g, 0));
    expect(JSON.parse(v)).not.toHaveProperty('seats');
    expect(v).not.toContain('17');
  });
});

const count = (p: Position, depth: number): number => (depth === 1 ? moves(p).length : moves(p).reduce((n, m) => n + count(play(p, m), depth - 1), 0));

describe('chess', () => {
  // Numbers of possible games known to every chess program (chessprogramming.org, "Perft Results")
  it.each([
    ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0', 3, 8902],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0', 3, 97862],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0', 4, 43238],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0', 3, 9467],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1', 3, 62379],
  ])('knows every move: %s', (fen, depth, n) => {
    expect(count(fromFen(fen), depth)).toBe(n);
  });

  it('knows when it is over', () => {
    expect(ending(fromFen('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1'), [])).toBe('mate');
    expect(ending(fromFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0'), [])).toBe('stalemate');
    expect(ending(fromFen('7k/8/6K1/8/8/8/5N2/8 b - - 0'), [])).toBe('material');
    expect(ending(fromFen('7k/8/6K1/8/8/8/5R2/8 b - - 100'), [])).toBe('fifty');
    const p = start(), k = keyOf(p);
    expect(ending(p, [k, k])).toBeNull();
    expect(ending(p, [k, k, k])).toBe('repetition');
  });

  it('finds a mate in one and takes a queen that is given away', () => {
    const mate = choose(fromFen('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0'), 2, dice(4))!;
    expect(mate).toMatchObject({ from: 56, to: 0 });
    expect(choose(fromFen('4k3/8/8/3q4/4P3/8/8/4K3 w - - 0'), 2, dice(4))).toMatchObject({ from: 36, to: 27 });
  });

  it('plays better the higher the level', () => {
    let score = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const random = dice(seed * 991), strong = seed % 2 ? 1 : -1;
      let p = start(), n = 0;
      // The clock stands still: only the depth counts, and the test does not depend on the machine
      while (n++ < 60 && !ending(p, [])) p = play(p, choose(p, p.turn === strong ? 1 : 0, random, () => 0)!);
      score += [...p.board].reduce((s, q) => s + Math.sign(q) * [0, 1, 3, 3, 5, 9, 0][Math.abs(q)], 0) * strong;
    }
    expect(score).toBeGreaterThan(0);
  });
});
