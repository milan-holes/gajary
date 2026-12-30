import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { openGame } from './open';

/** What there is to do besides driving: the player's own music, supporters, children in the garden, a fight one against one. */
let browser: Browser, page: Page, faults: string[];

/** Stands in for YouTube: a player that says what it was asked for. */
const TUBE = `window.asked = []; window.YT = { Player: class {
  constructor(at, o) {
    const f = document.createElement('iframe'); at.replaceWith(f); this.o = o; window.tube = this;
    setTimeout(() => o.events.onReady({ data: 0 }));
  }
  say(n) { this.o.events.onStateChange({ data: n }); }
  loadVideoById(id) { window.asked.push(id); this.id = id; if (id.startsWith('bad')) this.o.events.onError({ data: 150 }); else this.say(1); }
  loadPlaylist(o) { window.asked.push(o.list); this.say(1); }
  playVideo() { this.say(1); } pauseVideo() { this.say(2); } setVolume(v) { window.loud = v; } nextVideo() {}
  getVideoData() { return { title: 'Song ' + this.id }; } getPlaylist() { return null; } getPlaylistIndex() { return -1; }
} }; window.onYouTubeIframeAPIReady();`;

beforeAll(async () => {
  ({ browser, page, faults } = await openGame(inject('url'), {}, (p) => p.route('https://www.youtube.com/iframe_api', (r) => r.fulfill({ contentType: 'text/javascript', body: TUBE }))));
  await page.click('#btn-play');
});
afterAll(async () => {
  await browser?.close();
});

const asked = () => page.evaluate(() => (window as unknown as { asked?: string[] }).asked ?? null);

describe('the playlist', () => {
  it('gives up sharpness when the picture stutters, and says so nowhere else', async () => {
    const r = await page.evaluate(() => {
      const g = window.game as unknown as { keepPace(dt: number): void; pace: { begin(): void; sharpness: number }; resize(): void; renderer: { domElement: HTMLCanvasElement } };
      const wide = () => g.renderer.domElement.width;
      g.pace.begin();
      g.resize();
      const before = wide();
      for (let i = 0; i < 30 * 8; i++) g.keepPace(1 / 30);
      const slow = wide();
      g.pace.begin();
      g.resize();
      return { before, slow, after: wide() };
    });
    expect(r.slow).toBeLessThan(r.before);
    expect(r.after).toBe(r.before);
  });

  it('collects links, plays them one after the other and asks YouTube for nothing before', async () => {
    await page.evaluate(() => document.querySelector<HTMLElement>('.open-settings')!.click());
    await page.click('#settings-tab-music');
    await page.fill('#song-link', 'https://example.com/watch?v=aaaaaaaaaaa');
    await page.click('#song-add');
    expect(await page.textContent('#song-note')).toContain('nie je odkaz');
    await page.fill('#song-link', 'https://youtu.be/aaaaaaaaaaa https://www.youtube.com/watch?v=badbadbadba https://music.youtube.com/watch?v=ccccccccccc&list=x');
    await page.click('#song-add');
    expect(await page.locator('.songs li').count()).toBe(3);
    expect(await asked()).toBeNull();
    await page.click('#song-0');
    await page.waitForFunction(() => (window as unknown as { asked?: string[] }).asked?.length === 1);
    // YouTube has told the title, and the picture is as large as it asks for
    expect(await page.textContent('#song-0')).toContain('Song aaaaaaaaaaa');
    const size = await page.evaluate(() => { const r = document.querySelector('.tube-screen')!.getBoundingClientRect(); return [r.width, r.height]; });
    expect(Math.min(...size)).toBeGreaterThanOrEqual(200);
    await page.click('#btn-close-settings');
    // The second one may not be played outside YouTube: on to the third
    await page.evaluate(() => (window as unknown as { tube: { say(n: number): void } }).tube.say(0));
    await expect.poll(asked).toEqual(['aaaaaaaaaaa', 'badbadbadba', 'ccccccccccc']);
    // The sign turns from two bars into the triangle
    const sign = () => page.innerHTML('#tube-pause');
    const playing = await sign();
    expect(playing).toContain('<svg');
    await page.click('#tube-pause');
    await expect.poll(sign).not.toBe(playing);
    expect(await sign()).toContain('<svg');
    await page.click('#tube-off');
    expect(await page.isVisible('.tube')).toBe(false);
  });
});

