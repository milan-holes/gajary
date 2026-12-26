import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { PITCH } from '../../src/world/Stadium';
import { Football, fromPitch } from '../../src/gameplay/Football';
import { FootballMatch, GUEST_KIT, HOME_KIT } from '../../src/gameplay/FootballMatch';
import { FORMATION, MATCH_SECONDS, bestPass, restart, reward, station } from '../../src/gameplay/MatchRules';

/** The pitch alone: nothing to bump into. */
const field = { resolveCircleCollision: (x: number, z: number) => ({ x, z, hit: false, nx: 0, nz: 0 }) } as unknown as GajaryWorld;

describe('kits', () => {
  const is = (c: number | undefined) => { const [r, g, b] = [c! >> 16, (c! >> 8) & 255, c! & 255]; return b > 2 * r && b > g ? 'blue' : r > 2 * g && r > 2 * b ? 'red' : 'other'; };
  it('ours is blue and red, and the guests cannot be mistaken for it', () => {
    expect([HOME_KIT.top, HOME_KIT.bottoms, HOME_KIT.socks, HOME_KIT.trim].map(is)).toEqual(['blue', 'blue', 'blue', 'red']);
    expect([GUEST_KIT.top, GUEST_KIT.bottoms].map(is)).toEqual(['other', 'other']);
  });
});

function playMatch() {
  const ball = new Football(field);
  let end: number[] | null = null;
  const match = new FootballMatch(ball, { kick: () => undefined, whistle: () => undefined, note: () => undefined, end: (...r) => (end = r) });
  match.start();
  const at = fromPitch(-10, 22), idle = { ...at, vx: 0, vz: 0, r: 0.38, y: 0 };
  let seconds = 0;
  while (!end && seconds < 600) {
    seconds += 1 / 30;
    ball.update(1 / 30, idle, () => undefined, (_, e) => match.goal(e));
    match.update(1 / 30, idle);
  }
  return { end: end as number[] | null, seconds };
}

/** The same dice in every run. */
function seeded(seed: number): () => number {
  return () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

afterEach(() => void vi.restoreAllMocks());

describe('football match', () => {
  it('ends, and goals are scored by both sides', () => {
    vi.spyOn(Math, 'random').mockImplementation(seeded(7));
    const played = Array.from({ length: 8 }, playMatch);
    const home = played.reduce((n, p) => n + (p.end?.[0] ?? 0), 0), guests = played.reduce((n, p) => n + (p.end?.[1] ?? 0), 0);
    for (const p of played) {
      expect(p.end).not.toBeNull();
      expect(p.seconds).toBeGreaterThan(MATCH_SECONDS - 1);
    }
    expect(home).toBeGreaterThan(0);
    expect(guests).toBeGreaterThan(0);
    // A village match, not basketball
    expect((home + guests) / played.length).toBeLessThan(9);
  }, 30_000);

  it('gives the ball back to the right side', () => {
    const { halfLength: L, halfWidth: W } = PITCH;
    expect(restart({ along: 10, across: 5 }, 0)).toBeNull();
    expect(restart({ along: 10, across: W + 1 }, 0)).toMatchObject({ kind: 'throw', side: 1 });
    // The home team attacks +along, so the guests defend that end
    expect(restart({ along: L + 1, across: 12 }, 1)).toMatchObject({ kind: 'corner', side: 0 });
    expect(restart({ along: L + 1, across: 12 }, 0)).toMatchObject({ kind: 'goalkick', side: 1 });
    expect(restart({ along: -L - 1, across: 12 }, 0)).toMatchObject({ kind: 'corner', side: 1 });
  });

  it('keeps everybody on the pitch and the keeper in goal', () => {
    for (const side of [0, 1] as const) for (const along of [-50, 0, 50]) for (const across of [-30, 0, 30]) FORMATION.forEach((_, i) => {
      const s = station(i, side, { along, across });
      expect(Math.abs(s.along)).toBeLessThan(PITCH.halfLength);
      expect(Math.abs(s.across)).toBeLessThan(PITCH.halfWidth);
      if (i === 0) expect(Math.abs(s.across)).toBeLessThanOrEqual(3);
    });
  });

  it('passes where the player looks, round the opponents', () => {
    const mates = [{ along: 15, across: 0 }, { along: 0, across: 15 }, { along: -15, across: 0 }];
    expect(bestPass({ along: 0, across: 0 }, { along: 1, across: 0 }, mates, [], 0)).toBe(0);
    expect(bestPass({ along: 0, across: 0 }, { along: 0, across: 1 }, mates, [], 0)).toBe(1);
    expect(bestPass({ along: 0, across: 0 }, null, mates.slice(0, 2), [{ along: 8, across: 0 }], 0)).toBe(1);
  });

  it('pays for a win', () => expect([reward(2, 1), reward(1, 1), reward(0, 1)]).toEqual([300, 100, 0]));
});

describe('the ground on a day without a match of the player', () => {
  it('two full teams play, and at night nobody does', () => {
    const ball = new Football(field), scored: number[] = [];
    const match = new FootballMatch(ball, { kick: () => undefined, whistle: () => undefined, note: () => undefined, end: () => undefined });
    const visible = () => match.group.children.filter((c) => c.visible && c.type === 'Group').length;
    match.watch(true);
    expect(match.friendly).toBe(true);
    expect(match.running).toBe(false);
    const players = visible();
    expect(players).toBe(FORMATION.length * 2);
    const from = { ...ball };
    // Somebody watching from the stand
    for (let t = 0; t < 40; t += 1 / 30) {
      ball.update(1 / 30, { x: PITCH.x + 60, z: PITCH.z + 60, vx: 0, vz: 0, r: 0.38, y: 0 }, () => undefined, (_, e) => scored.push(e));
      match.update(1 / 30, { x: PITCH.x + 60, z: PITCH.z + 60 });
    }
    expect(ball).not.toEqual(from);
    match.watch(false);
    expect(visible()).toBe(players - FORMATION.length * 2);
  });
});
