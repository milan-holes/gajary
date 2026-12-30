import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import WebSocket from 'ws';
import { Mode, PROTOCOL, packPlace, type FromPlayer, type FromServer } from '../../src/online/protocol';
import { openGame } from './open';

/** Gates, bells, gossipers, fights, beer, the two minigames, other players, news and saved settings in the real game. How it is played: open.ts. */
let browser: Browser, page: Page, faults: string[], text: (id: string) => Promise<string>;

beforeAll(async () => {
  ({ browser, page, faults, text } = await openGame(inject('url'), { online: true, name: 'Skúšač', spawn: 'coop' }));
});
afterAll(async () => { await browser?.close(); });

/** Somebody else who plays, with nothing but a wire. */
class Friend {
  readonly heard: FromServer[] = [];
  private readonly ws = new WebSocket(`${inject('url').replace(/^http/, 'ws')}online`);
  id = 0;
  constructor(name: string, letter: string) {
    this.ws.on('open', () => this.say({ t: 'hello', v: PROTOCOL, name, hero: 'granny', look: '', secret: letter.repeat(48), pvp: true }));
    this.ws.on('message', (d) => this.heard.push(JSON.parse((d as Buffer).toString()) as FromServer));
  }
  say(m: FromPlayer) { this.ws.send(JSON.stringify(m)); }
  at(x: number, z: number, car = '') { this.say(packPlace({ x, y: 0, z, yaw: 0, speed: 0, mode: car ? Mode.vehicle : Mode.foot, car, colour: 0xff0000 })); }
  async wait<T extends FromServer['t']>(t: T, fits: (m: Extract<FromServer, { t: T }>) => boolean = () => true) {
    for (let i = 0; i < 400; i++) {
      const m = this.heard.find((q): q is Extract<FromServer, { t: T }> => q.t === t && fits(q as Extract<FromServer, { t: T }>));
      if (m) return m;
      await new Promise((ok) => { setTimeout(ok, 20); });
    }
    throw new Error(`"${t}" never came`);
  }
  leave() { this.ws.close(); }
}
/** Let the wire work until something has happened in the game. */
const until = (what: string) => page.evaluate(async (code) => {
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const done = new Function(`return (${code})`) as () => boolean;
  for (let i = 0; i < 300; i++) {
    window.game.online.update(1 / 30);
    if (done()) return true;
    await new Promise((ok) => { setTimeout(ok, 20); });
  }
  return false;
}, what);

