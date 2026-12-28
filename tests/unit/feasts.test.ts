import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { FEASTS, daysUntil, feastAt, feastNow, feastOn, hours } from '../../src/gameplay/Calendar';
import { Rides, TICKET, fairOpen } from '../../src/gameplay/Rides';
import { Bumpers, RUBBER, SWING, tilt } from '../../src/gameplay/RideRules';
import { pickHouses } from '../../src/gameplay/feasts/Easter';
import { parade } from '../../src/gameplay/feasts/Ficak';
import { onWalk, walks } from '../../src/gameplay/feasts/Halloween';
import { HOLE, START, raised } from '../../src/gameplay/feasts/Maypole';
import { countdown, rate } from '../../src/gameplay/feasts/Silvester';
import { COASTER, RIDES } from '../../src/world/Fair';
import { pointInPolygon } from '../../src/world/Footprint';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { village } from './map';

describe('calendar', () => {
  it('has the customs the village is known for, and never two on one day', () => {
    expect(FEASTS.map((f) => f.id).sort()).toEqual(['basa', 'ficak', 'halloween', 'hasici', 'hody', 'maj', 'sibacka', 'silvester', 'svadba', 'zabijacka']);
    for (let day = 0; day < 30; day++) for (let h = 0; h < 24; h += 0.5) {
      const on = FEASTS.filter((f) => feastNow(day, h) === f);
      expect(on.length).toBeLessThanOrEqual(1);
      if (on.length) expect(on[0]).toBe(feastOn(on[0].to > 24 && h < on[0].to - 24 ? day - 1 : day));
    }
  });

  it('counts the days to the next one, also when today\'s is over', () => {
    for (const f of FEASTS) for (let day = 0; day < 10; day++) for (const h of [0, 8, 12, 18, 23.5]) {
      const n = daysUntil(f, day, h);
      // New Year's Eve is still going on in the first hours of the next day
      if (feastNow(day, h) === f) expect(n).toBe(0);
      else expect(feastOn(day + n)).toBe(f);
      expect(n > 0 || h < f.to).toBe(true);
      expect(n).toBeLessThanOrEqual(FEASTS.length);
    }
  });

  it('New Year\'s Eve goes on past midnight, and its hours read like those of a clock', () => {
    const eve = FEASTS.find((f) => f.id === 'silvester')!, day = FEASTS.indexOf(eve);
    expect(feastAt(day, 23.9)).toEqual({ feast: eve, day, hour: 23.9 });
    expect(feastAt(day + 1, 0.5)).toEqual({ feast: eve, day, hour: 24.5 });
    expect(feastNow(day + 1, 1.6)).toBeNull();
    expect(hours(eve)).toBe('20:00 – 1:30');
  });

  it('the sky is full of rockets at midnight, and people count the last ten seconds', () => {
    expect(rate(24.1)).toBeGreaterThan(10 * rate(21));
    expect(rate(25.4)).toBeLessThan(1);
    expect([countdown(23), countdown(23.999), countdown(24 - 9.5 / 60), countdown(24)]).toEqual([null, 1, 10, null]);
  });

  it('children keep to the edge of the street on Halloween', () => {
    const [w] = walks([{ id: 1, name: 'Hlavná', type: 'residential', drivable: true, width: 6, surface: 'asphalt', pts: [[0, 0], [0, 50], [50, 50]] }]);
    expect(w.length).toBe(100);
    const [a, b] = [onWalk(w, 25, w.side), onWalk(w, 75, w.side)];
    expect([a.x, a.z, b.x, b.z - 50].map((v) => Math.abs(+v.toFixed(6)))).toEqual([3.9, 25, 25, 3.9]);
    expect(b.yaw).toBeCloseTo(Math.PI / 2);
  });

  it('the maypole goes up by itself, faster with help, and stays up', () => {
    expect(raised(START - 0.1, 5)).toBe(0);
    expect(raised(START + 0.1, 3)).toBeGreaterThan(raised(START + 0.1, 0));
    expect(raised(21, 0)).toBe(1);
    expect(raised(21, 99)).toBe(1);
  });

  it('the boys do not call at two houses side by side, nor at a garden gate', () => {
    const doors = Array.from({ length: 40 }, (_, i) => ({ x: i * 10, z: 0, gate: i === 0 }));
    const picked = pickHouses(doors, { x: 0, z: 0 });
    expect(picked).toHaveLength(5);
    expect(picked[0].x).toBe(10);
    picked.forEach((a, i) => picked.slice(i + 1).forEach((b) => expect(Math.abs(a.x - b.x)).toBeGreaterThan(26)));
  });
});

