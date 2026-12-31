import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { openGame } from './open';

/** People with a temper, and where one gets rid of a bad conscience: drivers, somebody run into, the confessional, the flat, the disco. */
interface Spot { x: number; z: number }
interface Car extends Spot { yaw: number; halted: number; aiRoad: unknown; held: boolean; spec: { kind: string } }
interface Ped extends Spot { child: boolean; tripped: boolean; knockedDown: number; mood: string; yaw: number }
interface Scene { place: Spot; dj?: unknown; dance: { steps: { swing: { mark: number } } } | null; hall: { at(x: number, z: number): Spot }; constructor: { name: string }; due(hour: number): boolean; heave(): void; cast: unknown[]; dots?: unknown; priest?: unknown }
interface More {
  wantedLevel: number;
  cash: number;
  drivers: { list: { v: Car; body: { root: { visible: boolean } } }[]; angry: { v: Car; p: Ped }[]; speeches(me: Spot): { text: string }[] };
  vehicleSystem: { vehicles: Car[] };
  sound: { playHorn(d?: number): void };
  playerPeds: { state: Spot & { y: number; yaw: number; hp: number }; peds: Ped[]; calmDown(): void };
  activities: { daily: { sanctuary: boolean; scenes: Scene[]; prompt(x: number, z: number): { text: string } | null; panel(): { line: string } | null }; home: { prompt(x: number, z: number): { text: string } | null } };
  world: { flat: { board: Spot; bed: { up: Spot }; way: { street: Spot; hall: Spot } }; roomAt(x: number, z: number): { id: string } | null };
  dayNight: { day: number; hour: number; set(h: number): void };
  addWanted(n: number): void;
  command(key: string): void;
  fastTravel(x: number, z: number, name: string): void;
}

let browser: Browser, page: Page, faults: string[];
beforeAll(async () => {
  ({ browser, page, faults } = await openGame(inject('url'), {}));
  await page.click('#btn-play');
});
afterAll(async () => {
  await browser?.close();
});

describe('drivers', () => {
  it('sit at the wheel, honk at whoever stands in the road, shout, get out and want to fight', async () => {
    const r = await page.evaluate(() => {
      const g = window.game as unknown as More, s = g.playerPeds.state;
      g.dayNight.set(12);
      const v = g.vehicleSystem.vehicles.find((q) => q.spec.kind === 'octavia' && q.aiRoad)!, horn = g.sound.playHorn.bind(g.sound);
      let honks = 0;
      g.sound.playHorn = (d) => { honks++; horn(d); };
      Object.assign(s, { x: v.x + Math.sin(v.yaw) * 5, z: v.z + Math.cos(v.yaw) * 5, yaw: v.yaw + Math.PI, hp: 100 });
      window.pass(2.5);
      const seen = g.drivers.list.some((d) => d.v === v && d.body.root.visible), first = { honks, words: g.drivers.speeches(s).length };
      let said = '';
      for (let t = 0; t < 12 && !g.drivers.angry.length; t += 0.25) {
        window.pass(0.25);
        s.hp = 100;
        said ||= g.drivers.speeches(s)[0]?.text ?? '';
      }
      const out = g.drivers.angry[0], mood = out?.p.mood, empty = !g.drivers.list.some((d) => d.v === out?.v);
      // Off the road and everybody calm: they get back in
      Object.assign(s, { x: -101, z: 26 });
      g.playerPeds.calmDown();
      for (let t = 0; t < 40 && g.drivers.angry.length; t += 0.5) window.pass(0.5);
      g.sound.playHorn = horn;
      return { seen, first, said, mood, empty, back: g.drivers.angry.length, held: out?.v.held };
    });
    expect(r.seen).toBe(true);
    expect(r.first.honks).toBeGreaterThan(0);
    expect(r.first.words).toBe(0);
    expect(r.said).not.toBe('');
    expect(r).toMatchObject({ mood: 'angry', empty: true, back: 0, held: false });
  });

  it('somebody the player runs into falls over and gets up again; walking into them does nothing', async () => {
    const r = await page.evaluate(() => {
      const g = window.game as unknown as More, s = g.playerPeds.state, p = g.playerPeds.peds.find((q) => !q.child && q.mood === 'calm' && q.knockedDown <= 0)!;
      const meet = (pace: number) => {
        Object.assign(s, { x: -101, z: 26, yaw: 0 });
        window.pass(0.3);
        Object.assign(p, { x: -101, z: 29, yaw: Math.PI });
        for (let i = 0; i < 60 && !p.tripped; i++) {
          s.z += pace / 30;
          window.pass(1 / 30);
        }
        return p.tripped;
      };
      const walked = meet(1.5), ran = meet(9);
      s.x -= 20;
      window.pass(6);
      return { walked, ran, up: p.knockedDown <= 0 };
    });
    expect(r).toEqual({ walked: false, ran: true, up: true });
  });
});

