import { beforeAll, describe, expect, it } from 'vitest';
import { CLINIC, SPAWNS, TRAVEL } from '../../src/places';
import { GAJARY_MISSIONS } from '../../src/gameplay/MissionSystem';
import { SIGN_UP } from '../../src/gameplay/FootballMatch';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { CHURCH } from '../../src/world/Church';
import { ENTERABLE } from '../../src/world/Interiors';
import { COURT, STAND } from '../../src/world/Stadium';
import { reachable, village } from './map';

let world: GajaryWorld, onFoot: (x: number, z: number) => boolean;
const near = (x: number, z: number, r: number) => {
  for (let a = -r; a <= r; a += 0.5) for (let c = -r; c <= r; c += 0.5) if (onFoot(x + a, z + c)) return true;
  return false;
};
beforeAll(async () => {
  ({ world } = await village());
  onFoot = reachable(world, 0.38, 0.3);
}, 180_000);

describe('on foot from the church', () => {
  it.each([...SPAWNS, ...TRAVEL, { id: 'clinic', ...CLINIC }].map((p) => [p.id, p.x, p.z]))('one arrives on free ground: %s', (_, x, z) => {
    expect(world.resolveCircleCollision(Number(x), Number(z), 0.38).hit).toBe(false);
    // The way to the river is walked in morava.test.ts
    if (Number(x) > world.mapData.meta.bounds.minX) expect(near(Number(x), Number(z), 0.5)).toBe(true);
  });

  it('one gets into every room', () => {
    expect(new Set(world.rooms.map((r) => r.id)).size).toBeGreaterThanOrEqual(Object.keys(ENTERABLE).length - 1);
    for (const r of world.rooms) {
      const xs = r.pts.map((p) => p[0]), zs = r.pts.map((p) => p[1]);
      let inside = 0;
      for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.5) for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.5) if (world.roomAt(x, z) === r && onFoot(x, z)) inside++;
      expect(inside, r.id).toBeGreaterThan(8);
    }
  });

  it('one gets over every bridge at Špek', () => {
    for (const [x0, z0, x1, z1] of world.mapData.spek!.bridges) for (let t = 0; t <= 1; t += 0.1) {
      expect(near(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, 0.5), `${x0}, ${z0} at ${t}`).toBe(true);
    }
  });

  it('one reaches every named street along its whole length', () => {
    const b = world.mapData.meta.bounds;
    const lost: string[] = [];
    for (const r of world.mapData.roads.filter((q) => q.name)) for (let i = 1; i < r.pts.length; i++) {
      const [[x0, z0], [x1, z1]] = [r.pts[i - 1], r.pts[i]], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2);
      for (let k = 0; k <= n; k++) {
        const x = x0 + ((x1 - x0) * k) / n, z = z0 + ((z1 - z0) * k) / n;
        if (x < b.minX + 30 || x > b.maxX - 30 || z < b.minZ + 30 || z > b.maxZ - 30) continue;
        if (!near(x, z, 1)) lost.push(`${r.name} ${x.toFixed(0)}, ${z.toFixed(0)}`);
      }
    }
    expect(lost).toEqual([]);
  });

  it('one gets onto both halves of the small court and up to the last row of the stand', () => {
    // The net hangs across the middle
    const half = (along: number) => near(COURT.x + Math.sin(COURT.yaw) * along, COURT.z + Math.cos(COURT.yaw) * along, 0.5);
    expect([half(-8), half(8)]).toEqual([true, true]);
    let top = 0;
    for (let x = -110; x < -50; x += 0.5) for (let z = -640; z < -585; z += 0.5) if (onFoot(x, z)) top = Math.max(top, world.floorHeight(x, z));
    expect(top).toBeGreaterThan(STAND.floor - 0.1);
  });

  it('one gets up the steps and through the gate of the churchyard', () => {
    const [x, z] = CHURCH.gate;
    expect(world.floorHeight(x, z)).toBeGreaterThan(0.5);
    expect(near(x, z, 0.5)).toBe(true);
    expect(near(x + 1, z - 6, 1)).toBe(true);
  });

  it('one can sign up for the match and reach every mission step', () => {
    expect(near(SIGN_UP.x, SIGN_UP.z, 1)).toBe(true);
    for (const m of GAJARY_MISSIONS) for (const s of m.steps) expect(near(s.x, s.z, Math.min(3, s.radius)), `${m.id}: ${s.label}`).toBe(true);
  });
});
