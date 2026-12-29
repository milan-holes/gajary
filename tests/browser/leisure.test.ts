import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { openGame, type Opened } from './open';

/** What one does for fun: skateboard, drone, and the darts and cards U Čermáka. */
let o: Opened;
beforeAll(async () => {
  o = await openGame(inject('url'), { lang: undefined, langPicked: undefined });
  await o.page.click('#btn-play');
  await o.page.evaluate(() => { window.pass(0.3); window.game.dayNight.set(11); window.game.cash = 500; });
}, 120000);
afterAll(() => o?.browser.close());

/** In front of the ramps, `z` metres along the park. */
const park = (x: number, z: number) => o.page.evaluate(([a, b]) => {
  const g = window.game, s = Math.sin(0.8), c = Math.cos(0.8);
  g.fastTravel(-210 + a * c + b * s, -26 - a * s + b * c, '', 0.8);
  g.cameraYaw = 0.8;
  window.pass(0.2);
}, [x, z]);
const hold = (keys: string[], seconds: number) => o.page.evaluate(([k, s]) => {
  const g = window.game;
  g.keys.clear();
  for (const q of k as string[]) g.keys.add(q);
  window.pass(s as number);
  g.keys.clear();
}, [keys, seconds]);
const press = (code: string) => o.page.evaluate((c) => window.game.command(c), code);
const pub = async (id: string) => {
  await o.page.evaluate((i) => {
    const g = window.game, s = g.activities.pub.spots.find((q) => q.id === i)!;
    g.fastTravel(s.x, s.z, '');
    window.pass(0.2);
  }, id);
  await press('KeyF');
};

describe('for fun', () => {
  it('speaks Slovak to somebody who has never chosen', async () => {
    expect(await o.page.evaluate(() => document.documentElement.lang)).toBe('sk');
    expect(await o.page.evaluate(() => document.querySelector('[data-tab="help"]')!.textContent)).toBe('Chyby a nápady');
  });

  it('jumps, flips and slides along the pipe on wheels', async () => {
    await park(2.6, -7.5);
    await press('Digit7');
    await hold(['KeyW'], 0.6);
    expect(await o.page.evaluate(() => window.game.bag.skating.rider!.v)).toBeGreaterThan(1.5);
    await hold(['Space'], 0.3);
    await hold([], 0.07);
    await press('KeyQ');
    await hold([], 1.2);
    expect(await o.page.evaluate(() => window.game.bag.skating.panel()?.line)).toMatch(/ = \d+/);
    await press('Digit8');
    await park(2.6, -7.5);
    await hold(['KeyW'], 1.15);
    await hold(['Space'], 0.2);
    await hold([], 0.2);
    await press('KeyL');
    await hold([], 0.25);
    expect(await o.page.evaluate(() => window.game.bag.skating.rider!.rail !== null)).toBe(true);
    await press('KeyX');
    await press('KeyX');
    expect(await o.page.evaluate(() => window.game.bag.skating.rider)).toBeNull();
  });

  it('flies the drone out of the backpack and home again', async () => {
    await o.page.evaluate(() => { window.game.fastTravel(-24, 38, ''); window.pass(0.2); });
    await press('Digit0');
    await o.page.click('#bag-drone');
    await hold(['Space'], 6);
    const up = await o.page.evaluate(() => window.game.updateCamera(0.05) ?? ({ y: window.game.bag.flying.drone!.y, camera: window.game.camera.position.y, osd: document.getElementById('drone-osd')!.classList.contains('hidden') }));
    expect(up.y).toBeGreaterThan(15);
    expect(Math.abs(up.camera - up.y)).toBeLessThan(2);
    expect(up.osd).toBe(false);
    await press('KeyF');
    await hold([], 14);
    expect(await o.page.evaluate(() => window.game.bag.flying.on)).toBe(false);
  });

  it('flies the drone with buttons of its own on a phone: up, down, a picture that goes away, and back', async () => {
    const touch = (on: string) => o.page.evaluate(`import('/src/settings.ts').then((m) => m.setSettings({ touch: '${on}' }))`);
    const at = () => o.page.evaluate(() => { const { y, homing } = window.game.bag.flying.drone!; return { y, homing }; });
    const finger = async (id: string, seconds: number, stick = '') => {
      const box = (await o.page.locator(`.pad-${id}`).boundingBox())!;
      await o.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await o.page.mouse.down();
      await hold(stick ? [stick] : [], seconds);
      await o.page.mouse.up();
    };
    await touch('on');
    try {
      await o.page.evaluate(() => { window.game.fastTravel(-24, 38, ''); window.pass(0.2); });
      await press('Digit9');
      await hold([], 2.2);
      const shown = await o.page.evaluate(() => [...document.querySelectorAll('.pad-btn:not(.hidden)')].map((e) => e.className.match(/pad-(?!btn)(\w+)/)![1]));
      expect(shown.sort()).toEqual(['down', 'fast', 'home', 'photo', 'up']);
      await finger('up', 4);
      const high = (await at()).y;
      expect(high).toBeGreaterThan(15);
      await finger('down', 2);
      expect((await at()).y).toBeLessThan(high - 5);
      await finger('photo', 0.1);
      await o.page.evaluate(() => window.game.bag.flying.drawn(document.querySelector('canvas')!, window.game.camera));
      expect(await o.page.locator('.osd-photo').count()).toBe(1);
      await hold([], 3);
      expect(await o.page.locator('.osd-photo').count()).toBe(0);
      // Called back with the stick still pushed: it comes all the same. Pushed anew, the pilot has it again
      await hold(['KeyW'], 4);
      await finger('home', 1, 'KeyW');
      expect((await at()).homing).toBe(true);
      await hold([], 0.2);
      await hold(['KeyW'], 0.3);
      expect((await at()).homing).toBe(false);
      await finger('home', 0.1);
      await hold([], 25);
      expect(await o.page.evaluate(() => window.game.bag.flying.on)).toBe(false);
      expect(await o.page.locator('.pad-jump:not(.hidden)').count()).toBe(1);
    } finally {
      await touch('auto');
    }
  });

  it('throws darts U Čermáka and wins with a double', async () => {
    await pub('sipky');
    await o.page.click('#btn-throw');
    expect(await o.page.evaluate(() => window.game.cash)).toBe(495);
    await o.page.keyboard.press('ArrowUp');
    await o.page.click('#btn-throw');
    expect(await o.page.evaluate(() => window.game.activities.pub.darts.leg!.darts.length)).toBe(1);
    await o.page.evaluate(() => {
      const d = window.game.activities.pub.darts;
      d.leg!.left[0] = d.leg!.before = 40;
      d.lands(0, 166, true);
    });
    expect(await o.text('table-body')).toContain('+ €10');
    expect(await o.page.evaluate(() => window.game.cash)).toBe(505);
    await o.page.click('#btn-close-table');
  });

  it('plays oko for money, and the sums are right', async () => {
    const before = await o.page.evaluate(() => window.game.cash);
    await pub('oko');
    await o.page.click('#btn-deal');
    for (let i = 0; i < 40 && !(await o.page.locator('#btn-lobby').count()); i++) {
      if (await o.page.locator('#oko-stop:enabled').count()) await o.page.click('#oko-stop');
      await o.page.waitForTimeout(150);
    }
    const [cash, net] = await o.page.evaluate(() => [window.game.cash, window.game.activities.pub.oko.round!.net[0]]);
    expect(cash).toBe(before + net);
    expect(await o.page.locator('.oko-seat.me .card svg').count()).toBeGreaterThanOrEqual(2);
    await o.page.click('#btn-close-table');
    expect(o.faults).toEqual([]);
  });
});