describe('people', () => {
  it('fills the stand when a match begins, and the stand cheers', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.activities.daily.supporters;
      g.dayNight.set(11);
      g.fastTravel(-115, -553, '', 0);
      window.pass(0.3);
      const before = s.cast.length;
      g.match.start();
      window.pass(0.3);
      const during = s.cast.length;
      g.match.goal(1);
      window.pass(0.3);
      const up = s.cast.filter((a) => a.act === 'up').length, sad = s.cast.filter((a) => a.act === 'groan').length;
      g.command('KeyX');
      window.pass(0.3);
      return { before, during, up, sad, after: s.cast.length };
    });
    expect(r.before).toBeGreaterThan(2);
    expect(r.during).toBeGreaterThan(30);
    expect(r.up).toBeGreaterThan(r.during / 2);
    expect(r.sad).toBeGreaterThan(0);
    expect(r.after).toBe(r.before);
  });

  it('lets small children play around the kindergarten by day, whom nobody can hit', async () => {
    const r = await page.evaluate(() => {
      const g = window.game;
      g.dayNight.set(10);
      g.fastTravel(-236, 45, '', 0);
      window.pass(4);
      const kids = [...g.activities.daily.guests()].filter((a) => a.child && Math.hypot(a.x + 242, a.z - 52) < 45), first = kids[0];
      const from = kids.map((k) => [k.x, k.z]);
      window.pass(2);
      const moved = kids.filter((k, i) => Math.hypot(k.x - from[i][0], k.z - from[i][1]) > 0.8).length;
      Object.assign(g.playerPeds.state, { x: kids[8].x + 0.8, z: kids[8].z });
      g.cameraYaw = -Math.PI / 2;
      g.command('KeyQ');
      window.pass(0.5);
      const hurt = g.wantedLevel;
      g.dayNight.set(22);
      window.pass(0.2);
      return { many: kids.length, moved, hurt, small: first.child, night: [...g.activities.daily.guests()].filter((a) => a.child && Math.hypot(a.x + 242, a.z - 52) < 45).length };
    });
    expect(r.many).toBeGreaterThanOrEqual(15);
    expect(r.moved).toBeGreaterThanOrEqual(8);
    expect(r.hurt).toBe(0);
    expect(r.night).toBe(0);
  });
});

