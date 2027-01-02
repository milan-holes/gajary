import { expect, it } from 'vitest';
import { DEVIN_WALLS } from '../../src/world/landmarks/DevinWalls';
import { checkRooms, checkTown, townOnce } from './town-checks';

checkTown(['devin']);
checkRooms(['devin']);

it('the castle stands on its rock over the rivers, as the lidar measured it', async () => {
  const w = await townOnce('devin'), at = (x: number, z: number) => w.land!.at(x, z);
  const river = at(3858, 32560);
  expect(at(3941, 32545) - river).toBeGreaterThan(50);
  expect(at(4003, 32590) - river).toBeGreaterThan(30);
  expect(DEVIN_WALLS.length).toBeGreaterThan(20);
  for (const wall of DEVIN_WALLS) for (const [x, z, h] of wall) expect(x > -110 && x < 200 && z > -100 && z < 150 && h >= 1.5 && h < 30).toBe(true);
}, 60000);

it('two rivers meet below the castle, each with its own name', async () => {
  const names = (await townOnce('devin')).mapData.areas.filter((a) => a.kind === 'water').map((a) => a.name);
  expect(names).toContain('Morava');
  expect(names).toContain('Dunaj');
});
