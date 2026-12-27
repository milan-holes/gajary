import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { openGame } from './open';

/** The player and the village: what is kept, courting, the election, and the feasts one plays through from beginning to end. */
interface Spot { x: number; z: number }
/** What the tests look at in the feasts, whichever has it. */
interface Play {
  busy: boolean;
  goal: Spot;
  run: Spot;
  caught: boolean;
  job: { fill: { level: number } };
  finished: Record<string, boolean>;
  guestsIn: { a: Spot }[];
  act: string;
  bride: Spot;
  uncle: Spot;
  guard: { thieves: { a: Spot; caught: boolean; gone: boolean }[] } | null;
  walk: { steady: { mark: number; v: number } } | null;
}
interface Gauge { gauge?: { mark: number; zone: number } }
/** Parts of the activities only these tests look at. */
interface More {
  panel(): Gauge | null;
  dating: { beds: Spot[]; door: Spot };
  election: { shake(p: object): void };
  daily: { track: { run: { phase: string; time: number } | null; panel(): { gauge: { mark: number } } } };
}
interface Life { cash: number; respect: number; bestFire: number; love: number; sweet: string; wooed: number; pair: boolean; support: number; mayor: number }
interface Helpers {
  feast(id: string): Play;
  /** Puts the player there and tells what the button would do. */
  stand(p: Spot, beside?: number): string | undefined;
  /** Presses the jump button whenever the hand is in the green, until the panel has no gauge any more. */
  beat(): void;
  life: Life;
  more: More;
}
type W = Window & Helpers;

let browser: Browser, page: Page, faults: string[];
const helpers = () => {
  const w = window as unknown as W, g = window.game;
  w.feast = (id) => {
    g.command('KeyI');
    document.querySelector<HTMLElement>(`[data-feast="${id}"]`)!.click();
    window.pass(1);
    return g.activities.feasts.now as unknown as Play;
  };
  w.stand = (p, beside = 0) => {
    const s = g.playerPeds.state;
    Object.assign(s, { x: p.x + beside, z: p.z });
    window.pass(0.1);
    return g.activities.prompt(s.x, s.z)?.use;
  };
  w.beat = () => {
    for (let i = 0; i < 4000; i++) {
      const { gauge } = w.more.panel() ?? {};
      if (!gauge) return;
      if (Math.abs(gauge.mark) < gauge.zone * 0.6) {
        g.keys.add('Space');
        window.pass(0.05);
        g.keys.delete('Space');
      }
      window.pass(1 / 30);
    }
  };
  w.more = g.activities as unknown as More;
  Object.defineProperty(w, 'life', { get: () => JSON.parse(localStorage.getItem('gta-gajary-settings')!) as Life });
  window.pass(6);
};

beforeAll(async () => {
  ({ browser, page, faults } = await openGame(inject('url'), { weather: 'clear', cash: 1234, crowns: '2,5', respect: 5 }));
  await page.click('#btn-play');
  await page.evaluate(helpers);
});
afterAll(async () => {
  await browser?.close();
});

describe('what is kept', () => {
  it('money and crowns are there again, and the window tells what the village thinks', async () => {
    const r = await page.evaluate(() => {
      const g = window.game;
      document.getElementById('btn-life')!.click();
      return { cash: g.cash, hud: document.getElementById('btn-life')!.textContent, text: document.getElementById('table-body')!.textContent };
    });
    expect(r.cash).toBe(1234);
    expect(r.hud).toMatch(/nov/);
    expect(r.text).toMatch(/2 \/ 10/);
    // The first press only asks
    await page.click('#btn-start-again');
    expect(await page.textContent('#btn-start-again')).toContain('Naozaj');
    await page.click('#btn-close-table');
    expect(await page.evaluate(() => (window as unknown as W).life.cash)).toBe(1234);
  });

  it('a stolen car is remembered', async () => {
    const r = await page.evaluate(() => {
      const w = window as unknown as W, g = window.game, before = w.life.respect;
      const car = g.vehicleSystem.vehicles.find((v) => v.parked && !v.isPolice && !v.guard)!;
      w.stand(car, 1.6);
      g.command('KeyF');
      window.pass(0.2);
      const got = g.activeVehicle !== null;
      g.command('KeyF');
      window.pass(0.5);
      return { got, before, after: w.life.respect };
    });
    expect(r.got).toBe(true);
    expect(r.after).toBeLessThan(r.before);
  });
});

