import { Texture, type InstancedMesh } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { Gossips, outside, pickBenches, remark, GOSSIP, WAGES } from '../../src/entities/Gossips';
import { CHAINS, STORIES } from '../../src/entities/GossipTales';
import { PlayerAndPeds } from '../../src/entities/PlayerAndPeds';
import { Doorbells, reply, type Reply } from '../../src/gameplay/Doorbells';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { Gates } from '../../src/world/Gates';
import { buildPlotFences } from '../../src/world/PlotFences';
import { createTextureBundle } from '../../src/textures';
import { map, village } from './map';

let world: GajaryWorld;
beforeAll(async () => { world = (await village()).world; }, 60_000);

/** A step to one side of a gate, and the way through it. */
function before(g: GajaryWorld['gates']['list'][number], d: number) {
  const [dx, dz] = [g.b[0] - g.a[0], g.b[1] - g.a[1]], l = Math.hypot(dx, dz);
  return { x: (g.a[0] + g.b[0]) / 2 - (dz / l) * d, z: (g.a[1] + g.b[1]) / 2 + (dx / l) * d, yaw: Math.atan2(dz / l, -dx / l) };
}

const paid = { euros: 0, hp: 0 }, ear = { spread: () => {}, reward: (euros: number, hp: number) => { paid.euros += euros; paid.hp += hp; }, banner: () => undefined, sound: () => undefined };

describe('gates', () => {
  it('there are many, wide ones for cars and narrow ones for people', () => {
    expect(world.gates.list.length).toBeGreaterThan(1500);
    for (const leaves of [1, 2]) expect(world.gates.list.filter((g) => g.leaves === leaves).length).toBeGreaterThan(300);
  });

  it('have their colours before they are first drawn', () => {
    // Colours that come later can stay unseen, and the gates black: see the note in Gates.ts
    const map = new Texture();
    for (const m of new Gates([], { picket: map, sheet: map }).group.children as InstancedMesh[]) expect(m.instanceColor).not.toBeNull();
  });

  it('a shut gate stops people, an open one lets them through, and it shuts again', () => {
    const g = world.gates.list.find((q) => q.leaves === 2)!, from = before(g, 1);
    const mid = before(g, 0), stopped = () => world.resolveCircleCollision(mid.x, mid.z, 0.3).hit;
    expect(stopped()).toBe(true);
    expect(world.gates.near(from.x, from.z, from.yaw)).toBe(g);
    // Not the one behind one's back
    expect(world.gates.near(from.x, from.z, from.yaw + Math.PI)).not.toBe(g);
    expect(world.gates.toggle(g, from.x, from.z)).toBe(true);
    expect(stopped()).toBe(false);
    for (let i = 0; i < 40; i++) world.gates.update(1 / 30, from.x, from.z);
    expect(g.swing).toBe(1);
    // Nobody is caught between the leaves
    expect(world.gates.toggle(g, mid.x, mid.z)).toBe(false);
    expect(world.gates.toggle(g, from.x, from.z)).toBe(true);
    for (let i = 0; i < 40; i++) world.gates.update(1 / 30, from.x, from.z);
    expect(g.swing).toBe(0);
    expect(stopped()).toBe(true);
  });

  it('an open gate left far behind falls shut by itself', () => {
    const g = world.gates.list.find((q) => q.leaves === 1)!, from = before(g, 1);
    world.gates.toggle(g, from.x, from.z);
    for (let i = 0; i < 60; i++) world.gates.update(1 / 30, from.x + 200, from.z);
    expect(g).toMatchObject({ swing: 0, wanted: 0 });
    expect(g.wall.off).toBe(false);
  });
});

describe('doorbells', () => {
  it('hang at doors and at gates, where one can reach them', () => {
    const doors = world.bells.filter((b) => !b.gate);
    // Most houses are entered from the yard; their bell hangs at the gate
    expect(doors.length).toBeGreaterThan(90);
    expect(world.bells.length - doors.length).toBeGreaterThan(500);
    const free = doors.filter((b) => !world.resolveCircleCollision(b.x, b.z, 0.2).hit).length;
    expect(free / doors.length).toBeGreaterThan(0.85);
  });

  it('answers after a moment, loses patience, and calls the police in the end', () => {
    const bell = world.bells.find((b) => reply(b, 1, 12) === 'home')!;
    const d = new Doorbells([bell]), heard: Reply[] = [];
    expect(d.near(bell.x + 0.5, bell.z)).toBe(bell);
    expect(d.near(bell.x + 3, bell.z)).toBeNull();
    for (let i = 0; i < 5; i++) {
      d.ring(bell, 12);
      d.update(0.2, (w) => heard.push(w));
      expect(heard).toHaveLength(i);
      d.update(4, (w) => heard.push(w));
      expect(d.speeches()).toHaveLength(1);
    }
    expect(heard).toEqual(['home', 'home', 'angry', 'angry', 'police']);
    expect(reply(bell, 1, 2)).toBe('sleepy');
  });

  it('some houses are empty and some have a dog', () => {
    const kinds = new Set(world.bells.map((b) => reply(b, 1, 12)));
    expect([...kinds].sort()).toEqual(['dog', 'home', 'nobody']);
  });
});

