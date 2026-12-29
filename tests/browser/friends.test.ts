import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { openGame, type Opened } from './open';

/**
 * Two browsers play with each other. The meeting place on the internet is replaced by a few lines here that do what the real one does: they pass on
 * notes between two addresses. Everything after that is the real thing, straight from browser to browser.
 */
const guests = new Map<string, (text: string) => void>();
async function meetingPlace(page: Page): Promise<void> {
  await page.routeWebSocket(/peerjs/, (ws) => {
    const id = new URL(ws.url()).searchParams.get('id')!;
    guests.set(id, (text) => ws.send(text));
    ws.send(JSON.stringify({ type: 'OPEN' }));
    ws.onMessage((raw) => {
      const m = JSON.parse(String(raw)) as { type: string; dst?: string };
      if (m.dst) guests.get(m.dst)?.(JSON.stringify({ ...m, src: id }));
    });
    ws.onClose(() => guests.delete(id));
  });
}

let a: Opened, b: Opened;
beforeAll(async () => {
  const url = inject('url');
  [a, b] = await Promise.all([openGame(url, { name: 'Janko' }, meetingPlace), openGame(url, { name: 'Marka' }, meetingPlace)]);
  await a.page.click('#btn-play');
  await a.page.evaluate(() => window.pass(0.1));
}, 120000);
afterAll(async () => {
  await Promise.all([a?.browser.close(), b?.browser.close()]);
});

/** The host opens a room at this table, the friend follows the link. */
async function invite(open: (g: Page) => Promise<void>): Promise<void> {
  await open(a.page);
  await a.page.click('#btn-invite');
  await a.page.waitForSelector('#invite-link');
  const link = await a.page.inputValue('#invite-link'), [, game, code] = /hra=(\w+)-(\w+)/.exec(link)!;
  await b.page.evaluate(([g, c]) => void window.game.invited.follow(g, c), [game, code]);
  await a.page.waitForFunction(() => document.querySelectorAll('.invite-people li:not(.waiting)').length === 2);
}

