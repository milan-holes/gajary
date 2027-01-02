import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { openGame } from './open';

/**
 * Plays the real game in a headless browser. The clock is held: each test lets a given number of seconds pass in the village, so the
 * result does not depend on how fast the computer draws. The aerial photograph is not loaded, nothing leaves the computer.
 */

let browser: Browser, page: Page, faults: string[], text: (id: string) => Promise<string>;

beforeAll(async () => {
  ({ browser, page, faults, text } = await openGame(inject('url')));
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
      // The police may still be after the driver of the test before
      g.wantedLevel = 0;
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
    // One, not a whole park full of them
    expect(r.sleepers).toBe(1);
    expect(r.prompt).toMatch(/zobud/i);
    expect(r.mood).toBe('angry');
    expect(r).toMatchObject({ lost: true, hp: 100 });
    expect(r.banner).toMatch(/nakladačku/i);
  });

  it('a punched villager minds, and the police hear of it', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state;
      // A new game begins on Easter morning, when there is a whip in the hand instead of a fist
      g.dayNight.set(13.5);
      window.pass(0.2);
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
      document.getElementById('btn-match')!.click();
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
      const fight = g.fishing.phase;
      window.pass(0.1);
      const panel = !document.getElementById('game-panel')!.classList.contains('hidden');
      // Wind in, and let go while it runs
      for (let t = 0; t < 900 && g.fishing.phase === 'fight'; t++) {
        g.keys[g.fishing.running ? 'delete' : 'add']('KeyF');
        window.pass(0.1);
      }
      g.keys.clear();
      const landing = g.fishing.phase, caught = g.fishing.caught;
      window.pass(4);
      return { swam, shore, waiting, bite, fight, panel, landing, caught, end: g.fishing.phase };
    });
    expect(r.swam).toEqual([true, expect.stringMatching(/plávaš/i)]);
    expect(r.shore).toEqual([false, expect.stringMatching(/loviť ryby/i)]);
    expect(r.bite).toEqual(['bite', expect.stringMatching(/zaber/i)]);
    expect(r).toMatchObject({ waiting: 'wait', fight: 'fight', panel: true, landing: 'landing', end: 'idle' });
  });

  it('pulls a rider off a scooter, who runs after the thief', async () => {
    const r = await page.evaluate(() => {
      const g = window.game;
      g.fastTravel(24, 32, 'park');
      window.pass(1);
      // One with nothing else to get into beside it
      // and away from the pizzeria, whose job would be offered first
      const alone = (a: { x: number; z: number }) => Math.hypot(a.x + 62.2, a.z + 15.6) > 12 && g.vehicleSystem.vehicles.every((o) => o === a || Math.hypot(o.x - a.x, o.z - a.z) > 7);
      const scooter = () => g.riders.list.find((q) => q.v.spec.kind === 'scooter' && alone(q.v));
      for (let i = 0; i < 60 && !scooter(); i++) window.pass(0.5);
      const one = scooter()!, { v } = one, riders = g.riders.list.length;
      // Straight in its way
      Object.assign(g.playerPeds.state, { x: v.x + Math.sin(v.yaw) * 2, z: v.z + Math.cos(v.yaw) * 2 });
      window.pass(0.1);
      const prompt = document.getElementById('interaction-prompt')!.textContent;
      const ridden = v.ridden;
      g.command('KeyF');
      const atOnce = g.activeVehicle === v;
      window.pass(1.5);
      const mine = !atOnce && g.activeVehicle === v, left = riders > 0 && !g.riders.list.some((q) => q.v === v);
      window.pass(2.5);
      const chasing = g.playerPeds.others.filter((p) => p.robbed > 0).length;
      return { prompt, ridden, mine, left, chasing, stars: g.wantedLevel };
    });
    expect(r.prompt).toMatch(/zhodiť jazdca.*kolobežka/i);
    expect(r).toMatchObject({ ridden: true, mine: true, left: true, chasing: 1, stars: 0 });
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

  it('throws the driver out of a car in traffic before it gets in, and a policeman runs after his car', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state;
      if (g.activeVehicle) { g.activeVehicle.speed = 0; g.command('KeyF'); }
      const rob = (police: boolean) => {
        const v = g.vehicleSystem.vehicles.find((q) => q.aiRoad && !q.parked && !q.ridden && q.spec.kind === (police ? 'police' : 'octavia') && !q.isPlayer)!;
        g.wantedLevel = 0;
        // On the side of the passenger, with nothing else to get into; past the weeds by the road, which take the same key
        let hint: string | null = '';
        for (let i = 0; i < 20 && !/vodiča/i.test(hint ?? ''); i++) {
          if (i) window.pass(0.5);
          for (const o of g.vehicleSystem.vehicles) if (o !== v && Math.hypot(o.x - v.x, o.z - v.z) < 9) o.x += 40;
          Object.assign(s, { x: v.x - Math.cos(v.yaw) * 1.8, z: v.z + Math.sin(v.yaw) * 1.8, y: 0 });
          window.pass(0.05);
          hint = document.getElementById('interaction-prompt')!.textContent;
        }
        const from = { x: v.x, z: v.z }, before = new Set(g.playerPeds.others.filter((p) => p.knockedDown > 0));
        g.command('KeyF');
        const { held } = v;
        let flew = 0, t = 0;
        // There are only so many officers: the one thrown out may be one who lay somewhere else a moment ago
        const out = () => g.playerPeds.others.find((p) => (!before.has(p) || p.role === 'officer') && Math.hypot(p.x - from.x, p.z - from.z) < 12 && (p.air || p.knockedDown > 0));
        for (; t < 5 && g.activeVehicle !== v; t += 0.05) {
          window.pass(0.05);
          g.command('KeyF');
          const p = out();
          if (p) flew = Math.max(flew, p.mesh.position.y);
        }
        const stood = Math.hypot(v.x - from.x, v.z - from.z) < 0.3, p = out();
        const seen = { hint, held, t, flew, stood, lies: p !== undefined, role: p?.role, away: p ? Math.hypot(p.x - v.x, p.z - v.z) : 0, free: !v.held, on: g.carjack.on };
        window.pass(2.5);
        const after = p !== undefined && (p.robbed > 0 || p.chase !== null || p.mood === 'angry');
        v.speed = 0;
        g.command('KeyF');
        return { ...seen, after };
      };
      return [rob(false), rob(true)];
    });
    for (const [i, one] of r.entries()) {
      expect(one, `car ${i}`).toMatchObject({ held: true, stood: true, lies: true, role: i ? 'officer' : 'villager', free: true, on: false, after: true });
      expect(one.hint).toMatch(/vyhodiť vodiča/i);
      expect(one.t).toBeGreaterThan(1.8);
      expect(one.t).toBeLessThan(4.5);
      expect(one.flew).toBeGreaterThan(0.2);
      expect(one.away).toBeGreaterThan(2);
    }
    await page.evaluate(() => { window.game.wantedLevel = 0; window.game.police.clear(); });
  });

  it('climbs over the wall of the football ground', async () => {
    // Looking east, the wall two metres high runs north to south at x = -179.6
    await page.evaluate(() => { window.game.fastTravel(-180.5, -580, 'wall', Math.PI / 2); window.pass(0.4); });
    expect(await text('interaction-prompt')).toMatch(/Preliezť/);
    await page.keyboard.down('Space');
    const top = await page.evaluate(() => { let y = 0; for (let i = 0; i < 24; i++) { window.pass(0.034); y = Math.max(y, window.game.playerPeds.state.y); } return y; });
    await page.keyboard.up('Space');
    const at = await page.evaluate(() => { window.pass(1.5); const s = window.game.playerPeds.state; return { x: s.x, y: s.y, hit: window.game.world.resolveCircleCollision(s.x, s.z, 0.35).hit }; });
    expect(top).toBeGreaterThan(1.4);
    expect(at.x).toBeGreaterThan(-179.4);
    expect(at.y).toBeLessThan(0.3);
    expect(at.hit).toBe(false);
  });

  it('is caught on foot by the police, handcuffed and fined', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state, title = () => document.getElementById('banner-title')!.textContent ?? '';
      Object.assign(g, { wantedLevel: 1, wantedDecayTimer: 60, cash: 500 });
      g.fastTravel(-24, 38, 'church');
      const car = g.vehicleSystem.vehicles.find((v) => v.isPolice && !v.guard && !v.isPlayer)!;
      Object.assign(car, { x: s.x - 12, z: s.z + 2, yaw: Math.PI / 2, speed: 0 });
      const titles = new Set<string>();
      let led = 0, t = 0;
      for (; t < 25 && g.cash === 500; t += 0.1) {
        window.pass(0.1);
        titles.add(title());
        led = Math.max(led, g.playerPeds.arrested ?? 0);
      }
      titles.add(title());
      return { titles: [...titles].join(' | '), led, cash: g.cash, stars: g.wantedLevel, free: g.playerPeds.arrested };
    });
    expect(r.titles).toMatch(/STOJ, POLÍCIA/);
    expect(r.titles).toMatch(/CHYTILI ŤA/);
    expect(r.titles).toMatch(/ZATKNUT/);
    expect(r.led).toBeGreaterThan(4);
    expect(r).toMatchObject({ cash: 350, stars: 0, free: null });
  });

  it('cannot ride over a canal: the bicycle sinks and its rider stands in the water', async () => {
    const r = await page.evaluate(() => {
      const g = window.game;
      const [a, b] = g.world.lakes.canals.find(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 25)!;
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2;
      const v = g.vehicleSystem.spawnVehicle('bicycle', x - Math.sin(yaw) * 5, z - Math.cos(yaw) * 5, yaw, 0xffffff, '');
      v.parked = true;
      Object.assign(g.playerPeds.state, { x: v.x, z: v.z + 0.8, y: 0 });
      window.pass(0.1);
      g.command('KeyF');
      const on = g.activeVehicle === v;
      window.pass(1);
      for (let i = 0; i < 40 && g.activeVehicle; i++) {
        v.speed = 6;
        window.pass(0.1);
      }
      window.pass(1);
      return { on, off: g.activeVehicle === null, depth: g.playerPeds.depth, sunk: v.sink };
    });
    expect(r.on).toBe(true);
    expect(r.off).toBe(true);
    expect(r.depth).toBeGreaterThan(0.2);
    expect(r.sunk).toBeGreaterThan(0.4);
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
    await page.evaluate(() => { window.game.wantedLevel = 0; window.game.playerPeds.calmDown(); window.game.fastTravel(-16, 32, 'church'); });
    // Kľakanica comes by chance, and whoever she catches wakes in the morning
    await page.evaluate(() => { window.game.activities.klakanica.appear = () => undefined; });
    expect(await drunks()).toBe(0);
    await page.evaluate(() => { window.game.command('KeyO'); document.getElementById('settings-tab-game')!.click(); document.getElementById('set-nightDrunks')!.click(); document.getElementById('btn-close-settings')!.click(); });
    expect(await drunks()).toBeGreaterThan(10);
    await page.evaluate(() => window.game.dayNight.set(12));
  });

  it('opens the form for a bug and for an idea', async () => {
    const urls = await page.evaluate(() => {
      // The beetle in the game, and both lines in the settings
      document.querySelector<HTMLElement>('[data-report="bug"]')!.click();
      document.querySelector<HTMLElement>('.open-settings[data-tab="help"]')!.click();
      for (const id of ['report-bug', 'report-idea']) document.getElementById(id)!.click();
      document.getElementById('btn-close-settings')!.click();
      return window.opened;
    });
    expect(urls).toHaveLength(3);
    for (const u of urls) expect(u).toMatch(/^https:\/\/github\.com\/milan-holes\/gajary\/issues\/new\?/);
  });

  it('leads to a real address: a line on the map and the radar, the next turn, and an end at the door', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, n = g.navigator, search = document.querySelector<HTMLInputElement>('#map-search')!, seen = () => !document.getElementById('nav-box')!.classList.contains('hidden');
      g.fastTravel(-27, 30, '');
      g.command('Tab');
      search.value = 'stefanikova 1';
      search.dispatchEvent(new Event('input'));
      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      g.command('Tab');
      window.pass(0.3);
      const out = { label: n.goal?.label, far: n.left > 1000, line: n.ahead.length > 5, seen: seen(), text: document.getElementById('nav-text')!.textContent !== '' };
      const [x, z] = n.ahead.at(-2)!;
      g.fastTravel(x, z, '');
      window.pass(1.5);
      return { ...out, over: n.goal === null, gone: !seen() };
    });
    expect(r).toEqual({ label: 'Štefánikova 1', far: true, line: true, seen: true, text: true, over: true, gone: true });
  });

  it('notes down what differs from reality, with place, words and pictures, and fills in a GitHub issue', async () => {
    expect(await page.evaluate(() => { window.game.command('KeyY'); return document.getElementById('survey-modal')!.classList.contains('hidden'); })).toBe(true);
    await page.evaluate(() => {
      window.opened.length = 0;
      window.game.fastTravel(-27, 40, '', Math.PI);
      window.pass(0.5);
      window.game.command('KeyO');
      document.getElementById('settings-tab-game')!.click();
      document.getElementById('set-survey')!.click();
      document.getElementById('btn-close-settings')!.click();
      window.game.command('KeyY');
    });
    const picture = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 40; return c.toDataURL('image/png').split(',')[1]; });
    await page.setInputFiles('#survey-files', { name: 'dom.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') });
    await page.waitForSelector('.survey-photos img', { timeout: 5000 });
    await page.fill('#survey-text', 'Dom má dve poschodia.', { timeout: 5000 });
    await page.evaluate(() => { document.querySelector<HTMLElement>('[data-kind="look"]')!.click(); document.getElementById('survey-send')!.click(); });
    await page.waitForSelector('.survey-row', { timeout: 5000 });
    const [url] = await page.evaluate(() => window.opened), body = new URL(url).searchParams.get('body')!, exact = JSON.parse(/```json\n(.*)\n```/.exec(body)![1]) as Record<string, number | string>;
    expect(url).toMatch(/^https:\/\/github\.com\/milan-holes\/gajary\/issues\/new\?/);
    expect(body).toContain('Dom má dve poschodia.');
    expect(body.match(/gajary-\d+-(hra|foto-1)\.jpg/g)).toHaveLength(2);
    expect(exact).toMatchObject({ kind: 'look' });
    expect(Math.abs(Number(exact.lat) - 48.4664)).toBeLessThan(0.01);
    expect(Math.hypot(Number(exact.x) + 27, Number(exact.z) - 40)).toBeLessThan(270);
    // Where the server can make the issue, the pictures go along and no form opens
    let got = '';
    await page.route('**/api/report', async (route) => {
      if (route.request().method() === 'POST') got = route.request().postDataBuffer()?.toString('latin1') ?? '';
      await route.fulfill({ status: got ? 201 : 200, json: got ? { url: 'https://github.com/milan-holes/gajary/issues/99', number: 99 } : { ready: true } });
    });
    await page.evaluate(() => {
      window.opened.length = 0;
      document.getElementById('btn-close-survey')!.click();
      window.game.command('KeyY');
    });
    await page.waitForFunction(() => document.getElementById('survey-send')!.textContent.includes('odoslať aj s obrázkami'), null, { timeout: 5000 });
    await page.setInputFiles('#survey-files', { name: 'dom.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') });
    await page.waitForSelector('.survey-photos img', { timeout: 5000 });
    await page.evaluate(() => document.getElementById('survey-send')!.click());
    await page.waitForSelector('#survey-news a[href$="/issues/99"]', { timeout: 5000 });
    expect(got.match(/name="picture"/g)).toHaveLength(2);
    expect(got.match(/\xff\xd8\xff/g)!.length).toBeGreaterThanOrEqual(2);
    expect(await page.evaluate(() => window.opened.length)).toBe(0);
    await page.unroute('**/api/report');
    await page.evaluate(async () => {
      document.querySelector<HTMLElement>('.survey-row button:last-child')!.click();
      await new Promise((ok) => setTimeout(ok, 400));
    });
    const left = await page.evaluate(async () => {
      document.querySelector<HTMLElement>('.survey-row button:last-child')!.click();
      await new Promise((ok) => setTimeout(ok, 400));
      const n = document.querySelectorAll('.survey-row').length;
      document.getElementById('btn-close-survey')!.click();
      window.game.command('KeyO');
      document.getElementById('set-survey')!.click();
      document.getElementById('btn-close-settings')!.click();
      return n;
    });
    expect(left).toBe(0);
  });

  it('shows the real place in the report form, aimed at the house, and sends the facts along', async () => {
    const asked: string[] = [];
    await page.route('https://maps.googleapis.com/**', (route) => { asked.push(route.request().url()); return route.fulfill({ json: { status: 'OK', pano_id: 'pano1', date: '2023-08', location: { lat: 48.4664, lng: 16.92 } }, headers: { 'access-control-allow-origin': '*' } }); });
    await page.route('https://www.google.com/maps/embed/**', (route) => { asked.push(route.request().url()); return route.fulfill({ contentType: 'text/html', body: '<p>street</p>' }); });
    await page.evaluate(() => {
      window.opened.length = 0;
      localStorage.setItem('gta_gajary_gmaps_key', 'TESTKEY');
      window.game.command('KeyO');
      document.getElementById('set-survey')!.click();
      document.getElementById('btn-close-settings')!.click();
      window.game.command('KeyY');
    });
    // Google is asked only once the player wants to see it
    expect([asked.length, await page.locator('#survey-frame').count()]).toEqual([0, 0]);
    await page.evaluate(() => document.getElementById('survey-live')!.click());
    await page.waitForFunction(() => (document.getElementById('survey-frame') as HTMLIFrameElement | null)?.src.includes('pano=pano1'), null, { timeout: 5000 });
    await page.evaluate(() => document.querySelector<HTMLElement>('[data-fact="floors-2"]')!.click());
    expect(await page.evaluate(() => (document.getElementById('survey-frame') as HTMLIFrameElement).src)).toContain('key=TESTKEY');
    await page.evaluate(() => document.getElementById('survey-send')!.click());
    await page.waitForFunction(() => window.opened.length > 0, null, { timeout: 5000 });
    const body = new URL((await page.evaluate(() => window.opened))[0]).searchParams.get('body')!;
    expect(body).toMatch(/\[Street View\]\(https:\/\/www\.google\.com\/maps\/@\?api=1&map_action=pano&viewpoint=[^)]*pano=pano1\) \(2023-08\)/);
    expect(body).toMatch(/"facts":\{"floors":"2"\}/);
    expect(body).not.toContain('TESTKEY');
    await page.evaluate(() => {
      document.getElementById('survey-live')!.click();
      document.getElementById('btn-close-survey')!.click();
      localStorage.removeItem('gta_gajary_gmaps_key');
      window.game.command('KeyO');
      document.getElementById('set-survey')!.click();
      document.getElementById('btn-close-settings')!.click();
    });
    await page.unroute('https://maps.googleapis.com/**');
    await page.unroute('https://www.google.com/maps/embed/**');
  });

  it('shoots a series at the range: takes the money, counts the holes and lets the player go again', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, a = g.activities.range, s = g.world.range.stands[3];
      g.fastTravel(s.x, s.z, '');
      window.pass(0.4);
      g.cash = 100;
      g.command('KeyF');
      window.pass(0.2);
      const chosen = [a.on, a.aiming];
      g.command('Digit5');
      const gun = a.gun.id;
      g.command('Digit1');
      g.command('KeyF');
      window.pass(1);
      g.updateCamera(0.02);
      const narrow = g.camera.fov < 10, sights = !document.getElementById('sights')!.classList.contains('hidden');
      for (let i = 0; i < 10; i++) {
        a.aim = { x: 0, y: 0 };
        g.command('KeyQ');
        window.pass(0.6);
      }
      const holes = a.holes.length;
      window.pass(2);
      const cash = g.cash, waits = [a.on, a.aiming];
      g.command('KeyX');
      window.pass(0.2);
      g.updateCamera(0.02);
      return { chosen, gun, narrow, sights, holes, paid: cash === 95 || cash > 100, waits, left: !a.on && g.camera.fov > 50 };
    });
    expect(r).toEqual({ chosen: [true, false], gun: 'rifle', narrow: true, sights: true, holes: 10, paid: true, waits: [true, false], left: true });
  });

  it('names its author in the settings', async () => {
    const link = await page.evaluate(() => {
      window.game.command('KeyO');
      document.getElementById('settings-tab-help')!.click();
      const a = document.querySelector<HTMLAnchorElement>('#author-link')!, out = [a.textContent, a.href, a.target, a.rel];
      document.getElementById('btn-close-settings')!.click();
      return out;
    });
    expect(link).toEqual(['Milan Holes', 'https://www.linkedin.com/in/milanholes/', '_blank', 'noopener']);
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
