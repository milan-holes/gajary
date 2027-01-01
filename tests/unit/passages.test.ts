import { readdirSync, readFileSync } from 'node:fs';
import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { GajaryMapData } from '../../src/types';
import { pointInPolygon } from '../../src/world/Footprint';
import { groundTiles } from '../../src/world/GroundTiles';
import { Kit } from '../../src/world/Kit';
import { Land } from '../../src/world/Land';
import { buildOverhead } from '../../src/world/Overhead';

const maps = readdirSync('public/data').filter((f) => /-map\.json$/.test(f) && !f.startsWith('gajary')).map((f) => JSON.parse(readFileSync(`public/data/${f}`, 'utf8')) as GajaryMapData & { meta: { place: string } });

describe('streets that go through houses', () => {
  it('no street with a name runs into a wall', () => {
    const stuck: string[] = [];
    for (const m of maps) {
      const near = new Map<string, GajaryMapData['buildings']>(), of = (x: number, z: number) => `${Math.floor(x / 60)},${Math.floor(z / 60)}`;
      for (const b of m.buildings) {
        const xs = b.pts.map((p) => p[0]), zs = b.pts.map((p) => p[1]), cells = new Set<string>();
        for (let x = Math.min(...xs); x < Math.max(...xs) + 60; x += 60) for (let z = Math.min(...zs); z < Math.max(...zs) + 60; z += 60) cells.add(of(Math.min(x, Math.max(...xs)), Math.min(z, Math.max(...zs))));
        for (const c of cells) near.set(c, [...(near.get(c) ?? []), b]);
      }
      for (const r of m.roads) {
        if (!r.drivable || !r.name || r.bridge || r.type === 'track') continue;
        let deep = 0;
        for (let i = 0; i + 1 < r.pts.length; i++) {
          const [[x1, z1], [x2, z2]] = [r.pts[i], r.pts[i + 1]], n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 2);
          for (let k = 0; k < n; k++) {
            const x = x1 + ((x2 - x1) * k) / n, z = z1 + ((z2 - z1) * k) / n;
            if (near.get(of(x, z))?.some((b) => pointInPolygon(x, z, b.pts))) deep++;
          }
        }
        if (deep > 1) stuck.push(`${m.meta.place} ${r.name} ${deep * 2} m`);
      }
    }
    expect(stuck).toEqual([]);
  }, 60_000);

  it('a van fits under what stands over a street, and a canopy is not in the way', () => {
    const all = maps.flatMap((m) => m.overhead ?? []);
    expect(all.length).toBeGreaterThan(300);
    for (const o of all) {
      expect(o.from, JSON.stringify(o.pts[0])).toBeGreaterThanOrEqual(2.7);
      expect(o.h).toBeGreaterThan(o.from);
    }
  });

  it('a house over a street leaves the way free; where nothing holds it up it gets pillars', () => {
    const kit = new Kit(), walls: number[][] = [];
    buildOverhead([{ pts: [[0, 0], [6, 0], [6, 10], [0, 10]], from: 4.2, h: 15, wall: '#cccccc', roofColor: '#888888' }], kit, (x) => x < 0, (x1, z1, x2, z2, thick, top) => {
      walls.push([x1, z1]);
      return { x1, z1, x2, z2, thick, top } as never;
    });
    // The house on the left carries one side, two pillars the other
    expect(walls).toHaveLength(2);
    const ys = new Set<number>();
    kit.build(0).traverse((o) => {
      const p = (o as THREE.Mesh).geometry?.attributes.position;
      if (p) for (let i = 0; i < p.count; i++) if (Math.abs(Math.abs(p.getX(i) - 6) - 0.2) > 0.01) ys.add(Math.round(p.getY(i) * 10) / 10);
    });
    expect(Math.min(...ys)).toBeCloseTo(4.2, 1);
  });
});

describe('ground in pieces', () => {
  it('covers the same triangles once, and each piece knows how high the land lifts it', () => {
    const m = maps.find((q) => q.terrain)!, land = new Land(m.terrain!), { minX, minZ } = m.meta.bounds, sheet = land.sheet(minX, minX + 1500, minZ, minZ + 1500), tiles = groundTiles(sheet, 'y', land.top);
    expect(tiles.length).toBeGreaterThan(8);
    expect(tiles.reduce((s, t) => s + t.index!.count, 0)).toBe(sheet.index!.count);
    for (const t of tiles) expect(t.boundingBox!.max.y).toBeCloseTo(land.top);
  });
});
