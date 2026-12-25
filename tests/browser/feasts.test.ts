import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { openGame } from './open';

/** Settings by subject, dialect, jump, dents, rides on Templ and the customs of the village in the real game. How it is played: open.ts. */
let browser: Browser, page: Page, faults: string[], text: (id: string) => Promise<string>;

beforeAll(async () => {
  ({ browser, page, faults, text } = await openGame(inject('url'), { lang: 'zah' }));
});
afterAll(async () => { await browser?.close(); });

const hidden = (id: string) => page.evaluate((i) => document.getElementById(i)!.classList.contains('hidden'), id);

describe('customs, rides and what else is new', () => {
  it('offers nobody to play with, as long as that is switched off', async () => {
    expect(await hidden('online-choice')).toBe(true);
    expect(await hidden('btn-online')).toBe(true);
    expect(await page.evaluate(() => [...document.querySelectorAll('.for-online')].every((e) => e.classList.contains('hidden')))).toBe(true);
  });

  it('tells about a new version on the start screen and in the bar at the top', async () => {
    expect(await hidden('update-note')).toBe(true);
    // As text, because the test runner would rewrite the import. The event makes the game look at its state again
    const state = (s: string) => page.evaluate(`import('/src/offline.ts').then((m) => { m.app.status = '${s}'; window.dispatchEvent(new Event('appinstalled')); })`);
    await state('update');
    expect([await hidden('update-note'), await hidden('btn-update-hud')]).toEqual([false, false]);
    expect(await page.isVisible('#btn-update')).toBe(true);
    await state('none');
    expect(await hidden('update-note')).toBe(true);
  });

  it('speaks the dialect', async () => {
    expect(await page.evaluate(() => document.documentElement.lang)).toMatch(/sk/);
    const words = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-en]')].map((e) => e.textContent).join(' '));
    expect(words).toMatch(/Fčil|fčil|šecko|enem|kerý/);
    await page.click('#btn-play');
    await page.evaluate(() => window.pass(0.2));
  });

  it('sorts the settings by subject, one open at a time', async () => {
    const seen = await page.evaluate(() => {
      window.game.command('KeyO');
      const tabs = [...document.querySelectorAll<HTMLElement>('#settings-tabs [role="tab"]')];
      const out = tabs.map((t) => {
        document.getElementById(t.id)!.click();
        return { id: t.id, chosen: document.querySelectorAll('#settings-tabs [aria-selected="true"]').length, has: document.querySelector('#settings-tabs + * input, #settings-body input, #settings-body select, #settings-body button, #settings-body a') !== null };
      });
      document.getElementById('btn-close-settings')!.click();
      return out;
    });
    expect(seen.map((s) => s.id.replace('settings-tab-', ''))).toEqual(['game', 'hero', 'graphics', 'controls', 'app', 'help']);
    for (const s of seen) expect([s.chosen, s.has], s.id).toEqual([1, true]);
  });

  it('jumps like a person: up to the knee and down again in half a second', async () => {
    await page.evaluate(() => { window.game.fastTravel(24, 30, 'park'); window.pass(0.3); });
    const floor = await page.evaluate(() => window.game.playerPeds.state.y);
    await page.keyboard.down('Space');
    const r = await page.evaluate(() => {
      const s = window.game.playerPeds.state, from = s.y;
      let top = 0, air = 0;
      for (let i = 0; i < 24; i++) { window.pass(1 / 31); top = Math.max(top, s.y - from); if (s.y > from + 0.02) air++; else if (air) break; }
      return { top, air: air / 30 };
    });
    await page.keyboard.up('Space');
    expect(floor).toBeLessThan(0.3);
    expect(r.top).toBeGreaterThan(0.5);
    expect(r.top).toBeLessThan(1);
    expect(r.air).toBeLessThan(0.75);
  });

  it('dents a car that is driven into a wall, and only that one', async () => {
    const r = await page.evaluate(() => {
      const g = window.game;
      g.fastTravel(24, 38, 'park');
      // Head-on into the church, from the side where the way is free
      let from: { x: number; z: number; yaw: number } | null = null;
      for (let a = 0; a < 6.28 && !from; a += 0.1) {
        const way = (d: number) => g.world.resolveCircleCollision(Math.sin(a) * d, Math.cos(a) * d, 1.4).hit;
        let wall = 0;
        for (let d = 45; d > 5; d -= 0.5) if (way(d)) { wall = d; break; }
        if (wall && wall < 30) from = { x: Math.sin(a) * (wall + 13), z: Math.cos(a) * (wall + 13), yaw: a + Math.PI };
      }
      const car = g.vehicleSystem.spawnVehicle('octavia', from!.x, from!.z, from!.yaw, 0x3060a0, 'MA 123 AB');
      Object.assign(g.playerPeds.state, { x: car.x + 1.7 * Math.cos(car.yaw), z: car.z - 1.7 * Math.sin(car.yaw) });
      window.pass(0.05);
      g.command('KeyF');
      const mine = g.activeVehicle!, whole = g.vehicleSystem.damage.has(mine), hp = mine.hp;
      mine.speed = 20;
      window.pass(1.2);
      const out = { whole, dented: g.vehicleSystem.damage.has(mine), lost: hp - mine.hp, others: g.vehicleSystem.vehicles.filter((v) => v.parked && v !== mine && g.vehicleSystem.damage.has(v)).length };
      mine.speed = 0;
      g.command('KeyF');
      return out;
    });
    expect(r.whole).toBe(false);
    expect(r.dented).toBe(true);
    expect(r.lost).toBeGreaterThan(3);
    expect(r.others).toBe(0);
  });

  it('leaves the football ground to the two teams by day', async () => {
    const r = await page.evaluate(() => {
      const g = window.game;
      g.dayNight.set(14);
      g.fastTravel(-60, -590, 'pitch');
      window.pass(12);
      const by = g.match.friendly;
      const near = g.playerPeds.peds.filter((p) => Math.hypot(p.x + 109, p.z + 584) < 30).length;
      g.dayNight.set(23);
      window.pass(1);
      return { by, night: g.match.friendly, near };
    });
    expect(r).toEqual({ by: true, night: false, near: 0 });
  });

  it('rides on everything there is on Templ, pays for it and gets off again', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state;
      // Not on the day of the parish feast: then it costs nothing
      g.dayNight.day = 0;
      g.dayNight.set(15);
      g.cash = 50;
      return g.activities.rides.list.map((ride) => {
        const { gate, id, x, z } = ride.plan, before = g.cash;
        g.fastTravel(gate.x, gate.z, id);
        window.pass(0.2);
        g.command('KeyF');
        const on = g.activities.rides.on?.plan.id, paid = before - g.cash;
        let far = 0;
        const from = { x: s.x, y: s.y, z: s.z };
        for (let i = 0; i < 40; i++) { window.pass(0.4); far = Math.max(far, Math.hypot(s.x - from.x, s.y - from.y, s.z - from.z)); }
        // Its end comes by itself
        window.pass(Math.max(0, g.activities.rides.on?.left ?? 0) + 8);
        return { id, on, paid, far, off: g.activities.rides.on === null, free: !g.world.resolveCircleCollision(s.x, s.z, 0.3).hit, near: Math.hypot(s.x - x, s.z - z) < 14, high: s.y };
      });
    });
    expect(r).toHaveLength(4);
    for (const q of r) {
      expect(q).toMatchObject({ on: q.id, paid: 2, off: true, free: true, near: true });
      expect(q.high, q.id).toBeLessThan(0.6);
      if (q.id !== 'cars') expect(q.far, q.id).toBeGreaterThan(3);
    }
  });

  it('shows in the calendar what is on, and takes the player to every custom on a day of its own', async () => {
    const seen: { id: string; day: number; here: number }[] = [];
    for (const id of ['sibacka', 'maj', 'hody', 'ficak', 'basa']) {
      seen.push(await page.evaluate((f) => {
        const g = window.game;
        g.command('KeyI');
        document.querySelector<HTMLElement>(`[data-feast="${f}"]`)!.click();
        window.pass(3);
        return { id: g.activities.feasts.now?.feast.id ?? 'none', day: g.dayNight.day, here: g.playerPeds.state.x };
      }, id));
    }
    expect(seen.map((s) => s.id)).toEqual(['sibacka', 'maj', 'hody', 'ficak', 'basa']);
    expect(new Set(seen.map((s) => s.day)).size).toBe(5);
    expect(await text('btn-calendar')).toMatch(/fčil|práve/);
  });

  it('gives painted eggs and coins to whoever calls at all the houses at Easter', async () => {
    const r = await page.evaluate(() => {
      const g = window.game;
      g.command('KeyI');
      document.querySelector<HTMLElement>('[data-feast="sibacka"]')!.click();
      window.pass(1);
      const before = g.cash, calls = g.activities.feasts.now!.calls!;
      for (const c of calls) {
        Object.assign(g.playerPeds.state, { x: c.x, z: c.z });
        window.pass(0.3);
        g.command('KeyF');
        window.pass(0.2);
      }
      return { houses: calls.length, done: calls.filter((c) => c.done).length, earned: g.cash - before };
    });
    expect(r.houses).toBeGreaterThanOrEqual(4);
    expect(r.done).toBe(r.houses);
    expect(r.earned).toBe(r.houses * 5 + 60);
  });

  it('did all this without an error', () => expect(faults).toEqual([]));
});