describe('gossipers', () => {
  it('sit in front of houses all over the village', () => {
    const g = new Gossips(world, ear);
    expect(g.circles.length).toBeGreaterThanOrEqual(7);
    expect(g.circles.some((c) => c.ladies.length === 3)).toBe(true);
    expect(g.circles.every((c) => c.ladies.length >= 2)).toBe(true);
    expect(pickBenches(world.houseBenches, 99).length).toBeGreaterThanOrEqual(g.circles.length);
  });

  it('talk to each other, notice who comes by, scold, and go in at night', () => {
    const g = new Gossips(world, ear), c = g.circles[0], me = { x: c.x + 3, z: c.z + 3 }, deeds = { stars: 2, drunk: 0, vehicle: null, speed: 0, hour: 11 };
    g.update(0.1, me, deeds);
    expect(g.speeches(me)).toHaveLength(1);
    expect(g.scold(c.ladies[0].x, c.ladies[0].z)).toBe(true);
    const said = new Set<string>();
    for (let i = 0; i < 600; i++) { g.update(0.1, me, deeds); g.speeches(me).forEach((s) => said.add(s.text)); }
    expect(said.size).toBeGreaterThan(5);
    g.update(0.1, me, { ...deeds, hour: 23 });
    expect(g.speeches(me)).toHaveLength(0);
    expect(g.scold(c.x, c.z)).toBe(false);
    expect([outside(6), outside(12), outside(21)]).toEqual([false, true, false]);
  });

  it('tell a story to the end, hand out a bun, and send the player round with a rumour', () => {
    const g = new Gossips(world, ear), c = g.circles[0], at = { x: c.ladies[0].x + 1, z: c.ladies[0].z + 1 }, deeds = { stars: 0, drunk: 0, vehicle: null, speed: 0, hour: 11 };
    Object.assign(paid, { euros: 0, hp: 0 });
    const go = (p: { x: number; z: number }) => { for (let i = 0; i < 5; i++) g.update(0.1, p, deeds); };
    go(at);
    for (let i = 0; i < 3; i++) {
      expect(g.prompt(at.x, at.z)?.use).toBe('talk');
      expect(g.use(at.x, at.z)).toBe(true);
    }
    expect(paid.hp).toBe(30);
    // Now the rumour
    expect(g.goal).toBeNull();
    g.use(at.x, at.z);
    const heard: string[] = [];
    for (let i = 0; i < 3; i++) {
      const next = g.goal!;
      expect(g.panel()).not.toBeNull();
      go(next);
      const l = g.circles.find((q) => q.x === next.x && q.z === next.z)!.ladies[0];
      expect(g.use(l.x, l.z)).toBe(true);
      heard.push(...g.speeches(next).map((s) => s.text));
    }
    expect(new Set(heard).size).toBe(3);
    expect(paid.euros).toBe(WAGES);
    expect(g.goal).toBeNull();
    // Nobody sits there at night
    g.update(0.1, at, { ...deeds, hour: 23 });
    expect(g.prompt(at.x, at.z)).toBeNull();
  });

  it('every story has an end, and every rumour three benches to go to', () => {
    for (const s of STORIES) expect(s.lines.length).toBe(3);
    for (const c of CHAINS) expect(c.length).toBe(4);
  });

  it('know what the player has done', () => {
    const d = { stars: 0, drunk: 0, vehicle: null, speed: 0, hour: 12 };
    const all = (make: () => string) => new Set(Array.from({ length: 300 }, make));
    expect(all(GOSSIP.stars)).toContain(remark({ ...d, stars: 1 }));
    expect(all(GOSSIP.drunk)).toContain(remark({ ...d, drunk: 3 }));
    expect(all(GOSSIP.tractor)).toContain(remark({ ...d, vehicle: 'tractor' }));
    expect(all(GOSSIP.greet)).toContain(remark(d));
    expect(all(GOSSIP.boat)).toContain(remark({ ...d, vehicle: 'motorboat' }));
    expect(all(GOSSIP.wet)).toContain(remark({ ...d, wet: true }));
    expect(all(GOSSIP.snow)).toContain(remark({ ...d, sky: 'snow' }));
  });
});

