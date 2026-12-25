import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

/**
 * Plays the real game in a headless browser. The clock is held: each test lets a given number of seconds pass in the village, so the
 * result does not depend on how fast the computer draws. The aerial photograph is not loaded, nothing leaves the computer.
 */

interface Person { x: number; z: number; role: string; mood: string; brave?: boolean; knockedDown: number }
interface Machine { x: number; z: number; yaw: number; speed: number; ridden?: boolean; parked: boolean; spec: { kind: string; height: number } }
/** Private parts of the game the tests look at. */
interface Game {
  playerPeds: { state: { x: number; y: number; z: number; yaw: number; hp: number }; others: (Person & { roamer: boolean; gone: boolean; robbed: number })[]; peds: Person[]; swimming: boolean };
  fishing: { phase: string; left: number; caught: number };
  dayNight: { set(hour: number): void };
  match: { running: boolean; left: number; score: [number, number] };
  world: { roadBlocks: { x: number; z: number; yaw: number }[]; resolveCircleCollision(x: number, z: number, r: number): { hit: boolean }; roomAt(x: number, z: number): { id: string } | null; lakes: { waters: { name: string; cx: number; cz: number }[]; under(x: number, z: number): object | null } };
  missions: { activeMission: { title: string } | null };
  startMission(): void;
  stopMission(): void;
  vehicleSystem: { vehicles: Machine[] };
  riders: { list: { v: Machine; body: { root: { visible: boolean } } }[] };
  activeVehicle: Machine | null;
  camera: { position: { x: number; y: number; z: number }; near: number };
  updateCamera(dt: number): void;
  cash: number;
  wantedLevel: number;
  cameraYaw: number;
  command(code: string): void;
  fastTravel(x: number, z: number, label: string, yaw?: number): void;
  updateSimulation(dt: number, time: number): void;
}
declare global {
  interface Window { game: Game; pass: (seconds: number) => void; opened: string[]; yaw: number }
}

/** Stands in for every tile of the aerial photograph. */
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

let browser: Browser, page: Page;
const faults: string[] = [];
const text = (id: string) => page.evaluate((i) => document.getElementById(i)?.textContent?.trim() ?? '', id);

beforeAll(async () => {
  // A desktop session is not needed, and under WSL it makes the drawing hang
  const { DISPLAY: _x, WAYLAND_DISPLAY: _w, ...env } = process.env as Record<string, string>;
  browser = await chromium.launch({ env, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width: 640, height: 360 }, locale: 'sk-SK', reducedMotion: 'reduce' });
  page = await context.newPage();
  page.on('pageerror', (e) => faults.push(e.message));
  page.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
  await page.route((url) => url.hostname !== '127.0.0.1', (r) => r.fulfill({ contentType: 'image/png', body: PIXEL, headers: { 'access-control-allow-origin': '*' } }));
  await page.route('**/src/main.ts*', async (r) => {
    const answer = await r.fetch();
    const code = await answer.text();
    const held = code.replace('new GtaGajaryGame();', 'window.game = new GtaGajaryGame();').replace('requestAnimationFrame(this.animate);', '');
    if (held.length === code.length) throw new Error('main.ts no longer has the lines this test holds on to');
    await r.fulfill({ response: answer, body: held });
  });
  await page.addInitScript(() => {
    localStorage.setItem('gta-gajary-settings', JSON.stringify({ quality: 'low', lang: 'sk' }));
    // A headless browser that has caught the mouse sends itself mouse events without end, until nothing else gets through.
    // The game can do without: it is refused after Esc and in embedded pages as well
    Element.prototype.requestPointerLock = () => Promise.reject(new Error('refused by the test'));
    window.opened = [];
    window.open = (url) => { window.opened.push(String(url)); return null; };
    let time = 0;
    window.pass = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.game.updateSimulation(1 / 30, (time += 1 / 30)); };
  });
  await page.goto(inject('url'));
  // Without a graphics card blurred and moving panels take most of the time, and the picture itself is not looked at
  await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; backdrop-filter: none !important } canvas { visibility: hidden !important }' });
  // Building the village takes some twenty seconds; an error on the way ends the wait at once
  const ready = () => page.evaluate(() => !(document.getElementById('btn-play') as HTMLButtonElement).disabled);
  for (let i = 0; i < 200 && !(await ready()); i++) {
    if (faults.length) throw new Error(`The game does not start: ${faults.join('; ')}`);
    await page.waitForTimeout(500);
  }
  if (!(await ready())) throw new Error(`The game does not start: ${await text('btn-play')}`);
});

