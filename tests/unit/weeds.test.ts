import { beforeAll, describe, expect, it } from 'vitest';
import { GROWS, HEAD, STUBBLE, TALL, cuts, height, readMown, writeMown } from '../../src/gameplay/jobs/WeedRules';
import { overgrown, type Patch } from '../../src/gameplay/jobs/Weeds';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { village } from './map';

let world: GajaryWorld, patches: Patch[];
beforeAll(async () => {
  ({ world } = await village());
  patches = overgrown(world);
}, 90_000);

describe('weeds', () => {
  it('grow back within a few days, and never shrink', () => {
    expect(height(9, undefined)).toBe(1);
    expect(height(9, 9)).toBe(STUBBLE);
    expect(height(10, 9)).toBeLessThan(TALL);
    expect(height(9 + GROWS, 9)).toBe(1);
    expect(height(3, 9)).toBe(1);
  });

  it('are remembered by place and day, and nonsense is not', () => {
    const mown = new Map([[0, 12], [15, 3]]);
    expect(readMown(writeMown(mown), 16)).toEqual(mown);
    expect(readMown('16.2,-1.4,x.3,2,,.5,3.', 16).size).toBe(0);
  });

  it('fall where the line swings, not behind the back', () => {
    const me = { x: 0, z: 0 };
    expect(cuts(me, 0, 0, { x: 0, z: 1.5 })).toBe(true);
    expect(cuts(me, 0, 0, { x: 0, z: -1.5 })).toBe(false);
    expect(cuts(me, 0, 0, { x: 0, z: HEAD.far + 0.1 })).toBe(false);
    // To the side only while the head is there
    const side = { x: Math.sin(HEAD.sweep) * 1.5, z: Math.cos(HEAD.sweep) * 1.5 };
    expect([1, 0, -1].map((swing) => cuts(me, 0, swing, side))).toEqual([true, false, false]);
  });

  it('stand on free verges all over the village, off the asphalt, out of walls and water', () => {
    expect(patches.length).toBeGreaterThanOrEqual(10);
    expect(new Set(patches.map((p) => p.street)).size).toBeGreaterThanOrEqual(8);
    for (const p of patches) {
      expect(p.clumps.length).toBeGreaterThan(30);
      for (const c of p.clumps) {
        expect(world.index.nearestRoad(c.x, c.z, 7, () => true, 0.3), `${p.street} ${c.x} ${c.z}`).toBeNull();
        expect(world.resolveCircleCollision(c.x, c.z, 0.4).hit).toBe(false);
        expect(world.lakes.under(c.x, c.z)).toBeNull();
        expect(world.gates.list.some(({ a, b }) => Math.hypot((a[0] + b[0]) / 2 - c.x, (a[1] + b[1]) / 2 - c.z) < 2.5), `gate at ${c.x} ${c.z}`).toBe(false);
      }
    }
  });
});
