import { beforeAll, describe, expect, it } from 'vitest';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import { BASKET, Basket, WARES } from '../../src/gameplay/ShopRules';
import { reachable, village } from './map';

describe('the shops', () => {
  let world: GajaryWorld, onFoot: (x: number, z: number) => boolean;
  beforeAll(async () => {
    ({ world } = await village());
    onFoot = reachable(world, 0.38, 0.3);
  }, 180_000);
  const near = (x: number, z: number, r: number) => {
    for (let a = -r; a <= r; a += 0.3) for (let c = -r; c <= r; c += 0.3) if (onFoot(x + a, z + c)) return true;
    return false;
  };

  it('are two of COOP Jednota and a butcher; one walks to every shelf and to the till', () => {
    expect(world.shops.map((s) => s.id).sort()).toEqual(['butcher', 'coop', 'coopEast']);
    for (const s of world.shops) {
      for (const [name, p] of [['till', s.till] as const, ...s.spots.map((q) => [q.ware, q] as const)]) {
        expect(world.roomAt(p.x, p.z)?.id, s.id).toBe(s.id);
        expect(near(p.x, p.z, 0.4), `${s.id}: ${name}`).toBe(true);
      }
    }
  });

  it('have a floor as high as the way in', () => {
    for (const s of world.shops) expect(world.pavingHeight(s.till.x, s.till.z)).toBeCloseTo(s.clerk.y, 1);
  });

  it('the shop assistant stands on the other side of the counter', () => {
    for (const s of world.shops) expect(Math.hypot(s.clerk.x - s.till.x, s.clerk.z - s.till.z), s.id).toBeGreaterThan(1.2);
  });

  it('every door of a public building has free ground on both sides, and one of them leads into a room', () => {
    expect(world.doors.length).toBeGreaterThan(10);
    const into = new Set<string>();
    for (const d of world.doors) {
      for (const p of [d.out, d.inn]) { const r = world.roomAt(p.x, p.z); if (r) into.add(r.id); }
    }
    for (const id of ['coop', 'coopEast', 'butcher', 'hall', 'pub', 'farewell', 'gym', 'school']) expect([...into], id).toContain(id);
    for (const id of ['coop', 'coopEast', 'butcher', 'hall']) {
      const door = world.doors.find((d) => world.roomAt(d.inn.x, d.inn.z)?.id === id && !world.resolveCircleCollision(d.inn.x, d.inn.z, 0.38).hit && !world.resolveCircleCollision(d.out.x, d.out.z, 0.38).hit);
      expect(door, id).toBeDefined();
    }
  });
});

describe('the basket', () => {
  it('adds up, is paid once, and gives nothing on credit', () => {
    const b = new Basket();
    b.take('roll');
    b.take('kofola');
    expect(b.total).toBe(WARES.roll.price + WARES.kofola.price);
    expect(b.pay(b.total - 1)).toBeNull();
    expect(b.items.length).toBe(2);
    expect(b.pay(50)).toEqual({ price: 3, hp: WARES.roll.hp + WARES.kofola.hp });
    expect(b.total).toBe(0);
    for (let i = 0; i < BASKET; i++) expect(b.take('wafer')).toBe(true);
    expect(b.take('wafer')).toBe(false);
  });
});