describe('feasts to play through', () => {
  it('the pig is caught at the third try and pardoned, and then there is work for everybody', async () => {
    const r = await page.evaluate(() => {
      const w = window as unknown as W, g = window.game, f = w.feast('zabijacka'), before = g.cash, uses: unknown[] = [];
      for (let i = 0; i < 3; i++) {
        uses.push(w.stand(f.run, 0.9), f.caught);
        g.command('KeyF');
        window.pass(0.2);
      }
      const caught = f.caught;
      uses.push(w.stand({ x: 41.8, z: 25 }));
      g.command('KeyF');
      w.beat();
      uses.push(w.stand({ x: 46.9, z: 26.2 }));
      g.command('KeyF');
      for (let i = 0; i < 4000 && f.busy; i++) {
        if (f.job.fill.level < 0.95) g.keys.add('Space');
        else g.keys.delete('Space');
        window.pass(1 / 30);
      }
      g.keys.delete('Space');
      window.pass(20);
      for (const q of f.guestsIn) {
        w.stand({ x: q.a.x, z: q.a.z - 1 });
        g.command('KeyF');
        window.pass(0.2);
      }
      return { uses, caught, finished: { ...f.finished }, earned: g.cash - before, drunk: g.activities.drinking.level };
    });
    expect(r.uses).toEqual(['pig', false, 'pig', false, 'pig', false, 'pot', 'pot']);
    expect(r.caught).toBe(true);
    expect(r.finished).toEqual({ stir: true, stuff: true, pour: true });
    expect(r.earned).toBe(200);
    expect(r.drunk).toBeGreaterThan(0.5);
  });

  it('the fire attack runs from the couplings to the second target, and gives the cup to the fastest', async () => {
    const r = await page.evaluate(() => {
      const w = window as unknown as W, g = window.game;
      g.activities.drinking.level = 0;
      w.feast('hasici');
      const t = w.more.daily.track, before = g.cash, use = w.stand({ x: -98, z: 25.9 });
      g.command('KeyF');
      w.beat();
      const run = t.run!, coupled = run.phase;
      g.playerPeds.state.yaw = g.cameraYaw = 1.05;
      g.keys.add('KeyW').add('ShiftLeft');
      for (let i = 0; i < 300 && run.phase === 'run'; i++) window.pass(0.05);
      g.keys.clear();
      const there = run.phase;
      g.keys.add('Space');
      for (let i = 0; i < 3000 && t.run; i++) {
        const { mark } = t.panel().gauge;
        g.keys.delete('KeyA');
        g.keys.delete('KeyD');
        if (mark > 0.08) g.keys.add('KeyA');
        else if (mark < -0.08) g.keys.add('KeyD');
        window.pass(1 / 30);
      }
      g.keys.clear();
      return { use, coupled, there, end: run.phase, best: w.life.bestFire, time: run.time, earned: g.cash - before };
    });
    expect(r).toMatchObject({ use: 'hose', coupled: 'run', there: 'aim', end: 'done', earned: 100 });
    expect(r.best).toBeCloseTo(r.time, 0);
  });

  it('a wedding goes from the rope to the brawl', async () => {
    const r = await page.evaluate(() => {
      const w = window as unknown as W, g = window.game, f = w.feast('svadba'), acts: string[] = [];
      window.pass(12);
      const uses = [w.stand(f.goal)];
      g.command('KeyF');
      window.pass(0.2);
      g.command('KeyF');
      acts.push(f.act);
      window.pass(3);
      uses.push(w.stand(f.bride, -1));
      g.command('KeyF');
      for (let i = 0; i < 400 && f.act === 'guard'; i++) {
        const t = f.guard?.thieves.find((q) => !q.caught && !q.gone);
        if (t) w.stand(t.a, 0.3);
        window.pass(0.2);
      }
      acts.push(f.act);
      uses.push(w.stand(f.bride, -1));
      g.command('KeyF');
      w.beat();
      acts.push(f.act);
      uses.push(w.stand(f.uncle, 0.8));
      g.command('KeyF');
      for (let i = 0; i < 4000 && f.walk; i++) {
        const lean = f.walk.steady.mark + f.walk.steady.v * 0.5;
        g.keys.delete('KeyA');
        g.keys.delete('KeyD');
        if (lean > 0.05) g.keys.add('KeyA');
        else if (lean < -0.05) g.keys.add('KeyD');
        window.pass(1 / 30);
      }
      g.keys.clear();
      acts.push(f.act);
      uses.push(w.stand(f.goal, -1));
      g.command('KeyF');
      window.pass(0.2);
      const duel = g.duel.running;
      g.command('KeyX');
      window.pass(4);
      return { uses, acts, duel, after: g.duel.running };
    });
    expect(r.uses).toEqual(['ring', 'ring', 'dance', 'hand', 'duel']);
    expect(r.acts).toEqual(['guard', 'dance', 'uncle', 'brawl']);
    expect(r).toMatchObject({ duel: true, after: false });
  });
});

