import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { PITCH } from '../../src/world/Stadium';
import { Football, WINDUP, ahead, fromPitch, shotAfter } from '../../src/gameplay/Football';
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
  const at = fromPitch(-10, 22), idle = { ...at, vx: 0, vz: 0, r: 0.38, y: 0, yaw: 0, feet: true };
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
      ball.update(1 / 30, { x: PITCH.x + 60, z: PITCH.z + 60, vx: 0, vz: 0, r: 0.38, y: 0, yaw: 0, feet: true }, () => undefined, (_, e) => scored.push(e));
      match.update(1 / 30, { x: PITCH.x + 60, z: PITCH.z + 60 });
    }
    expect(ball).not.toEqual(from);
    match.watch(false);
    expect(visible()).toBe(players - FORMATION.length * 2);
  });
});

describe('the ball at the feet', () => {
  /** Runs along the legs, each `[yaw, speed, seconds]`; returns the farthest the ball got from the feet once it had been taken. */
  function run(ball: Football, legs: [number, number, number][]): { far: number; ahead: number; me: { x: number; z: number; yaw: number } } {
    const me = { x: PITCH.x, z: PITCH.z, yaw: legs[0][0] };
    let far = 0;
    for (const [yaw, speed, seconds] of legs) for (let t = 0; t < seconds; t += 1 / 60) {
      const vx = Math.sin(yaw) * speed, vz = Math.cos(yaw) * speed;
      Object.assign(me, { x: me.x + vx / 60, z: me.z + vz / 60, yaw });
      ball.update(1 / 60, { ...me, vx, vz, r: 0.38, y: 0, feet: true }, () => undefined, () => undefined);
      if (ball.held) far = Math.max(far, Math.hypot(ball.pos.x - me.x, ball.pos.z - me.z));
    }
    return { far, me, ahead: (ball.pos.x - me.x) * Math.sin(me.yaw) + (ball.pos.z - me.z) * Math.cos(me.yaw) };
  }

  it('stays there while walking, running and turning, and lies in front', () => {
    const ball = new Football(field);
    ball.place(PITCH.x + Math.sin(PITCH.yaw), PITCH.z + Math.cos(PITCH.yaw));
    const y = PITCH.yaw, r = run(ball, [[y, 5.6, 1.5], [y + 1.6, 5.6, 1], [y + Math.PI, 8.6, 1.5], [y + 5, 8.6, 1], [y, 0, 0.6]]);
    expect(ball.held).toBe(true);
    expect(r.far).toBeLessThan(1.7);
    expect(r.ahead).toBeGreaterThan(0.3);
    expect(r.ahead).toBeLessThan(0.8);
  });

  it('leaves them with a shot and is not taken again at once', () => {
    const ball = new Football(field);
    ball.place(PITCH.x, PITCH.z + 0.6);
    const { me } = run(ball, [[PITCH.yaw, 0, 0.3]]);
    expect(ball.held).toBe(true);
    const { power, lift } = shotAfter(WINDUP);
    ball.shoot(PITCH.yaw, power, lift);
    for (let i = 0; i < 40; i++) ball.update(1 / 60, { ...me, vx: 0, vz: 0, r: 0.38, y: 0, feet: true }, () => undefined, () => undefined);
    expect(ball.held).toBe(false);
    expect(Math.hypot(ball.pos.x - me.x, ball.pos.z - me.z)).toBeGreaterThan(12);
  });

  it('flies harder the longer the button is held, up to a limit, and rolls further ahead of a runner', () => {
    expect(shotAfter(0).power).toBeLessThan(shotAfter(WINDUP / 2).power);
    expect(shotAfter(WINDUP).power).toBeGreaterThan(24);
    expect(shotAfter(9)).toEqual(shotAfter(WINDUP));
    expect(ahead(8.6, 0)).toBeGreaterThan(ahead(5, 0));
  });

  it('is only pushed by a car', () => {
    const ball = new Football(field);
    ball.place(PITCH.x, PITCH.z);
    ball.update(1 / 60, { x: PITCH.x - 0.9, z: PITCH.z, vx: 6, vz: 0, r: 1.1, y: 0, yaw: 0, feet: false }, () => undefined, () => undefined);
    expect(ball.held).toBe(false);
    expect(ball.vel.x).toBeGreaterThan(3);
  });
});