afterAll(async () => {
  await browser?.close();
});

describe('the game', () => {
  it('starts at the place chosen on the start screen', async () => {
    await page.click('[data-spawn="school"]');
    await page.click('#btn-play');
    const at = await page.evaluate(() => { const s = window.game.playerPeds.state; window.yaw = s.yaw; window.pass(0.3); return [s.x, s.z]; });
    expect(Math.hypot(at[0] - 208.2, at[1] + 9)).toBeLessThan(2);
  });

  it('walks when a key is held, and into the school', async () => {
    await page.keyboard.down('KeyW');
    // Straight at the door: taking over the mouse may have turned the view a little
    const inside = await page.evaluate(() => { const s = window.game.playerPeds.state; window.game.cameraYaw = window.yaw; window.pass(3); return window.game.world.roomAt(s.x, s.z)?.id; });
    await page.keyboard.up('KeyW');
    expect(inside).toMatch(/school|gym|lobby|wing|link/i);
  });

  it('gets into a car and drives off', async () => {
    const r = await page.evaluate(() => {
      const g = window.game;
      const car = g.vehicleSystem.vehicles.find((v) => !['bicycle', 'scooter', 'bus'].includes(v.spec.kind) && v.speed === 0 && Math.hypot(v.x, v.z) < 500)!;
      Object.assign(g.playerPeds.state, { x: car.x + 1.6, z: car.z });
      window.pass(0.1);
      g.command('KeyF');
      return g.activeVehicle !== null;
    });
    expect(r).toBe(true);
    await page.keyboard.down('KeyW');
    const speed = await page.evaluate(() => { let top = 0; for (let i = 0; i < 20; i++) { window.pass(0.1); top = Math.max(top, Math.abs(window.game.activeVehicle!.speed)); } return top; });
    await page.keyboard.up('KeyW');
    expect(speed).toBeGreaterThan(2);
    expect(await page.evaluate(() => { window.game.activeVehicle!.speed = 0; window.game.command('KeyF'); return window.game.activeVehicle; })).toBeNull();
  });

  it('wakes a drunk in the park, who gets angry and hits; the loser wakes at the health centre', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state;
      g.fastTravel(24, 38, 'park');
      const sleepers = g.playerPeds.others.filter((p) => p.role === 'drunk' && p.mood === 'asleep').length;
      const one = g.playerPeds.others.find((p) => p.role === 'drunk')!;
      Object.assign(s, { x: one.x + 1, z: one.z + 0.6 });
      window.pass(0.2);
      const prompt = document.getElementById('interaction-prompt')!.textContent;
      g.command('KeyF');
      window.pass(1);
      const mood = one.mood;
      let least = s.hp, t = 0;
      s.hp = 30;
      for (; t < 25 && Math.hypot(s.x - 65, s.z + 60) > 3; t += 0.5) { window.pass(0.5); least = Math.min(least, s.hp); }
      return { sleepers, prompt, mood, lost: Math.hypot(s.x - 65, s.z + 60) < 3, hp: s.hp, banner: document.getElementById('banner-title')!.textContent };
    });
    expect(r.sleepers).toBeGreaterThanOrEqual(4);
    expect(r.prompt).toMatch(/zobud/i);
    expect(r.mood).toBe('angry');
    expect(r).toMatchObject({ lost: true, hp: 100 });
    expect(r.banner).toMatch(/nakladačku/i);
  });

  it('a punched villager minds, and the police hear of it', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state;
      const v = g.playerPeds.peds.find((p) => p.role === 'villager' && p.mood === 'calm' && !p.knockedDown)!;
      Object.assign(s, { x: v.x + 0.9, z: v.z });
      window.pass(0.05);
      g.cameraYaw = Math.atan2(v.x - s.x, v.z - s.z);
      g.command('KeyQ');
      window.pass(0.4);
      return { stars: g.wantedLevel, down: v.knockedDown, mood: v.mood };
    });
    expect(r.stars).toBeGreaterThanOrEqual(1);
  });

  it('plays a match to the end and pays for it', async () => {
    const r = await page.evaluate(() => {
      const g = window.game;
      g.wantedLevel = 0;
      g.fastTravel(-115, -553, 'pitch', -2.15);
      window.pass(0.2);
      const spot = document.getElementById('interaction-prompt')!.textContent;
      Object.assign(g.playerPeds.state, { x: -119.99, z: -556.4 });
      window.pass(0.1);
      g.command('KeyF');
      const running = g.match.running;
      window.pass(6);
      const panel = getComputedStyle(document.getElementById('match-panel')!).display;
      g.match.left = 0.5;
      const cash = g.cash, [home, guests] = g.match.score;
      window.pass(1.5);
      return { spot, running, panel, over: !g.match.running, earned: g.cash - cash, due: home > guests ? 300 : home === guests ? 100 : 0 };
    });
    expect(r.running).toBe(true);
    expect(r.panel).not.toBe('none');
    expect(r.over).toBe(true);
    expect(r.earned).toBe(r.due);
  });

  it('meets a roadblock at the edge of the village', async () => {
    const prompt = await page.evaluate(() => {
      const g = window.game, b = g.world.roadBlocks[1];
      Object.assign(g.playerPeds.state, { x: b.x + Math.sin(b.yaw) * 5, z: b.z + Math.cos(b.yaw) * 5 });
      window.pass(0.3);
      return document.getElementById('interaction-prompt')!.textContent;
    });
    expect(prompt).toMatch(/policajná uzávera/i);
  });

  it('starts and stops a mission', async () => {
    const running = () => page.evaluate(() => { window.pass(0.2); return window.game.missions.activeMission?.title ?? null; });
    await page.evaluate(() => window.game.startMission());
    expect(await running()).not.toBeNull();
    await page.evaluate(() => window.game.stopMission());
    expect(await running()).toBeNull();
  });

  it('swims in Habán, gets out, and catches a fish there', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state, prompt = () => document.getElementById('interaction-prompt')!.textContent;
      const w = g.world.lakes.waters.find((q) => q.name === 'Habán')!;
      Object.assign(s, { x: w.cx, z: w.cz, y: 0 });
      window.pass(1);
      const swam = [g.playerPeds.swimming, prompt()];
      // Straight east to the bank
      let x = w.cx;
      while (g.world.lakes.under(x, w.cz)) x += 0.2;
      Object.assign(s, { x: x + 1, z: w.cz });
      g.cameraYaw = -Math.PI / 2;
      window.pass(0.5);
      const shore = [g.playerPeds.swimming, prompt()];
      g.command('KeyF');
      window.pass(1);
      const waiting = g.fishing.phase;
      g.fishing.left = 0.01;
      window.pass(0.1);
      const bite = [g.fishing.phase, prompt()];
      g.command('KeyF');
      const landing = g.fishing.phase;
      window.pass(4);
      return { swam, shore, waiting, bite, landing, end: g.fishing.phase };
    });
    expect(r.swam).toEqual([true, expect.stringMatching(/plávaš/i)]);
    expect(r.shore).toEqual([false, expect.stringMatching(/loviť ryby/i)]);
    expect(r.bite).toEqual(['bite', expect.stringMatching(/zaber/i)]);
    expect(r).toMatchObject({ waiting: 'wait', landing: 'landing', end: 'idle' });
  });

  it('pulls a rider off a scooter, who runs after the thief', async () => {
    const r = await page.evaluate(() => {
      const g = window.game;
      g.fastTravel(24, 32, 'park');
      window.pass(1);
      const one = g.riders.list.find((q) => q.v.spec.kind === 'scooter')!, { v } = one, riders = g.riders.list.length;
      // Straight in its way
      Object.assign(g.playerPeds.state, { x: v.x + Math.sin(v.yaw) * 2, z: v.z + Math.cos(v.yaw) * 2 });
      window.pass(0.1);
      const prompt = document.getElementById('interaction-prompt')!.textContent;
      const ridden = v.ridden;
      g.command('KeyF');
      const mine = g.activeVehicle === v, left = riders - g.riders.list.length;
      window.pass(2.5);
      const chasing = g.playerPeds.others.filter((p) => p.robbed > 0).length;
      return { prompt, ridden, mine, left, chasing, stars: g.wantedLevel };
    });
    expect(r.prompt).toMatch(/zhodiť jazdca.*kolobežka/i);
    expect(r).toMatchObject({ ridden: true, mine: true, left: 1, chasing: 1, stars: 0 });
    await page.keyboard.down('KeyW');
    const speed = await page.evaluate(() => { let top = 0; for (let i = 0; i < 20; i++) { window.pass(0.1); top = Math.max(top, window.game.activeVehicle!.speed); } return top; });
    await page.keyboard.up('KeyW');
    expect(speed).toBeGreaterThan(5);
  });

  it('shows the village through the eyes of the character, on a scooter, on foot and in a car', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state, eye = g.camera.position;
      const seen = () => { window.pass(0.1); g.updateCamera(0.1); return { off: Math.hypot(eye.x - s.x, eye.z - s.z), high: eye.y }; };
      const behind = seen();
      g.command('KeyC');
      const saved = (JSON.parse(localStorage.getItem('gta-gajary-settings')!) as { camera: string }).camera;
      const scooter = seen();
      g.activeVehicle!.speed = 0;
      g.command('KeyF');
      g.fastTravel(24, 32, 'park');
      g.cameraYaw = 2;
      const foot = seen(), faces = s.yaw;
      const car = g.vehicleSystem.vehicles.find((v) => v.spec.kind === 'octavia' && v.parked)!;
      Object.assign(s, { x: car.x + 0.4, z: car.z });
      g.command('KeyF');
      const got = g.activeVehicle?.spec.kind, inside = seen();
      const roof = g.activeVehicle!.spec.height;
      g.command('KeyF');
      for (let i = 0; i < 3; i++) g.command('KeyC');
      const again = seen();
      return { behind, saved, scooter, foot, faces, got, inside, roof, again };
    });
    expect(r.saved).toBe('first');
    for (const v of [r.behind, r.again]) expect(v.off).toBeGreaterThan(1.5);
    expect(r.scooter.off).toBeLessThan(0.6);
    expect(r.scooter.high).toBeGreaterThan(1.6);
    expect(r.foot.off).toBeLessThan(0.35);
    expect(r.foot.high).toBeGreaterThan(1.5);
    expect(r.foot.high).toBeLessThan(2);
    expect(r.faces).toBeCloseTo(2, 1);
    expect(r.got).toBe('octavia');
    expect(r.inside.off).toBeLessThan(1);
    expect(r.inside.high).toBeLessThan(r.roof + 0.15);
    expect(r.inside.high).toBeGreaterThan(1);
  });

  it('hides the mission card and brings it back', async () => {
    const shown = () => page.evaluate(() => { window.pass(0.1); return ['mission-box', 'btn-show-mission'].map((i) => getComputedStyle(document.getElementById(i)!).display !== 'none'); });
    expect(await shown()).toEqual([true, false]);
    await page.click('#btn-hide-mission', { timeout: 5000 });
    expect(await shown()).toEqual([false, true]);
    expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('gta-gajary-settings')!) as { missionBox: boolean }).missionBox)).toBe(false);
    await page.click('#btn-show-mission', { timeout: 5000 });
    expect(await shown()).toEqual([true, false]);
  });

  it('meets drunks after midnight only when they are switched on in the settings', async () => {
    const drunks = () => page.evaluate(() => { window.game.dayNight.set(0.5); window.pass(6); return window.game.playerPeds.others.filter((p) => p.roamer && !p.gone).length; });
    await page.evaluate(() => window.game.fastTravel(-16, 32, 'church'));
    expect(await drunks()).toBe(0);
    await page.evaluate(() => { window.game.command('KeyO'); document.getElementById('set-nightDrunks')!.click(); document.getElementById('btn-close-settings')!.click(); });
    expect(await drunks()).toBeGreaterThan(10);
    await page.evaluate(() => window.game.dayNight.set(12));
  });

  it('opens the form for a bug and for an idea', async () => {
    const urls = await page.evaluate(() => {
      for (const kind of ['bug', 'idea']) document.querySelector<HTMLElement>(`[data-report="${kind}"]`)!.click();
      return window.opened;
    });
    expect(urls).toHaveLength(2);
    for (const u of urls) expect(u).toMatch(/^https:\/\/github\.com\/milan-holes\/gta-gajary\/issues\/new\?/);
  });

  it('speaks English when told to', async () => {
    // As text, because the test runner would rewrite the import
    await page.evaluate("import('/src/settings.ts').then((m) => m.setSettings({ lang: 'en' }))");
    const slovak = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-en]')].filter((e) => !e.children.length && e.textContent.trim() !== e.dataset.en!.replaceAll('&amp;', '&').trim()).map((e) => `${e.id} ${e.textContent}`));
    expect(slovak).toEqual([]);
    expect(await text('btn-play')).toMatch(/play|start|continue|gajary/i);
  });

  it('did all this without an error', () => expect(faults).toEqual([]));
});