describe('rides', () => {
  it('the seats of the chain carousel swing out with the speed, as far as physics lets them', () => {
    expect(tilt(0)).toBeCloseTo(0);
    let last = 0;
    for (let w = 0.2; w <= SWING.w; w += 0.1) {
      const a = tilt(w);
      expect(a).toBeGreaterThan(last);
      expect(Math.tan(a) * 9.81).toBeCloseTo(w * w * (SWING.arm + SWING.long * Math.sin(a)), 1);
      last = a;
    }
    // Nobody touches the ground
    expect(SWING.top - SWING.long).toBeGreaterThan(0.9);
  });

  it('dodgems stay on their floor, do not run through each other, and bump', () => {
    let seed = 5;
    const b = new Bumpers(8, 5, 8, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
    let felt = 0;
    for (let t = 0; t < 60; t += 1 / 30) {
      felt = Math.max(felt, b.update(1 / 30, 1, { throttle: 1, steer: 0.2 }));
      for (const c of b.cars) {
        expect(Math.abs(c.x)).toBeLessThanOrEqual(5 - RUBBER + 0.35);
        expect(Math.abs(c.z)).toBeLessThanOrEqual(8 - RUBBER + 0.35);
      }
      b.cars.forEach((c, i) => b.cars.slice(i + 1).forEach((d) => expect(Math.hypot(c.x - d.x, c.z - d.z)).toBeGreaterThan(RUBBER)));
    }
    expect(felt).toBeGreaterThan(0.5);
  });

  it('dodgems stand when the current is off', () => {
    const b = new Bumpers(4, 5, 8, () => 0.5), before = b.cars.map((c) => [c.x, c.z]);
    for (let t = 0; t < 5; t += 1 / 30) b.update(1 / 30, 0, null);
    b.cars.forEach((c, i) => expect(Math.hypot(c.x - before[i][0], c.z - before[i][1])).toBeLessThan(0.1));
  });

  it('the cars of the Calypso fly round the leaning cone, up on one side and down on the other', () => {
    const rides = new Rides({ thud: () => {}, note: () => {}, clack: () => {}, scream: () => {} }), ride = rides.list.find((r) => r.plan.id === 'calypso')!;
    const seat = (i: number) => { ride.group.updateMatrixWorld(true); return ride.places[i].at.getWorldPosition(new THREE.Vector3()); };
    const way = (i: number) => ride.places[i].at.getWorldDirection(new THREE.Vector3());
    const heights: number[] = [];
    let forward = 0, steps = 0;
    for (let t = 0; t < 20; t += 0.05) {
      const before = seat(0), look = way(0);
      ride.move(0.05, 1, null);
      const now = seat(0);
      heights.push(now.y);
      steps++;
      if (now.clone().sub(before).dot(look) > 0) forward++;
      // Nobody flies out over the railing or through the ground
      expect(Math.hypot(now.x - ride.plan.x, now.z - ride.plan.z)).toBeLessThan(ride.plan.r - 1);
      expect(now.y).toBeGreaterThan(1);
    }
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(1);
    expect(forward / steps).toBeGreaterThan(0.98);
    // Fourteen cars for two; every other one is full
    expect(ride.places).toHaveLength(21);
  });

  it('are open by day for a small price', () => {
    expect([fairOpen(3), fairOpen(12), fairOpen(23)]).toEqual([false, true, false]);
    expect(TICKET).toBeGreaterThan(0);
  });
});

describe('in the village', () => {
  let world: GajaryWorld;
  beforeAll(async () => void ({ world } = await village()), 90_000);
  const road = (x: number, z: number, margin: number) => world.index.nearestRoad(x, z, 14, () => true, margin);

  it('the rides stand apart from each other, from houses and from the streets', () => {
    expect(RIDES.map((r) => r.id).sort()).toEqual(['calypso', 'cars', 'chains', 'coaster', 'swans']);
    // The fence of the coaster is long and narrow, the others are round
    const c = Math.cos(COASTER.yaw), s = Math.sin(COASTER.yaw);
    for (const o of RIDES.filter((r) => r.id !== 'coaster')) {
      const dx = o.x - COASTER.x, dz = o.z - COASTER.z, out = [Math.abs(dx * c - dz * s) - COASTER.w / 2, Math.abs(dx * s + dz * c) - COASTER.l / 2].map((d) => Math.max(0, d));
      expect(Math.hypot(...out), `coaster ${o.id}`).toBeGreaterThan(o.r + 1.5);
    }
    for (let a = -COASTER.w / 2; a <= COASTER.w / 2; a++) for (let b = -COASTER.l / 2; b <= COASTER.l / 2; b++) {
      const x = COASTER.x + a * c + b * s, z = COASTER.z - a * s + b * c;
      expect(world.index.nearestBuilding(x, z, 1), `coaster ${a} ${b}`).toBeNull();
      expect(road(x, z, 0.3), `coaster ${a} ${b}`).toBeNull();
    }
    RIDES.forEach((r, i) => {
      if (r.id === 'coaster') return void expect(world.resolveCircleCollision(r.gate.x, r.gate.z, 0.38).hit, 'coaster: gate').toBe(false);
      for (const o of RIDES.slice(i + 1).filter((q) => q.id !== 'coaster')) expect(Math.hypot(r.x - o.x, r.z - o.z), `${r.id} ${o.id}`).toBeGreaterThan(r.r + o.r);
      expect(world.index.nearestBuilding(r.x, r.z, r.r), r.id).toBeNull();
      expect(world.index.nearestRoad(r.x, r.z, 30, (q) => q.name !== '', r.r), r.id).toBeNull();
      expect(world.resolveCircleCollision(r.gate.x, r.gate.z, 0.38).hit, `${r.id}: gate`).toBe(false);
    });
  });

  it('one is put down on free ground at every feast', () => {
    for (const f of FEASTS) expect(world.resolveCircleCollision(f.x, f.z, 0.38).hit, f.id).toBe(false);
  });

  it('the maypole stands in the park, not on a path of the cars or in a wall', () => {
    expect(road(HOLE.x, HOLE.z, 0)).toBeNull();
    expect(world.resolveCircleCollision(HOLE.x, HOLE.z, 0.3).hit).toBe(false);
  });

  it('the parade of old cars keeps to the ways and comes back', () => {
    const c = parade(world.drivableRoads);
    expect(c.length).toBeGreaterThan(600);
    const at = FEASTS.find((f) => f.id === 'ficak')!;
    for (const p of [c.pts[0], c.pts[c.pts.length - 1]]) expect(Math.hypot(p.x - at.x, p.z - at.z)).toBeLessThan(80);
    const stuck: string[] = [];
    for (let s = 0; s < c.length; s += 2) {
      const p = c.point(s);
      if (world.resolveCircleCollision(p.x, p.z, 0.9).hit) stuck.push(`${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
    }
    expect(stuck).toEqual([]);
  });

  it('flower beds lie beside the carriageways, not on them', () => {
    // Left over: one bed on Na Riadku and the edge of one on Hlavná, where outline and street width disagree by some decimetres
    let on = 0, all = 0;
    for (const b of world.mapData.beds ?? []) {
      const xs = b.pts.map((p) => p[0]), zs = b.pts.map((p) => p[1]);
      for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.25) for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.25) {
        if (!pointInPolygon(x, z, b.pts)) continue;
        all++;
        if (world.index.nearestRoad(x, z, 12, (r) => r.name !== '', 0)) on++;
      }
    }
    expect(all).toBeGreaterThan(1000);
    expect(on / 16, 'square metres').toBeLessThan(5);
  });
});
