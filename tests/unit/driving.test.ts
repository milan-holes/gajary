import { beforeAll, describe, expect, it } from 'vitest';
import { GAJARY_MISSIONS } from '../../src/gameplay/MissionSystem';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { SETBACK, planRoadBlocks } from '../../src/world/RoadBlocks';
import { TOWNS } from '../../src/towns';
import { insideWorld, partsOf } from '../../src/world/Bounds';
import { reachable, village, whole as everything } from './map';

let world: GajaryWorld, byCar: (x: number, z: number) => boolean;
beforeAll(async () => {
  ({ world } = await village());
  byCar = reachable(world, 1.15);
}, 90_000);

describe('by car from the church', () => {
  it('one gets to every named street', () => {
    for (const name of new Set(world.mapData.roads.map((r) => r.name).filter(Boolean))) {
      const pts = world.mapData.roads.filter((r) => r.name === name && r.drivable).flatMap((r) => r.pts);
      const b = world.mapData.meta.bounds;
      const inside = pts.filter(([x, z]) => x > b.minX + 30 && x < b.maxX - 30 && z > b.minZ + 30 && z < b.maxZ - 30);
      const ok = inside.filter(([x, z]) => byCar(x, z)).length;
      expect(ok / inside.length, name).toBeGreaterThan(0.97);
    }
  });

  it('one gets close to every mission step', () => {
    for (const m of GAJARY_MISSIONS) for (const s of m.steps) {
      let ok = false;
      for (let a = 0; a < 6.3 && !ok; a += 0.3) for (let r = 0; r < s.radius && !ok; r += 1) ok = byCar(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r);
      expect(ok, `${m.id}: ${s.label}`).toBe(true);
    }
  });
});

describe('police roadblocks', () => {
  // The roads to the river and to the shooting range are open since one can go there
  const whole = everything(), blocks = planRoadBlocks(whole, TOWNS.gajary.links), parts = partsOf(whole.meta);

  it('stand on every road that leaves the map', () => {
    const inside = ([x, z]: [number, number]) => insideWorld(whole.meta, x, z);
    let crossings = 0;
    for (const r of whole.roads.filter((q) => q.drivable)) for (let i = 1; i < r.pts.length; i++) {
      if (inside(r.pts[i - 1]) === inside(r.pts[i])) continue;
      crossings++;
      // On this very stretch of road, at the edge
      const [[ax, az], [bx, bz]] = [r.pts[i - 1], r.pts[i]], long = (bx - ax) ** 2 + (bz - az) ** 2;
      const away = (q: { x: number; z: number }) => { const t = Math.max(0, Math.min(1, ((q.x - ax) * (bx - ax) + (q.z - az) * (bz - az)) / long)); return Math.hypot(ax + (bx - ax) * t - q.x, az + (bz - az) * t - q.z); };
      expect(Math.min(...blocks.map(away)), `${r.name || r.id}`).toBeLessThan(21);
    }
    expect(crossings).toBeGreaterThan(10);
    expect(blocks.filter((q) => q.link).map((q) => q.link!.to)).toEqual(['kostoliste']);
    expect(blocks.filter((q) => q.size === 2).length).toBeGreaterThanOrEqual(2);
  });

  it('close the road from side to side, inside the map', () => {
    for (const q of blocks) {
      expect(Math.min(...parts.map((e) => Math.min(...[q.x - e.minX, e.maxX - q.x, q.z - e.minZ, e.maxZ - q.z].map(Math.abs))))).toBeLessThan(SETBACK + 1);
      for (let u = -q.width / 2; u <= q.width / 2; u += 0.5) {
        // Only the road to Kostolište is open
        expect(world.resolveCircleCollision(q.x + Math.cos(q.yaw) * u, q.z - Math.sin(q.yaw) * u, 0.6).hit, `${q.x.toFixed(0)}, ${q.z.toFixed(0)}`).toBe(!q.link);
      }
    }
  });
});
