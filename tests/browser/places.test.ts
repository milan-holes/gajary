import { afterEach, describe, expect, inject, it } from 'vitest';
import { openGame, type Opened } from './open';

interface Errand { x: number; z: number; sk: string; strokes?: number; seconds?: number; does?: string }
interface Venue { id: string; middle: { x: number; z: number }; hours?: [number, number]; people: unknown[]; errands: Errand[]; outdoor?: boolean }
interface World { venues: Venue[]; rooms: { id: string; pts: [number, number][] }[]; rinks: { x: number; z: number }[]; town: { zones: { kind: string; x: number; z: number }[] }; floorHeight(x: number, z: number): number }
declare global { interface Window { visit(x: number, z: number, hour: number): string } }

let game: Opened | null = null;
afterEach(async () => {
  await game?.browser.close();
  game = null;
});

async function open(town: string): Promise<Opened> {
  game = await openGame(inject('url'), { town, cash: 5000, day: 1 });
  await game.page.evaluate(() => {
    document.getElementById('btn-play')!.click();
    window.pass(0.2);
    // Puts the player there at that hour; answers with what the game offers
    window.visit = (x, z, hour) => {
      const g = window.game;
      if (Math.abs(g.dayNight.hour - hour) > 1) g.dayNight.set(hour);
      Object.assign(g.playerPeds.state, { x, z, y: (g.world as unknown as World).floorHeight(x, z) });
      window.pass(0.35);
      return document.getElementById('interaction-text')!.textContent ?? '';
    };
  });
  return game;
}

/** Everything there is to do is offered where it is, and people are around. */
const everywhere = (g: Opened) => g.page.evaluate(() => {
  const w = window.game.world as unknown as World, wrong: string[] = [];
  let people = 0;
  for (const v of w.venues) for (const e of v.errands) {
    const hour = v.hours ? Math.min(20, (v.hours[0] + Math.min(v.hours[1], v.hours[0] + 12)) / 2) : 12, said = window.visit(e.x, e.z, hour);
    if (!said.includes(e.sk)) wrong.push(`${v.id}: "${e.sk}" is not offered but "${said}"`);
    people += [...window.game.activities.daily.open].some((s) => Math.hypot(s.middle.x - v.middle.x, s.middle.z - v.middle.z) < 1 && s.cast.length === v.people.length) ? 1 : 0;
  }
  return { wrong, people, all: w.venues.reduce((n, v) => n + v.errands.length, 0) };
});

