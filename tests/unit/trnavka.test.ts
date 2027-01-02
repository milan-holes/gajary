import { expect, it } from 'vitest';
import { checkCity, checkRooms, checkTown, townOnce } from './town-checks';

checkTown(['trnavka']);
checkRooms(['trnavka']);
checkCity('trnavka', ['avion-mall']);

it('the airport has a runway, and its aeroplanes stand on concrete', async () => {
  const w = await townOnce('trnavka'), { surfaces = [] } = w.mapData;
  const inside = (x: number, z: number, pts: [number, number][]) => pts.reduce((on, [ax, az], i) => { const [bx, bz] = pts[(i + 1) % pts.length]; return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !on : on; }, false);
  for (const [x, z] of [[20451, 33112], [20416, 33145], [20441.5, 33391], [20479, 33391]]) {
    expect(surfaces.some((s) => s.kind === 'concrete' && inside(x, z, s.pts)), `${x},${z}`).toBe(true);
    // Their fuselage is no air
    expect(w.resolveCircleCollision(x + 1.9, z, 0.4, 0).hit || w.resolveCircleCollision(x, z + 1.9, 0.4, 0).hit, `${x},${z}`).toBe(true);
  }
}, 60000);

it('one finds the way through IKEA to the meatballs', async () => {
  const { TRNAVKA } = await import('../../src/world/places/Trnavka');
  const { doorOf } = await import('../../src/world/places/Rooms');
  const w = await townOnce('trnavka'), r = TRNAVKA.rooms.ikea, d = doorOf(w.mapData.buildings.find((b) => b.id === r.b)!, r.door);
  const at = (x: number, z: number): [number, number] => [d.x + Math.cos(d.yaw) * x + Math.sin(d.yaw) * z, d.z - Math.sin(d.yaw) * x + Math.cos(d.yaw) * z];
  const way: [number, number][] = [[0, -1], [0, -2.6], [11.5, -3.2], [11.5, -8.4], [-11.5, -9], [-11.5, -16], [11.5, -17], [11.5, -22.6], [8.6, -22.6]];
  way.slice(1).forEach((q, i) => {
    for (let t = 0; t <= 1; t += 0.05) { const p = at(way[i][0] + (q[0] - way[i][0]) * t, way[i][1] + (q[1] - way[i][1]) * t); expect(w.resolveCircleCollision(...p, 0.3, w.floorHeight(...p)).hit, `${way[i].join()} to ${q.join()} at ${t.toFixed(2)}`).toBe(false); }
  });
}, 60000);

it('there is an island in Zlaté piesky, and no water on it', async () => {
  const w = await townOnce('trnavka'), lake = w.lakes.waters.find((a) => a.name === 'Zlaté piesky')!;
  expect(lake.holes).toHaveLength(1);
  const isle = lake.holes![0], n = isle.length, x = isle.reduce((t, p) => t + p[0], 0) / n, z = isle.reduce((t, p) => t + p[1], 0) / n;
  expect(w.lakes.under(x, z)).toBeNull();
  expect(w.lakes.under(x, z - 60)).toBe(lake);
  // Whoever swims there finds its bank
  expect(w.lakes.toShore(x, z)).toBeLessThan(40);
}, 60000);
