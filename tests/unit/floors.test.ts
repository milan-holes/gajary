import { describe, expect, it } from 'vitest';
import { floorPlan } from '../../src/world/Footprint';
import { map } from './map';

describe('floors of a house', () => {
  it('add up to the measured height and are as high as real rooms', () => {
    for (const b of map.buildings) {
      if (b.kind !== 'house') continue;
      const p = floorPlan(b);
      expect(p.head).toBeLessThanOrEqual(b.h + 1e-6);
      expect(p.head).toBeCloseTo(p.foot + p.tile * p.storeys, 5);
      if (p.storeys === 1) continue;
      expect(p.tile, `${b.id}`).toBeGreaterThan(2.2);
      expect(p.tile, `${b.id}`).toBeLessThanOrEqual(2.95);
      expect(p.foot, `${b.id}`).toBeLessThanOrEqual(1.5);
    }
  });

  it('get a raised cellar instead of stretched rooms', () => {
    expect(floorPlan({ h: 5.8, kind: 'house' })).toMatchObject({ storeys: 2, foot: 0 });
    const tall = floorPlan({ h: 7.6, kind: 'house' });
    expect(tall.storeys).toBe(2);
    expect(tall.foot).toBeGreaterThan(1);
    expect(floorPlan({ h: 9.2, kind: 'house' }).storeys).toBe(3);
  });
});

describe('one roof', () => {
  it('is one house, although the survey has a half for each slope', () => {
    const at = (street: string, num: string) => map.buildings.filter((b) => b.street === street && b.num === num);
    for (const [street, num, roof, area] of [['Pivovar', '43', 'gable', 120], ['Gagarinova', '46', 'hip', 145], ['Športová', '24', 'gable', 135], ['Skuteckého', '82', 'gable', 145]] as const) {
      const [b, ...more] = at(street, num);
      expect(more).toEqual([]);
      expect(b.roof, `${street} ${num}`).toBe(roof);
      expect(b.area, `${street} ${num}`).toBeGreaterThan(area);
    }
  });
});
