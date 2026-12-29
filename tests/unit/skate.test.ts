import { describe, expect, it } from 'vitest';
import { type Edge, FLIPS, type Gear, type Ground, IDLE, type Pad, Rider, type SkateEvent } from '../../src/gameplay/skate/SkateRules';

const flat = (o: Partial<Ground> = {}): Ground => ({ floor: () => 0, rough: () => false, walls: (x, z) => ({ x, z, hit: false, nx: 0, nz: 0 }), edge: () => null, ...o });
const rider = (gear: Gear, ground = flat()): Rider => {
  const r = new Rider(gear, ground, () => 0.4);
  r.place(0, 0, 0);
  return r;
};
const DT = 1 / 30;
function ride(r: Rider, seconds: number, pad: Partial<Pad> | ((r: Rider) => Partial<Pad>)): SkateEvent[] {
  const out: SkateEvent[] = [];
  for (let t = 0; t < seconds; t += DT) out.push(...r.update(DT, { ...IDLE, ...(typeof pad === 'function' ? pad(r) : pad) }));
  return out;
}
const combo = (e: SkateEvent[]) => e.flatMap((q) => (q.kind === 'combo' ? [q] : []))[0];
/** Get going, crouch, let go. */
const jump = (r: Rider) => [...ride(r, 2.5, { push: 1, fast: true }), ...ride(r, 0.6, { crouch: true }), ...r.update(DT, IDLE)];

