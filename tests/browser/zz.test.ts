import { expect, inject, it } from 'vitest';
import { openGame } from './open';
it('dbg', async () => {
  const { browser, page } = await openGame(inject('url'), {});
  await page.click('#btn-play');
  await page.evaluate(() => { window.pass(0.2); window.game.fastTravel(24, 30, 'park'); window.pass(0.3); });
  await page.keyboard.down('Space');
  console.log(JSON.stringify(await page.evaluate(() => { const s = window.game.playerPeds.state, o = []; for (let i = 0; i < 34; i++) { window.pass(1 / 31); o.push([+s.x.toFixed(1), +s.y.toFixed(2), +s.z.toFixed(1)]); } return o; })));
  await page.keyboard.up('Space');
  console.log(JSON.stringify(await page.evaluate(() => {
    const g = window.game, out: unknown[] = [];
    g.fastTravel(24, 38, 'park');
    for (let a = 0; a < 6.28; a += 0.4) { let wall = 0; for (let d = 45; d > 5; d -= 0.5) if (g.world.resolveCircleCollision(Math.sin(a) * d, Math.cos(a) * d, 1.4).hit) { wall = d; break; } out.push([+a.toFixed(1), wall]); }
    const car = g.vehicleSystem.spawnVehicle('octavia', 24, 50, Math.PI, 0x3060a0, 'MA 123 AB');
    Object.assign(g.playerPeds.state, { x: car.x + 1.7, z: car.z });
    window.pass(0.05); g.command('KeyF');
    out.push(g.activeVehicle?.spec.kind, g.activeVehicle === car);
    const m = g.activeVehicle!; m.speed = 20;
    for (let i = 0; i < 12; i++) { window.pass(0.1); out.push([+m.x.toFixed(1), +m.z.toFixed(1), +m.speed.toFixed(1), g.vehicleSystem.damage.has(m), Math.round(m.hp)]); }
    return out;
  })));
  await browser.close(); expect(1).toBe(1);
}, 110000);
