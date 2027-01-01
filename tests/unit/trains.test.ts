import { describe, expect, it } from 'vitest';
import { Trains } from '../../src/entities/Trains';
import type { TownId } from '../../src/towns';
import { place } from './map';

const nothing = () => undefined;
/** From, to, kilometres. */
const WAYS = [['malacky', 'stare-mesto', 35], ['stare-mesto', 'malacky', 35], ['lamac', 'malacky', 28], ['koliba', 'raca', 5], ['raca', 'stare-mesto', 10], ['devinska-nova-ves', 'malacky', 23], ['devinska-nova-ves', 'stare-mesto', 13], ['lamac', 'stare-mesto', 8], ['stare-mesto', 'koliba', 5], ['koliba', 'stare-mesto', 5], ['nove-mesto', 'stare-mesto', 7], ['nove-mesto', 'vrakuna', 6], ['nove-mesto', 'petrzalka', 13], ['petrzalka', 'nove-mesto', 13], ['koliba', 'vajnory', 9], ['stare-mesto', 'nove-mesto', 7], ['vrakuna', 'stare-mesto', 13], ['vrakuna', 'podunajske-biskupice', 2], ['podunajske-biskupice', 'stare-mesto', 15], ['petrzalka', 'rusovce', 10], ['rusovce', 'petrzalka', 10]] as [TownId, TownId, number][];

describe('trains', () => {
  for (const [id, other, km] of WAYS) it(`${id} → ${other} and back`, async () => {
    const w = await place(id), away: string[] = [], t = new Trains(w, { hit: nothing, horn: nothing, clack: nothing, chime: nothing, edge: nothing, away: (to, km) => away.push(`${to} ${km}`) });
    expect(t.tracks).toHaveLength(2);
    for (const k of t.tracks) {
      expect(k.length, `${id} → ${k.goals[0].to}`).toBeGreaterThan(1200);
      // No jump along the rails, and no turning back
      for (let i = 2; i < k.pts.length; i++) {
        const [a, b, c] = [k.pts[i - 2], k.pts[i - 1], k.pts[i]], turn = Math.atan2(b[0] - a[0], b[1] - a[1]) - Math.atan2(c[0] - b[0], c[1] - b[1]);
        expect(Math.cos(turn), `${id} → ${k.goals[0].to} at ${b.join(',')}`).toBeGreaterThan(0.6);
      }
    }
    // Whoever boarded at the stop between the two comes in on the same line
    if (id === 'malacky' || other === 'malacky' && id !== 'lamac') expect(new Trains(w, { hit: nothing, horn: nothing, clack: nothing, chime: nothing, edge: nothing, away: nothing }).arrive('lamac')).toBe(true);
    expect(t.arrive(other)).toBe(true);
    const far = { x: 0, y: 0, z: 0 }, wait = (until: () => boolean) => { let n = 0; while (!until() && n++ < 6000) t.update(0.1, far, false); return n < 6000; };
    expect(wait(() => t.on!.wait > 0)).toBe(true);
    const out = t.leave()!;
    expect(out, id).not.toBeNull();
    expect(w.onDeck(out.x, out.z), `platform in ${id}`).toBe(true);
    // And back with the next one on the other track
    expect(wait(() => t.list.some((q) => q.wait > 0 && q.goal.town === other))).toBe(true);
    const train = t.list.find((q) => q.wait > 0 && q.goal.town === other)!, car = train.cars[1], door = [2.3, -2.3, 3, -3].map((s) => ({ x: car.x + Math.cos(car.yaw) * s, z: car.z - Math.sin(car.yaw) * s })).find((p) => w.onDeck(p.x, p.z))!;
    expect(door, id).toBeDefined();
    expect(t.enter(door.x, door.z)).not.toBeNull();
    expect(wait(() => away.length > 0)).toBe(true);
    expect(away[0]).toBe(`${other} ${km}`);
  }, 60000);
});

describe('the single track to Dunajská Streda', () => {
  it('never has two trains on it at a time', async () => {
    const host = { hit: nothing, horn: nothing, clack: nothing, chime: nothing, edge: nothing, away: nothing }, t = new Trains(await place('vrakuna'), host), far = { x: 0, y: 0, z: 0 }, ways = new Set<number>();
    expect(t.single).toBe(true);
    for (let i = 0; i < 9000; i++) {
      t.update(0.1, far, false);
      expect(t.list.length).toBeLessThan(2);
      t.list.forEach((q) => ways.add(q.track));
    }
    expect([...ways].sort()).toEqual([0, 1]);
    expect(new Trains(await place('nove-mesto'), host).single).toBe(false);
  }, 60000);
});