describe('love and politics', () => {
  it('two dances and a bouquet lead to lunch with the parents', async () => {
    const r = await page.evaluate(() => {
      const w = window as unknown as W, g = window.game;
      // An evening without a feast in the hall
      w.feast('maj');
      g.wantedLevel = 0;
      g.dayNight.set(21.5);
      const hall = () => {
        g.fastTravel(78, -8, '');
        window.pass(1);
        return w.stand(partner(), 0.9);
      };
      const partner = () => ([...g.activities.daily.open].find((s) => 'free4' in s) as unknown as { free4: { a: Spot }[] }).free4[0].a;
      const uses = [hall()];
      for (let i = 0; i < 2; i++) {
        w.stand(partner(), 0.9);
        g.command('KeyF');
        window.pass(0.2);
        w.beat();
      }
      const { dating } = w.more, after = w.life.love;
      uses.push(w.stand(dating.beds[3], 0.6));
      g.command('KeyF');
      uses.push(hall());
      g.command('KeyF');
      const { love, sweet, wooed } = w.life;
      g.dayNight.jump(1, 12);
      window.pass(1);
      uses.push(w.stand(dating.door));
      g.command('KeyF');
      return { uses, after, love, sweet, due: wooed - g.dayNight.day, title: document.getElementById('table-title')!.textContent };
    });
    expect(r.uses).toEqual(['dance', 'flower', 'flower', 'enter']);
    expect(r).toMatchObject({ sweet: 'katka', due: 0 });
    expect(r.love).toBeGreaterThan(r.after);
    expect(r.title).toContain('Katka');
    for (let i = 0; i < 5; i++) await page.click('#parents-0');
    await page.click('#btn-parents-end');
    expect(await page.evaluate(() => (window as unknown as W).life.pair)).toBe(true);
  });

  it('a campaign with promises, goulash and handshakes makes a mayor, who sets the feast', async () => {
    await page.evaluate(() => {
      const w = window as unknown as W, g = window.game;
      w.feast('hody');
      window.pass(0.5);
      w.stand({ x: 81, z: 118.5 });
      g.command('KeyF');
    });
    await page.click('#btn-run');
    for (const p of ['nothing', 'beer', 'walk', 'stew']) await page.click(p === 'stew' ? '#btn-stew' : `#pledge-${p}`);
    expect(await page.isDisabled('#pledge-metro')).toBe(true);
    await page.click('#btn-close-table');
    const r = await page.evaluate(() => {
      const w = window as unknown as W, g = window.game, before = w.life.support;
      const voter = g.playerPeds.peds.find((p) => p.role === 'villager' && p.mood === 'calm' && !(p as unknown as { child: boolean }).child && !(p as unknown as { gone: boolean }).gone)!;
      g.wantedLevel = 0;
      for (let i = 0; i < 6; i++) w.more.election.shake({ ...voter });
      const shaken = w.life.support;
      g.dayNight.jump(1, 20.2);
      window.pass(1);
      w.stand({ x: 81, z: 118.5 });
      g.command('KeyF');
      return { before, shaken, mayor: w.life.mayor - g.dayNight.day, title: document.getElementById('table-title')!.textContent };
    });
    expect(r.shaken).toBeGreaterThan(r.before);
    expect(r).toMatchObject({ mayor: 10 });
    expect(r.title).toContain('Kancelária');
    await page.click('#decree-silvester');
    await page.click('#btn-close-table');
    const next = await page.evaluate(() => {
      const g = window.game, before = g.cash;
      g.dayNight.jump(1, 21);
      window.pass(1);
      return { feast: g.activities.feasts.now?.feast.id, salary: g.cash - before };
    });
    expect(next).toEqual({ feast: 'silvester', salary: 100 });
    expect(faults).toEqual([]);
  });
});
