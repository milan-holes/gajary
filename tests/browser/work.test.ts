import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { openGame, type Opened } from './open';

let o: Opened;
interface Spot { x: number; z: number }
/** The parts of the game that belong to work and league. */
interface Work {
  cash: number; lit: number; activeVehicle: object | null;
  dayNight: { day: number; hour: number; flood: number };
  playerPeds: { state: Spot & { yaw: number }; perch: object | null; carrying: string | null };
  activities: { drinking: { level: number } };
  match: { running: boolean; benched: boolean; left: number; score: [number, number]; rival: { name: string } | null; men: { extra: boolean; body: { root: { visible: boolean } } }[] };
  season: { drilling: boolean; sitting: boolean; use(x: number, z: number): boolean; staff: { coach: Spot; judgeAt: { along: number; across: number }; subs: { body: { root: { visible: boolean } } }[]; coaches: object[] }; training: { phase: string } };
  jobs: { busy: boolean; goal: Spot | null; use(x: number, z: number): boolean; panel(): { line: string } | null; pizza: { order: Spot | null; customer: object | null }; garbage: { running: boolean; held: object | null; lifting: object | null; mate: Spot & { bin: object | null }; due: Set<Spot>; gone: Set<object>; truck(): Spot & { yaw: number; speed: number }; spot(v: Spot, dx: number, dz: number): Spot } };
  fastTravel(x: number, z: number, label: string, yaw?: number): void;
  command(code: string): void;
  toggleEnterExitVehicle(): void;
}

beforeAll(async () => { o = await openGame(inject('url')); await o.page.waitForFunction(() => (window.game as unknown as Work)?.jobs !== undefined, null, { timeout: 60_000 }); });
afterAll(() => o.browser.close());

describe('the football club', () => {
  it('has a referee, trainers and substitutes at a match, and floodlights in the dark', async () => {
    const r = await o.page.evaluate(() => {
      const g = window.game as unknown as Work;
      Object.assign(g.dayNight, { day: 1, hour: 12 });
      g.fastTravel(-115, -553, '', 0);
      window.pass(1);
      const day = g.lit, seen = g.season.staff.subs.filter((s) => s.body.root.visible).length, before = { ...g.season.staff.judgeAt };
      window.pass(6);
      const ran = Math.hypot(g.season.staff.judgeAt.along - before.along, g.season.staff.judgeAt.across - before.across);
      g.dayNight.hour = 21.4;
      window.pass(4);
      const night = [g.lit, g.dayNight.flood];
      g.dayNight.hour = 22.5;
      window.pass(4);
      return { day, seen, ran, coaches: g.season.staff.coaches.length, night, over: g.lit };
    });
    expect(r).toMatchObject({ day: 0, seen: 8, coaches: 2, over: 0 });
    expect(r.ran).toBeGreaterThan(1);
    expect(r.night[0]).toBe(1);
    expect(r.night[1]).toBeGreaterThan(0.9);
  });

  it('signs the player on, leaves a drunk on the bench, calls them in and writes the result into the table', async () => {
    const r = await o.page.evaluate(() => {
      const g = window.game as unknown as Work, s = g.playerPeds.state, press = (id: string) => document.getElementById(id)!.click(), dice = Math.random;
      const beside = () => { const c = g.season.staff.coach; Object.assign(s, { x: c.x + 1, z: c.z }); return g.season.use(s.x, s.z); };
      Object.assign(g.dayNight, { day: 1, hour: 12 });
      window.pass(1);
      const cash = g.cash, talks = beside();
      press('btn-pro');
      const signed = g.cash - cash;
      press('btn-wait');
      const at = [g.dayNight.day, g.dayNight.hour];
      g.activities.drinking.level = 1;
      window.pass(0.2);
      beside();
      press('btn-duty');
      window.pass(1);
      const bench = { sits: g.season.sitting, runs: g.match.running, sub: g.match.men.find((m) => m.extra)!.body.root.visible, rival: g.match.rival!.name };
      Math.random = () => 0;
      window.pass(30);
      Math.random = dice;
      const on = { sits: g.season.sitting, benched: g.match.benched, perch: g.playerPeds.perch };
      g.match.score = [3, 1];
      g.match.left = 0.2;
      window.pass(1);
      g.activities.drinking.level = 0;
      const saved = JSON.parse(localStorage.getItem('gta-gajary-settings')!) as { scores: string; trust: number };
      return { talks, signed, at, bench, on, saved: saved.scores, running: g.match.running };
    });
    expect(r).toMatchObject({ talks: true, signed: 150, at: [2, 15.25], bench: { sits: true, runs: true, sub: true }, on: { sits: false, benched: false, perch: null }, saved: '3:1', running: false });
    expect(r.bench.rival).not.toMatch(/Gajary/);
  });

  it('shows the real table, newest first from the server', async () => {
    await o.page.evaluate(() => { const g = window.game as unknown as Work, c = g.season.staff.coach; Object.assign(g.playerPeds.state, { x: c.x + 1, z: c.z }); g.season.use(c.x + 1, c.z); });
    await o.page.click('#league-real');
    await expect.poll(() => o.text('table-body')).toContain('2027-04-05');
    expect(await o.page.evaluate(() => [document.querySelectorAll('.league tr').length, document.querySelector('.league .us')!.textContent])).toEqual([5, '1.ŠK Gajary12120040:936']);
    await o.page.click('#btn-close-table');
  });

  it('trains with ball and cones', async () => {
    const r = await o.page.evaluate(() => {
      const g = window.game as unknown as Work, s = g.playerPeds.state;
      Object.assign(g.dayNight, { day: 4, hour: 17.5 });
      window.pass(1);
      const c = g.season.staff.coach;
      Object.assign(s, { x: c.x + 1, z: c.z });
      g.season.use(s.x, s.z);
      document.getElementById('btn-duty')!.click();
      window.pass(1);
      const begins = [g.season.drilling, g.season.training.phase];
      window.pass(27);
      const then = g.season.training.phase;
      window.pass(95);
      return { begins, then, over: g.season.drilling };
    });
    expect(r).toEqual({ begins: [true, 'slalom'], then: 'shots', over: false });
  });
});

