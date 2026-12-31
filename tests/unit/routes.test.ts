import { beforeAll, describe, expect, it } from 'vitest';
import { Navigator } from '../../src/gameplay/Navigator';
import { Routes, along } from '../../src/gameplay/Routes';
import { TRAVEL } from '../../src/towns/gajary';
import type { GajaryMapData, RoadData } from '../../src/types';
import { Addresses } from '../../src/world/Addresses';
import { whole } from './map';

const road = (name: string, pts: [number, number][], more: Partial<RoadData> = {}): RoadData => ({ id: 0, name, type: 'residential', drivable: true, width: 5, surface: 'asphalt', pts, ...more });

describe('a way through a small net', () => {
  // +X is east, +Z is south: from west to east, then a side street to the north that ends two metres short of the main one
  const net = new Routes([road('Hlavná', [[0, 0], [100, 0], [200, 0]]), road('Krátka', [[100.2, -2], [100, -80]]), road('', [[0, 0], [100, -80]], { drivable: false, type: 'path' })]);

  it('joins loose ends and says left when one turns north from the way east', () => {
    const r = net.find({ x: 5, z: 3 }, { x: 104, z: -70 }, false)!;
    expect(r.length).toBeCloseTo(95 + 70, -1);
    expect(r.turns.map((t) => [Math.sign(t.angle), t.street, Boolean(t.end)])).toEqual([[1, 'Krátka', false], [0, '', true]]);
  });
  it('takes the footpath on foot only', () => {
    expect(net.find({ x: 0, z: 0 }, { x: 100, z: -80 }, true)!.length).toBeLessThan(135);
    expect(net.find({ x: 0, z: 0 }, { x: 100, z: -80 }, false)!.length).toBeGreaterThan(170);
  });
  it('works between two places on the same stretch', () => expect(net.find({ x: 120, z: 1 }, { x: 180, z: 1 }, false)!.length).toBeCloseTo(60, 0));
  it('finds the place on the route', () => {
    const r = net.find({ x: 0, z: 0 }, { x: 200, z: 0 }, false)!;
    expect(along(r, 60, 7)).toMatchObject({ at: 60, off: 7 });
  });
});

describe('the real streets', () => {
  let map: GajaryMapData, routes: Routes, addresses: Addresses;
  beforeAll(() => {
    map = whole();
    routes = new Routes(map.roads);
    addresses = new Addresses(map);
  });

  it('lead from the church to every house with an address, and end in front of it (some stand 113 m deep in their plots)', () => {
    const lost: string[] = [];
    for (const a of addresses.list) {
      const r = routes.find({ x: -27, z: 30 }, a, false), end = r?.pts.at(-1);
      if (!r || !end || Math.hypot(end[0] - a.x, end[1] - a.z) > 115 || r.length < Math.hypot(a.x + 27, a.z - 30) - 115) lost.push(`${a.street} ${a.num}`);
    }
    expect(lost).toEqual([]);
  }, 40_000);
  it('lead to every place one can travel to, the river and the shooting range too', () => {
    for (const p of TRAVEL) {
      const r = routes.find({ x: -27, z: 30 }, p, true);
      expect(r, p.id).not.toBeNull();
      expect(Math.hypot(r!.pts.at(-1)![0] - p.x, r!.pts.at(-1)![1] - p.z), p.id).toBeLessThan(180);
    }
  });
  it('are followed to the door, and planned anew for whoever leaves them', () => {
    const nav = new Navigator(map.roads, addresses, () => ''), house = addresses.find('sturova 10', 1)[0];
    nav.start(nav.describe(house.x, house.z), { x: -27, z: 30 }, false);
    expect(nav.goal!.label).toBe(`${house.street} ${house.num}`);
    const way = [...nav.ahead].slice(1, -1), before = nav.left;
    expect(nav.update(0.1, { x: way[3][0], z: way[3][1] }, false)).toBe(false);
    expect(nav.left).toBeLessThan(before);
    expect(nav.advice!.text).not.toBe('');
    nav.update(1.2, { x: 300, z: 300 }, false);
    expect(Math.hypot(nav.ahead[1][0] - 300, nav.ahead[1][1] - 300)).toBeLessThan(80);
    expect(nav.update(0.1, { x: nav.ahead.at(-2)![0], z: nav.ahead.at(-2)![1] }, false)).toBe(true);
    expect(nav.goal).toBeNull();
  });
});
