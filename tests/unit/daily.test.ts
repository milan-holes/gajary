import { beforeAll, describe, expect, it, vi } from 'vitest';
import { holes, pitches } from '../../src/gameplay/daily/Anglers';
import { HAUNTS, nightOwls } from '../../src/gameplay/daily/NightOwls';
import { WAYS, along, schoolTime } from '../../src/gameplay/daily/SchoolKids';
import { AT_DOOR, Klakanica, NIGHTLY, PATIENCE, appointment, nightOf, type Prey } from '../../src/gameplay/Klakanica';
import { Hockey } from '../../src/gameplay/Hockey';
import { Puck, SKATE, glide, prize, shotSpeed } from '../../src/gameplay/HockeyRules';
import { Wildlife } from '../../src/entities/Wildlife';
import { GOAL, RINKS, fromRink, onRink } from '../../src/world/Ice';
import { WATER_LEVEL } from '../../src/world/Lakes';
import { village } from './map';

beforeAll(async () => void (await village()), 90_000);

const pond = (world: Awaited<ReturnType<typeof village>>['world'], rink: (typeof RINKS)[number]) => world.lakes.under(rink.x, rink.z)!;

describe('frozen ponds', () => {
  it('bear in winter, while river and canals flow on', async () => {
    const { world } = await village(), [r] = RINKS;
    expect(world.lakes.depth(r.x, r.z)).toBeGreaterThan(1);
    world.lakes.frozen = true;
    try {
      expect(world.lakes.depth(r.x, r.z)).toBe(0);
      expect(world.floorHeight(r.x, r.z)).toBeGreaterThan(WATER_LEVEL);
      expect(world.lakes.icy(r.x, r.z)).toBeTruthy();
      const bank = world.lakes.bank(r.x, r.z)!;
      expect(world.lakes.cast(bank.x - bank.nx, bank.z - bank.nz, Math.atan2(bank.nx, bank.nz))).toBeNull();
      const river = world.lakes.waters.find((w) => w.name === 'Morava')!;
      expect(world.lakes.depth(river.cx, river.cz)).toBeGreaterThan(1);
    } finally {
      world.lakes.frozen = false;
    }
  });

  it('hold a whole rink each', async () => {
    const { world } = await village();
    for (const r of RINKS) for (let a = -1; a <= 1; a += 0.1) for (const b of [-1, -0.5, 0, 0.5, 1]) {
      const p = fromRink(r, a * r.halfLength, b * r.halfWidth);
      expect(world.lakes.under(p.x, p.z), `${r.id} ${a} ${b}`).toBeTruthy();
      expect(world.resolveCircleCollision(p.x, p.z, 0.4, 0, 'in').hit, `${r.id} ${a} ${b}`).toBe(false);
    }
  });

  it('let skaters glide on and speed up slowly', () => {
    let v = { x: 0, z: 0 };
    for (let i = 0; i < 6; i++) v = glide(v, { x: 0, z: SKATE.easy }, 1 / 30);
    expect(v.z).toBeLessThan(SKATE.easy * 0.5);
    for (let i = 0; i < 120; i++) v = glide(v, { x: 0, z: SKATE.easy }, 1 / 30);
    expect(v.z).toBeGreaterThan(SKATE.easy * 0.95);
    for (let i = 0; i < 30; i++) v = glide(v, { x: 0, z: 0 }, 1 / 30);
    expect(v.z).toBeGreaterThan(2);
  });
});

