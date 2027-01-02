import { expect, it } from 'vitest';
import { PITCH } from '../../src/world/Stadium';
import { checkCity, checkRooms, checkTown, townOnce } from './town-checks';

checkTown(['nove-mesto']);
checkRooms(['nove-mesto']);
checkCity('nove-mesto', ['vivo-mall']);

/** A point of the national stadium: metres along the pitch and across it. */
const at = (along: number, across: number): [number, number] => [PITCH.x + Math.sin(PITCH.yaw) * along + Math.cos(PITCH.yaw) * across, PITCH.z + Math.cos(PITCH.yaw) * along - Math.sin(PITCH.yaw) * across];

it('the national stadium has four ways in, a free pitch and stands one can climb', async () => {
  const w = await townOnce('nove-mesto');
  for (const [along, across] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let d = 0; d < 1; d += 0.01) {
    // Past the net of the goal
    const p = at(along * (56.2 + d * 34), across * (20 + d * 52));
    expect(w.resolveCircleCollision(...p, 0.3, w.floorHeight(...p)).hit, `${along},${across} at ${d.toFixed(2)}`).toBe(false);
  }
  for (let a = -50; a <= 50; a += 5) for (let c = -32; c <= 32; c += 4) expect(w.resolveCircleCollision(...at(a, c), 0.3, 0).hit, `pitch ${a},${c}`).toBe(false);
  expect(w.floorHeight(...at(25, 39.6 + 23))).toBeGreaterThan(11);
  expect(w.floorHeight(...at(25, 40))).toBeLessThan(1);
}, 60000);

it('the hall has ice all the year, Kuchajda only when it freezes', async () => {
  const w = await townOnce('nove-mesto'), [lake, hall] = w.rinks;
  expect(w.icy(hall.x, hall.z)).toBe(true);
  expect(w.icy(lake.x, lake.z)).toBe(false);
  w.lakes.frozen = true;
  // All of the swept ice lies on the lake
  for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) {
    const [s, k] = [Math.sin(lake.yaw), Math.cos(lake.yaw)], [u, v] = [a * (lake.halfLength + 2), c * (lake.halfWidth + 2)];
    expect(w.icy(lake.x + s * u + k * v, lake.z + k * u - s * v)).toBe(true);
  }
  w.lakes.frozen = false;
}, 60000);
