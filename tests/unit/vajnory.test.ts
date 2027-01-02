import { expect, it } from 'vitest';
import { MEADOW } from '../../src/world/places/Vajnory';
import { checkRooms, checkTown, townOnce } from './town-checks';

checkTown(['vajnory']);
checkRooms(['vajnory']);

it('the old airfield is a meadow: no house, wall or fence stands on it', async () => {
  const w = await townOnce('vajnory');
  for (let x = -40; x <= 40; x += 5) for (let z = -60; z <= 20; z += 5) expect(w.mapData.buildings.some((b) => Math.hypot(b.cx - MEADOW.x - x, b.cz - MEADOW.z - z) < 8), `${x}, ${z}`).toBe(false);
}, 60000);