describe('hockey', () => {
  const [rink] = RINKS, line = rink.halfLength - GOAL.line;

  it('measures the rink both ways', () => {
    for (const r of RINKS) {
      const p = fromRink(r, 7, -3), q = onRink(r, p.x, p.z);
      expect(q.along).toBeCloseTo(7);
      expect(q.across).toBeCloseTo(-3);
    }
  });

  const flight = (along: number, across: number, va: number, vc: number) => {
    const p = new Puck(rink);
    p.place(along, across);
    Object.assign(p, { va, vc });
    for (let i = 0; i < 90; i++) {
      const end = p.slide(1 / 30);
      if (end) return end;
    }
    return null;
  };

  it('counts a goal only from the front', () => {
    expect(flight(0, 0, 20, 0)).toBe(1);
    expect(flight(0, 0, -20, 0)).toBe(-1);
    expect(flight(0, 3, 9, 0)).toBeNull();
    expect(flight(line + 2, 0, -3, 0)).toBeNull();
  });

  it('keeps the puck on the rink', () => {
    const p = new Puck(rink);
    Object.assign(p, { va: 24, vc: 19 });
    for (let i = 0; i < 200; i++) {
      p.slide(1 / 30);
      expect(Math.abs(p.along)).toBeLessThanOrEqual(rink.halfLength);
      expect(Math.abs(p.across)).toBeLessThanOrEqual(rink.halfWidth);
    }
  });

  it('shoots harder the longer the button is held, and pays for a victory', () => {
    expect(shotSpeed(0)).toBeLessThan(shotSpeed(0.4));
    expect(shotSpeed(3)).toBe(shotSpeed(1));
    expect(prize(2, 1)).toBeGreaterThan(prize(1, 1));
    expect(prize(0, 1)).toBe(0);
  });

  it('lets the player take the puck and shoot it', () => {
    const h = new Hockey(rink, { hit() {}, whistle() {}, goal() {}, end() {} });
    h.show(true);
    const at = h.start();
    // The others stay out of it
    const men = (h as unknown as { men: { wait: number }[] }).men;
    for (let i = 0; i < 60 && !h.held; i++) {
      for (const m of men) m.wait = 1;
      const p = fromRink(rink, h.puck.along - 0.9, h.puck.across + 0.4);
      h.update(1 / 30, { ...p, yaw: rink.yaw }, true);
    }
    expect(h.held).toBe(true);
    h.shoot(rink.yaw, 15);
    expect(h.held).toBe(false);
    expect(h.puck.va).toBeCloseTo(15);
    expect(at.yaw).toBe(rink.yaw);
  });

  it('plays without the player too: both teams have the puck and goals are scored', () => {
    // The same chances every time: with real ones a rare lopsided game failed about one run in eight
    let seed = 90061;
    const chance = vi.spyOn(Math, 'random').mockImplementation(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
    const goals = [0, 0], had = [0, 0];
    for (const r of RINKS) {
      const h = new Hockey(r, { hit() {}, whistle() {}, goal(t) { goals[t]++; }, end() {} });
      h.show(true);
      for (let i = 0; i < 30 * 600; i++) {
        h.update(1 / 30, { x: r.x + 80, z: r.z, yaw: 0 }, false);
        const { owner } = h as unknown as { owner: { team: 0 | 1 } | null };
        if (owner) had[owner.team]++;
      }
    }
    chance.mockRestore();
    expect(goals[0] + goals[1]).toBeGreaterThan(3);
    expect(Math.min(...had) / Math.max(...had)).toBeGreaterThan(0.1);
  });
});

describe('daily life', () => {
  it('gives the children a free way between the school buildings', async () => {
    const { world } = await village();
    for (const [name, way] of Object.entries(WAYS)) {
      for (let s = 0; !along(way, s).done; s += 0.4) {
        const p = along(way, s);
        expect(world.resolveCircleCollision(p.x, p.z, 0.3).hit, `${name} ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(false);
        expect(world.roomAt(p.x, p.z), name).toBeNull();
      }
    }
    expect([7, 10, 15.9, 17].map(schoolTime)).toEqual([false, true, true, false]);
  });

  it('seats a few anglers at each pond, on the bank or on the ice', async () => {
    const { world } = await village();
    for (const r of RINKS) {
      const w = pond(world, r), dry = pitches(world, w), ice = holes(world, w, RINKS);
      for (const list of [dry, ice]) expect([2, 3]).toContain(list.length);
      for (const p of dry) expect(world.lakes.under(p.x, p.z)).toBeNull();
      for (const p of ice) {
        expect(world.lakes.under(p.x, p.z)).toBe(w);
        const q = onRink(r, p.x, p.z);
        expect(Math.abs(q.along) > r.halfLength || Math.abs(q.across) > r.halfWidth).toBe(true);
      }
    }
  });

  it('lets people meet at night on real benches and on free ground', async () => {
    const { world } = await village();
    for (const h of HAUNTS) {
      for (const [x, z] of h.benches) expect(world.mapData.benches.some((b) => Math.hypot(b[0] - x, b[1] - z) < 0.1), h.id).toBe(true);
      for (const [x, z] of h.standing) expect(world.resolveCircleCollision(x, z, 0.25).hit, `${h.id} ${x}, ${z}`).toBe(false);
    }
    expect([12, 20, 22, 1, 4].map(nightOwls)).toEqual([false, false, true, true, false]);
  });
});

describe('kľakanica', () => {
  const prey: Prey = { x: 0, z: 0, yaw: 0, outside: true, busy: false };
  const her = (rand = () => 0) => {
    const log: string[] = [];
    return { log, k: new Klakanica({ comes: () => log.push('comes'), caught: () => log.push('caught'), gone: (e) => log.push(e ? 'escaped' : 'gone'), wail: () => undefined }, rand) };
  };

  it('comes only on some nights, after midnight', () => {
    expect(appointment(() => NIGHTLY + 0.01)).toBeNull();
    expect(nightOf(3, 23)).toBe(nightOf(4, 1));
    const { k, log } = her();
    k.update(0.1, 3, 23.5, prey);
    expect(k.mood).toBe('none');
    k.update(0.1, 4, 1, { ...prey, busy: true });
    expect(k.mood).toBe('none');
    k.update(0.1, 4, 1, prey);
    expect(k.mood).toBe('hunting');
    expect(log).toEqual(['comes']);
    // Once a night is enough
    k.vanish();
    k.update(0.1, 4, 1.2, prey);
    expect(k.mood).toBe('none');
  });

  it('catches whoever stands still or walks, and not whoever runs', () => {
    for (const [speed, end] of [[0, 'caught'], [5.6, 'caught'], [10.5, 'escaped']] as const) {
      const { k, log } = her();
      k.appear(0, -34);
      let z = 0;
      for (let i = 0; i < 30 * (PATIENCE + 2) && log.length < 2; i++) k.update(1 / 30, 1, 1, { ...prey, z: (z += speed / 30) });
      expect(log[1], `${speed} m/s`).toBe(end);
    }
  });

  it('waits before the door and gives up', () => {
    const { k, log } = her();
    k.appear(0, -10);
    for (let i = 0; i < 30 * (AT_DOOR + 1); i++) k.update(1 / 30, 1, 1, { ...prey, outside: false });
    expect(log).toEqual(['comes', 'escaped']);
    expect(Math.hypot(k.x, k.z)).toBeGreaterThan(4);
  });
});

describe('wild animals', () => {
  const around = { speed: 0, onFoot: true, swimming: false, hour: 11, cars: [] };

  it('live in the woods by the Morava and in the east, not in the village', async () => {
    const { world } = await village(), w = new Wildlife(world, () => undefined, () => undefined);
    for (let i = 0; i < 20; i++) w.update(1.3, { ...around, x: 0, z: 30 });
    expect(w.beasts).toHaveLength(0);
    const trees = world.mapData.trees!.filter(([x, z]) => w.inWood(x, z) && Math.hypot(x, z) < 3000);
    const [x, z] = trees.find(([a, b]) => trees.filter((t) => Math.hypot(t[0] - a, t[1] - b) < 90).length > 60)!;
    for (let i = 0; i < 40; i++) w.update(1.3, { ...around, x, z });
    expect(w.beasts.length).toBeGreaterThan(0);
    for (const b of w.beasts) expect(world.lakes.under(b.x, b.z)).toBeNull();
    w.update(0.1, { ...around, x: 0, z: 30 });
    w.update(1.3, { ...around, x: 0, z: 30 });
    expect(w.beasts).toHaveLength(0);
  });

  it('run from people, and a sow with young ones goes for them', async () => {
    const { world } = await village(), hurt: number[] = [], w = new Wildlife(world, () => undefined, () => hurt.push(1));
    w.settle(['buck', 'doe'], 1900, -440);
    w.update(1 / 30, { ...around, x: 1890, z: -440, speed: 5 });
    expect(w.beasts.every((b) => b.mood === 'flee')).toBe(true);
    w.beasts.length = 0;
    w.settle(['boar', 'piglet'], 1900, -440);
    const [sow, young] = w.beasts;
    for (let i = 0; i < 90 && !hurt.length; i++) w.update(1 / 30, { ...around, x: sow.x + Math.max(0, 5 - i * 0.2), z: sow.z });
    expect(young.mood).toBe('flee');
    expect(hurt).toHaveLength(1);
  });

  it('hamsters have dry burrows by the ponds', async () => {
    const { world } = await village(), w = new Wildlife(world, () => undefined, () => undefined);
    expect(w.hamsters.length).toBeGreaterThan(4);
    for (const h of w.hamsters) {
      expect(world.lakes.under(...h.home)).toBeNull();
      expect(world.lakes.toShore(...h.home)).toBeLessThan(3.5);
    }
  });
});
