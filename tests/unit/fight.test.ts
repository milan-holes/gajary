import { describe, expect, it } from 'vitest';
import { FIST, anger, lands, pursue, takeHit, target, type Fighter } from '../../src/gameplay/Fight';

const someone = (x: number, z: number, patch: Partial<Fighter> = {}): Fighter => ({ x, z, yaw: 0, hp: 100, mood: 'calm', temper: 0, cooldown: 0, knockedDown: 0, stagger: 0, ...patch });

describe('fight', () => {
  const me = { x: 0, z: 0, yaw: 0 };

  it('hits who stands in front and near', () => {
    expect(lands(me, { x: 0, z: 1.2 })).toBe(true);
    expect(lands(me, { x: 0, z: FIST.reach + 0.1 })).toBe(false);
    expect(lands(me, { x: 0, z: -1.2 })).toBe(false);
  });

  it('picks the nearest one still standing', () => {
    const lying = someone(0, 0.6, { knockedDown: 3 }), near = someone(0.2, 1), far = someone(0, 1.5);
    expect(target(me, [far, lying, near])).toBe(near);
    expect(target(me, [lying])).toBeNull();
  });

  it('knocks down after three punches and sobers up', () => {
    const f = someone(0, 1);
    anger(f, 20);
    expect([1, 2, 3].map(() => takeHit(f, FIST.damage))).toEqual(['hit', 'hit', 'down']);
    expect(f).toMatchObject({ mood: 'calm', temper: 0, hp: 100 });
    expect(f.knockedDown).toBeGreaterThan(0);
  });

  it('an angry one comes, strikes, and gives up in the end', () => {
    const f = someone(0, 6);
    anger(f, 10);
    let struck = 0, gaveUp = false;
    for (let t = 0; t < 12 && !gaveUp; t += 1 / 30) {
      const step = pursue(f, me, 1 / 30, 3);
      f.x += Math.sin(f.yaw) * step.speed / 30;
      f.z += Math.cos(f.yaw) * step.speed / 30;
      if (step.strike) struck++;
      gaveUp = step.gaveUp;
    }
    expect(struck).toBeGreaterThan(2);
    expect(gaveUp).toBe(true);
    expect(f.mood).toBe('calm');
  });

  it('nobody follows for ever', () => {
    const f = someone(0, 60);
    anger(f, 100);
    expect(pursue(f, me, 0.1, 3).gaveUp).toBe(true);
  });
});
