import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { openGame, type Opened } from './open';

interface Train { wait: number; track: number; cars: { x: number; z: number; yaw: number }[] }
/** Parts of the game only these tests look at. */
interface Far {
  world: { town: { id: string; links: { to: string }[] }; exits: { x: number; z: number; yaw: number }[]; onDeck(x: number, z: number): unknown };
  bus: { stops: { name: string }[]; lines: { runs: { s: number }[]; edge: number }[] };
  riding: { x: number; z: number } | null;
  trains: { update(dt: number, me: { x: number; y: number; z: number }, onFoot: boolean): void; on: Train | null; list: Train[]; tracks: { goals: { to: string }[] }[] };
  trams: { update(dt: number, me: { x: number; y: number; z: number }, onFoot: boolean, lever?: number): void; prompt(x: number, z: number): { text: string } | null; on: { wait: number } | null; ways: { no: string; to: string }[]; runs: { way: number; wait: number; away: number; parts: { x: number; z: number; yaw: number }[] }[] };
  raft: { on: { s: number; course: { length: number } } | null; bank: { x: number; z: number } };
  climbInto(v: unknown): void;
}

let game: Opened;
/** What happens in `act` leads to another place, whose map the page then loads. */
async function travel(act: () => void, most = 20000): Promise<string> {
  const { page } = game;
  await Promise.all([page.waitForEvent('load', { timeout: most }), page.evaluate(act)]);
  await page.waitForFunction(() => (window.game as unknown as { started?: boolean } | undefined)?.started, null, { timeout: 40000 });
  return page.evaluate(() => { window.pass(0.3); return (window.game as unknown as Far).world.town.id; });
}

beforeAll(async () => {
  game = await openGame(inject('url'), { town: 'gajary', cash: 100 });
  await game.page.evaluate(() => { document.getElementById('btn-play')!.click(); window.pass(0.2); });
}, 90000);
afterAll(async () => {
  await game?.browser.close();
});