describe('places one can enter', () => {
  it('Malacky: everything is offered; ticket, hotel, police, ice and petrol work', async () => {
    const g = await open('malacky'), seen = await everywhere(g);
    expect(seen.wrong).toEqual([]);
    expect(seen.people).toBe(seen.all);
    const done = await g.page.evaluate(() => {
      const { game } = window, w = game.world as unknown as World, at = (id: string, does: string) => w.venues.find((v) => v.id === id)!.errands.find((e) => e.does === does)!;
      const run = (id: string, does: string, hour: number) => { const e = at(id, does), cash = game.cash; window.visit(e.x, e.z, hour); game.command('KeyF'); window.pass((e.seconds ?? 0) + 1); return cash - game.cash; };
      const fine = run('police', 'forgive', 12), slept = run('police', 'morning', 22), morning = game.dayNight.hour;
      const [r] = w.rinks;
      window.visit(r.x, r.z, 12);
      game.command('KeyF');
      window.pass(1);
      const skating = game.activities.winter.skating;
      game.command('KeyF');
      const pump = w.town.zones.find((q) => q.kind === 'fuel')!;
      const car = game.vehicleSystem.spawnVehicle('octavia', pump.x + 9, pump.z, 0, 0x336699, 'MA-111AA');
      window.visit(pump.x + 11, pump.z, 12);
      (game as unknown as { climbInto(v: unknown): void }).climbInto(car);
      car.hp = 40;
      const cash = game.cash;
      Object.assign(car, { x: pump.x, z: pump.z, speed: 0 });
      window.pass(1.5);
      return { fine, slept, morning, skating, hp: car.hp, fuel: cash - game.cash };
    });
    expect(done).toMatchObject({ fine: 60, slept: 0, skating: true, fuel: 20 });
    expect(done.morning).toBeGreaterThan(6);
    expect(done.morning).toBeLessThan(9);
    expect(done.hp).toBeGreaterThan(90);
    expect(g.faults).toEqual([]);
  }, 100000);

  it('Kostolište: everything is offered; milking takes good timing and pays', async () => {
    const g = await open('kostoliste'), seen = await everywhere(g);
    expect(seen.wrong).toEqual([]);
    const milk = await g.page.evaluate(() => {
      const { game } = window, w = game.world as unknown as World, e = w.venues.find((v) => v.id === 'barn')!.errands.find((q) => q.strokes)!, cash = game.cash;
      window.visit(e.x, e.z, 12);
      game.command('KeyF');
      const scene = [...game.activities.daily.open].find((s) => (s as unknown as { busy: boolean }).busy) as unknown as { doing: { t: number; done: number } | null; heave(): void };
      // Never at the wrong moment
      let presses = 0;
      for (let i = 0; i < 1500 && scene.doing; i++) {
        const d = scene.doing, way = Math.max(0.5, 0.95 - d.done * 0.035);
        if (Math.abs(Math.sin((d.t / way) * (Math.PI / 2))) < 0.2) { scene.heave(); presses++; }
        window.pass(0.05);
      }
      return { earned: game.cash - cash, presses };
    });
    expect(milk.earned).toBe(14);
    expect(milk.presses).toBeGreaterThanOrEqual(8);
    expect(g.faults).toEqual([]);
  }, 60000);

  it('Jakubov: everything is offered on a school day', async () => {
    const g = await open('jakubov');
    // The school is shut at weekends
    await g.page.evaluate(() => { const c = window.game.dayNight; while ((c.day - 1) % 7 !== 2) c.jump(1, 8); window.pass(0.3); });
    const seen = await everywhere(g);
    expect(seen.wrong).toEqual([]);
    expect(g.faults).toEqual([]);
  }, 60000);

  it('Stupava: everything is offered; treading cabbage takes good timing and pays', async () => {
    const g = await open('stupava'), seen = await everywhere(g);
    expect(seen.wrong).toEqual([]);
    const earned = await g.page.evaluate(() => {
      const { game } = window, w = game.world as unknown as World, e = w.venues.find((v) => v.id === 'amphitheatre')!.errands.find((q) => q.strokes)!, cash = game.cash;
      window.visit(e.x, e.z, 12);
      game.command('KeyF');
      const scene = [...game.activities.daily.open].find((s) => (s as unknown as { busy: boolean }).busy) as unknown as { doing: { t: number; done: number } | null; heave(): void };
      for (let i = 0; i < 1500 && scene.doing; i++) {
        const d = scene.doing, way = Math.max(0.5, 0.95 - d.done * 0.035);
        if (Math.abs(Math.sin((d.t / way) * (Math.PI / 2))) < 0.2) scene.heave();
        window.pass(0.05);
      }
      return game.cash - cash;
    });
    expect(earned).toBe(18);
    expect(g.faults).toEqual([]);
  }, 80000);

  it('Marianka: everything is offered; the water of the Holy Well heals', async () => {
    const g = await open('marianka'), seen = await everywhere(g);
    expect(seen.wrong).toEqual([]);
    const hp = await g.page.evaluate(() => {
      const { game } = window, w = game.world as unknown as World, e = w.venues.find((v) => v.id === 'well')!.errands[0], s = game.playerPeds.state as unknown as { hp: number };
      s.hp = 20;
      window.visit(e.x, e.z, 12);
      game.command('KeyF');
      window.pass((e.seconds ?? 0) + 1);
      return s.hp;
    });
    expect(hp).toBeGreaterThan(70);
    expect(g.faults).toEqual([]);
  }, 60000);
});
