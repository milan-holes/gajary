import { describe, expect, it } from 'vitest';
import { Drone, DRONE, type DroneEvent, PHOTO, viewed, VIEWS } from '../../src/gameplay/drone/DroneRules';

const DT = 1 / 30, STILL = { ahead: 0, side: 0, up: 0, fast: false };
function fly(d: Drone, seconds: number, sticks: Partial<typeof STILL>, yaw = 0): DroneEvent[] {
  const out: DroneEvent[] = [];
  for (let t = 0; t < seconds; t += DT) {
    const e = d.update(DT, { ...STILL, ...sticks }, yaw);
    out.push(...e);
    if (e.includes('crash') || e.includes('landed')) break;
  }
  return out;
}
const drone = (top: (x: number, z: number) => number = () => 0) => {
  const d = new Drone({ top });
  d.launch(0, 0, 0);
  return d;
};

describe('drone', () => {
  it('hangs still by itself, flies where the camera looks and never higher than allowed', () => {
    const d = drone();
    fly(d, 4, {});
    expect(Math.hypot(d.x, d.z)).toBeLessThan(0.1);
    fly(d, 4, { ahead: 1, fast: true }, Math.PI / 2);
    expect(d.x).toBeGreaterThan(40);
    expect(Math.abs(d.z)).toBeLessThan(1);
    fly(d, 40, { up: 1 });
    expect(d.y).toBeCloseTo(DRONE.ceiling, 0);
  });

  it('does not leave the range of the signal', () => {
    const d = drone();
    expect(fly(d, 60, { ahead: 1, fast: true })).toContain('weak');
    expect(d.away).toBeLessThan(DRONE.range + 12);
  });

  it('breaks on a house, passes above it and lands on its roof', () => {
    const house = (_x: number, z: number) => (z > 30 && z < 40 ? 7 : 0);
    expect(fly(drone(house), 8, { ahead: 1, fast: true })).toContain('crash');
    const over = drone(house);
    fly(over, 3, { up: 1 });
    expect(fly(over, 4, { ahead: 1, fast: true })).not.toContain('crash');
    expect(over.z).toBeGreaterThan(41);
    const on = drone(house);
    fly(on, 3, { up: 1 });
    while (on.z < 33) fly(on, DT, { ahead: 1 });
    fly(on, 6, { up: -1 });
    expect(on.y).toBeCloseTo(7 + DRONE.eye, 1);
  });

  it('comes back before the battery is empty, over the houses', () => {
    const d = drone((x) => (x > 20 && x < 60 ? 9 : 0));
    fly(d, 4, { up: 1 });
    fly(d, 40, { ahead: 1, fast: true }, Math.PI / 2);
    expect(d.away).toBeGreaterThan(300);
    const e = fly(d, DRONE.battery, {});
    expect(e).toContain('low');
    expect(e).toContain('empty');
    expect(e.at(-1)).toBe('landed');
    expect(d.battery).toBeGreaterThan(0);
    expect(d.away).toBeLessThan(8);
  });

  it('a picture counts only from above, not too far off and with the thing in the middle', () => {
    for (const v of VIEWS) {
      const from = { x: v.x + 40, y: v.y + 45, z: v.z }, l = Math.hypot(40, 45), look = { x: -40 / l, y: -45 / l, z: 0 };
      expect(viewed(from, look)).toBe(v.id);
      expect(viewed(from, { x: 40 / l, y: -45 / l, z: 0 })).toBeNull();
      expect(viewed({ ...from, y: v.y + PHOTO.high - 2 }, look)).toBeNull();
    }
  });
});
