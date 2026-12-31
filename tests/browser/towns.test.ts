import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { openGame, type Opened } from './open';

interface Train { wait: number; cars: { x: number; z: number }[] }
/** Parts of the game only these tests look at. */
interface Far {
  world: { town: { id: string; links: { to: string }[] }; exits: { x: number; z: number; yaw: number }[] };
  bus: { stops: { name: string }[]; lines: { runs: { s: number }[]; edge: number }[] };
  riding: { x: number; z: number } | null;
  trains: { on: Train | null; list: Train[] };
  climbInto(v: unknown): void;
}

let game: Opened;
/** What happens in `act` leads to another place, whose map the page then loads. */
async function travel(act: () => void): Promise<string> {
  const { page } = game;
  await Promise.all([page.waitForEvent('load', { timeout: 20000 }), page.evaluate(act)]);
  await page.waitForFunction(() => (window.game as unknown as { started?: boolean } | undefined)?.started, null, { timeout: 40000 });
  return page.evaluate(() => { window.pass(0.3); return (window.game as unknown as Far).world.town.id; });
}

beforeAll(async () => {
  game = await openGame(inject('url'), { town: 'gajary', cash: 100 });
  await game.page.evaluate(() => { document.getElementById('btn-play')!.click(); window.pass(0.2); });
}, 90000);
afterAll(async () => {
  await game?.browser.close();
});

describe('from place to place', () => {
  it('the road to Kostolište goes on there, in the same car', async () => {
    expect(await travel(() => {
      const g = window.game, far = g as unknown as Far, [e] = far.world.exits, car = g.vehicleSystem.spawnVehicle('sport', e.x, e.z, e.yaw + Math.PI, 0x112233, 'MA-321TT');
      g.dayNight.set(9);
      far.climbInto(car);
      g.keys.add('KeyW');
      window.pass(4);
      g.keys.clear();
    })).toBe('kostoliste');
    const at = await game.page.evaluate(() => { const g = window.game, v = g.activeVehicle as unknown as { spec: { kind: string }; plate: string; x: number; z: number }; return { kind: v.spec.kind, plate: v.plate, x: v.x, hour: g.dayNight.hour }; });
    expect(at).toMatchObject({ kind: 'sport', plate: 'MA-321TT' });
    expect(at.x).toBeLessThan(3430);
    expect(at.hour).toBeGreaterThan(9);
    expect(at.hour).toBeLessThan(9.4);
  }, 70000);

  it('nothing of Gajary goes on elsewhere: no missions, no feast', async () => {
    const seen = await game.page.evaluate(() => { const g = window.game; g.command('KeyN'); window.pass(6); return { mission: g.missions.activeMission, feast: g.activities.feasts.now, card: document.getElementById('mission-box')!.classList.contains('hidden') }; });
    expect(seen).toEqual({ mission: null, feast: null, card: true });
  });

  it('bus 260 takes its passenger to Malacky', async () => {
    expect(await travel(() => {
      const g = window.game, far = g as unknown as Far & { board(v: unknown, stop: unknown): void; bus: { enter(from: string, no: string): unknown; stops: unknown[] } };
      if (g.activeVehicle) g.command('KeyF');
      const v = far.bus.enter('gajary', '260');
      far.board(v, far.bus.stops[0]);
      for (let i = 0; i < 400 && far.riding; i++) window.pass(1);
    })).toBe('malacky');
    const aboard = await game.page.evaluate(() => { const r = (window.game as unknown as Far).riding; return r && { x: r.x }; });
    expect(aboard!.x).toBeLessThan(5620);
    expect(await game.text('hud')).toContain('Družstevná');
  }, 90000);

  it('one gets on the train at the station, and off it only there', async () => {
    const seen = await game.page.evaluate(() => {
      const g = window.game, far = g as unknown as Far & { leaveBus(stop: null): void };
      far.leaveBus(null);
      const cash = g.cash;
      for (let i = 0; i < 500 && !far.trains.list.some((t) => t.wait > 5); i++) window.pass(0.5);
      const t = far.trains.list.find((q) => q.wait > 5)!, c = t.cars[1];
      Object.assign(g.playerPeds.state, { x: c.x + 2.3, z: c.z, y: 0.4 });
      window.pass(0.1);
      const offer = document.getElementById('interaction-text')!.textContent;
      g.command('KeyF');
      window.pass(0.1);
      const on = far.trains.on === t, paid = cash - g.cash;
      window.pass(22);
      g.command('KeyF');
      const still = far.trains.on !== null;
      return { offer, on, paid, still };
    });
    expect(seen.offer).toContain('Nastúpiť do vlaku');
    expect(seen).toMatchObject({ on: true, paid: 2, still: true });
  }, 60000);

  it('the big map leads home', async () => {
    expect(await travel(() => window.game.fastTravel(-16, 32, 'Kostol', 0))).toBe('gajary');
    const s = await game.page.evaluate(() => window.game.playerPeds.state);
    expect(Math.hypot(s.x + 16, s.z - 32)).toBeLessThan(3);
    expect(game.faults).toEqual([]);
  }, 70000);
});