describe('skateboard and roller skates', () => {
  it('gets up to speed on asphalt, hardly rolls on grass and brakes', () => {
    const r = rider('board');
    ride(r, 4, { push: 1, fast: true });
    expect(r.v).toBeGreaterThan(8.5);
    expect(r.z).toBeGreaterThan(18);
    ride(r, 1.5, { push: -1 });
    expect(r.v).toBeLessThan(0.5);
    const g = rider('board', flat({ rough: () => true }));
    ride(g, 4, { push: 1, fast: true });
    expect(g.v).toBeLessThan(2.6);
    const s = rider('rollers');
    ride(s, 4, { push: 1, fast: true });
    expect(s.v).toBeGreaterThan(10);
  });

  it('jumps the higher the longer one crouches', () => {
    const top = (crouch: number) => {
      const r = rider('board');
      ride(r, 2, { push: 1 });
      ride(r, crouch, { crouch: true });
      let high = 0;
      ride(r, 1.4, (q) => { high = Math.max(high, q.y); return {}; });
      expect(r.air).toBe(false);
      return high;
    };
    expect(top(0.1)).toBeLessThan(0.9);
    expect(top(0.6)).toBeGreaterThan(1.4);
  });

  it.each(['board', 'rollers'] as const)('%s: every flip can be finished in one high jump, and counts', (gear) => {
    for (const [way, trick] of Object.entries(FLIPS[gear])) {
      const r = rider(gear), hold = { none: {}, left: { turn: 1 }, right: { turn: -1 }, up: { push: 1 }, down: { push: -1 } }[way]!;
      jump(r);
      const e = [...r.update(DT, { ...IDLE, ...hold, flip: true }), ...ride(r, 1.2, {})];
      expect(e.some((q) => q.kind === 'bail'), trick.name).toBe(false);
      expect(combo(e).names, trick.name).toContain(trick.name);
    }
  });

  it('a series is worth the sum times the number of tricks, and the same trick again less', () => {
    const r = rider('board');
    jump(r);
    const e = [...r.update(DT, { ...IDLE, flip: true }), ...ride(r, 0.44, {}), ...r.update(DT, { ...IDLE, flip: true }), ...ride(r, 0.8, {})], c = combo(e);
    expect(c.names).toEqual(['Kickflip', 'Kickflip']);
    expect(c.points).toBe((100 + 50) * 2);
  });

  it('a half turn too much or too little ends on the ground, a whole one does not', () => {
    const spin = (turned: number) => {
      const r = rider('board');
      jump(r);
      return { r, e: ride(r, 1.2, (q) => ({ turn: q.air && Math.abs(q.turned) < turned ? 1 : 0 })) };
    };
    const good = spin(Math.PI * 0.9);
    expect(combo(good.e).names).toContain('180');
    expect(good.r.fakie).toBe(true);
    const r = rider('board');
    jump(r);
    // Still turning when the wheels touch, a quarter off
    const e = ride(r, 1.2, (q) => ({ turn: q.air && q.vy < 0 && q.y < 1.1 ? 1 : 0 }));
    expect(e.some((q) => q.kind === 'bail')).toBe(true);
    expect(r.running.points).toBe(0);
  });

  it('a flip begun too late ends in a fall, and the series is lost', () => {
    const r = rider('rollers');
    jump(r);
    ride(r, 0.6, {});
    const e = [...r.update(DT, { ...IDLE, flip: true }), ...ride(r, 0.6, {})];
    expect(e.some((q) => q.kind === 'bail')).toBe(true);
    expect(combo(e)).toBeUndefined();
    ride(r, 1.6, {});
    expect(r.down).toBe(0);
  });

  const rail: Edge = { ax: 0, az: 10, bx: 0, bz: 60, y: 0.48 };
  const withRail = flat({ edge: (x, z, y) => (z > 9.5 && z < 60 && Math.abs(x) < 0.7 && y > 0.3 && y < 1.2 ? rail : null) });
  it('slides along a rail while the balance lasts, and falls without steering', () => {
    const go = (steer: boolean) => {
      const r = rider('board', withRail);
      ride(r, 9, (q) => ({ push: 1, fast: true, crouch: q.z > 5.5 && q.z < 8, edge: q.air && q.vy < 1 && q.z > 9.5 && !q.rail, turn: q.rail && steer ? Math.max(-1, Math.min(1, q.lean * 6)) : 0 }));
      return r;
    };
    const kept = rider('board', withRail);
    let slid = 0, best = 0;
    const e = ride(kept, 9, (q) => {
      if (q.rail) [slid, best] = [slid + DT, Math.max(best, q.running.points)];
      return { push: 1, fast: true, crouch: q.z > 5.5 && q.z < 8, edge: q.air && q.vy < 1 && q.z < 20, turn: q.rail ? Math.max(-1, Math.min(1, q.lean * 6 + 0.1)) : 0 };
    });
    expect(e.some((q) => q.kind === 'grind')).toBe(true);
    expect(slid).toBeGreaterThan(2);
    expect(best).toBeGreaterThan(300);
    expect(go(false).z).toBeLessThan(go(true).z);
  });

  it('a manual keeps the series going after landing', () => {
    const r = rider('board');
    jump(r);
    r.update(DT, { ...IDLE, flip: true });
    const e = [...ride(r, 1.4, (q) => ({ edge: q.air && q.vy < 0 && q.y < 0.7, turn: Math.max(-1, Math.min(1, q.lean * 6)) }))];
    expect(r.manual).toBe(true);
    expect(combo(e)).toBeUndefined();
    const end = r.update(DT, { ...IDLE, edge: true });
    expect(combo(end).names).toEqual(['Kickflip', 'Manual']);
  });

  it('a wall stops the slow and throws the fast; a ramp throws one into the air', () => {
    const wall = flat({ walls: (x, z) => (z > 14 ? { x, z: 14, hit: true, nx: 0, nz: -1 } : { x, z, hit: false, nx: 0, nz: 0 }) });
    const r = rider('board', wall);
    expect(ride(r, 4, { push: 1, fast: true }).some((q) => q.kind === 'bail')).toBe(true);
    const ramp = rider('board', flat({ floor: (_x, z) => (z > 14 && z < 16.1 ? ((z - 14) / 2.1) * 0.78 : 0) }));
    let high = 0;
    ride(ramp, 4, (q) => { high = Math.max(high, q.y); return { push: 1, fast: true }; });
    expect(high).toBeGreaterThan(0.95);
    expect(ramp.air).toBe(false);
  });

  it('comes to the same place however the picture stutters', () => {
    const [a, b] = [rider('board'), rider('board')];
    for (let i = 0; i < 240; i++) a.update(1 / 120, { ...IDLE, push: 1 });
    for (let i = 0; i < 40; i++) b.update(1 / 20, { ...IDLE, push: 1 });
    expect(Math.abs(a.z - b.z)).toBeLessThan(0.15);
  });
});
