import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Animals, type Around } from '../../src/entities/Animals';
import { PlayerAndPeds } from '../../src/entities/PlayerAndPeds';
import { setSettings } from '../../src/settings';
import { SWIM_DEPTH } from '../../src/world/Lakes';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { village } from './map';

let world: GajaryWorld;
beforeAll(async () => { ({ world } = await village()); }, 90_000);
afterEach(() => setSettings({ nightDrunks: false }));

const pond = (name: string) => world.lakes.waters.find((w) => w.name === name)!;
/** Walk or swim straight on. */
const go = (p: PlayerAndPeds, yaw: number, seconds: number, each: () => void = () => undefined) => {
  for (let t = 0; t < seconds; t += 1 / 30) {
    p.updatePlayerOnFoot(1 / 30, 0, 1, false, false, yaw);
    each();
  }
};

describe('swimming', () => {
  it.each(['Špek', 'Habán', 'Požiarna nádrž'])('one walks into %s, swims, and gets out again', (name) => {
    const w = pond(name), p = new PlayerAndPeds(world);
    Object.assign(p.state, { x: w.cx, z: w.cz, y: 0 });
    // Out from the middle in some direction with a free bank, and back in
    let out = NaN;
    for (let a = 0; a < 6.28 && Number.isNaN(out); a += 0.2) {
      Object.assign(p.state, { x: w.cx, z: w.cz, y: 0 });
      p.depth = 0;
      go(p, a, 45);
      if (p.depth === 0 && !world.lakes.under(p.state.x, p.state.z)) out = a;
    }
    expect(out).not.toBeNaN();
    expect(p.state.y).toBeGreaterThan(0);
    let swam = false;
    go(p, out + Math.PI, 45, () => (swam ||= p.swimming));
    expect(swam).toBe(true);
  }, 30_000);

  it('only the player gets in: the bank stops cars and villagers', () => {
    for (const name of ['Špek', 'Habán']) {
      const w = pond(name);
      w.pts.forEach((a, i) => {
        const b = w.pts[(i + 1) % w.pts.length], [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1 || world.onDeck(mx, mz) || world.lakes.toShore(mx, mz) > 0.05) return;
        expect(world.resolveCircleCollision(mx, mz, 0.5).hit, `${name} ${mx.toFixed(0)}, ${mz.toFixed(0)}`).toBe(true);
      });
    }
  });

  it('bridges stay dry, and one can swim below them', () => {
    const p = new PlayerAndPeds(world);
    for (const [x1, z1, x2, z2] of world.mapData.spek!.bridges) {
      const len = Math.hypot(x2 - x1, z2 - z1), yaw = Math.atan2(x2 - x1, z2 - z1);
      Object.assign(p.state, { x: x1, z: z1, y: 0 });
      p.depth = 0;
      let wet = 0, top = 0;
      go(p, yaw, (len - 0.5) / 5.6, () => { wet = Math.max(wet, p.depth); top = Math.max(top, p.state.y); });
      expect(wet).toBe(0);
      expect(top).toBeGreaterThan(0.35);
      const [mx, mz] = [(x1 + x2) / 2, (z1 + z2) / 2];
      if (world.lakes.depth(mx, mz) < SWIM_DEPTH) continue;
      Object.assign(p.state, { x: mx, z: mz, y: -SWIM_DEPTH });
      p.depth = SWIM_DEPTH;
      go(p, yaw + Math.PI / 2, 0.5);
      expect(p.swimming).toBe(true);
      expect(p.state.y).toBeLessThan(0);
    }
  });

  it('one can cast from every bank, and nowhere else', () => {
    for (const w of ['Špek', 'Habán', 'Požiarna nádrž'].map(pond)) {
      const [a, b] = [w.pts[0], w.pts[1]];
      const at = world.lakes.cast((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
      expect(at && world.lakes.under(at.x, at.z), w.name).toBeTruthy();
    }
    expect(world.lakes.cast(0, 30, 0)).toBeNull();
  });
});

describe('animals', () => {
  const around = (x: number, z: number): Around => ({ x, z, speed: 0, onFoot: true, swimming: false, hour: 10, cars: [] });

  it('hens are heard only beside them, seldom, and not because of a car', () => {
    const heard: string[] = [], zoo = new Animals(world, (what) => heard.push(what)), h = zoo.hens[0], home = { x: h.x, z: h.z }, clucks = () => heard.splice(0).filter((w) => w === 'cluck').length;
    const minute = (off: number, cars: Around['cars'] = []) => { for (let t = 0; t < 60; t += 1 / 20) zoo.update(1 / 20, { ...around(home.x + off, home.z), cars }); };
    minute(6);
    const near = clucks();
    expect(near).toBeGreaterThan(0);
    expect(near).toBeLessThan(12);
    // Traffic frightens them, 40 m away nobody hears it
    minute(40, [{ x: home.x, z: home.z }] as Around['cars']);
    expect(clucks()).toBe(0);
  });

  it('live where they belong and stay there', () => {
    const zoo = new Animals(world, () => undefined);
    expect(zoo.dogs.length).toBeGreaterThan(5);
    expect(zoo.hens.length).toBeGreaterThan(100);
    expect(zoo.pigeons.length).toBeGreaterThan(30);
    expect(new Set(zoo.ducks.map((d) => d.pond.name)).size).toBe(3);
    const misplaced = () => [
      ...[...zoo.dogs, ...zoo.hens].filter((q) => world.lakes.under(q.x, q.z) || world.index.buildingAt(q.x, q.z) || world.roomAt(q.x, q.z)),
      ...zoo.ducks.filter((q) => !world.lakes.under(q.x, q.z)),
      ...zoo.pigeons.filter((q) => !q.flight && world.index.buildingAt(q.x, q.z)),
    ].map((q) => `${q.x.toFixed(1)}, ${q.z.toFixed(1)}`);
    expect(misplaced()).toEqual([]);
    // Half a minute in each of a few places, with somebody walking up to them
    for (const q of [zoo.dogs[0], zoo.dogs[1], zoo.hens[0], zoo.ducks[0], zoo.pigeons[0]]) {
      const at = { x: q.x, z: q.z };
      for (let t = 0; t < 30; t += 1 / 20) zoo.update(1 / 20, around(at.x + 12 - t * 0.4, at.z));
    }
    expect(misplaced()).toEqual([]);
  });

  it('a dog that was petted comes along, a startled one runs', () => {
    const zoo = new Animals(world, () => undefined), d = zoo.dogs[0], at = around(d.x + 1, d.z);
    expect(zoo.dogAt(at.x, at.z)).toBe(d);
    zoo.pet(d);
    expect(d.mood).toBe('follow');
    zoo.startle(at.x, at.z);
    const before = Math.hypot(d.x - at.x, d.z - at.z);
    for (let t = 0; t < 2; t += 1 / 30) zoo.update(1 / 30, at);
    expect(Math.hypot(d.x - at.x, d.z - at.z)).toBeGreaterThan(before + 2);
  });

  it('pigeons fly up and come down again', () => {
    const zoo = new Animals(world, () => undefined), p = zoo.pigeons[0], at = around(p.x + 30, p.z);
    zoo.startle(p.x, p.z);
    let top = 0;
    for (let t = 0; t < 12; t += 1 / 30) { zoo.update(1 / 30, at); top = Math.max(top, p.y); }
    expect(top).toBeGreaterThan(4);
    expect(p.flight).toBe(0);
    expect(p.y).toBeLessThan(0.4);
  });
});

describe('drunks after midnight', () => {
  const others = (p: PlayerAndPeds) => (p as unknown as { others: { roamer: boolean; gone: boolean; x: number; z: number }[] }).others.filter((q) => q.roamer && !q.gone);
  const pass = (p: PlayerAndPeds, hour: number, seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 10) {
      p.updateNight(1 / 10, hour);
      p.updatePedestrians(1 / 10, null, () => undefined, () => undefined);
    }
  };

  it('do not come unless they are switched on', () => {
    const p = new PlayerAndPeds(world);
    pass(p, 1, 5);
    expect(others(p)).toHaveLength(0);
  });

  it('come at midnight, draw near, and leave in the morning', () => {
    const p = new PlayerAndPeds(world);
    setSettings({ nightDrunks: true });
    pass(p, 23, 3);
    expect(others(p)).toHaveLength(0);
    pass(p, 0.5, 8);
    const first = others(p);
    expect(first.length).toBeGreaterThan(10);
    const near = () => Math.min(...others(p).map((q) => Math.hypot(q.x - p.state.x, q.z - p.state.z)));
    expect(near()).toBeGreaterThan(12);
    pass(p, 2, 60);
    expect(near()).toBeLessThan(14);
    setSettings({ nightDrunks: false });
    pass(p, 2, 1);
    expect(others(p)).toHaveLength(0);
  });
});