describe('knocked out beside a wall', () => {
  it('one falls where there is room, not into the wall', () => {
    const p = new PlayerAndPeds(world), g = world.gates.list.find((q) => q.leaves === 2)!, near = before(g, 0.7);
    for (const turn of [0, 0.4, -0.4, 1]) {
      // With the back to the gate
      Object.assign(p.state, { x: near.x, z: near.z, yaw: near.yaw + Math.PI + turn });
      p.knockOut();
      const { x, z, yaw } = p.state;
      for (const d of [0.8, 1.4, 2]) expect(world.resolveCircleCollision(x - Math.sin(yaw) * d, z - Math.cos(yaw) * d, 0.2).hit).toBe(false);
      p.getUp();
    }
  });

  it('the last blow does not go on hurting after waking up: one can strike at once', () => {
    const p = new PlayerAndPeds(world), { x, z } = p.state;
    p.takeBlow({ x, z: z + 1 }, 'uppercut');
    expect(p.strike('punch', 0)).toBe(false);
    p.knockOut();
    p.getUp();
    expect(p.strike('punch', 0)).toBe(true);
  });
});

describe('verified Gajary fences and yard doors', () => {
  it('respects explicit kind, wallColor, door: false, and numeric door position in PlotFences', () => {
    const tex = createTextureBundle();
    const dummyWall = () => ({ cx: 0, cz: 0, halfW: 0.1, halfD: 0.1, cos: 1, sin: 0, top: 1.8, minX: -0.1, maxX: 0.1, minZ: -0.1, maxZ: 0.1, kind: 'wall' as const });
    const built = buildPlotFences([
      { pts: [[0, 0], [10, 0]], front: 'high', kind: 'concrete', wallColor: '#c8cbc9', gate: 4, colour: '#5e6468', door: false },
      { pts: [[0, 10], [10, 10]], front: 'high', kind: 'railing', wallColor: '#cfc9bd', h: 1.45, gate: 3, colour: '#32363a', door: 7.5 },
    ], tex, () => ['masonry'], dummyWall);
    // First fence suppressed its pedestrian door (1 double gate only); second has both double gate and pedestrian door
    expect(built.gates.list.length).toBe(3);
    expect(built.gates.list.filter((g) => g.leaves === 2).length).toBe(2);
    expect(built.gates.list.filter((g) => g.leaves === 1).length).toBe(1);
    expect(built.gates.list[0].colour.getHexString()).not.toBe('000000');
  });

  it('prunes phantom fences in verified open spots and keeps Street View fence specs in gajary-map.json', () => {
    const frontMids = (map.plotFences ?? []).filter((f) => f.front).map((f) => {
      const a = f.pts[0], b = f.pts[f.pts.length - 1];
      return { f, mx: (a[0] + b[0]) / 2, mz: (a[1] + b[1]) / 2 };
    });
    // Harmónia clinic on Hlavná and COOP Jednota Záhradná have open frontages
    expect(frontMids.filter((m) => m.f.s === 'Hlavná' && Math.hypot(m.mx - 10, m.mz - 88) < 18)).toHaveLength(0);
    expect(frontMids.filter((m) => m.f.s === 'Záhradná' && Math.hypot(m.mx - 419, m.mz + 192) < 12)).toHaveLength(0);
    // Hlavná far-east farmland and Športová KOVIAN north parking have no phantom field fences
    expect(frontMids.filter((m) => m.f.s === 'Hlavná' && Math.hypot(m.mx - 955, m.mz - 390) < 70)).toHaveLength(0);
    expect(frontMids.filter((m) => m.f.s === 'Športová' && Math.hypot(m.mx - 220, m.mz + 565) < 60)).toHaveLength(0);
    // Verified Street View overrides (e.g. Športová 21-23 crimson gate, 1. mája south railing, #511 white wall) are present
    expect((map.plotFences ?? []).filter((f) => f.kind && f.wallColor).length).toBeGreaterThanOrEqual(20);
    // Štúrova 25 & 27 (issue fix): 2-storey height (6.4 m) with terracotta gabled roof and open front driveway
    const st25 = map.buildings.find((b) => b.id === 69871402);
    const st27 = map.buildings.find((b) => b.id === 69870414);
    expect(st25?.h).toBe(6.4);
    expect(st25?.storeys).toBe(2);
    expect(st25?.roof).toBe('gable');
    expect(st27?.h).toBe(6.4);
    const drivewayFences = (map.plotFences ?? []).filter((f) => {
      const a = f.pts[0], b = f.pts[f.pts.length - 1];
      return Math.hypot((a[0] + b[0]) / 2 + 237, (a[1] + b[1]) / 2 + 308) < 7.5;
    });
    expect(drivewayFences).toHaveLength(0);
  });
});
