import { beforeAll, describe, expect, it } from 'vitest';
import { GAJARY_MISSIONS } from '../../src/gameplay/MissionSystem';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { SETBACK, planRoadBlocks } from '../../src/world/RoadBlocks';
import { insideWorld } from '../../src/world/Bounds';
import { joinMorava } from '../../src/world/Morava';
import { map, reachable, village, morava } from './map';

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
  // The road to the river is open since one can go there
  const whole = joinMorava(map, morava), blocks = planRoadBlocks(whole), { bounds: b, river } = whole.meta;

  it('stand on every road that leaves the map', () => {
    const inside = ([x, z]: [number, number]) => insideWorld(whole.meta, x, z);
    let crossings = 0;
    for (const r of whole.roads.filter((q) => q.drivable)) for (let i = 1; i < r.pts.length; i++) {
      if (inside(r.pts[i - 1]) === inside(r.pts[i])) continue;
      crossings++;
      const out = inside(r.pts[i]) ? r.pts[i] : r.pts[i - 1];
      expect(Math.min(...blocks.map((q) => Math.hypot(q.x - out[0], q.z - out[1]))), `${r.name || r.id}`).toBeLessThan(400);
    }
    expect(crossings).toBeGreaterThan(10);
    expect(blocks.filter((q) => q.size === 2).length).toBeGreaterThanOrEqual(2);
  });

  it('close the road from side to side, inside the map', () => {
    for (const q of blocks) {
      expect(Math.min(...[b, river!].map((e) => Math.min(...[q.x - e.minX, e.maxX - q.x, q.z - e.minZ, e.maxZ - q.z].map(Math.abs))))).toBeLessThan(SETBACK + 1);
      for (let u = -q.width / 2; u <= q.width / 2; u += 0.5) {
        expect(world.resolveCircleCollision(q.x + Math.cos(q.yaw) * u, q.z - Math.sin(q.yaw) * u, 0.6).hit, `${q.x.toFixed(0)}, ${q.z.toFixed(0)}`).toBe(true);
      }
    }
  });
});
