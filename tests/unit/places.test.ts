import { expect, it } from 'vitest';
import { marker, ZONE } from '../../src/gameplay/daily/PlaceScene';
import { checkRooms, townOnce } from './town-checks';

checkRooms(['malacky', 'kostoliste', 'jakubov', 'stupava', 'marianka']);

it('the arena has ice all the year and nobody else has', async () => {
  const world = await townOnce('malacky'), [rink] = world.rinks;
  expect(world.icy(rink.x, rink.z)).toBe(true);
  expect(world.lakes.frozen).toBe(false);
  expect(world.icy(rink.x + 40, rink.z + 40)).toBe(false);
  expect(world.floorHeight(rink.x, rink.z)).toBeCloseTo(0.15, 1);
});

it('a well-timed press is possible and not a matter of course', () => {
  for (const done of [0, 5, 9]) {
    const hits = Array.from({ length: 400 }, (_, i) => Math.abs(marker(i / 100, done)) < ZONE).filter(Boolean).length / 400;
    expect(hits).toBeGreaterThan(0.12);
    expect(hits).toBeLessThan(0.45);
  }
});