describe('jobs', () => {
  it('brings a pizza to a real address', async () => {
    const r = await o.page.evaluate(() => {
      const g = window.game as unknown as Work, s = g.playerPeds.state;
      g.dayNight.hour = 12;
      g.fastTravel(-62.2, -14.6, '');
      window.pass(0.5);
      g.jobs.use(s.x, s.z);
      const order = { ...g.jobs.pizza.order! }, cash = g.cash;
      Object.assign(s, { x: order.x + 1.4, z: order.z });
      window.pass(0.2);
      const carrying = g.playerPeds.carrying;
      g.command('KeyF');
      window.pass(0.3);
      const out = { carrying, earned: g.cash - cash, person: g.jobs.pizza.customer !== null, next: g.jobs.pizza.order!.x !== order.x };
      g.command('KeyX');
      return { ...out, over: !g.jobs.busy };
    });
    expect(r).toMatchObject({ carrying: 'box', person: true, next: true, over: true });
    expect(r.earned).toBeGreaterThan(5);
  });

  it('empties a bin into the lorry, and the mate takes it back', async () => {
    const r = await o.page.evaluate(() => {
      const g = window.game as unknown as Work, s = g.playerPeds.state, w = g.jobs.garbage, v = w.truck();
      g.fastTravel(v.x + 6, v.z + 6, '');
      window.pass(1);
      g.jobs.use(w.mate.x, w.mate.z);
      const begins = [w.running, w.due.size, g.activeVehicle === v], bin = [...w.due][0];
      Object.assign(v, { x: bin.x + 4, z: bin.z + 4, speed: 0 });
      window.pass(0.3);
      g.toggleEnterExitVehicle();
      Object.assign(s, { x: bin.x, z: bin.z });
      g.jobs.use(s.x, s.z);
      window.pass(0.1);
      const held = [w.held === bin, g.playerPeds.carrying], rear = w.spot(v, 0, -5.1), cash = g.cash;
      Object.assign(s, rear);
      g.jobs.use(s.x, s.z);
      const lifts = w.lifting !== null;
      window.pass(3.3);
      const out = { begins, held, lifts, earned: g.cash - cash, left: w.due.size, mate: w.mate.bin === bin };
      window.pass(12);
      const back = w.gone.size;
      g.command('KeyX');
      return { ...out, back, over: !g.jobs.busy };
    });
    expect(r).toMatchObject({ begins: [true, 10, true], held: [true, 'bin'], lifts: true, left: 9, mate: true, back: 0, over: true });
    expect(r.earned).toBeGreaterThanOrEqual(16);
  });

  it('leaves no errors behind', () => expect(o.faults).toEqual([]));
});
