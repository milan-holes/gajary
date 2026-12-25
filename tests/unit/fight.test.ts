import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Arms, BLOCKED, MOVES, anger, lands, pursue, stepIn, takeHit, target, type Fighter, type Move } from '../../src/gameplay/Fight';
import { HEROES } from '../../src/entities/Characters';
import { Humanoid } from '../../src/entities/Humanoid';

const someone = (x: number, z: number, patch: Partial<Fighter> = {}): Fighter => ({ x, z, yaw: 0, hp: 100, mood: 'calm', temper: 0, cooldown: 0, knockedDown: 0, stagger: 0, guard: 0, move: null, wind: 0, retreat: 0, side: 1, ...patch });

describe('fight', () => {
  const me = { x: 0, z: 0, yaw: 0 };

  it('hits who stands in front and near; a foot reaches further than a fist', () => {
    expect(lands(me, { x: 0, z: 1.2 })).toBe(true);
    expect(lands(me, { x: 0, z: 1.9 })).toBe(false);
    expect(lands(me, { x: 0, z: 1.9 }, MOVES.kick.reach)).toBe(true);
    expect(lands(me, { x: 0, z: -1.2 })).toBe(false);
  });

  it('picks the nearest one still standing', () => {
    const lying = someone(0, 0.6, { knockedDown: 3 }), near = someone(0.2, 1), far = someone(0, 1.5);
    expect(target(me, [far, lying, near])).toBe(near);
    expect(target(me, [lying])).toBeNull();
  });

  it('punches follow each other as a combination that puts a person down', () => {
    const arms = new Arms(), f = someone(0, 1), moves: Move[] = [], results: string[] = [];
    anger(f, 20);
    for (let t = 0; t < 2.5 && results.at(-1) !== 'down'; t += 1 / 60) {
      if (!arms.busy) { arms.strike('punch'); moves.push(arms.move!); }
      if (arms.update(1 / 60)) results.push(takeHit(f, arms.damage, arms.move!));
    }
    expect(moves).toEqual(['jab', 'cross', 'hook', 'uppercut']);
    expect(results).toEqual(['hit', 'hit', 'hit', 'down']);
    expect(f).toMatchObject({ mood: 'calm', temper: 0, hp: 100 });
    expect(f.knockedDown).toBeGreaterThan(0);
  });

  it('a pause starts the combination again', () => {
    const arms = new Arms();
    const punch = () => { arms.strike('punch'); const m = arms.move; while (arms.busy) arms.update(1 / 60); return m; };
    expect([punch(), punch()]).toEqual(['jab', 'cross']);
    for (let i = 0; i < 90; i++) arms.update(1 / 60);
    expect(punch()).toBe('jab');
  });

  it('a blow lands only after a moment, and a press during it is remembered', () => {
    const arms = new Arms();
    expect(arms.strike('kick')).toBe(true);
    expect(arms.update(0.1)).toBe(false);
    expect(arms.update(0.25)).toBe(true);
    expect(arms.strike('punch')).toBe(false);
    arms.update(0.4);
    expect(arms.move).toBe('jab');
  });

  it('hammering away takes the breath, a rest gives it back', () => {
    const arms = new Arms();
    for (let t = 0; t < 8; t += 1 / 30) { if (!arms.busy) arms.strike('kick'); arms.update(1 / 30); }
    expect(arms.breath).toBeLessThan(15);
    arms.strike('kick');
    expect(arms.damage).toBe(MOVES.kick.damage / 2);
    for (let t = 0; t < 7; t += 1 / 30) arms.update(1 / 30);
    expect(arms.breath).toBe(100);
  });

  it('raised arms stop fists, not feet', () => {
    const f = someone(0, 1, { guard: 1 });
    expect(takeHit(f, 20, 'cross')).toBe('blocked');
    expect(f.hp).toBeCloseTo(100 - 20 * BLOCKED);
    expect(takeHit(f, 20, 'kick')).toBe('hit');
    expect(f.guard).toBe(0);
  });

  it('an angry one comes, strikes, and gives up in the end', () => {
    const f = someone(0, 6);
    anger(f, 14);
    let struck = 0, gaveUp = false, seen = 0;
    for (let t = 0; t < 16 && !gaveUp; t += 1 / 30) {
      const step = pursue(f, me, 1 / 30, 3);
      f.x += (Math.sin(f.yaw) * step.speed + Math.cos(f.yaw) * step.aside) / 30;
      f.z += (Math.cos(f.yaw) * step.speed - Math.sin(f.yaw) * step.aside) / 30;
      if (f.move) seen++;
      if (step.strike) struck++;
      gaveUp = step.gaveUp;
    }
    expect(struck).toBeGreaterThan(2);
    // Every blow could be seen for a quarter of a second or more
    expect(seen / 30 / struck).toBeGreaterThan(0.25);
    expect(gaveUp).toBe(true);
    expect(f.mood).toBe('calm');
  });

  it('a step back in time makes the blow miss', () => {
    const f = someone(0, 1.2, { yaw: Math.PI });
    anger(f, 20);
    pursue(f, me, 0.01, 3, true, () => 0.1);
    expect(f.move).toBe('jab');
    expect(pursue(f, { x: 0, z: -2 }, 1, 3).strike).toBeNull();
  });

  it.each([['jab', 'foreL'], ['cross', 'foreR'], ['hook', 'foreL'], ['uppercut', 'foreR']] as const)('%s: the fist arrives at the face, not beside it', (move, arm) => {
    const body = new Humanoid(HEROES[0].look);
    body.blow(0.45, move);
    body.root.updateMatrixWorld(true);
    const fist = body.root.getObjectByName(arm)!.localToWorld(new THREE.Vector3(0, -0.29, 0));
    expect(Math.abs(fist.x)).toBeLessThan(0.1);
    expect(fist.y).toBeGreaterThan(1.42);
    expect(fist.y).toBeLessThan(1.62);
    // Not further away than where the other one stands when it lands
    expect(fist.z).toBeGreaterThan(MOVES[move].touch - 0.2);
    expect(fist.z).toBeLessThan(MOVES[move].touch + 0.12);
  });

  it('whoever strikes steps in until the fist touches', () => {
    for (const move of Object.keys(MOVES) as Move[]) {
      const spec = MOVES[move];
      expect(spec.touch).toBeLessThan(spec.reach);
      // From the edge of its reach, over the time the blow takes to arrive
      let d = Math.min(spec.reach, 1.6);
      for (let left = spec.lands; left > 0; left -= 1 / 60) d -= stepIn(move, d, left) / 60;
      expect(d, move).toBeLessThan(spec.touch + 0.12);
      expect(d, move).toBeGreaterThan(spec.touch - 0.12);
    }
  });

  it('those whose turn it is not keep their distance', () => {
    const f = someone(0, 2);
    anger(f, 20);
    for (let t = 0; t < 6; t += 1 / 30) {
      const step = pursue(f, me, 1 / 30, 3, false);
      expect(step.strike).toBeNull();
      expect(f.move).toBeNull();
    }
  });

  it('nobody follows for ever', () => {
    const f = someone(0, 60);
    anger(f, 100);
    expect(pursue(f, me, 0.1, 3).gaveUp).toBe(true);
  });
});
