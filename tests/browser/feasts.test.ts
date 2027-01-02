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
    expect(seen.map((s) => s.id.replace('settings-tab-', ''))).toEqual(['game', 'hero', 'music', 'graphics', 'controls', 'app', 'help']);
    for (const s of seen) expect([s.chosen, s.has], s.id).toEqual([1, true]);
  });

  it('jumps like a person: up to the knee, down again in half a second, and once for each press', async () => {
    await page.evaluate(() => { window.game.fastTravel(24, 30, 'park'); window.pass(0.3); });
    const floor = await page.evaluate(() => window.game.playerPeds.state.y);
    await page.keyboard.down('Space');
    const r = await page.evaluate(() => {
      const s = window.game.playerPeds.state, from = s.y;
      let top = 0, air = 0;
      for (let i = 0; i < 60; i++) { window.pass(1 / 31); top = Math.max(top, s.y - from); if (s.y > from + 0.02) air++; }
      return { top, air: air / 30 };
    });
    await page.keyboard.up('Space');
    expect(floor).toBeLessThan(0.3);
    expect(r.top).toBeGreaterThan(0.5);
    expect(r.top).toBeLessThan(1);
    expect(r.air).toBeLessThan(0.75);
  });

  it('dents a car that is driven into a wall, and only that one', async () => {
    const before = await page.evaluate(() => {
      const g = window.game;
      g.fastTravel(24, 38, 'park');
      // Up the open lawn towards the wall of the churchyard
      const car = g.vehicleSystem.spawnVehicle('octavia', 24, 50, Math.PI, 0x3060a0, 'MA 123 AB');
      Object.assign(g.playerPeds.state, { x: car.x + 1.7, z: car.z });
      window.pass(0.05);
      g.command('KeyF');
      car.speed = 14;
      return { mine: g.activeVehicle === car, dented: g.vehicleSystem.damage.has(car), hp: car.hp };
    });
    expect(before).toMatchObject({ mine: true, dented: false });
    await page.keyboard.down('KeyW');
    const after = await page.evaluate(() => {
      const g = window.game, car = g.activeVehicle!;
      for (let i = 0; i < 50 && !g.vehicleSystem.damage.has(car); i++) window.pass(0.1);
      const out = { dented: g.vehicleSystem.damage.has(car), hp: car.hp, others: g.vehicleSystem.vehicles.filter((v) => v.parked && v !== car && g.vehicleSystem.damage.has(v)).length };
      car.speed = 0;
      return out;
    });
    await page.keyboard.up('KeyW');
    await page.evaluate(() => window.game.command('KeyF'));
    expect(after).toMatchObject({ dented: true, others: 0 });
    expect(after.hp).toBeLessThan(before.hp - 2);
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
      g.dayNight.day = 0;
      g.dayNight.set(15);
      g.cash = 50;
      g.wantedLevel = 0;
      g.playerPeds.calmDown();
      return g.activities.rides.list.map((ride) => {
        const { gate, id, x, z } = ride.plan, before = g.cash;
        g.fastTravel(gate.x, gate.z, id);
        window.pass(0.2);
        g.command('KeyF');
        // A stray dog at the gate is stroked first
        for (let i = 0; i < 3 && !g.activities.rides.on; i++) { window.pass(2); g.command('KeyF'); }
        const on = g.activities.rides.on?.plan.id, paid = before - g.cash;
        let far = 0;
        const from = { x: s.x, y: s.y, z: s.z };
        for (let i = 0; i < 40; i++) { window.pass(0.4); far = Math.max(far, Math.hypot(s.x - from.x, s.y - from.y, s.z - from.z)); }
        // Its end comes by itself
        window.pass(Math.max(0, g.activities.rides.on?.left ?? 0) + 8);
        return { id, on, paid, far, off: g.activities.rides.on === null, free: !g.world.resolveCircleCollision(s.x, s.z, 0.3).hit, near: Math.hypot(s.x - x, s.z - z) < 14, high: s.y };
      });
    });
    expect(r).toHaveLength(5);
    for (const q of r) {
      expect(q).toMatchObject({ on: q.id, paid: 2, off: true, free: true, near: true });
      expect(q.high, q.id).toBeLessThan(0.6);
      if (q.id !== 'cars') expect(q.far, q.id).toBeGreaterThan(3);
    }
  });

  it('shows in the calendar what is on, and takes the player to every custom on a day of its own', async () => {
    const seen: { id: string; day: number; here: number }[] = [];
    for (const id of ['sibacka', 'maj', 'hasici', 'hody', 'ficak', 'svadba', 'halloween', 'zabijacka', 'silvester', 'basa']) {
      seen.push(await page.evaluate((f) => {
        const g = window.game;
        g.command('KeyI');
        document.querySelector<HTMLElement>(`[data-feast="${f}"]`)!.click();
        window.pass(3);
        return { id: g.activities.feasts.now?.feast.id ?? 'none', day: g.dayNight.day, here: g.playerPeds.state.x };
      }, id));
    }
    expect(seen.map((s) => s.id)).toEqual(['sibacka', 'maj', 'hasici', 'hody', 'ficak', 'svadba', 'halloween', 'zabijacka', 'silvester', 'basa']);
    expect(new Set(seen.map((s) => s.day)).size).toBe(10);
    expect(await text('btn-calendar')).toMatch(/fčil|práve/);
  });

  it('gives painted eggs and coins to whoever lashes the girls at all the houses at Easter, and the police do not mind', async () => {
    const r = await page.evaluate(() => {
      const g = window.game;
      g.command('KeyI');
      document.querySelector<HTMLElement>('[data-feast="sibacka"]')!.click();
      window.pass(1);
      const before = g.cash, calls = g.activities.feasts.now!.calls!;
      document.getElementById('btn-gamepad')!.click();
      Object.assign(g.playerPeds.state, { x: calls[0].x, z: calls[0].z });
      window.pass(0.3);
      const fist = document.querySelector<HTMLElement>('.pad-fist')!.dataset.icon;
      document.getElementById('btn-gamepad')!.click();
      g.wantedLevel = 0;
      for (const c of calls) {
        Object.assign(g.playerPeds.state, { x: c.x, z: c.z });
        window.pass(0.3);
        // The whip lies on the button that strikes; the one for everything does the same
        g.command(c === calls[0] ? 'KeyQ' : 'KeyF');
        window.pass(0.6);
      }
      return { fist, stars: g.wantedLevel, houses: calls.length, done: calls.filter((c) => c.done).length, earned: g.cash - before };
    });
    expect(r.houses).toBeGreaterThanOrEqual(4);
    expect(r.done).toBe(r.houses);
    expect(r.earned).toBe(r.houses * 5 + 60);
    expect([r.fist, r.stars]).toEqual(['whip', 0]);
  });

  it('swishes the whip instead of punching all through the Easter morning, also at women in the street', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, peds = g.playerPeds;
      g.command('KeyI');
      document.querySelector<HTMLElement>('[data-feast="sibacka"]')!.click();
      window.pass(1);
      const c = g.activities.feasts.now!.calls![0];
      // Far from every girl who waits at a gate
      Object.assign(peds.state, { x: c.x + 60, z: c.z + 60 });
      interface Lady { x: number; z: number; mood: string; hp: number; idle: number; body: { style: { build: string } }; role: string; child: boolean }
      const woman = (peds.peds as unknown as Lady[]).find((p) => p.body.style.build === 'f' && !p.child && p.role === 'villager')!;
      // Joggers and passers-by as well: another woman would rightly give an egg of her own
      const alone = () => { for (const p of [...peds.peds, ...peds.others]) if ((p as unknown) !== woman) Object.assign(p, { x: 900, z: 900 }); };
      alone();
      window.pass(0.3);
      const body = peds as unknown as { arms: { busy: boolean }; act: object | null }, punched = () => body.arms.busy, before = g.cash, seen: boolean[] = [];
      Object.assign(woman, { x: 900, z: 900 });
      g.command('KeyQ');
      seen.push(punched(), body.act !== null);
      window.pass(1.5);
      for (let i = 0; i < 2; i++) {
        alone();
        Object.assign(woman, { x: peds.state.x + Math.sin(g.cameraYaw) * 1.3, z: peds.state.z + Math.cos(g.cameraYaw) * 1.3, mood: 'calm', idle: 5 });
        g.command('KeyQ');
        seen.push(punched(), body.act !== null);
        window.pass(1.5);
      }
      return { seen, egg: g.cash - before, mood: woman.mood, hp: woman.hp, stars: g.wantedLevel };
    });
    expect(r.seen).toEqual([false, true, false, true, false, true]);
    // One egg each, however often
    expect(r).toMatchObject({ egg: 1, mood: 'calm', hp: 100, stars: 0 });
  });

  it('lets the player steal the tank by the bunker, drive it and shoot a car to pieces', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, tank = g.vehicleSystem.vehicles.find((v) => v.spec.kind === 'tank')!;
      g.wantedLevel = 0;
      document.getElementById('btn-gamepad')!.click();
      g.fastTravel(tank.x + 2.6, tank.z, 'bunker');
      window.pass(0.3);
      const hint = document.getElementById('interaction-icon')!.dataset.icon;
      g.command('KeyF');
      const mine = g.activeVehicle === tank, theft = g.wantedLevel;
      window.pass(0.2);
      const button = !document.querySelector('.pad-fire')!.classList.contains('hidden');
      document.getElementById('btn-gamepad')!.click();
      // A car 22 m ahead on the open field
      const s = Math.sin(tank.yaw), c = Math.cos(tank.yaw), car = g.vehicleSystem.spawnVehicle('octavia', tank.x + s * 22, tank.z + c * 22, tank.yaw + 1.57, 0x3060a0, 'MA 123 AB');
      // At the moment of the hit: somebody next to it, somebody some steps away, a child, and three who only hear it
      const { playerPeds: peds } = g, blast = peds.blast.bind(peds), hit = { x: 0, z: 0 }, ways: boolean[] = [];
      const some = peds.peds.filter((p) => p.role === 'villager' && !p.child).slice(0, 6), at = [[1.9, 0.4], [4.6, 1], [2.2, -1.4], [11, 2], [-11, 3], [1, 13]];
      peds.blast = (x, z, r, earshot) => {
        Object.assign(hit, { x, z });
        some.forEach((p, i) => { Object.assign(p, { x: x + at[i][0], z: z + at[i][1], mood: 'calm', knockedDown: 0, fleeing: 0, gone: false, child: i === 2 }); p.mesh.visible = true; });
        const down = blast(x, z, r, earshot);
        some.slice(3).forEach((p, k) => (ways[k] = p.fleeing > 0 && Math.sin(p.yaw) * (p.x - x) + Math.cos(p.yaw) * (p.z - z) > 0));
        return down;
      };
      Object.assign(g, { cameraYaw: tank.yaw, cameraPitch: 0.28 });
      window.pass(0.6);
      Object.assign(g, { cameraYaw: tank.yaw, cameraPitch: 0.28 });
      g.command('KeyQ');
      let flew = 0;
      for (let i = 0; i < 20; i++) { window.pass(0.05); if (some[0].air) flew = Math.max(flew, some[0].mesh.position.y); }
      peds.blast = blast;
      const kid = some[2];
      const stars = g.wantedLevel;
      kid.child = false;
      // Without the police, who would have the player out of the tank by then
      g.wantedLevel = 0;
      window.pass(8);
      const people = { flew: flew > 0.8, kid: kid.knockedDown <= 0 && !kid.air, dead: some[0].lost && some[0].knockedDown > 0, scattered: ways };
      const out = { people, hint, mine, theft, button, burnt: car.wreck !== undefined, stars, whole: tank.hp > 800 };
      g.command('KeyF');
      g.wantedLevel = 0;
      return { ...out, out: g.activeVehicle === null };
    });
    expect(r).toEqual({ hint: 'tank', mine: true, theft: 1, button: true, people: { flew: true, kid: true, dead: true, scattered: [true, true, true] }, burnt: true, stars: 3, whole: true, out: true });
  });

  it('sends children in masks through the streets on Halloween, and gives sweets to whoever rings where a pumpkin glows', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state;
      g.command('KeyI');
      document.querySelector<HTMLElement>('[data-feast="halloween"]')!.click();
      window.pass(1);
      const now = g.activities.feasts.now!, kids = now.cast.filter((a) => a.child), from = kids.map((k) => [k.x, k.z]);
      window.pass(6);
      const walked = Math.max(...kids.map((k, i) => Math.hypot(k.x - from[i][0], k.z - from[i][1])));
      Object.assign(s, { x: kids[0].x + 0.6, z: kids[0].z });
      g.cash = 10;
      window.pass(0.1);
      g.command('KeyF');
      const given = 10 - g.cash, doors = now.doors!, d = doors[0], near = doors.length;
      document.getElementById('btn-gamepad')!.click();
      g.fastTravel(d.x, d.z, 'door');
      window.pass(0.4);
      const hint = document.getElementById('interaction-icon')!.dataset.icon;
      document.getElementById('btn-gamepad')!.click();
      g.command('KeyF');
      // The children are where the player is, however far that is
      const around = now.cast.every((a) => Math.hypot(a.x - s.x, a.z - s.z) < 135);
      // Houses are loaded around the player; pumpkins have to come along to the other ends of the village
      for (const [x, z] of [[-500, -250], [-250, 250], [450, 100]]) { g.fastTravel(x, z, 'on'); window.pass(1.5); }
      return { kids: kids.length, walked, given, near, doors: doors.length, hint, rung: d.done, around };
    });
    expect(r).toMatchObject({ given: 1, hint: 'pumpkin', rung: true, around: true });
    expect(r.kids).toBeGreaterThanOrEqual(3);
    expect(r.near).toBeGreaterThan(8);
    expect(r.doors).toBeGreaterThan(40);
    expect(r.walked).toBeGreaterThan(1.5);
  });

  it('counts down to midnight on New Year\'s Eve and fills the sky with rockets, on into the new day', async () => {
    const r = await page.evaluate(() => {
      const g = window.game;
      g.command('KeyI');
      document.querySelector<HTMLElement>('[data-feast="silvester"]')!.click();
      window.pass(1);
      const now = g.activities.feasts.now!, eve = g.dayNight.day;
      Object.assign(g.playerPeds.state, { x: now.battery!.x + 1.2, z: now.battery!.z });
      document.getElementById('btn-gamepad')!.click();
      window.pass(0.2);
      const hint = document.getElementById('interaction-icon')!.dataset.icon, before = g.cash;
      document.getElementById('btn-gamepad')!.click();
      g.command('KeyF');
      window.pass(3);
      const paid = before - g.cash, own = now.works!.flying;
      // Stars left over from the customs before would bring officers, whose shouting covers the wishes
      g.wantedLevel = 0;
      g.dayNight.set(23.95);
      // Any other message may follow the wishes at once, so note down all of them
      const said: string[] = [], { hud } = g, show = hud.showBanner.bind(hud);
      hud.showBanner = (title, ...more) => {
        said.push(title);
        show(title, ...more);
      };
      window.pass(6);
      hud.showBanner = show;
      const wished = said.some((t) => /NOVÝ ROK/i.test(t));
      return { hint, paid, own, later: g.dayNight.day - eve, still: g.activities.feasts.now === now, flying: now.works!.flying, banner: wished, said };
    });
    expect(r).toMatchObject({ hint: 'rocket', paid: 5, later: 1, still: true, banner: true });
    expect(r.own).toBeGreaterThanOrEqual(4);
    expect(r.flying).toBeGreaterThan(6);
  });

  it('changes the weather with a key: rain, snow on the ground and roads that are slippery', async () => {
    const seen = await page.evaluate(() => {
      const g = window.game, out: string[] = [];
      for (let i = 0; i < 5; i++) {
        g.command('KeyM');
        for (let k = 0; k < 30; k++) g.weatherNow(2, k);
        out.push(`${g.weather.sky} ${g.weather.cover > 0.9 ? 'white' : ''} ${g.vehicleSystem.grip < 1 ? 'slippery' : 'dry'}`);
      }
      return out;
    });
    expect(seen.slice(0, 4)).toEqual(['clear  dry', 'clouds  dry', 'rain  slippery', 'snow white slippery']);
    // The star stands for a sky the player has fixed; by the season there is none
    expect(await text('btn-weather')).not.toContain('*');
  });

  it('drives a boat on the Morava, climbs out onto dry land, and the map shows the river', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state;
      g.dayNight.set(11);
      g.fastTravel(-4362, 176, 'Morava', 0);
      window.pass(0.4);
      const boat = g.vehicleSystem.vehicles.filter((v) => v.spec.kind === 'motorboat').sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0];
      Object.assign(s, { x: boat.x, z: boat.z });
      window.pass(0.1);
      g.command('KeyF');
      const mine = g.activeVehicle === boat, from = { x: boat.x, z: boat.z };
      g.keys.add('KeyW');
      window.pass(4);
      g.keys.clear();
      const out = { mine, far: Math.hypot(boat.x - from.x, boat.z - from.z), afloat: !g.world.resolveCircleCollision(boat.x, boat.z, 0.1).hit };
      window.pass(8);
      g.command('KeyF');
      window.pass(0.5);
      return { ...out, ashore: g.activeVehicle === null, where: Number.isFinite(s.x + s.y + s.z) };
    });
    expect(r).toMatchObject({ mine: true, afloat: true, ashore: true, where: true });
    expect(r.far).toBeGreaterThan(20);
  });

  it('starts the autocross at the office and puts the player into a buggy', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, { x, z } = { x: -1702, z: 514.5 };
      g.fastTravel(x, z, 'Autokros', 0);
      window.pass(0.4);
      const hint = g.activities.prompt(x, z)?.use;
      g.command('KeyF');
      window.pass(6);
      const out = { hint, on: g.activities.race.running, kind: g.activeVehicle?.spec.kind, goal: g.activities.goal !== null };
      g.command('KeyX');
      window.pass(0.3);
      const over = !g.activities.race.running;
      if (g.activeVehicle) {
        g.activeVehicle.speed = 0;
        g.command('KeyF');
        window.pass(0.3);
      }
      return { ...out, over, out: g.activeVehicle === null };
    });
    expect(r).toEqual({ hint: 'flag', on: true, kind: 'buggy', goal: true, over: true, out: true });
  });

  it('has bands on the podium at the Fičák, and one can dance to them', async () => {
    const r = await page.evaluate(() => {
      const g = window.game;
      g.command('KeyI');
      document.querySelector<HTMLElement>('[data-feast="ficak"]')!.click();
      g.dayNight.set(18);
      Object.assign(g.playerPeds.state, { x: 56.9, z: 6.3 });
      window.pass(1);
      const stage = g.activities.feasts.now!.podium!, hint = g.activities.prompt(56.9, 6.3)?.use;
      g.command('KeyF');
      window.pass(2);
      const out = { hint, plays: stage.playing, dancing: stage.dancing };
      g.command('KeyF');
      window.pass(0.5);
      return { ...out, still: stage.dancing, foot: g.playerPeds.perch === null };
    });
    expect(r).toEqual({ hint: 'dance', plays: 'csakova', dancing: true, still: false, foot: true });
  });

  it('listens to the ladies on a bench and carries a rumour to the next one', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state;
      g.dayNight.set(11);
      const { circles } = g.activities.gossips, sit = (c: typeof circles[number]) => {
        const l = c.ladies[0];
        const p = [1.2, 1.8, 2.4].flatMap((d) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: l.x + Math.sin(i * 0.785) * d, z: l.z + Math.cos(i * 0.785) * d }))).find((q) => !g.world.resolveCircleCollision(q.x, q.z, 0.45).hit)!;
        g.fastTravel(p.x, p.z, '', 0);
        window.pass(0.5);
        return g.activities.prompt(s.x, s.z)?.use;
      };
      const hint = sit(circles[0]);
      for (let i = 0; i < 4; i++) { g.command('KeyF'); window.pass(0.3); }
      const first = g.activities.goal, hints: (string | undefined)[] = [];
      const cash = g.cash;
      for (let i = 0; i < 3; i++) {
        const at = g.activities.goal!;
        hints.push(sit(circles.find((c) => c.x === at.x && c.z === at.z)!));
        g.command('KeyF');
        window.pass(0.3);
      }
      return { hint, sent: first !== null, hints, paid: g.cash - cash, done: g.activities.goal === null };
    });
    expect(r).toEqual({ hint: 'talk', sent: true, hints: ['talk', 'talk', 'talk'], paid: 60, done: true });
  });

  it('lets the player pick a fight at every custom: people scream and run, a few hit back, no child is hit, and all come back', async () => {
    for (const id of ['sibacka', 'maj', 'hasici', 'hody', 'ficak', 'svadba', 'halloween', 'zabijacka', 'silvester', 'basa']) {
      const r = await page.evaluate((f) => {
        const g = window.game, s = g.playerPeds.state;
        g.command('KeyI');
        document.querySelector<HTMLElement>(`[data-feast="${f}"]`)!.click();
        window.pass(1);
        const { cast } = g.activities.feasts.now!;
        // Somebody one can stand in front of
        const free = (a: typeof cast[number]) => !a.child && a.y < 0.3 && [0, 1.57, 3.14, -1.57].map((t) => ({ x: a.x + Math.sin(t) * 1.1, z: a.z + Math.cos(t) * 1.1, yaw: t + Math.PI })).find((p) => !g.world.resolveCircleCollision(p.x, p.z, 0.45).hit);
        const who = cast.find(free)!, at = free(who) as { x: number; z: number; yaw: number };
        Object.assign(s, { x: at.x, z: at.z, yaw: at.yaw, hp: 100 });
        g.cameraYaw = at.yaw;
        g.wantedLevel = 0;
        // With the whip in the hand only a kick is meant badly
        g.command(f === 'sibacka' ? 'KeyL' : 'KeyQ');
        window.pass(0.5);
        const away = cast.filter((a) => a.away);
        const out = { stars: g.wantedLevel, away: away.length, running: away.filter((a) => a.away!.fleeing > 0).length, angry: away.filter((a) => a.away!.mood === 'angry').length, children: away.filter((a) => a.child && (a.away!.knockedDown > 0 || a.away!.mood === 'angry')).length };
        // Walk off, and look again later
        s.x += 70;
        for (let i = 0; i < 40 && cast.some((a) => a.away); i++) { s.hp = 100; g.wantedLevel = 0; window.pass(2); }
        return { ...out, back: cast.length > 0 && cast.every((a) => !a.away) };
      }, id);
      expect(r, id).toMatchObject({ stars: 1, children: 0, back: true });
      expect(r.running, id).toBeGreaterThan(0);
      expect(r.angry, id).toBeLessThanOrEqual(3);
    }
  });

  it('shows on the button of the gamepad what it does here, and the same in the hint', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state, button = document.querySelector<HTMLElement>('.pad-use')!, icon = () => button.dataset.icon;
      document.getElementById('btn-gamepad')!.click();
      g.dayNight.day = 0;
      g.dayNight.set(5);
      // The tests before end in winter, and on a frozen pond the button offers skates
      for (let i = 0; i < 60; i++) g.weatherNow(0.1, i / 10);
      const put = (x: number, z: number) => { Object.assign(s, { x, z, y: 0 }); window.pass(0.2); };
      g.fastTravel(24, 38, 'park');
      put(24, 44);
      const nothing = [icon(), button.classList.contains('idle')];
      const car = g.vehicleSystem.spawnVehicle('octavia', 24, 48, 0, 0x3060a0, 'MA 123 AB');
      put(car.x + 1.7, car.z);
      const beside = icon(), hint = document.getElementById('interaction-icon')!.dataset.icon;
      g.command('KeyF');
      window.pass(0.2);
      const inside = icon();
      g.command('KeyF');
      const w = g.world.lakes.waters.find((q) => q.name === 'Habán')!;
      let x = w.cx;
      while (g.world.lakes.under(x, w.cz)) x += 0.2;
      g.cameraYaw = -Math.PI / 2;
      put(x + 1, w.cz);
      const bank = icon();
      put(g.world.pub.bar.x, g.world.pub.bar.z);
      const pub = icon();
      document.getElementById('btn-gamepad')!.click();
      return { nothing, beside, hint, inside, bank, pub };
    });
    expect(r).toEqual({ nothing: ['', true], beside: 'car', hint: 'car', inside: 'exit', bank: 'rod', pub: 'beer' });
  });

  it('goes through the door of the COOP, fills a basket and pays; leaving without paying brings the police', async () => {
    // Whoever has been fighting before pays more
    await page.evaluate("import('/src/settings.ts').then((m) => m.setSettings({ respect: 0 }))");
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state, { world } = g, shop = world.shops.find((q) => q.id === 'coop')!;
      const stand = (p: { x: number; z: number }) => { Object.assign(s, { x: p.x, z: p.z, y: 0.3 }); window.pass(0.2); };
      const icon = () => g.activities.prompt(s.x, s.z)?.use, F = () => { g.command('KeyF'); window.pass(0.2); };
      const door = world.doors.find((d) => world.roomAt(d.inn.x, d.inn.z)?.id === 'coop')!;
      g.fastTravel(door.out.x, door.out.z, '', door.yaw);
      window.pass(0.3);
      g.wantedLevel = 0;
      const outside = icon();
      F();
      const inside = world.roomAt(s.x, s.z)?.id, floor = Math.round(s.y * 10) / 10;
      g.cash = 100;
      s.hp = 50;
      for (const p of shop.spots) { stand(p); F(); }
      const taken = g.activities.shopping.basket.items.length;
      stand(shop.till);
      const till = icon();
      F();
      const paid = { cash: g.cash, better: s.hp > 80, left: g.activities.shopping.basket.items.length, stars: g.wantedLevel };
      stand(shop.spots[0]);
      F();
      stand(door.inn);
      const way = icon();
      F();
      const thief = { room: world.roomAt(s.x, s.z)?.id ?? null, stars: g.wantedLevel };
      g.wantedLevel = 0;
      return { outside, inside, floor, taken, till, paid, way, thief };
    });
    expect(r).toEqual({ outside: 'enter', inside: 'coop', floor: 0.3, taken: 4, till: 'basket', paid: { cash: 94, better: true, left: 0, stars: 0 }, way: 'exit', thief: { room: null, stars: 1 } });
  });

  it('shows on the map what is for sale and leads there', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, row = () => { g.hud.toggleFullMap(); const b = document.querySelector('#fullmap-pois .estate') as HTMLElement, first = document.querySelector('#fullmap-pois button'); return { b, first: first === b, text: b.textContent }; };
      const sale = row(), { x, z } = g.world.home.board;
      sale.b.click();
      const goal = g.navigator.goal!, way = Math.hypot(goal.x - x, goal.z - z);
      g.navigator.stop();
      g.hud.toggleFullMap();
      return { first: sale.first, text: sale.text, way };
    });
    expect(r).toMatchObject({ first: true, way: 0 });
    expect(r.text).toContain('1200');
  });

  it('drinks at U Čermáka until the lights go out: on a bench by the church, or at home for whoever has bought the house', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state, { world, activities: a } = g;
      const go = (p: { x: number; z: number }) => { g.fastTravel(p.x, p.z, ''); window.pass(0.4); }, F = (t = 0.3) => { g.command('KeyF'); window.pass(t); };
      const round = () => {
        g.dayNight.set(15);
        a.drinking.level = 0;
        go(world.bars[0].spots.find((q) => q.dish === 'spirit')!);
        let glasses = 0, blurred = false;
        while (a.ape === null && glasses < 20) { F(); glasses++; blurred ||= g.renderer.domElement.style.filter.includes('blur'); g.swim(); }
        const ape = g.playerPeds.guise?.ape === true && !a.home.busy;
        // An hour of the game later the lights go out
        window.pass(50);
        const still = a.ape !== null && g.playerPeds.bed === null;
        window.pass(15);
        const bed = g.playerPeds.bed, where = world.roomAt(s.x, s.z)?.id ?? null, hour = Math.round(g.dayNight.hour);
        F();
        return { glasses, blurred, ape, still, human: g.playerPeds.guise === null, asleep: bed !== null, where, hour, church: Math.hypot(s.x, s.z - 20) < 30, up: g.playerPeds.bed === null && !a.home.busy };
      };
      g.cash = 100;
      go(world.home.board);
      F();
      const poor = g.cash;
      const table = round();
      g.cash = 1500;
      go(world.home.board);
      F();
      const bought = g.cash;
      s.hp = 40;
      go(world.home.fridge);
      F();
      const fed = s.hp >= 75;
      go(world.home.sofa.up);
      F();
      const tv = [a.home.watching, a.home.panel()!.line.split(' ')[0]];
      a.home.zap();
      tv.push(a.home.panel()!.line.split(' ')[0]);
      F();
      go(world.home.bed.up);
      const day = g.dayNight.day;
      F(3);
      const morning = [g.dayNight.day - day, Math.round(g.dayNight.hour), Math.round(s.hp)];
      F();
      return { poor, table, bought, fed, tv, morning, home: round() };
    });
    expect(r).toEqual({
      poor: 100, table: { glasses: 5, blurred: true, ape: true, still: true, human: true, asleep: true, where: null, hour: 23, church: true, up: true }, bought: 300, fed: true,
      tv: [true, 'RTVS', 'MARKÍZA'], morning: [1, 7, 100], home: { glasses: 5, blurred: true, ape: true, still: true, human: true, asleep: true, where: 'home', hour: 23, church: false, up: true },
    });
  });

  it('sells fruit at the market on its mornings only, and pays for ploughing and sowing with the tractor', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state, { activities: a, vehicleSystem: v } = g;
      g.cash = 100;
      g.dayNight.jump((8 - (g.dayNight.day % 7)) % 7, 9);
      g.fastTravel(58.24, 7.48, '');
      window.pass(0.5);
      s.hp = 50;
      const open = a.market.isOpen, offer = a.prompt(s.x, s.z)?.use;
      g.command('KeyF');
      const bought = [g.cash < 100, s.hp > 50];
      g.dayNight.set(14);
      window.pass(0.2);
      const shut = [a.market.isOpen, a.prompt(s.x, s.z)?.use === 'basket'];
      const tractor = v.vehicles.find((q) => q.spec.kind === 'tractor' && q.x < -300 && q.z < -700)!, [field] = a.fields.plots, { plot } = field;
      g.fastTravel(tractor.x, tractor.z + 2, '');
      g.command('KeyF');
      window.pass(0.2);
      g.cash = 0;
      const drives = g.activeVehicle === tractor, c = Math.cos(plot.yaw), sn = Math.sin(plot.yaw), works = [field.work];
      for (let n = 0; n < 2; n++) for (let k = 0, job = field.work; k < 8 && field.work === job; k++) for (let x = -32; x <= 32 && field.work === job; x += 1.5) {
        const b = (k - 3.5) * 4;
        Object.assign(tractor, { x: plot.x + x * c + b * sn, z: plot.z - x * sn + b * c, yaw: plot.yaw + Math.PI / 2, speed: 8 });
        window.pass(0.05);
        if (field.work !== job) works.push(field.work);
      }
      const cash = g.cash;
      g.command('KeyF');
      window.pass(0.5);
      return { open, offer, bought, shut, drives, works, cash };
    });
    expect(r).toEqual({ open: true, offer: 'basket', bought: [true, true], shut: [false, false], drives: true, works: ['plough', 'sow', 'grow'], cash: 160 });
  });

  it('keeps the ball at the feet, shoots harder the longer the button is held', async () => {
    const r = await page.evaluate(() => {
      const { game: g } = window, b = g.football, s = g.playerPeds.state;
      // Late: until ten the two teams play here, under the floodlights too, and take the ball away
      Object.assign(g.dayNight, { day: 0 }).set(22.5);
      // From the middle of the pitch: the tests before leave it anywhere, also at a fence
      b.place(-109.1, -583.8);
      g.playerPeds.calmDown();
      g.fastTravel(b.pos.x, b.pos.z - 0.9, '', 0);
      window.pass(0.2);
      Object.assign(s, { x: b.pos.x, z: b.pos.z - 0.9 });
      window.pass(0.1);
      g.keys.add('KeyW');
      let kept = 0;
      for (let i = 0; i < 20; i++) {
        g.cameraYaw = i < 10 ? 0 : 0.9;
        window.pass(0.1);
        if (b.held && Math.hypot(b.pos.x - s.x, b.pos.z - s.z) < 1.5) kept++;
      }
      g.keys.delete('KeyW');
      const held = b.held;
      g.keys.add('Space');
      window.pass(0.4);
      const winding = g.shot !== null;
      g.keys.delete('Space');
      window.pass(0.5);
      return { kept: kept > 12, held, winding: winding || !held, gone: !held || Math.hypot(b.pos.x - s.x, b.pos.z - s.z) > 3 };
    });
    expect(r).toMatchObject({ kept: true, winding: true, gone: true });
  });

  it('skates and plays hockey on the frozen Habán; in summer one swims there', async () => {
    const r = await page.evaluate(() => {
      const { game: g } = window, a = g.activities, s = g.playerPeds.state, out: unknown[] = [];
      const winter = (on: boolean) => { g.weather.cover = on ? 1 : 0; Object.assign(g.dayNight, { day: on ? 8 : 3 }).set(12); for (let i = 0; i < 90; i++) g.weatherNow(0.1, i / 10); };
      winter(true);
      out.push(g.world.lakes.frozen);
      g.fastTravel(-926, 113, '', 0);
      window.pass(0.5);
      out.push(a.prompt(s.x, s.z)?.use);
      g.command('KeyF');
      out.push(a.winter.skating, a.prompt(-926, 122)?.use);
      Object.assign(s, { x: -926, z: 122 });
      window.pass(0.1);
      g.command('KeyF');
      out.push(a.winter.game !== null);
      g.keys.add('KeyW');
      window.pass(3);
      g.keys.delete('KeyW');
      window.pass(3);
      // The banks of snow hold the player on the rink
      out.push(a.winter.game !== null, Math.abs(s.x + 926) < 19.1 && Math.abs(s.z - 122) < 9.1);
      g.command('KeyX');
      out.push(a.winter.game, a.winter.skating);
      winter(false);
      window.pass(0.3);
      out.push(g.world.lakes.frozen, a.winter.skating, g.playerPeds.depth > 1);
      g.fastTravel(0, 30, '');
      return out;
    });
    expect(r).toEqual([true, 'skate', true, 'puck', true, true, true, null, true, false, false, true]);
  });

  it('slides for the ball, passes long and celebrates a goal in a match', async () => {
    const r = await page.evaluate(() => {
      type Man = { side: number; index: number; along: number; across: number; tumble: number; wait: number };
      const g = window.game as unknown as Record<string, never> & {
        abandonMatch(): void; command(c: string): void; cash: number; dayNight: { set(h: number): void };
        match: { running: boolean; theirs: boolean; men: Man[]; score: number[]; player: { along: number; across: number }; free: null; lastTouch: number };
        football: { held: boolean; pos: { x: number; y: number; z: number }; place(x: number, z: number): void; kick(x: number, y: number, z: number): void };
        playerPeds: { state: { x: number; z: number; yaw: number }; grounded: boolean; calmDown(): void }; wantedLevel: number;
      };
      g.dayNight.set(12);
      g.wantedLevel = 0;
      g.playerPeds.calmDown();
      window.game.tables.open(window.game.friendsMatch);
      document.getElementById('btn-match')!.click();
      window.pass(0.2);
      const s = g.playerPeds.state, prompt = () => document.getElementById('interaction-prompt')!.textContent, yaw = s.yaw;
      for (const m of g.match.men) m.wait = 60;
      const ahead = (d: number): [number, number] => [s.x + Math.sin(yaw) * d, s.z + Math.cos(yaw) * d];
      Object.assign(g.match, { free: null, lastTouch: 1 });
      g.football.place(...ahead(3.2));
      window.pass(0.04);
      const offered = prompt(), theirs = g.match.theirs;
      g.command('KeyQ');
      window.pass(0.4);
      const down = g.playerPeds.grounded, won = !g.match.theirs;
      window.pass(1.2);
      g.football.place(...ahead(0.6));
      window.pass(0.1);
      const held = g.football.held;
      g.command('KeyF');
      window.pass(0.6);
      const height = g.football.pos.y;
      return { offered, theirs, down, won, held, high: height > 1.5 };
    });
    expect(r.offered).toMatch(/Sklz|Skuz/i);
    expect(r).toMatchObject({ theirs: true, down: true, won: true, held: true, high: true });
    // As text: the test runner would rewrite the import
    await page.evaluate("import('/src/world/Stadium.ts').then((m) => { window.pitch = m.PITCH; })");
    const party = await page.evaluate(() => {
      const g = window.game as unknown as { football: { place(x: number, z: number): void; kick(x: number, y: number, z: number): void }; playerPeds: { state: { yaw: number }; grounded: boolean }; command(c: string): void; abandonMatch(): void; match: { score: number[] } };
      const { pitch: PITCH } = window as unknown as { pitch: { x: number; z: number; yaw: number; halfLength: number } };
      const s = Math.sin(PITCH.yaw), c = Math.cos(PITCH.yaw), d = PITCH.halfLength - 1;
      g.football.place(PITCH.x + s * d, PITCH.z + c * d);
      g.football.kick(s * 12, 0.3, c * 12);
      window.pass(0.4);
      const hint = document.getElementById('interaction-prompt')!.textContent;
      g.command('KeyF');
      window.pass(0.5);
      const kneels = g.playerPeds.grounded, score = g.match.score[0];
      g.abandonMatch();
      window.pass(3);
      return { hint, kneels, score };
    });
    expect(party.hint).toMatch(/Osláv|Osuáv/i);
    expect(party).toMatchObject({ kneels: true, score: 1 });
  });

  it('asks once about a new version, and not in the middle of something', async () => {
    await page.evaluate("import('/src/offline.ts').then((m) => { window.stored = m.app; })");
    const r = await page.evaluate(() => {
      const { stored: app } = window as unknown as { stored: { fresh: boolean } };
      const g = window.game as unknown as { updates: { update(dt: number, calm: boolean): void; isOpen(): boolean }; paused(): boolean };
      app.fresh = true;
      g.updates.update(60, false);
      const waits = !g.updates.isOpen();
      g.updates.update(3, true);
      const asks = g.updates.isOpen() && g.paused();
      document.getElementById('btn-update-later')!.click();
      g.updates.update(3, true);
      const once = !g.updates.isOpen() && !g.paused();
      return { waits, asks, once };
    });
    expect(r).toEqual({ waits: true, asks: true, once: true });
  });

  it('times a lap on the school track and lets one into the south wing and the canteen', async () => {
    const r = await page.evaluate(() => {
      const { game: g } = window, w = g as unknown as { world: { roomAt(x: number, z: number): { id: string } | null }; interact?: () => void };
      Object.assign(g.dayNight, { day: 2 }).set(17);
      const at = (x: number, z: number): [number, number] => [159.04 + x * 0.9595 - z * 0.2818, -12.48 + x * 0.2818 + z * 0.9595];
      const rooms = [at(10, 41.5), at(-9, 25)].map((p) => { g.fastTravel(...p, ''); window.pass(0.4); const s = g.playerPeds.state; return w.world.roomAt(s.x, s.z)?.id; });
      // The start line lies on the west side of the oval
      const yaw = -0.4115, spot = (u: number, v: number): [number, number] => [276.8 + u * Math.cos(yaw) + v * Math.sin(yaw), 38 - u * Math.sin(yaw) + v * Math.cos(yaw)];
      const flags = [-15.8, 15.8].flatMap((u) => [-7.05, 7.05].map((v) => g.activities.prompt(...spot(u, v))?.use)).filter((q) => q === 'flag').length;
      return { rooms, flags };
    });
    expect(r).toEqual({ rooms: ['schoolSouth', 'canteen'], flags: 1 });
  });

  it('has children at school by day, and people with a bottle at the church by night who hit back or run', async () => {
    const r = await page.evaluate(() => {
      const { game: g } = window, a = g.activities;
      // A Monday: at the weekend the school is shut
      Object.assign(g.dayNight, { day: 3 }).set(10);
      g.fastTravel(150, -12, '');
      window.pass(8);
      const near = (x: number, z: number, far: number) => [...a.daily.guests()].filter((q) => Math.hypot(q.x - x, q.z - z) < far);
      const kids = near(128, 4, 60).filter((q) => q.child).length;

      Object.assign(g.dayNight, { day: 3 }).set(22.6);
      g.fastTravel(-17, 45, '');
      window.pass(1);
      const owls = near(-17, 38.2, 7), school = near(128, 4, 60).length, [one] = owls;
      const level = a.drinking.level, joined = a.daily.use(one.x, one.z), drank = a.drinking.level > level;
      return { kids: kids >= 6, owls: owls.length, grown: owls.every((q) => !q.child), school, joined, drank };
    });
    expect(r).toEqual({ kids: true, owls: 6, grown: true, school: 0, joined: true, drank: true });
  });

  it('is hunted by the kľakanica after midnight, and wakes up at dawn when she catches them', async () => {
    const r = await page.evaluate(() => {
      const { game: g } = window, a = g.activities, s = g.playerPeds.state;
      g.wantedLevel = 0;
      Object.assign(g.dayNight, { day: 3 }).set(1);
      g.fastTravel(-24, 28, '');
      window.pass(0.5);
      a.klakanica.appear(-24, 50);
      window.pass(1);
      const from = Math.hypot(a.klakanica.x - s.x, a.klakanica.z - s.z), hunts = a.klakanica.mood;
      window.pass(6);
      const after = a.klakanica.mood;
      window.pass(4);
      return { closer: from < 22, hunts, after, dawn: g.dayNight.hour > 5 && g.dayNight.hour < 7, bed: g.playerPeds.bed !== null };
    });
    expect(r).toEqual({ closer: true, hunts: 'hunting', after: 'none', dawn: true, bed: true });
  });

  it('did all this without an error', () => expect(faults).toEqual([]));

  it('lets the player steal a vintage car from the Fičák, with its owner running behind', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state;
      g.command('KeyI');
      document.querySelector<HTMLElement>('[data-feast="ficak"]')!.click();
      g.dayNight.set(14);
      window.pass(1);
      const cars = g.activities.feasts.now!.cars!, beetle = cars.find((c) => c.kind === 'beetle')!, { x, z } = beetle.group.position;
      Object.assign(s, { x: x - 2, z });
      window.pass(0.3);
      const hint = g.activities.prompt(s.x, s.z)?.use;
      g.command('KeyF');
      window.pass(0.5);
      const out = { hint, kind: g.activeVehicle?.spec.kind, gone: !beetle.group.visible, stars: g.wantedLevel, owner: g.playerPeds.others.some((p) => p.robbed > 0) };
      g.keys.add('KeyW');
      window.pass(2);
      g.keys.clear();
      const v = g.activeVehicle!, fast = v.speed > 3;
      v.speed = 0;
      g.command('KeyF');
      g.wantedLevel = 0;
      g.playerPeds.calmDown();
      window.pass(0.5);
      return { ...out, fast, foot: g.activeVehicle === null };
    });
    expect(r).toEqual({ hint: 'car', kind: 'beetle', gone: true, stars: 1, owner: true, fast: true, foot: true });
  });

  it('takes a Bolt taxi to the goal on the map: rare, it stops, and it costs money and time', async () => {
    const r = await page.evaluate(() => {
      const g = window.game, s = g.playerPeds.state, taxis = g.vehicleSystem.vehicles.filter((v) => v.spec.kind === 'taxi'), [taxi] = taxis;
      const at = (side: number) => ({ x: taxi.x + Math.cos(taxi.yaw) * side, z: taxi.z - Math.sin(taxi.yaw) * side });
      g.dayNight.set(12);
      g.cash = 100;
      // Whichever is further away from where the taxi happens to be
      const house = [{ x: 385, z: 197, label: 'U Čermáka' }, { x: -390, z: -380, label: 'Fabiš' }].sort((a, b) => Math.hypot(b.x - taxi.x, b.z - taxi.z) - Math.hypot(a.x - taxi.x, a.z - taxi.z))[0];
      Object.assign(s, at(4));
      window.pass(0.2);
      const idle = g.vehicleSystem.passenger;
      g.navigator.start(house, s, true);
      Object.assign(s, at(4));
      window.pass(2);
      Object.assign(s, at(2.2));
      window.pass(0.5);
      // Without a price, or with the police about, the same key steals the taxi: say which, should it ever happen
      const waits = Math.abs(taxi.speed) < 0.6, hour = g.dayNight.hour, wanted = g.wantedLevel, far = g.navigator.left > 60;
      g.command('KeyF');
      window.pass(2.5);
      return { many: taxis.length, idle, wanted, far, waits, paid: g.cash <= 97 && g.cash > 80, later: g.dayNight.hour > hour + 0.3, near: Math.hypot(s.x - house.x, s.z - house.z) < 45, goal: g.navigator.goal, foot: g.activeVehicle === null, taxi: taxi.isPlayer };
    });
    expect(r).toEqual({ many: 2, idle: null, wanted: 0, far: true, waits: true, paid: true, later: true, near: true, goal: null, foot: true, taxi: false });
  });
});
