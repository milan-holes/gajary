import { expect, it } from 'vitest';
import { LITTLE_DANUBE } from '../../src/world/Lakes';
import { BLUE_BRIDGE } from '../../src/world/landmarks/Vrakuna';
import { checkRooms, checkTown, townOnce } from './town-checks';

checkTown(['vrakuna']);
checkRooms(['vrakuna']);

it('the Little Danube flows deep through the borough and never freezes, and its bridges lead over dry', async () => {
  const w = await townOnce('vrakuna'), river = w.mapData.areas.find((a) => a.kind === 'water' && a.name === LITTLE_DANUBE)!, { lakes } = w;
  expect(lakes.still(river)).toBe(false);
  const [a, b] = BLUE_BRIDGE, mid = { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2 };
  expect(w.onDeck(mid.x, mid.z, 20), 'on the blue footbridge').toBe(true);
  expect(w.floorHeight(mid.x, mid.z, 20)).toBeGreaterThan(1.5);
  expect(lakes.depth(mid.x, mid.z), 'beneath it').toBeGreaterThan(1.6);
  // Ten metres beside it one swims
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (k: number) => lakes.depth(mid.x + ((b[1] - a[1]) / l) * k, mid.z - ((b[0] - a[0]) / l) * k);
  expect(Math.min(at(10), at(-10))).toBeGreaterThan(1.6);
  expect(w.mapData.roads.some((r) => r.name === 'Hradská' && r.open?.length)).toBe(true);
}, 60000);
