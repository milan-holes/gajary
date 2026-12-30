import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { openGame } from './open';

/** Days in the village: lunch at the school, Sunday mass, the barber, the cemetery, snow, and the ambulance. */
interface Spot { x: number; z: number }
interface Scene { yaw: number; L: number; souls: unknown[]; blessed: number; seats: (Spot & { yaw: number })[]; at(a: number, b: number): [number, number]; pew(row: number, side: number): [number, number]; panel(): { line?: string } | null }
interface Patient extends Spot { role: string; child: boolean; tended: boolean; aboard: boolean; knockedDown: number; hp: number }
interface Days {
  activities: {
    prompt(x: number, z: number, yaw: number, driving: boolean): { text: string } | null;
    daily: { scenes: Scene[] };
    snow: { balls: number; men: unknown[] };
    ambulance: { at: { phase: string; car: { isPlayer: boolean; siren?: boolean; spec: { kind: string } } | null; patients: number }; call(p: Patient): void; siren(x: number, z: number): number };
  };
  world: { barber: { yaw: number; chairs: Spot[] }; mapData: { graves: { yaw: number; slabs: [number, number][] }; pois: { kind: string; name: string }[] }; resolveCircleCollision(x: number, z: number, r: number): { hit: boolean }; floorHeight(x: number, z: number): number };
  playerPeds: { peds: Patient[]; carrying: string | null };
}
let browser: Browser, page: Page, faults: string[];

beforeAll(async () => {
  ({ browser, page, faults } = await openGame(inject('url'), { spawn: 'coop', people: 28, weather: 'clear' }));
  await page.click('#btn-play');
});
afterAll(async () => { await browser?.close(); });

