import { expect, it } from 'vitest';
import { COLUMN } from '../../src/world/landmarks/Biskupice';
import { checkRooms, checkTown, townOnce } from './town-checks';

checkTown(['podunajske-biskupice']);
checkRooms(['podunajske-biskupice']);

it('the column stands free on the square, clear of houses and carriageways', async () => {
  const w = await townOnce('podunajske-biskupice');
  for (const r of w.mapData.roads) if (r.drivable) for (const [x, z] of r.pts) expect(Math.hypot(x - COLUMN.x, z - COLUMN.z), r.name).toBeGreaterThan(r.width / 2 + 5);
  expect(w.mapData.buildings.every((b) => Math.hypot(b.cx - COLUMN.x, b.cz - COLUMN.z) > 12)).toBe(true);
}, 60000);
