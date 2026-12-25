import { beforeAll, describe, expect, it } from 'vitest';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { frontBays, pointInPolygon, wallSide } from '../../src/world/Footprint';
import { COURT } from '../../src/world/Stadium';
import { POST_OFFICE, TOWN_HALL } from '../../src/world/TownHall';
import { map, village } from './map';

type Pt = [number, number];
let world: GajaryWorld;
beforeAll(async () => {
  ({ world } = await village());
}, 90_000);

/** Where two lines cross, as shares of both; `null` when they do not. */
function crossing(a: Pt, b: Pt, c: Pt, d: Pt): [number, number] | null {
  const [rx, rz, sx, sz] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]], n = rx * sz - rz * sx;
  if (Math.abs(n) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / n, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / n;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}

describe('fences', () => {
  const lines = (map.plotFences ?? []).flatMap((f) => f.pts.slice(1).map((q, i): [Pt, Pt] => [f.pts[i], q]));

  it('do not run through each other', () => {
    expect(lines.length).toBeGreaterThan(6000);
    const grid = new Map<string, number[]>();
    lines.forEach(([a, b], i) => {
      for (let x = Math.floor(Math.min(a[0], b[0]) / 20); x <= Math.floor(Math.max(a[0], b[0]) / 20); x++) for (let z = Math.floor(Math.min(a[1], b[1]) / 20); z <= Math.floor(Math.max(a[1], b[1]) / 20); z++) {
        const k = `${x},${z}`;
        grid.set(k, [...(grid.get(k) ?? []), i]);
      }
    });
    const bad = new Set<string>();
    for (const list of grid.values()) for (const i of list) for (const j of list) {
      if (j <= i) continue;
      const hit = crossing(...lines[i], ...lines[j]);
      if (!hit) continue;
      // Meeting at an end is what fences do; 40 cm past it is not
      const past = (k: number, [a, b]: [Pt, Pt]) => Math.min(k, 1 - k) * Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (past(hit[0], lines[i]) > 0.4 && past(hit[1], lines[j]) > 0.4) bad.add(`${i}-${j}`);
    }
    expect(bad.size).toBeLessThan(6);
  });

  it('do not run through a house', () => {
    let through = 0;
    for (const [a, b] of lines) {
      const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], house = world.index.buildingAt(...m);
      if (house && pointInPolygon(a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25, house.pts) && pointInPolygon(a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75, house.pts) && world.index.nearestBuilding(...m, 0.6) === null) through++;
    }
    expect(through).toBeLessThan(4);
  });
});

describe('walls of a house', () => {
  it('have as many windows on the street as such houses have in the photos', () => {
    expect([4, 8, 12, 15].map(frontBays)).toEqual([1, 2, 2, 3]);
  });

  it('are known by what they look at', () => {
    const b = { front: [0], cold: [2] };
    expect([0, 1, 2].map((i) => wallSide(b, i))).toEqual(['street', 'yard', 'cold']);
    // The others stand in the second row or on a lane without a name
    const houses = map.buildings.filter((q) => q.num);
    expect(houses.filter((q) => q.front?.length).length / houses.length).toBeGreaterThan(0.65);
  });
});

describe('the football ground', () => {
  /** A point of the court: along its length, and towards the pitch. */
  const court = (along: number, across: number): Pt => [COURT.x + Math.sin(COURT.yaw) * along + Math.cos(COURT.yaw) * across, COURT.z + Math.cos(COURT.yaw) * along - Math.sin(COURT.yaw) * across];

  it('boards stand all round the small court, and the ball stays in', () => {
    let closed = 0, all = 0;
    for (let v = -COURT.halfLength + 1; v < COURT.halfLength; v += 0.5) for (const s of [-1, 1]) {
      all++;
      if (world.resolveCircleCollision(...court(v, s * COURT.halfWidth), 0.3).hit) closed++;
    }
    // Only the entrance is open
    expect(closed / all).toBeGreaterThan(0.93);
    for (const s of [-1, 1]) expect(world.resolveCircleCollision(...court(s * COURT.halfLength, 4), 0.3).hit).toBe(true);
  });

  it('has a goal at each short end, open towards the court', () => {
    for (const s of [-1, 1]) {
      expect(world.resolveCircleCollision(...court(s * (COURT.halfLength - 1.5), 0), 0.3).hit).toBe(false);
      let behind = false;
      for (let d = 0; d < 2.5; d += 0.1) behind ||= world.resolveCircleCollision(...court(s * (COURT.halfLength + d), 0), 0.3).hit;
      expect(behind).toBe(true);
    }
  });
});

describe('the municipal office', () => {
  it('stands with the post office behind it, two storeys against one', () => {
    const [office, post] = [TOWN_HALL, POST_OFFICE].map((id) => map.buildings.find((b) => b.id === id)!);
    expect(office.h).toBeGreaterThan(7);
    expect(post.h).toBeLessThan(6);
    expect(Math.hypot(office.cx - post.cx, office.cz - post.cz)).toBeLessThan(25);
  });
});