describe('a good night and a clear conscience', () => {
  it('confession: three sins, a prayer, and the police forget', async () => {
    const r = await page.evaluate(() => {
      const g = window.game as unknown as More, s = g.playerPeds.state, d = g.activities.daily, c = d.scenes.find((q) => 'priest' in q && 'place' in q && 'absolve' in q)!;
      g.dayNight.day = 2;
      g.dayNight.set(15);
      g.fastTravel(c.place.x, c.place.z, '');
      window.pass(1);
      g.addWanted(2);
      const offer = d.prompt(s.x, s.z)?.text;
      g.command('KeyF');
      window.pass(0.5);
      const words = [];
      for (let i = 0; i < 4; i++) {
        c.heave();
        words.push(d.panel()?.line);
        window.pass(2.2);
      }
      const sheltered = d.sanctuary;
      window.pass(8);
      return { sheltered, free: d.sanctuary, offer, words: new Set(words).size, wanted: g.wantedLevel, over: d.panel(), hp: s.hp };
    });
    expect(r).toEqual({ sheltered: true, free: false, offer: 'Ísť na spoveď', words: 4, wanted: 0, over: null, hp: 100 });
  });

  it('the flat: bought at its board, up the stairs, a night in bed, and down again', async () => {
    const r = await page.evaluate(() => {
      const g = window.game as unknown as More, s = g.playerPeds.state, f = g.world.flat, room = () => g.world.roomAt(s.x, s.z)?.id ?? null;
      const go = (p: Spot) => { g.fastTravel(p.x, p.z, ''); window.pass(0.4); }, F = (t = 3) => { g.command('KeyF'); window.pass(t); };
      go(f.way.street);
      F(0.5);
      const locked = room();
      g.cash = 1000;
      go(f.board);
      F();
      const cash = g.cash;
      go(f.way.street);
      F();
      const up = [room(), Math.round(s.y)];
      Object.assign(s, f.bed.up);
      window.pass(0.3);
      F();
      const slept = Math.round(g.dayNight.hour);
      F(0.5);
      Object.assign(s, f.way.hall);
      window.pass(0.3);
      F();
      return { locked, cash, up, slept, down: [room(), Math.round(s.y)] };
    });
    expect(r).toEqual({ locked: null, cash: 100, up: ['flat', 6], slept: 7, down: [null, 0] });
  });

  it('the disco on the night of the parish feast: DJ, a wish for two euros, and a crown for a good dance', async () => {
    const r = await page.evaluate(() => {
      const g = window.game as unknown as More, s = g.playerPeds.state, d = g.activities.daily, c = d.scenes.find((q) => 'dj' in q)!;
      for (g.dayNight.day = 0; g.dayNight.day < 12; g.dayNight.day++) {
        g.dayNight.set(21);
        if (c.due(21)) break;
      }
      const go = (x: number, z: number) => { const p = c.hall.at(x, z); g.fastTravel(p.x, p.z, ''); window.pass(1); };
      g.cash = 10;
      go(26.2, 10);
      const people = c.cast.length, wish = d.prompt(s.x, s.z)?.text;
      g.command('KeyF');
      window.pass(0.3);
      const paid = g.cash;
      go(18, 10);
      g.command('KeyF');
      for (let i = 0; i < 1200 && c.dance; i++) {
        if (Math.abs(c.dance.steps.swing.mark) < 0.2) c.heave();
        window.pass(1 / 30);
      }
      return { people, wish, paid, crown: g.cash };
    });
    expect(r.people).toBeGreaterThan(10);
    expect(r.wish).toContain('TECHNO TRAKTOR');
    expect(r).toMatchObject({ paid: 8, crown: 28 });
  });

  it('nothing went wrong meanwhile', () => expect(faults).toEqual([]));
});
