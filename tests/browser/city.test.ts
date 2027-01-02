import { afterEach, describe, expect, inject, it } from 'vitest';
import { openGame, type Opened } from './open';

interface Spot { x: number; z: number; yaw: number }
interface City {
  town: { id: string };
  belts: (Spot & { hd: number })[];
  cellars: { id: string; gate: Spot; foot: Spot }[];
  cellarAt(x: number, z: number): unknown;
  roomAt(x: number, z: number): { id: string } | null;
  floorHeight(x: number, z: number, y?: number): number;
}
interface Flyer { x: number; y: number; z: number; yaw: number; speed: number; hp: number; rotor?: { spool: number }; spec: { kind: string } }

let game: Opened | null = null;
afterEach(async () => {
  await game?.browser.close();
  game = null;
});
async function open(town: string): Promise<Opened> {
  game = await openGame(inject('url'), { town, cash: 500, day: 1 });
  await game.page.evaluate(() => { document.getElementById('btn-play')!.click(); window.pass(0.2); });
  return game;
}

describe('in the city', () => {
  it('a car drives down under the shopping centre and out again, and the escalator takes one up', async () => {
    const { page } = await open('petrzalka');
    const seen = await page.evaluate(() => {
      const g = window.game, w = g.world as unknown as City, [c] = w.cellars, far = g as unknown as { climbInto(v: unknown): void }, out: Record<string, unknown> = {};
      g.dayNight.set(12);
      const ahead = (p: Spot, d: number) => ({ x: p.x + Math.sin(p.yaw) * d, z: p.z + Math.cos(p.yaw) * d });
      const at = ahead(c.gate, 9), car = g.vehicleSystem.spawnVehicle('fabia', at.x, at.z, c.gate.yaw + Math.PI, 0x3060a0, 'BA123GA') as unknown as Flyer;
      far.climbInto(car);
      const press = (k: string, sec: number) => { g.keys.add(k); window.pass(sec); g.keys.clear(); };
      press('KeyW', 2.2);
      window.pass(2);
      out.below = w.cellarAt(car.x, car.z) !== null;
      out.cars = g.vehicleSystem.vehicles.filter((v) => w.cellarAt(v.x, v.z)).length;
      // Round, and up the ramp
      const back = ahead(c.foot, 9);
      Object.assign(car, { ...back, yaw: c.foot.yaw + Math.PI, speed: 0 });
      press('KeyW', 2.2);
      window.pass(2);
      out.light = w.cellarAt(car.x, car.z) === null && Math.hypot(car.x - c.gate.x, car.z - c.gate.z) < 25;
      // On foot: somebody who only stands on the stairs arrives on the other floor
      g.command('KeyF');
      const s = g.playerPeds.state as unknown as { x: number; y: number; z: number; inVehicle: boolean };
      out.floors = w.belts.slice(0, 2).map((b) => {
        const from = ahead(b, 0.4 - b.hd), high = w.floorHeight(from.x, from.z, 4.6);
        Object.assign(s, { ...from, y: high > 3 ? high : w.floorHeight(from.x, from.z, 0.2) });
        const y0 = s.y;
        window.pass(b.hd * 2);
        return [Math.round(y0), Math.round(s.y)];
      });
      out.foot = !s.inVehicle;
      return out;
    });
    expect(seen).toMatchObject({ below: true, light: true, foot: true });
    expect(seen.cars).toBeGreaterThan(8);
    const floors = seen.floors as [number, number][];
    expect(floors.map(([a, b]) => Math.sign(b - a)).sort()).toEqual([-1, 1]);
  }, 90000);

  it('the helicopter is stolen at the airport, gets up, and flies on into the next borough', async () => {
    const { page } = await open('trnavka');
    const up = await page.evaluate(() => {
      const g = window.game, v = g.vehicleSystem.vehicles.find((q) => (q as unknown as Flyer).rotor) as unknown as Flyer;
      g.dayNight.set(12);
      Object.assign(g.playerPeds.state, { x: v.x - 2.5, z: v.z + 2.5 });
      window.pass(0.4);
      const offer = document.getElementById('interaction-text')!.textContent;
      g.command('KeyF');
      window.pass(0.3);
      const stars = g.wantedLevel;
      g.keys.add('Space');
      window.pass(9);
      g.keys.clear();
      // Nobody gets out up there
      g.command('KeyF');
      window.pass(0.2);
      return { offer, stars, y: v.y, inside: (g.activeVehicle as unknown as Flyer | null) === v, says: document.getElementById('interaction-text')!.textContent };
    });
    expect(up.offer).toContain('Vrtuľník');
    expect(up.stars).toBe(3);
    expect(up.y).toBeGreaterThan(25);
    expect(up.inside).toBe(true);
    expect(up.says).toMatch(/\d+ m/);
    await Promise.all([page.waitForEvent('load', { timeout: 20000 }), page.evaluate(() => {
      const g = window.game;
      Object.assign(g.activeVehicle!, { x: 19827, z: 34540, yaw: 0, speed: 40, y: 60 });
      g.keys.add('KeyW');
      window.pass(2.5);
      g.keys.clear();
    })]);
    await page.waitForFunction(() => (window.game as unknown as { started?: boolean } | undefined)?.started, null, { timeout: 40000 });
    const there = await page.evaluate(() => { window.pass(0.5); const g = window.game, v = g.activeVehicle as unknown as Flyer | null; return { town: (g.world as unknown as City).town.id, kind: v?.spec.kind, y: v?.y ?? 0, spool: v?.rotor?.spool }; });
    expect(there).toMatchObject({ town: 'vrakuna', kind: 'helicopter', spool: 1 });
    expect(there.y).toBeGreaterThan(40);
  }, 120000);
});
