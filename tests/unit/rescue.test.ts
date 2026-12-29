import { describe, expect, it } from 'vitest';
import { lineOf, pickUpWay } from '../../src/gameplay/AmbulanceRules';
import { Routes } from '../../src/gameplay/Routes';
import { map } from './map';

describe('ambulance', () => {
  it('finds a road from outside to the places where fights start, and drives it without jumps', () => {
    const routes = new Routes(map.roads);
    for (const to of [{ x: -30, z: 42 }, { x: 385, z: 190 }, { x: -48, z: -600 }]) {
      const r = map.cityLimits!.map(([x, z]) => routes.find({ x, z }, to, false)).filter((q) => q !== null).sort((a, b) => a.length - b.length)[0];
      expect(r).toBeDefined();
      const line = lineOf(r.pts), end = line.at(line.length);
      expect(Math.hypot(end.x - to.x, end.z - to.z)).toBeLessThan(42);
      let was = line.at(line.length - 230);
      for (let s = line.length - 230; s < line.length; s += 0.25) {
        const now = line.at(s);
        expect(Math.hypot(now.x - was.x, now.z - was.z)).toBeLessThan(2);
        was = now;
      }
    }
  });

  it('sends the crew round their own car and through the door of a house', () => {
    const car = { x: 0, z: 0, yaw: 0 }, rear: [number, number] = [0, -4.6];
    expect(pickUpWay(rear, [1, -9], false, [], car)).toEqual([rear, [1, -9]]);
    const ahead = pickUpWay(rear, [2, 8], false, [], car), line = lineOf(ahead);
    // Never through the car, which is 2 m wide and 5.9 m long
    for (let s = 0; s < line.length; s += 0.1) {
      const p = line.at(s);
      expect(Math.abs(p.x) > 1 || Math.abs(p.z) > 2.9).toBe(true);
    }
    const doors = [{ out: { x: 10, z: 0 }, inn: { x: 12, z: 0 } }, { out: { x: 30, z: 20 }, inn: { x: 32, z: 20 } }];
    expect(pickUpWay([0, 0], [15, 1], true, doors)).toEqual([[0, 0], [10, 0], [12, 0], [15, 1]]);
  });
});
