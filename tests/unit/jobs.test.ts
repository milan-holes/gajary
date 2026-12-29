import { beforeAll, describe, expect, it } from 'vitest';
import { Garbage } from '../../src/gameplay/jobs/Garbage';
import type { JobHost } from '../../src/gameplay/jobs/Job';
import { LIFT, chain, coolsIn, liftAt, tip } from '../../src/gameplay/jobs/JobRules';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { village } from './map';

let world: GajaryWorld;
beforeAll(async () => { ({ world } = await village()); }, 180_000);

describe('pizza', () => {
  it('earns more hot than cold, and more for a longer way', () => {
    expect(tip(1, 300)).toBeGreaterThan(tip(0.4, 300));
    expect(tip(0.4, 300)).toBeGreaterThan(tip(0, 300));
    expect(tip(1, 800)).toBeGreaterThan(tip(1, 100));
  });

  it('can be hot on arrival at the speed of a moped', () => {
    // 13 m/s, and streets are up to twice as long as the straight line
    for (const m of [150, 400, 850]) expect(1 - ((m * 1.6) / 11) / coolsIn(m)).toBeGreaterThan(0.25);
  });
});

describe('bins', () => {
  it('stand in front of most houses, beside the street and in nobody’s way', () => {
    const { bins } = new Garbage({ world, vehicles: { vehicles: [] } } as unknown as JobHost, { x: 0, z: 0, yaw: 0 }, () => null), homes = world.addresses.list.filter((a) => a.street).length;
    expect(bins.length).toBeGreaterThan(homes * 0.6);
    for (const b of bins) {
      const road = world.index.nearestRoad(b.x, b.z, 12, (r) => r.drivable)!;
      expect(road.d, b.label).toBeGreaterThan(road.road.width / 2 + 0.25);
      expect(road.d).toBeLessThan(road.road.width / 2 + 2.5);
      expect(world.index.buildingAt(b.x, b.z)).toBeNull();
    }
  });

  it('make a round of neighbours', () => {
    const row = Array.from({ length: 30 }, (_, i) => ({ x: i * 10, z: 0 }));
    const r = chain({ x: 0, z: 0 }, row, 10);
    expect(r.map((p) => p.x)).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90]);
    expect(chain({ x: 0, z: 0 }, [{ x: 0, z: 0 }, { x: 900, z: 0 }], 10)).toHaveLength(1);
  });

  it('go up, are shaken and come down again', () => {
    expect(liftAt(0).up).toBe(0);
    expect(liftAt(1.3).up).toBe(1);
    expect(liftAt(LIFT).up).toBe(0);
  });
});