describe('na férovku', () => {
  it('takes on the first of the ladder by the pub, and opens the next one after a victory', async () => {
    const spot = await page.evaluate(() => {
      const g = window.game;
      g.dayNight.set(15);
      g.fastTravel(379.6, 195.6, '', 0);
      window.pass(0.3);
      const text = document.getElementById('interaction-prompt')!.textContent;
      g.command('KeyF');
      return text;
    });
    expect(spot).toContain('na férovku');
    expect(await page.isDisabled('#duel-bado')).toBe(true);
    await page.click('#duel-jozo');
    const r = await page.evaluate(() => {
      const g = window.game, cash = g.cash, at = { ...g.playerPeds.state };
      let finisher = false;
      const running = g.duel.running;
      // He only stands there; the player goes up to him and hits
      g.duel.rival.think = () => ({ x: 0, jump: false, duck: false, block: false, press: null });
      for (let i = 0; i < 1500 && g.duel.running; i++) {
        const [me, you] = g.duel.duel.both;
        g.keys.clear();
        if (you.x - me.x > 1) g.keys.add('KeyD');
        else if (i % 5 === 0) g.command('KeyQ');
        window.pass(1 / 60);
        finisher ||= document.getElementById('duel-call')!.textContent.startsWith('Doraz');
      }
      g.keys.clear();
      return { running, finisher, over: !g.duel.running, earned: g.cash - cash, moved: Math.hypot(g.playerPeds.state.x - at.x, g.playerPeds.state.z - at.z), hud: document.body.classList.contains('dueling'), saved: (JSON.parse(localStorage.getItem('gta-gajary-settings')!) as { duel: number }).duel };
    });
    expect(r).toMatchObject({ running: true, finisher: true, over: true, earned: 20, hud: false, saved: 1 });
    expect(r.moved).toBeLessThan(0.1);
  });

  it('fights with the thumb: only buttons that belong to it, with "run" left on, and through one\'s own eyes', async () => {
    await page.evaluate("import('/src/settings.ts').then((m) => m.setSettings({ touch: 'on' }))");
    // "Run" is a switch: it stays on into the fight
    const before = await page.evaluate("window.pass(0.1); [...document.querySelectorAll('.pad-btn')].filter((e) => e.offsetWidth).map((e) => e.className).join()");
    await page.evaluate("document.querySelector('.pad-run').dispatchEvent(new PointerEvent('pointerdown')); import('/src/gameplay/duel/Fighters.ts').then((m) => window.game.fightWith(m.LADDER[0], () => undefined))");
    const r = await page.evaluate(() => {
      const g = window.game, t = g.touch, still = () => ({ x: 0, jump: false, duck: false, block: false, press: null });
      const shown = () => [...document.querySelectorAll<HTMLElement>('.pad-btn')].filter((e) => e.offsetWidth).map((e) => /pad-(?!btn)(\w+)/.exec(e.className)![1]).sort();
      g.duel.rival.think = still;
      window.pass(2.6);
      const x = () => g.duel.duel.both[0].x, go = (sx: number, sy: number) => { const a = x(); [t.x, t.y] = [sx, sy]; window.pass(0.4); [t.x, t.y] = [0, 0]; return Math.round((x() - a) * 10) / 10; };
      const side = go(-1, 0), buttons = shown();
      g.command('KeyC');
      const forward = go(0, 1), back = go(0, -1);
      t.x = 1;
      window.pass(0.1);
      const { duck } = g.duel.duel.both[0];
      t.x = 0;
      g.updateCamera(0.1);
      const eye = g.camera.position.y - g.playerPeds.state.y;
      g.command('KeyC');
      g.command('KeyX');
      document.querySelector('.pad-run')!.dispatchEvent(new PointerEvent('pointerdown'));
      window.pass(0.1);
      return { buttons, side, forward, back, duck, eye, over: !g.duel.running };
    });
    expect(before).toContain('pad-dance');
    expect(r.buttons).toEqual(['block', 'fist', 'jump', 'kick', 'use', 'view']);
    expect(r).toMatchObject({ duck: true, over: true });
    expect(r.side).toBeGreaterThan(0.5);
    expect(r.forward).toBeGreaterThan(0.5);
    expect(r.back).toBeLessThan(-0.3);
    expect(r.eye).toBeGreaterThan(0.6);
    expect(r.eye).toBeLessThan(2);
  });

  it('puts no button of the gamepad on another one, however the phone is held', async () => {
    const size = page.viewportSize()!;
    for (const [width, height] of [[360, 640], [390, 844], [844, 390], [740, 360], [667, 320]]) {
      await page.setViewportSize({ width, height });
      const over = await page.evaluate(() => {
        const t = window.game.touch;
        for (const b of ['bell', 'torch', 'dance']) t.offer(b, true);
        const all = [...document.querySelectorAll<HTMLElement>('.pad-btn, #hud button')].filter((e) => e.offsetWidth).map((e) => ({ name: e.id || e.className, r: e.getBoundingClientRect(), pad: e.classList.contains('pad-btn') }));
        return all.flatMap((a, i) => all.slice(i + 1).filter((b) => {
          if (!a.pad && !b.pad) return false;
          const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
          // Two round ones may share a corner of their squares
          const apart = Math.hypot(a.r.left + a.r.right - b.r.left - b.r.right, a.r.top + a.r.bottom - b.r.top - b.r.bottom) / 2;
          return w > 1 && h > 1 && !(a.pad && b.pad && apart >= (a.r.width + b.r.width) / 2);
        }).map((b) => `${a.name} / ${b.name}`));
      });
      expect(over, `${width} × ${height}`).toEqual([]);
    }
    await page.setViewportSize(size);
    await page.evaluate("import('/src/settings.ts').then((m) => m.setSettings({ touch: 'off' }))");
  });

  it('can be offered to a villager in the street once they have had their say, and given up', async () => {
    const r = await page.evaluate(() => {
      const g = window.game;
      g.fastTravel(-129, -583, '', 0);
      window.pass(0.2);
      const v = g.playerPeds.peds.find((p) => p.role === 'villager')!, s = g.playerPeds.state;
      Object.assign(v, { x: s.x + 1, z: s.z, mood: 'calm', idle: 9, fleeing: 0 });
      window.pass(0.05);
      const prompt = () => document.getElementById('interaction-prompt')!.textContent;
      const chat = prompt();
      g.command('KeyF');
      const early = g.duel.running, first = (v as unknown as { says: string }).says;
      window.pass(1);
      const waiting = prompt();
      window.pass(3);
      const second = (v as unknown as { says: string }).says, text = prompt();
      g.command('KeyF');
      const running = g.duel.running;
      window.pass(0.5);
      g.command('KeyX');
      return { chat, early, waiting, two: first !== second, text, running, over: !g.duel.running, stars: g.wantedLevel };
    });
    expect(r).toMatchObject({ early: false, two: true, running: true, over: true, stars: 0 });
    expect(r.chat).toContain('Pokecať');
    expect(r.waiting).toContain('A čo ďalej?');
    expect(r.text).toContain('Vyzvať na férovku');
    expect(faults).toEqual([]);
  });
});
