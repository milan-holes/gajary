import { expect, it } from 'vitest';
import { GALLERY } from '../../src/world/landmarks/Koliba';
import { checkRooms, checkTown, townOnce } from './town-checks';

checkTown(['koliba']);
checkRooms(['koliba']);

it('the chairlift carries one down the clearing and back, the tower up to its gallery', async () => {
  const { venues } = await townOnce('koliba'), lift = venues.find((v) => v.id === 'lift')!.errands[0], up = venues.find((v) => v.id === 'kamzik')!.errands[0];
  expect(Math.hypot(lift.to!.x - lift.at!.x, lift.to!.z - lift.at!.z)).toBeGreaterThan(280);
  expect(lift.at!.y).toBeGreaterThan(3);
  expect(up.at!.y).toBe(GALLERY);
}, 60000);
