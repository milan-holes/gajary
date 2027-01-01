import { expect, it } from 'vitest';
import { checkRooms, checkTown, townOnce } from './town-checks';

checkTown(['ruzinov']);
checkRooms(['ruzinov']);

it('the hall of Vladimír Dzurilla has ice all the year', async () => {
  const w = await townOnce('ruzinov'), [hall] = w.rinks;
  expect(w.lakes.frozen).toBe(false);
  expect(w.icy(hall.x, hall.z)).toBe(true);
}, 60000);

it('the two towers of Panorama City are two, and the ground between them is free', async () => {
  const w = await townOnce('ruzinov'), towers = w.mapData.buildings.filter((b) => b.cx < 15475 && b.cz > 35970 && b.cz < 36110 && b.h > 100);
  expect(towers).toHaveLength(2);
  for (const t of towers) expect(t.area).toBeLessThan(3500);
});

it('nobody walks into the water of Delfín by mistake', async () => {
  const w = await townOnce('ruzinov');
  expect(w.resolveCircleCollision(16089.5, 35304.8, 0.3, w.floorHeight(16089.5, 35304.8)).hit).toBe(true);
}, 60000);
