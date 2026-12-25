import { beforeAll, describe, expect, it } from 'vitest';
import { CLIMB_TOP, climbAt, wallAhead, type Ground } from '../../src/entities/Climbing';
import type { ColliderBox } from '../../src/types';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { village } from './map';

/** A wall across the way, two metres ahead of somebody at the origin who looks along +Z. */
const box = (top: number | undefined, z0 = 0.6, z1 = 0.8, wet?: 'rail'): ColliderBox => ({ minX: -5, maxX: 5, minZ: z0, maxZ: z1, cx: 0, cz: (z0 + z1) / 2, kind: 'fence', top, wet });
const ground = (walls: ColliderBox[], more: Partial<Ground> = {}): Ground => ({
  collidersNear: () => walls,
  resolveCircleCollision: (_x, z, r) => ({ hit: walls.some((w) => z > w.minZ - r && z < w.maxZ + r) }),
  roomAt: () => null,
  floorHeight: () => 0,
  lakes: { depth: () => 0 },
  ...more,
});

describe('a wall ahead', () => {
  it('is climbed when it is not too high, and one lands free behind it', () => {
    for (const top of [0.5, 1.25, 2, 2.6]) {
      const c = wallAhead(ground([box(top)]), 0, 0, 0)!;
      expect(c.top).toBe(top);
      expect(c.land[1]).toBeGreaterThan(0.8 + 0.4);
      expect(c.land[1]).toBeLessThan(2);
    }
  });

  it('is left alone when it is a house, too high, a rail at the water, too far or behind', () => {
    for (const w of [box(undefined), box(CLIMB_TOP + 0.1), box(1.1, 0.6, 0.8, 'rail'), box(2, 1.4, 1.6), box(2, -0.8, -0.6)]) expect(wallAhead(ground([w]), 0, 0, 0)).toBeNull();
  });

  it('does not lead into a house, a room or the water', () => {
    expect(wallAhead(ground([box(2), box(undefined, 1.1, 9)]), 0, 0, 0)).toBeNull();
    expect(wallAhead(ground([box(2)], { roomAt: (_x, z) => (z > 1 ? {} : null) }), 0, 0, 0)).toBeNull();
    expect(wallAhead(ground([box(2)], { lakes: { depth: (_x, z) => (z > 1 ? 1 : 0) } }), 0, 0, 0)).toBeNull();
  });

  it('is never cut through on the way over', () => {
    for (const top of [1, 1.9, 2.9]) {
      const c = wallAhead(ground([box(top)]), 0, 0, 0)!, start = { x: 0, y: 0, z: 0 };
      let last = start;
      for (let k = 0; k <= 1.0001; k += 0.01) {
        const p = climbAt(c, start, Math.min(1, k));
        if (p.z > 0.6 && p.z < 0.8) expect(p.y, `top ${top} at ${k}`).toBeGreaterThan(top - 0.55);
        expect(Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z)).toBeLessThan(0.3);
        last = p;
      }
      expect(last.x).toBeCloseTo(c.land[0]);
      expect(last.y).toBeCloseTo(0);
      expect(last.z).toBeCloseTo(c.land[1]);
    }
  });
});

describe('in the village', () => {
  let world: GajaryWorld;
  beforeAll(async () => void ({ world } = await village()), 90_000);

  it('most garden fences can be climbed from one side or the other, and there is a way back', () => {
    let tried = 0, over = 0, back = 0;
    for (const f of world.mapData.plotFences ?? []) {
      const [a, b] = f.pts, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 3) continue;
      const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
      const x = (a[0] + b[0]) / 2 + nx * 0.7, z = (a[1] + b[1]) / 2 + nz * 0.7;
      if (world.resolveCircleCollision(x, z, 0.4).hit) continue;
      tried++;
      const yaw = Math.atan2(-nx, -nz), c = wallAhead(world, x, z, yaw);
      if (!c) continue;
      over++;
      expect(world.resolveCircleCollision(c.land[0], c.land[1], 0.4).hit).toBe(false);
      // Close to the wall again and facing it
      for (let s = 0; s < 0.9; s += 0.15) if (wallAhead(world, c.land[0] + nx * s, c.land[1] + nz * s, yaw + Math.PI)) { back++; break; }
    }
    expect(tried).toBeGreaterThan(2000);
    expect(over / tried).toBeGreaterThan(0.8);
    expect(back / over).toBeGreaterThan(0.95);
  });

  it('a jump clears a low fence but not a wall of two metres', () => {
    const wall = world.colliders.find((c) => c.top === 2 && !c.wet)!;
    expect(world.resolveCircleCollision(wall.cx, wall.cz, 0.3, 1.2).hit).toBe(true);
    const low = world.colliders.find((c) => c.top === 1.25 && !c.wet && ![...world.collidersNear(c.cx, c.cz, 0.35)].some((o) => o !== c))!;
    expect(world.resolveCircleCollision(low.cx, low.cz, 0.3, 0.2).hit).toBe(true);
    expect(world.resolveCircleCollision(low.cx, low.cz, 0.3, 1).hit).toBe(false);
  });
});