describe('days in the village', () => {
  it('has lunch at the school canteen on a weekday', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, d = g as unknown as Days, s = g.playerPeds.state, c = d.activities.daily.scenes.find((q) => q.constructor.name.includes('Canteen'))!;
      const go = (x: number, z: number, yaw: number) => { Object.assign(s, { x, z, y: 0.12, yaw }); g.cameraYaw = yaw; window.pass(0.4); };
      g.dayNight.day = 5;
      g.dayNight.set(11.2);
      g.cash = 100;
      go(...c.at(5.5, 17), c.yaw);
      window.pass(1);
      const menu = d.activities.prompt(s.x, s.z, s.yaw, false)?.text;
      g.command('KeyF');
      window.pass(0.5);
      const cash = g.cash, tray = d.playerPeds.carrying, seat = c.seats[4];
      s.hp = 50;
      go(seat.x, seat.z, seat.yaw);
      g.command('KeyF');
      window.pass(11);
      const hp = s.hp;
      g.command('KeyF');
      window.pass(0.3);
      return { menu, cash, tray, hp, after: d.playerPeds.carrying };
    });
    expect(r.menu).toMatch(/€/);
    expect(r).toMatchObject({ cash: 98, tray: 'box', after: null });
    expect(r.hp).toBeGreaterThan(50);
  });

  it('kneels at mass on Sunday among people from the village', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, d = g as unknown as Days, s = g.playerPeds.state, m = d.activities.daily.scenes.find((q) => q.constructor.name.includes('Mass'))!;
      g.dayNight.day = 9;
      g.dayNight.set(10.2);
      const [x, z] = m.at(...m.pew(2, 1.55));
      Object.assign(s, { x, z, y: 0.2 });
      window.pass(0.6);
      const text = d.activities.prompt(s.x, s.z, 0, false)?.text;
      g.command('KeyF');
      window.pass(20);
      const line = m.panel()?.line;
      g.command('KeyF');
      window.pass(0.3);
      return { people: m.souls.length, text, line };
    });
    expect(r.people).toBeGreaterThanOrEqual(12);
    expect(r.text).toBeTruthy();
    expect(r.line).toBeTruthy();
  });

  it('walks into FUČO by the steps on Športová, not from Skuteckého', async () => {
    const r = await page.evaluate(() => {
      const w = (window.game as unknown as Days).world, [ax, az, ux, uz] = [0.9659, 0.2588, 0.2588, -0.9659];
      // Metres along Skuteckého and along Športová from the corner of the house
      const go = (from: [number, number], to: [number, number]) => {
        let hits = 0;
        const floors: number[] = [];
        for (let i = 0; i <= 40; i++) {
          const d = from[0] + ((to[0] - from[0]) * i) / 40, t = from[1] + ((to[1] - from[1]) * i) / 40, x = 162.47 + ax * d + ux * t, z = -42.72 + az * d + uz * t;
          if (w.resolveCircleCollision(x, z, 0.3).hit) hits++;
          floors.push(w.floorHeight(x, z));
        }
        return { hits, up: Math.max(...floors.slice(1).map((y, i) => y - floors[i])), end: floors[40] };
      };
      return { door: go([-3, 1.68], [2, 1.68]), corner: go([4.5, -3], [4.5, 1.5]), name: w.mapData.pois.find((p) => p.kind === 'barber')?.name };
    });
    expect(r.door.hits).toBe(0);
    expect(r.door.up).toBeLessThan(0.25);
    expect(r.door.end).toBeCloseTo(0.55, 2);
    expect(r.corner.hits).toBeGreaterThan(0);
    expect(r.name).toBe('FUČO Barber Studio');
  });

  it('gets a mohawk at the barber and keeps it', async () => {
    await page.evaluate(() => {
      const g = window.game, d = g as unknown as Days, p = d.world.barber, [c] = p.chairs;
      g.dayNight.day = 5;
      g.dayNight.set(11);
      g.cash = 100;
      Object.assign(g.playerPeds.state, { x: c.x - Math.sin(p.yaw) * 1.1, z: c.z - Math.cos(p.yaw) * 1.1, y: 0.15, yaw: p.yaw });
      window.pass(1);
      g.command('KeyF');
      window.pass(0.3);
    });
    await page.click('#cut-mohawk');
    await page.click('#barber-go');
    const r = await page.evaluate(() => {
      window.pass(6);
      window.game.command('KeyF');
      window.pass(0.5);
      return { cash: window.game.cash, cuts: (JSON.parse(localStorage.getItem('gta-gajary-settings')!) as { cuts: string }).cuts };
    });
    expect(r.cash).toBeLessThan(100);
    expect(r.cuts).toContain('mohawk');
  });

  it('lights a candle on a grave at night, with a torch in the hand', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, d = g as unknown as Days, s = g.playerPeds.state, [x, z] = d.world.mapData.graves.slabs[400];
      g.dayNight.set(22.5);
      g.cash = 50;
      Object.assign(s, { x: x + 0.3, z: z + 0.2, y: 0 });
      window.pass(1);
      g.command('KeyF');
      window.pass(2.5);
      g.command('KeyH');
      window.pass(0.3);
      g.weatherNow(0.03, 1);
      const lit = (g.playerPeds as unknown as { lit: number | null }).lit !== null;
      g.command('KeyH');
      return { cash: g.cash, graves: (JSON.parse(localStorage.getItem('gta-gajary-settings')!) as { graves: string }).graves, lit };
    });
    expect(r.cash).toBe(49);
    expect(r.graves).toMatch(/^\d+\.c\.\d+/);
    expect(r.lit).toBe(true);
  });

  it('shines where the player faces, not where the camera turns; through their own eyes where they look', async () => {
    const r = await page.evaluate(() => {
      const g = window.game as unknown as { command(c: string): void; cameraYaw: number; cameraPitch: number; weatherNow(dt: number, t: number): void; fastTravel(x: number, z: number, l: string, yaw?: number): void; playerPeds: { state: { yaw: number } }; dayNight: { set(h: number): void; torch: { from: { x: number; y: number; z: number }; to: { x: number; y: number; z: number } } | null } };
      g.dayNight.set(22.5);
      g.fastTravel(-40, 30, '', 1);
      window.pass(0.3);
      g.command('KeyH');
      const beam = (yaw: number, pitch: number) => {
        Object.assign(g, { cameraYaw: yaw, cameraPitch: pitch });
        window.pass(0.2);
        g.weatherNow(0.03, 1);
        const { from, to } = g.dayNight.torch!;
        return [Math.atan2(to.x - from.x, to.z - from.z) - g.playerPeds.state.yaw, to.y - from.y].map((v) => Math.round(v * 10) / 10 + 0);
      };
      const ahead = beam(1, 0.28), aside = beam(3, 0.9);
      g.command('KeyC');
      const own = beam(2, 0.5);
      for (let i = 0; i < 3; i++) g.command('KeyC');
      g.command('KeyH');
      return { ahead, aside, own, yaw: g.playerPeds.state.yaw };
    });
    expect(r.aside).toEqual(r.ahead);
    expect(Math.abs(r.ahead[0])).toBeLessThan(0.15);
    expect(Math.abs(r.own[0])).toBeLessThan(0.15);
    expect(r.own[1]).toBeLessThan(r.ahead[1] - 2);
    expect(r.yaw).toBeCloseTo(2);
  });

  it('calls the ambulance for somebody knocked down, which takes them to the health centre', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, d = g as unknown as Days, s = g.playerPeds.state, { ambulance } = d.activities;
      g.dayNight.set(13);
      Object.assign(s, { x: -30, z: 40, y: 0 });
      window.pass(0.5);
      const p = d.playerPeds.peds.find((q) => q.role === 'villager' && !q.child && !q.knockedDown)!;
      Object.assign(p, { x: s.x, z: s.z + 0.95, hp: 1, idle: 5, brave: false });
      g.cameraYaw = 0;
      g.command('KeyQ');
      window.pass(0.6);
      const called = p.tended, seen = new Set<string>();
      let siren = Infinity;
      for (let t = 0; t < 80 && (p.tended || p.aboard); t += 0.5) {
        window.pass(0.5);
        seen.add(ambulance.at.phase);
        siren = Math.min(siren, ambulance.siren(s.x, s.z));
      }
      window.pass(1);
      return { called, seen: [...seen], siren, home: Math.hypot(p.x - 75, p.z + 64), up: p.knockedDown <= 0, hp: p.hp };
    });
    expect(r.called).toBe(true);
    expect(r.seen).toEqual(expect.arrayContaining(['coming', 'fetch', 'lift', 'back', 'load', 'leaving']));
    expect(r.siren).toBeLessThan(60);
    expect(r.home).toBeLessThan(12);
    expect(r).toMatchObject({ up: true, hp: 100 });
  });

  it('lets the player steal it, and whoever lies there gets up alone', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, d = g as unknown as Days, s = g.playerPeds.state, { ambulance } = d.activities;
      g.wantedLevel = 0;
      Object.assign(s, { x: -30, z: 40, y: 0, hp: 100 });
      for (let t = 0; t < 40 && ambulance.at.phase !== 'idle'; t += 0.5) window.pass(0.5);
      const p = d.playerPeds.peds.find((q) => q.role === 'villager' && !q.child && !q.tended && !q.knockedDown)!;
      Object.assign(p, { x: s.x, z: s.z + 4, knockedDown: 6 });
      ambulance.call(p);
      for (let t = 0; t < 40 && ambulance.at.phase !== 'fetch'; t += 0.25) window.pass(0.25);
      const car = ambulance.at.car as unknown as (Spot & { yaw: number }) | null;
      if (!car) return null;
      Object.assign(s, { x: car.x + Math.cos(car.yaw) * 1.8, z: car.z - Math.sin(car.yaw) * 1.8 });
      window.pass(0.1);
      g.command('KeyF');
      window.pass(0.3);
      const mine = (g.activeVehicle as unknown as { spec: { kind: string } } | null)?.spec.kind, { phase } = ambulance.at;
      window.pass(9);
      const { knockedDown, tended } = p;
      g.activeVehicle!.speed = 0;
      g.command('KeyF');
      return { mine, phase, up: knockedDown <= 0, tended };
    });
    expect(r).toEqual({ mine: 'ambulance', phase: 'stranded', up: true, tended: false });
  });

  it('builds a snowman when there is snow', async () => {
    // Clear, cloudy, rain, snow
    await page.evaluate(() => { for (let i = 0; i < 3; i++) window.game.command('KeyM'); });
    const r = await page.evaluate(() => {
      const g = window.game, d = g as unknown as Days, { snow } = d.activities;
      g.wantedLevel = 0;
      // On the grass: beside the street F would now and then offer a car that has just stopped there
      Object.assign(g.playerPeds.state, { x: -8, z: 28, y: 0 });
      for (let i = 0; i < 90; i++) { window.pass(0.3); g.weatherNow(0.3, i); }
      for (let i = 0; i < 6; i++) { g.command('KeyF'); window.pass(1.4); }
      return { balls: snow.balls, men: snow.men.length };
    });
    expect(r.balls).toBeGreaterThan(0);
    expect(r.men).toBe(1);
  });

  it('without a fault in the console', () => {
    expect(faults).toEqual([]);
  });
});
