import { expect, it } from 'vitest';
import { checkRooms, checkTown, townOnce } from './town-checks';

checkTown(['devinska-nova-ves']);
checkRooms(['devinska-nova-ves']);

it('one crosses the Morava on the cycle bridge with dry feet', async () => {
  const w = await townOnce('devinska-nova-ves'), at = (t: number) => [2925.14 + 118.23 * t, 28444.31 + 16.33 * t] as const;
  let wet = 0, y = 9;
  for (let t = 0; t <= 1; t += 0.05) {
    const [x, z] = at(t);
    if (w.lakes.under(x, z)) wet++;
    y = w.floorHeight(x, z, y);
    // High over the river, which flows on beneath: a boat passes under
    expect(y).toBeGreaterThan(2.5);
    expect(w.onDeck(x, z, y)).toBe(true);
    expect(w.floorHeight(x, z)).toBeLessThan(0.3);
    expect(w.resolveCircleCollision(x, z, 0.3, y).hit).toBe(false);
  }
  expect(wet).toBeGreaterThan(8);
}, 60000);

it('no hall of the car works is drawn twice', async () => {
  const { buildings } = (await townOnce('devinska-nova-ves')).mapData, big = buildings.filter((b) => b.area > 2000);
  for (const a of big) for (const b of big) if (a.id < b.id) expect(Math.hypot(a.cx - b.cx, a.cz - b.cz) < 12 && Math.abs(a.area / b.area - 1) < 0.1, `${a.id} ${b.id}`).toBe(false);
});
