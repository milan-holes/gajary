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

it('on a stand one climbs away from the pitch, not towards it', async () => {
  // Front row and last row, from the middle of the stand as it is built
  for (const [id, x, z, yaw, back] of [['malacky', 7672.2, 3190.8, 0.3015 + Math.PI / 2, 6.4], ['kostoliste', 4927.6, 2330, 0.031, 10], ['jakubov', -622.4, 5560.3, 2.538, 5.6]] as const) {
    const w = await townOnce(id), at = (d: number) => w.floorHeight(x - Math.sin(yaw) * d, z - Math.cos(yaw) * d);
    expect(at(0.3), id).toBeCloseTo(0.4, 1);
    expect(at(back), id).toBeGreaterThan(1.5);
  }
}, 60000);

it('a well-timed press is possible and not a matter of course', () => {
  for (const done of [0, 5, 9]) {
    const hits = Array.from({ length: 400 }, (_, i) => Math.abs(marker(i / 100, done)) < ZONE).filter(Boolean).length / 400;
    expect(hits).toBeGreaterThan(0.12);
    expect(hits).toBeLessThan(0.45);
  }
});