describe('from place to place', () => {
  it('the road to Kostolište goes on there, in the same car', async () => {
    expect(await travel(() => {
      const g = window.game, far = g as unknown as Far, [e] = far.world.exits, car = g.vehicleSystem.spawnVehicle('sport', e.x, e.z, e.yaw + Math.PI, 0x112233, 'MA-321TT');
      g.dayNight.set(9);
      far.climbInto(car);
      g.keys.add('KeyW');
      window.pass(4);
      g.keys.clear();
    })).toBe('kostoliste');
    const at = await game.page.evaluate(() => { const g = window.game, v = g.activeVehicle as unknown as { spec: { kind: string }; plate: string; x: number; z: number }; return { kind: v.spec.kind, plate: v.plate, x: v.x, hour: g.dayNight.hour }; });
    expect(at).toMatchObject({ kind: 'sport', plate: 'MA-321TT' });
    expect(at.x).toBeLessThan(3430);
    expect(at.hour).toBeGreaterThan(9);
    expect(at.hour).toBeLessThan(9.4);
  }, 70000);

  it('nothing of Gajary goes on elsewhere: no missions, no feast', async () => {
    const seen = await game.page.evaluate(() => { const g = window.game; g.command('KeyN'); window.pass(6); return { mission: g.missions.activeMission, feast: g.activities.feasts.now, card: document.getElementById('mission-box')!.classList.contains('hidden') }; });
    expect(seen).toEqual({ mission: null, feast: null, card: true });
  });

  it('bus 260 takes its passenger to Malacky', async () => {
    expect(await travel(() => {
      const g = window.game, far = g as unknown as Far & { board(v: unknown, stop: unknown): void; bus: { enter(from: string, no: string): unknown; stops: unknown[] } };
      if (g.activeVehicle) g.command('KeyF');
      const v = far.bus.enter('gajary', '260');
      far.board(v, far.bus.stops[0]);
      for (let i = 0; i < 400 && far.riding; i++) window.pass(1);
    })).toBe('malacky');
    const aboard = await game.page.evaluate(() => { const r = (window.game as unknown as Far).riding; return r && { x: r.x }; });
    expect(aboard!.x).toBeLessThan(5620);
    expect(await game.text('hud')).toContain('Družstevná');
  }, 90000);

  it('one drives over the bridge of Na Brehu and gets out up there, and passes under it on foot', async () => {
    const seen = await game.page.evaluate(() => {
      const g = window.game, far = g as unknown as Far & { leaveBus(stop: null): void }, { decks, mapData } = (g as unknown as { world: { decks: { of(r: number, x: number, z: number): number }; mapData: { roads: { id: number; pts: [number, number][] }[] } } }).world, me = g.playerPeds.state;
      far.leaveBus(null);
      const { pts } = mapData.roads.find((r) => r.id === 727695423)!, [a, b] = pts, y = decks.of(727695423, ...a);
      const car = g.vehicleSystem.spawnVehicle('sport', a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1]), 0xcc2222, 'MA-001AA');
      Object.assign(car, { x: a[0], z: a[1], y });
      far.climbInto(car);
      g.keys.add('KeyW');
      let off = 0;
      for (let k = 1, n = 0; n < 900 && k < pts.length && car.x < 7350; n++) {
        const [x, z] = pts[k];
        if (Math.hypot(x - car.x, z - car.z) < 7) { k++; continue; }
        car.yaw = Math.atan2(x - car.x, z - car.z);
        car.speed = Math.min(car.speed, 14);
        window.pass(0.1);
        off = Math.max(off, Math.abs(car.y - decks.of(727695423, car.x, car.z)));
      }
      g.keys.clear();
      // Whoever was in the way has told the police; that is for other tests
      g.wantedLevel = 0;
      const top = car.y;
      g.command('KeyF');
      window.pass(0.5);
      const out = me.y;
      Object.assign(me, { x: car.x, z: car.z, y: 0 });
      window.pass(0.5);
      const under = me.y;
      // Off the rails again: the next train comes
      Object.assign(me, { x: 7120, z: 3230, y: 0 });
      return { off, top, out, under, car: car.y };
    });
    expect(seen.off).toBeLessThan(0.8);
    expect(seen.top).toBeGreaterThan(8);
    expect(seen.out).toBeGreaterThan(8);
    expect(seen.under).toBeLessThan(0.5);
    expect(seen.car).toBeCloseTo(seen.top, 1);
  }, 90000);

  it('one gets on the train at the station, and off it only there', async () => {
    const seen = await game.page.evaluate(() => {
      const g = window.game, far = g as unknown as Far & { leaveBus(stop: null): void };
      far.leaveBus(null);
      const cash = g.cash;
      for (let i = 0; i < 500 && !far.trains.list.some((t) => t.wait > 5); i++) window.pass(0.5);
      const t = far.trains.list.find((q) => q.wait > 5)!, c = t.cars[1];
      Object.assign(g.playerPeds.state, { x: c.x + 2.3, z: c.z, y: 0.4 });
      window.pass(0.1);
      const offer = document.getElementById('interaction-text')!.textContent;
      g.command('KeyF');
      window.pass(0.1);
      const on = far.trains.on === t, paid = cash - g.cash;
      window.pass(22);
      g.command('KeyF');
      const still = far.trains.on !== null;
      return { offer, on, paid, still };
    });
    expect(seen.offer).toContain('Nastúpiť do vlaku');
    expect(seen).toMatchObject({ on: true, paid: 2, still: true });
  }, 60000);

  it('the train from Malacky goes on to Bratislava, and stops at the main station', async () => {
    expect(await travel(() => {
      // Only the trains run on meanwhile: the whole game would take a minute
      const far = window.game as unknown as Far, run = (until: () => boolean) => { for (let i = 0; i < 9000 && !until(); i++) far.trains.update(0.1, { x: 0, y: 0, z: 0 }, false); };
      run(() => far.trains.on === null || far.trains.on.wait > 0);
      if (far.trains.on) window.game.command('KeyF');
      const next = () => far.trains.list.find((t) => t.wait > 5 && far.trains.tracks[t.track].goals[0].to.startsWith('Bratislava'));
      run(() => next() !== undefined);
      const c = next()!.cars[1], g = window.game;
      const side = [1, -1].map((s) => ({ x: c.x + Math.cos(c.yaw) * 2.3 * s, z: c.z - Math.sin(c.yaw) * 2.3 * s })).find((p) => far.world.onDeck(p.x, p.z))!;
      Object.assign(g.playerPeds.state, side, { y: 0.4 });
      window.pass(0.1);
      g.command('KeyF');
      run(() => far.trains.on === null);
    }, 60000)).toBe('stare-mesto');
    const seen = await game.page.evaluate(() => {
      const g = window.game, far = g as unknown as Far, aboard = far.trains.on !== null;
      for (let i = 0; i < 300 && (far.trains.on?.wait ?? 1) <= 0; i++) window.pass(0.5);
      g.command('KeyF');
      window.pass(0.2);
      const s = g.playerPeds.state;
      return { aboard, off: far.trains.on === null, deck: far.world.onDeck(s.x, s.z) };
    });
    expect(seen).toEqual({ aboard: true, off: true, deck: true });
  }, 110000);

  it('a tram takes its passenger through the streets into the next borough', async () => {
    const paid = await game.page.evaluate(() => {
      const g = window.game, far = g as unknown as Far, cash = g.cash;
      const next = () => far.trams.runs.find((r) => r.wait > 5 && r.away <= 0 && far.trams.ways[r.way].to === 'koliba');
      for (let i = 0; i < 9000 && !next(); i++) far.trams.update(0.1, { x: 0, y: 0, z: 0 }, false);
      const p = next()!.parts[2];
      Object.assign(g.playerPeds.state, { x: p.x - Math.cos(p.yaw) * 2.1, z: p.z + Math.sin(p.yaw) * 2.1, y: 0 });
      window.pass(0.1);
      g.command('KeyF');
      window.pass(0.5);
      return [far.trams.on !== null, cash - g.cash];
    });
    expect(paid).toEqual([true, 1]);
    // Everybody moves along: the tram never gives up waiting for a person on the track
    expect(await travel(() => { const far = window.game as unknown as Far; for (let i = 0; i < 300 && far.trams.on; i++) window.pass(1); }, 45000)).toBe('koliba');
    const seen = await game.page.evaluate(() => {
      const g = window.game, far = g as unknown as Far, aboard = far.trams.on !== null;
      // 68 s on a free track, up to 167 s behind somebody slow (measured over 70 rides)
      for (let i = 0; i < 600 && (far.trams.on?.wait ?? 1) <= 0; i++) window.pass(0.5);
      g.command('KeyF');
      window.pass(0.2);
      return { aboard, off: far.trams.on === null };
    });
    expect(seen).toEqual({ aboard: true, off: true });
  }, 110000);

  it('the list of cities takes one over the Danube', async () => {
    const list = await game.page.evaluate(() => { window.game.command('F2'); return [...document.querySelectorAll<HTMLElement>('#cities-body .city-name')].map((b) => b.dataset.town); });
    expect(list).toEqual(expect.arrayContaining(['gajary', 'malacky', 'stupava', 'marianka', 'zahorska-bystrica', 'lamac', 'devinska-nova-ves', 'devin', 'karlova-ves', 'koliba', 'nove-mesto', 'ruzinov', 'trnavka', 'raca', 'vajnory', 'vrakuna', 'podunajske-biskupice', 'stare-mesto', 'petrzalka', 'jarovce', 'rusovce', 'cunovo']));
    expect(await travel(() => document.querySelector<HTMLElement>('#cities-body [data-town="petrzalka"]')!.click())).toBe('petrzalka');
    expect(await game.page.evaluate(() => document.getElementById('cities-modal')!.classList.contains('hidden'))).toBe(true);
  }, 70000);

  it('the big map leads home', async () => {
    expect(await travel(() => window.game.fastTravel(-16, 32, 'Kostol', 0))).toBe('gajary');
    const s = await game.page.evaluate(() => window.game.playerPeds.state);
    expect(Math.hypot(s.x + 16, s.z - 32)).toBeLessThan(3);
    expect(game.faults).toEqual([]);
  }, 70000);
});