describe('the village', () => {
  it('shows how many are online and starts at the place of the last visit', async () => {
    await page.waitForSelector('#online-choice:not(.hidden)');
    expect(await text('online-count')).toBe('0');
    expect(await page.evaluate(() => document.querySelector('[data-spawn].active')!.getAttribute('data-spawn'))).toBe('coop');
    // Without a measurement id nobody is asked about analytics
    expect(await page.evaluate(() => document.getElementById('consent')!.classList.contains('hidden'))).toBe(true);
    await page.click('#btn-play');
    const at = await page.evaluate(() => { window.pass(0.2); const s = window.game.playerPeds.state; return [s.x, s.z]; });
    expect(Math.hypot(at[0] - 88, at[1] - 92)).toBeLessThan(2);
    expect(await until('window.game.online.on')).toBe(true);
  });

  it('meets another player, sees them drive, hits and is hit', async () => {
    const f = new Friend('Kamoš', 'f'), { id, people } = await f.wait('welcome');
    f.id = id;
    expect(people.map((p) => p.name)).toEqual(['Skúšač']);
    const me = await page.evaluate(() => { const s = window.game.playerPeds.state; return { x: s.x, z: s.z }; });
    f.at(me.x + 1, me.z);
    expect(await until('window.game.online.everybody().length === 1')).toBe(true);
    expect(await text('hud-online')).toBe('2');
    // A punch goes out to them
    await page.evaluate(() => { window.game.cameraYaw = Math.PI / 2; window.pass(0.05); window.game.command('KeyQ'); window.pass(0.3); });
    expect(await f.wait('struck', (m) => m.id === id)).toMatchObject({ move: 'jab', by: people[0].id });
    // And one comes back
    f.say({ t: 'hit', to: people[0].id, move: 'kick' });
    expect(await until('window.game.playerPeds.state.hp < 100')).toBe(true);
    // Both write: the friend to the village, the player to the friend alone
    f.say({ t: 'chat', to: 'all', text: 'Ideme na pivo?' });
    expect(await until("/Kamoš: Ideme na pivo/.test(document.getElementById('feed').textContent)")).toBe(true);
    expect(await page.evaluate(() => { const g = window.game; return g.online.speeches(g.playerPeds.state).map((s) => s.text); })).toEqual(['Kamoš', 'Ideme na pivo?']);
    await page.evaluate(() => { window.game.command('KeyP'); });
    await page.click(`#write-${id}`);
    await page.fill('#chat-text', 'Kúpim <b>aj</b> tebe');
    await page.press('#chat-text', 'Enter');
    expect(await f.wait('chat', (m) => m.to !== 'all')).toMatchObject({ to: `p${id}`, name: 'Skúšač', text: 'Kúpim <b>aj</b> tebe' });
    // It comes back as text, and what is being written stays while it does
    await page.fill('#chat-text', 'rozpísané');
    expect(await until("/Kúpim <b>aj/.test(document.querySelector('.chat-log').textContent)")).toBe(true);
    expect(await page.inputValue('#chat-text')).toBe('rozpísané');
    // A group: started here, joined there, read by both; its members turn golden
    await page.click('#online-tab-groups');
    await page.fill('#group-name', 'Partia');
    await page.press('#group-name', 'Enter');
    expect(await until(`document.querySelector('[id^="invite-"][id$="-${id}"]') !== null`)).toBe(true);
    await page.click(`[id^="invite-"][id$="-${id}"]`);
    const g = await f.wait('invited');
    f.say({ t: 'group', do: 'join', id: g.id });
    expect(await until('window.game.online.client.groups[0]?.members.length === 2')).toBe(true);
    expect(await page.evaluate(() => window.game.online.everybody()[0].colour)).toBe('#f5b82e');
    f.say({ t: 'chat', to: `g${g.id}`, text: 'Zdar partia' });
    expect(await until("/Kamoš \\(Partia\\): Zdar partia/.test(document.getElementById('feed').textContent)")).toBe(true);
    await page.evaluate(() => { window.game.command('KeyP'); });
    // Dances arrive on both sides
    await page.evaluate(() => { window.pass(3); window.game.command('Period'); });
    expect((await f.wait('dance')).n).toBeGreaterThanOrEqual(0);
    // They get into a tractor: it stands in the village here as well, and leaves with them
    f.at(me.x + 6, me.z, 'tractor');
    expect(await until("window.game.vehicleSystem.vehicles.some((v) => v.puppet && v.spec.kind === 'tractor')")).toBe(true);
    await page.evaluate(() => { window.game.command('KeyP'); });
    expect(await text('online-body')).toMatch(/Kamoš · \d+ m/);
    await page.evaluate(() => { window.game.command('KeyP'); });
    f.leave();
    expect(await until('!window.game.vehicleSystem.vehicles.some((v) => v.puppet)')).toBe(true);
    expect(await text('feed')).toMatch(/Kamoš odchádza/);
    await page.evaluate("import('/src/settings.ts').then((m) => m.setSettings({ online: false }))");
    expect(await page.evaluate(() => window.game.online.on)).toBe(false);
  });

  it('dances something else each time, until the player walks off', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, titles: string[] = [];
      for (let i = 0; i < 6; i++) {
        g.command('Period');
        window.pass(0.4);
        titles.push(document.getElementById('banner-title')!.textContent);
      }
      const on = g.playerPeds.dancing;
      g.keys.add('KeyW');
      window.pass(0.5);
      g.keys.delete('KeyW');
      return { titles, on, after: g.playerPeds.dancing };
    });
    expect([r.on, r.after]).toEqual([true, false]);
    expect(r.titles.every((t, i) => t !== r.titles[i - 1])).toBe(true);
  });

  it('puts the character together in the mirror and keeps it', async () => {
    await page.evaluate(() => { document.querySelector<HTMLElement>('.open-avatar')!.click(); });
    const first = await page.evaluate(() => document.querySelector<HTMLImageElement>('.avatar-mirror')!.src);
    await page.click('#avatar-build-f');
    await page.click('#avatar-hair-long');
    await page.click('#avatar-lower-skirt');
    await page.click('#avatar-top-c8281e');
    expect(await page.evaluate(() => document.querySelector<HTMLImageElement>('.avatar-mirror')!.src)).not.toBe(first);
    // Not worn before it is confirmed
    expect(await page.evaluate(() => window.game.playerPeds.figure.style.build)).toBe('m');
    await page.click('#avatar-done');
    expect(await page.evaluate(() => { const l = window.game.playerPeds.figure.style; return [l.build, l.hairStyle, l.lower, l.top]; })).toEqual(['f', 'long', 'skirt', 0xc8281e]);
    await page.evaluate(() => { document.querySelector<HTMLElement>('.open-avatar')!.click(); });
    await page.click('#avatar-plain');
    await page.click('#avatar-done');
    expect(await page.evaluate(() => window.game.playerPeds.figure.style.build)).toBe('m');
  });

  it('opens a gate, walks through and shuts it', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state, prompt = () => document.getElementById('interaction-prompt')!.textContent;
      const free = (x: number, z: number) => !g.world.resolveCircleCollision(x, z, 0.45).hit;
      for (const q of g.world.gates.list) {
        const [dx, dz] = [q.b[0] - q.a[0], q.b[1] - q.a[1]], l = Math.hypot(dx, dz), m = [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2];
        const at = (d: number): [number, number] => [m[0] - (dz / l) * d, m[1] + (dx / l) * d];
        if (l < 2.5 || !free(...at(1.2)) || !free(...at(-1.2)) || !free(...at(-2))) continue;
        [s.x, s.z] = at(1.2);
        s.yaw = g.cameraYaw = Math.atan2(dz / l, -dx / l);
        window.pass(0.1);
        const before = prompt();
        g.command('KeyF');
        window.pass(1);
        const open = q.swing;
        return { before, open, after: prompt(), gate: g.world.gates.list.indexOf(q) };
      }
      return null;
    });
    expect(r).toMatchObject({ before: expect.stringMatching(/Otvoriť brán/) as string, open: 1, after: expect.stringMatching(/Zavrieť bránu/) as string });
    await page.keyboard.down('KeyW');
    const through = await page.evaluate((i) => {
      const g = window.game, s = g.playerPeds.state, q = g.world.gates.list[i];
      const side = () => Math.sign((s.x - q.a[0]) * -(q.b[1] - q.a[1]) + (s.z - q.a[1]) * (q.b[0] - q.a[0]));
      const was = side();
      window.pass(0.4);
      return { was, now: side() };
    }, r!.gate);
    await page.keyboard.up('KeyW');
    expect(through.now).toBe(-through.was);
    expect(await page.evaluate((i) => { window.game.command('KeyF'); window.pass(1); return window.game.world.gates.list[i].swing; }, r!.gate)).toBe(0);
  });

  it('rings at a door until somebody calls the police', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state;
      const said = new Set<string>();
      g.wantedLevel = 0;
      for (const b of g.world.bells.filter((q) => !q.gate).slice(0, 12)) {
        Object.assign(s, { x: b.x, z: b.z, y: 0 });
        window.pass(0.1);
        for (let i = 0; i < 5 && !g.wantedLevel; i++) {
          g.command('KeyU');
          window.pass(3.7);
          for (const q of (g as unknown as { activities: { speeches(me: object): { text: string }[] } }).activities.speeches(s)) said.add(q.text);
        }
        if (g.wantedLevel) break;
      }
      const stars = g.wantedLevel;
      g.wantedLevel = 0;
      return { said: [...said], stars };
    });
    expect(r.said.length).toBeGreaterThan(2);
    expect(r.stars).toBe(1);
  });

  it('passes the old ladies on their bench', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, c = g.activities.gossips.circles[0];
      g.dayNight.set(11);
      Object.assign(g.playerPeds.state, { x: c.x + 4, z: c.z + 4 });
      window.pass(1);
      const speeches = (g as unknown as { activities: { speeches(me: object): { text: string }[] } }).activities.speeches(g.playerPeds.state).length;
      return { seen: c.ladies.filter((l) => l.body.root.visible).length, all: c.ladies.length, speeches };
    });
    expect(r.seen).toBe(r.all);
    expect(r.speeches).toBeGreaterThan(0);
  });

  it('puts a villager on the ground with punches and a kick', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state;
      g.fastTravel(-16, 32, 'church');
      window.pass(0.5);
      const v = g.playerPeds.peds.filter((p) => p.brave && !p.knockedDown).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0];
      const moods = new Set<string>();
      for (let i = 0; i < 60 && !v.knockedDown; i++) {
        // Stay with them, whatever they do
        Object.assign(s, { x: v.x + 0.9, z: v.z, hp: 100 });
        g.cameraYaw = -Math.PI / 2;
        g.command(i % 5 === 4 ? 'KeyL' : 'KeyQ');
        window.pass(0.2);
        moods.add(v.mood);
      }
      return { down: v.knockedDown > 0, moods: [...moods] };
    });
    expect(r.down).toBe(true);
    expect(r.moods).toContain('angry');
  });

  it('drinks until the picture blurs, and sees clearly again after a while', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, { bar } = g.world.pub, blur = () => { g.swim(); return g.renderer.domElement.style.filter; };
      g.playerPeds.others.concat(g.playerPeds.peds as never).forEach((p) => { p.mood = p.mood === 'asleep' ? 'asleep' : 'calm'; });
      g.wantedLevel = 0;
      Object.assign(g.playerPeds.state, { x: bar.x, z: bar.z });
      window.pass(0.2);
      const prompt = document.getElementById('interaction-prompt')!.textContent, cash = g.cash, sober = blur();
      for (let i = 0; i < 4; i++) { g.command('KeyF'); window.pass(0.5); }
      const drunk = blur(), paid = cash - g.cash;
      g.activities.drinking.level = 0.72;
      window.pass(5);
      return { prompt, sober, drunk, paid, later: blur() };
    });
    expect(r.prompt).toMatch(/pivo/i);
    expect(r).toMatchObject({ sober: '', paid: 8, later: '' });
    expect(r.drunk).toMatch(/^blur\([1-6]/);
  });

  it('wins the drinking contest', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, { beer } = g.activities;
      // Nothing left over from the tests before: neither police nor anybody angry
      g.wantedLevel = 0;
      g.playerPeds.calmDown();
      Object.assign(g.playerPeds.state, { x: beer.place.x + 1.3, z: beer.place.z });
      window.pass(0.2);
      const cash = g.cash;
      g.command('KeyF');
      const started = beer.contest !== null;
      window.pass(0.2);
      const panel = document.getElementById('game-panel')!.classList.contains('hidden');
      for (let i = 0; i < 9000 && beer.contest; i++) {
        const c = beer.contest;
        if (c.pause <= 0 && Math.abs(c.mark) < c.zone * 0.7) (g.activities as unknown as { gulp(): void }).gulp();
        window.pass(1 / 31);
      }
      const saved = (JSON.parse(localStorage.getItem('gta-gajary-settings')!) as { bestBeer: number }).bestBeer;
      return { started, panel, earned: g.cash - cash, over: beer.contest === null, saved, title: document.getElementById('banner-title')!.textContent, stuck: g.world.resolveCircleCollision(g.playerPeds.state.x, g.playerPeds.state.z, 0.35).hit, level: g.activities.drinking.level };
    });
    expect(r).toMatchObject({ started: true, panel: false, earned: 290, over: true, stuck: false });
    expect(r.saved).toBeGreaterThan(4);
    expect(r.level).toBeGreaterThan(1);
    expect(r.title).toMatch(/posledný pri pive/i);
  });

  it('races tractors through the village; the rivals find their way round', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, { race } = g.activities;
      g.activities.drinking.level = 0;
      // Nothing left over from the tests before: neither police nor anybody angry
      g.wantedLevel = 0;
      g.playerPeds.calmDown();
      // Only tractors: cyclists, runabouts and an ambulance come and go meanwhile
      const count = () => g.vehicleSystem.vehicles.filter((v) => v.spec.kind === 'tractor').length, cars = count();
      Object.assign(g.playerPeds.state, { x: race.signUp.x, z: race.signUp.z });
      window.pass(0.2);
      const prompt = document.getElementById('interaction-prompt')!.textContent;
      g.command('KeyF');
      const started = race.running && g.activeVehicle?.spec.kind;
      window.pass(4.2);
      const { drivers } = race, me = drivers.find((d) => d.me)!, rivals = drivers.filter((d) => !d.me);
      // The player rides along the course as if on rails, a little slower than the rivals
      for (let t = 0; t < 60; t++) {
        const p = race.course.point(me.s + 13);
        Object.assign(me.v, { x: p.x, z: p.z, yaw: p.yaw, speed: 0 });
        window.pass(1);
      }
      const gone = rivals.map((d) => Math.round(d.s)), line = document.getElementById('game-line')!.textContent;
      const cash = g.cash;
      me.s = race.course.length - 20;
      const p = race.course.point(race.course.length - 2);
      Object.assign(me.v, { x: p.x, z: p.z });
      window.pass(0.3);
      return { prompt, started, gone, line, over: !race.running, earned: g.cash - cash, title: document.getElementById('banner-title')!.textContent, left: count() - cars, far: g.vehicleSystem.vehicles.filter((v) => v.x > 4000).length };
    });
    expect(r.prompt).toMatch(/Need for Tractor/);
    expect(r.started).toBe('tractor');
    for (const s of r.gone) expect(s).toBeGreaterThan(550);
    expect(r.line).toMatch(/^\d\. \/ 5/);
    expect(r).toMatchObject({ over: true, earned: 500, left: 1, far: 0 });
    expect(r.title).toMatch(/kráľ traktorov/i);
    await page.evaluate(() => { window.game.activeVehicle!.speed = 0; window.game.command('KeyF'); });
  });

  it('gives up a race when leaving the tractor', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, { race } = g.activities;
      // Nothing left over from the tests before: neither police nor anybody angry
      g.wantedLevel = 0;
      g.playerPeds.calmDown();
      Object.assign(g.playerPeds.state, { x: race.signUp.x, z: race.signUp.z });
      window.pass(0.2);
      g.command('KeyF');
      const on = race.running;
      g.command('KeyX');
      return [on, race.running];
    });
    expect(r).toEqual([true, false]);
    await page.evaluate(() => { window.pass(0.1); if (window.game.activeVehicle) window.game.command('KeyF'); });
  });

  it('goes through the settings with the arrow keys, shows the keys there, and hides the HUD behind them', async () => {
    const set = () => page.evaluate(() => ({ now: document.getElementById('set-shadows')?.textContent, focus: document.activeElement?.id, hud: getComputedStyle(document.getElementById('hud')!).visibility }));
    await page.evaluate(() => document.querySelector<HTMLElement>('.hud-toolbar .open-settings')!.click());
    await page.click('#settings-tab-graphics');
    await page.focus('#set-shadows');
    const before = await set();
    await page.keyboard.press('ArrowRight');
    const after = await set();
    expect(after.now).not.toBe(before.now);
    expect(after.focus).toBe('set-shadows');
    expect(after.hud).toBe('hidden');
    await page.keyboard.press('ArrowLeft');
    expect((await set()).now).toBe(before.now);
    await page.keyboard.press('ArrowDown');
    expect((await set()).focus).toBe('set-pixels');
    await page.click('#settings-tab-controls');
    expect(await page.locator('#settings-body .controls-list kbd').count()).toBeGreaterThan(20);
    await page.click('#btn-close-settings');
    expect((await set()).hud).toBe('visible');
  });

  it('writes keys as key caps, and never the marks they are made from', async () => {
    const r = await page.evaluate(() => {
      window.game.hud.showBanner('A [F] <b>B</b>', '{heart} + 5');
      const t = document.getElementById('banner-title')!, s = document.getElementById('banner-sub')!;
      return { keys: t.querySelectorAll('kbd').length, tags: t.querySelectorAll('b').length, text: t.textContent, drawn: s.querySelectorAll('svg').length, sub: s.textContent, all: document.body.innerText.match(/\{[a-z]+\}/g) };
    });
    expect(r).toEqual({ keys: 1, tags: 0, text: 'A F <b>B</b>', drawn: 1, sub: ' + 5', all: null });
  });

  it('shows what is new, and remembers that it was seen', async () => {
    const dot = () => page.evaluate(() => document.querySelector('.open-news')!.classList.contains('unseen'));
    expect(await dot()).toBe(true);
    await page.evaluate(() => document.querySelector<HTMLElement>('.open-news')!.click());
    expect(await text('news-body')).toMatch(/Verzia \d+\.\d+\.\d+/);
    await page.click('#btn-close-news', { timeout: 5000 });
    expect(await dot()).toBe(false);
  });

  it('did all this without an error', () => expect(faults).toEqual([]));
});