describe('with friends', () => {
  it('follows an invitation from the start screen into a game of cards', async () => {
    await a.page.evaluate(() => {
      const g = window.game, t = g.activities.pub.spots.find((s) => s.id === 'faraon')!;
      Object.assign(g.playerPeds.state, { x: t.x, z: t.z });
      window.pass(0.1);
      g.command('KeyF');
    });
    await a.page.click('#btn-invite');
    const link = await a.page.inputValue('#invite-link');
    expect(link).toMatch(/\?hra=faraon-[a-z0-9]{10}$/);
    await b.page.evaluate((l) => history.replaceState(null, '', l), link.replace(/^.*\?/, '/?'));
    await b.page.click('#btn-play');
    await a.page.waitForFunction(() => document.querySelectorAll('.invite-people li:not(.waiting)').length === 2);
    expect(await a.page.textContent('.invite-people')).toContain('Marka');
    await a.page.click('#faraon-bots-0');
    await a.page.click('#btn-deal');
    await b.page.waitForSelector('.faraon-hand');
    for (const p of [a.page, b.page]) expect(await p.locator('.faraon-hand .card').count()).toBe(5);
    expect(await b.page.textContent('.faraon-others')).toContain('Janko');
    // Each does what they may, in turn: the first card that fits, otherwise draw
    for (let i = 0; i < 12; i++) {
      const on = i % 2 ? b.page : a.page;
      if (!(await on.locator('.faraon-state.on').count())) continue;
      const before = await on.textContent('.faraon-log');
      const card = on.locator('.faraon-hand button.card:enabled');
      if (await card.count()) {
        await card.first().click();
        // With others of the same rank in the hand one says when it is enough
        if (await on.locator('#btn-lay').count()) await on.click('#btn-lay');
        if (await on.locator('#suit-0').count()) await on.click('#suit-0');
      } else await on.click('#faraon-deck');
      await on.waitForFunction((t) => document.querySelector('.faraon-log')?.textContent !== t, before);
      await (i % 2 ? a.page : b.page).waitForTimeout(80);
      const logs = await Promise.all([a.page, b.page].map((p) => p.locator('.faraon-middle .card[role=img]').getAttribute('aria-label')));
      expect(logs[0]).toBe(logs[1]);
    }
    await a.page.click('#btn-close-table');
    await b.page.waitForFunction(() => document.getElementById('table-body')!.textContent.includes('prerušilo'));
    await b.page.click('#btn-back');
  });

  it('plays chess, and only moves the rules allow', async () => {
    await invite((p) => p.evaluate(() => {
      const g = window.game;
      g.tables.open(g.activities.pub.chess);
    }));
    await a.page.click('#btn-chess');
    await b.page.waitForSelector('.chess');
    const move = async (p: Page, from: number, to: number) => {
      await p.click(`#sq-${from}`);
      await p.click(`#sq-${to}`);
    };
    // Not the friend's turn yet
    await move(b.page, 12, 28);
    // Fool's mate: f3 e5 g4 Qh4
    for (const [p, from, to] of [[a.page, 53, 45], [b.page, 12, 28], [a.page, 54, 38], [b.page, 3, 39]] as const) {
      await move(p, from, to);
      for (const q of [a.page, b.page]) await q.waitForFunction((t) => document.querySelector(`#sq-${t} svg`) !== null && document.querySelector(`#sq-${t}.last`) !== null, to);
    }
    expect(await b.page.textContent('.chess-side')).toMatch(/Šach mat.*Vyhrávaš/);
    expect(await a.page.textContent('.chess-side')).toContain('Vyhráva Marka');
    await a.page.click('#btn-close-table');
    await b.page.waitForSelector('#btn-back');
    await b.page.click('#btn-back');
  });

  it('runs the fire attack at one signal, and the host keeps the table', async () => {
    await invite((p) => p.evaluate(() => {
      const g = window.game;
      g.tables.open((g.activities.daily as unknown as { track: { friends: unknown } }).track.friends);
    }));
    await a.page.click('#btn-fire-start');
    const running = () => (window.game.activities.daily as unknown as { track: { run: unknown } }).track.run !== null;
    await b.page.waitForFunction(running);
    expect(await a.page.evaluate(running)).toBe(true);
    const over = (time: number) => (window.game.activities.daily as unknown as { track: { finish(t: number): void } }).track.finish(time);
    await b.page.evaluate(over, 19.4);
    expect(await b.page.textContent('#table-body')).toContain('Čaká sa');
    await a.page.evaluate(over, 21.3);
    for (const p of [a.page, b.page]) {
      await p.waitForFunction(() => document.querySelectorAll('.invite-people li:not(.waiting)').length >= 2 && !document.getElementById('table-body')!.textContent.includes('ešte beží'));
      expect(await p.locator('.invite-people li').first().textContent()).toMatch(/Marka.*19\.4/);
    }
    await a.page.click('#btn-close-table');
    await b.page.waitForSelector('#btn-back');
    await b.page.click('#btn-back');
  });

  it('plays football: both see the same ball, and the friend can shoot it', async () => {
    await invite((p) => p.evaluate(() => {
      const g = window.game;
      g.dayNight.set(12);
      g.tables.open(g.friendsMatch);
    }));
    await a.page.click('#btn-match');
    await b.page.waitForFunction(() => window.game.match.running);
    expect(await b.page.evaluate(() => window.game.match.side)).toBe(1);
    // Everybody else stands still, or the outcome would be chance; time passes in both at once
    await a.page.evaluate(() => { for (const m of window.game.match.men) m.wait = 60; });
    await b.page.evaluate(() => {
      const g = window.game;
      window.clock = window.setInterval(() => window.pass(1 / 30), 33);
      Object.assign(g.playerPeds.state, { x: -109.14 + 6, z: -583.8 + 3 });
    });
    await a.page.evaluate(() => {
      const g = window.game;
      Object.assign(g.playerPeds.state, { x: -109.14 - 20, z: -583.8 });
      window.clock = window.setInterval(() => {
        for (const m of g.match.men) m.wait = 60;
        window.pass(1 / 30);
      }, 33);
    });
    await b.page.waitForTimeout(600);
    await a.page.evaluate(() => {
      const g = window.game;
      g.match.free = null;
      g.football.place(-109.14 + 6.4, -583.8 + 3.2);
    });
    await b.page.waitForFunction(() => window.game.football.held, null, { timeout: 8000 });
    expect(await a.page.evaluate(() => window.game.football.holder)).toBe(1);
    const from = await a.page.evaluate(() => window.game.football.pos.x);
    await b.page.evaluate(() => {
      const g = window.game;
      g.cameraYaw = Math.PI / 2;
      g.command('KeyL');
    });
    await a.page.waitForFunction((x) => window.game.football.pos.x > x + 4, from, { timeout: 8000 });
    // The host's player is seen by the friend where he stands
    const seen = await b.page.evaluate(() => {
      const m = window.game.match.men.find((q) => q.extra)!;
      return { x: m.body.root.position.x, z: m.body.root.position.z };
    });
    expect(Math.hypot(seen.x + 129.14, seen.z + 583.8)).toBeLessThan(2.5);
    // A goal counts on both sides
    await a.page.evaluate(() => window.game.match.goal(-1));
    await b.page.waitForFunction(() => window.game.match.score[1] === 1);
    await a.page.evaluate(() => { clearInterval(window.clock); window.game.command('KeyX'); });
    await b.page.waitForFunction(() => !window.game.match.running);
    await b.page.evaluate(() => clearInterval(window.clock));
    expect([...a.faults, ...b.faults]).toEqual([]);
  });
});
