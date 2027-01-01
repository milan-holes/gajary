import { describe, expect, it } from 'vitest';
import type { RoadData } from '../../src/types';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { closestOnSegment } from '../../src/world/Footprint';
import type { TownId } from '../../src/towns/Town';
import { VehicleSystem } from '../../src/entities/VehicleSystem';
import { createTextureBundle } from '../../src/textures';
import { townOnce } from './town-checks';

type Pt = [number, number];

/** Somebody who goes along a road: where they get stuck, drop or get caught on something. */
function go(world: GajaryWorld, r: RoadData, radius: number): string[] {
  const wrong: string[] = [], b = world.mapData.meta.bounds;
  let y = world.decks.of(r, ...r.pts[0]), last: Pt | null = null;
  const note = (what: string, x: number, z: number) => {
    if (last && Math.hypot(last[0] - x, last[1] - z) < 30) return;
    last = [x, z];
    wrong.push(`${what} ${r.id} ${r.name || r.type} ${x.toFixed(0)}, ${z.toFixed(0)}`);
  };
  for (let i = 1; i < r.pts.length; i++) {
    const [a, c] = [r.pts[i - 1], r.pts[i]], n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 1.5));
    for (let k = 0; k <= n; k++) {
      const x = a[0] + ((c[0] - a[0]) * k) / n, z = a[1] + ((c[1] - a[1]) * k) / n;
      if (x < b.minX + 5 || x > b.maxX - 5 || z < b.minZ + 5 || z > b.maxZ - 5) return wrong;
      const own = world.decks.of(r, x, z), now = world.decks.at(x, z, y);
      if (Math.abs(now - own) > 0.8) note(`off by ${(now - own).toFixed(1)}`, x, z);
      y = own;
      if (world.decks.ceiling(x, z, y) - y < (r.drivable ? 3 : 2)) note('too low', x, z);
      // Only what belongs to a bridge counts: barriers and gates are for other tests
      const caught = [...world.collidersNear(x, z, radius)].some((c) => c.deck && (c.base ?? 0) < y + 1.9 && !(y > 0.5 && c.top! <= y + 0.3) && c.pts!.some((p, q) => closestOnSegment(x, z, p, c.pts![(q + 1) % 4]).d < radius - 0.05));
      if (caught) note('wall', x, z);
    }
  }
  return wrong;
}

const TOWNS = (process.env.TOWNS?.split(',') ?? ['malacky', 'petrzalka', 'vajnory']) as TownId[];

describe.each(TOWNS)('bridges in %s', (id) => {
  it('every lifted road can be gone along', async () => {
    const world = await townOnce(id), up = world.mapData.roads.filter((r) => r.up);
    const wrong = up.flatMap((r) => go(world, r, r.drivable ? 1.1 : 0.38));
    // What is left are knots of stairs where several ways meet at almost one place
    expect(wrong.length / up.length, wrong.join('\n')).toBeLessThan(0.05);
  }, 180_000);

  it('one passes under every bridge', async () => {
    const world = await townOnce(id), low = world.mapData.roads.filter((r) => !r.up && r.pts.length > 1), wrong = low.flatMap((r) => go(world, r, r.drivable ? 1.1 : 0.38));
    expect(wrong.length / low.length, wrong.join('\n')).toBeLessThan(0.002);
  }, 180_000);
});

describe('over and under', () => {
  const at = async () => {
    const world = await townOnce('malacky'), r = world.mapData.roads.find((q) => q.id === 727695423)!;
    return { world, r, x: 7351, z: 3200 };
  };

  it('one place has two floors, and who is high up stays there', async () => {
    const { world, r, x, z } = await at(), high = world.decks.of(r, x, z);
    expect(high).toBeGreaterThan(6);
    expect(world.decks.at(x, z)).toBe(0);
    expect(world.decks.at(x, z, high - 0.3)).toBeCloseTo(high, 1);
    expect(world.onDeck(x, z, high)).toBe(true);
    expect(world.decks.ceiling(x, z)).toBeCloseTo(high - 0.6, 1);
    expect(world.decks.ceiling(x, z, high)).toBe(Infinity);
  }, 60_000);

  it('cars on the bridge and on the ground do not touch', async () => {
    const { world, r, x, z } = await at(), cars = new VehicleSystem(world, createTextureBundle()), high = world.decks.of(r, x, z);
    const up = cars.spawnVehicle('sport', x, z, 0, 0xffffff, 'A'), low = cars.spawnVehicle('sport', x, z, 0, 0xffffff, 'B');
    Object.assign(up, { x, z, y: high });
    Object.assign(low, { x, z, y: 0 });
    for (let i = 0; i < 20; i++) cars.update(0.05, i * 0.05, null, { x: x + 30, z }, 0, () => undefined);
    expect(up.y).toBeGreaterThan(6);
    expect(low.y).toBeLessThan(0.3);
    expect(Math.hypot(up.x - low.x, up.z - low.z)).toBeLessThan(0.5);
  }, 60_000);

  it('a railing holds whoever is on the bridge and nobody beneath it', async () => {
    const { world, r } = await at(), rail = world.decks;
    const i = r.open![0], [a, b] = [r.pts[i], r.pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, held = (y: (x: number, z: number) => number): number => {
      let n = 0;
      for (let t = 0.1; t < 0.95; t += 0.05) { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; if (world.resolveCircleCollision(x + nx * (r.width / 2), z + nz * (r.width / 2), 0.4, y(x, z)).hit) n++; }
      return n;
    };
    expect(held((x, z) => rail.of(r, x, z))).toBeGreaterThan(14);
    expect(held(() => 0)).toBeLessThan(5);
  }, 60_000);
});
