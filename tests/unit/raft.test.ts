import { describe, expect, it } from 'vitest';
import { Course, CREW, RaftRun, type RaftEvent } from '../../src/gameplay/outdoors/RaftRules';
import { TOWNS } from '../../src/towns';
import { pointInPolygon } from '../../src/world/Footprint';
import { WILD_WATER } from '../../src/world/Lakes';
import { place } from './map';

const course = async () => {
  const w = await place('cunovo'), ring = w.mapData.areas.find((a) => a.name === WILD_WATER)!.pts;
  return { w, ring, c: new Course(TOWNS.cunovo.rapids!, ring, (x, z) => w.land!.at(x, z)) };
};
/** Goes down; `hand` says what the player does. */
const down = (c: Course, hand: (r: RaftRun) => [number, number]) => {
  const r = new RaftRun(c), seen: RaftEvent[] = [];
  for (let i = 0; i < 9000 && !r.over; i++) seen.push(...r.step(1 / 30, ...hand(r)));
  return { r, seen };
};

describe('raft on the wild water of Čunovo', () => {
  it('the course lies in the water from end to end and runs downhill', async () => {
    const { w, ring, c } = await course();
    expect(c.length).toBeGreaterThan(250);
    for (let s = 0; s <= c.length; s += 3) {
      const p = c.at(s);
      expect(pointInPolygon(p.x, p.z, ring), `${s.toFixed(0)} m: ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(true);
      expect(p.half).toBeGreaterThan(2);
    }
    const [top, foot] = [c.at(0), c.at(c.length)];
    expect(w.land!.at(top.x, top.z) - w.land!.at(foot.x, foot.z)).toBeGreaterThan(3);
    for (const g of [...c.gates, ...c.stones]) expect(Math.abs(g.o)).toBeLessThan(c.at(g.s).half);
  });

  it('whoever steers gets through most gates with the whole crew; whoever does not loses people on the boulders', async () => {
    const { c } = await course();
    const good = down(c, (r) => {
      const gate = c.gates.find((g) => g.s > r.s), stone = c.stones.find((b) => b.s > r.s - 1 && b.s < r.s + 7), aim = stone ? stone.o + (Math.sign((gate?.o ?? r.o) - stone.o) || 1) * 2.3 : gate?.o ?? 0;
      return [Math.max(-1, Math.min(1, (aim - r.o) * 1.2 - r.side * 0.5)), 0];
    });
    expect(good.seen).toContain('done');
    expect(good.r.crew).toBeGreaterThanOrEqual(CREW - 1);
    expect(good.r.clean / c.gates.length).toBeGreaterThan(0.7);
    expect(good.r.time).toBeGreaterThan(40);
    expect(good.r.time).toBeLessThan(150);
    const idle = down(c, () => [0, 0]);
    expect(idle.r.over).toBe(true);
    expect(idle.r.clean).toBeLessThan(good.r.clean);
    expect(idle.r.crew).toBeLessThan(CREW);
  });

  it('it turns over when the last one falls out, and holding back makes it slower', async () => {
    const { c } = await course(), r = new RaftRun(c);
    r.crew = 1;
    const b = c.stones[0];
    Object.assign(r, { s: b.s - 2, o: b.o, passed: c.gates.filter((g) => g.s < b.s).length });
    const seen: RaftEvent[] = [];
    for (let i = 0; i < 90; i++) seen.push(...r.step(1 / 30, 0, 0));
    expect(seen).toEqual(['stone', 'over']);
    const [fast, slow] = [1, -1].map((push) => { const q = new RaftRun(c); for (let i = 0; i < 90; i++) q.step(1 / 30, 0, push); return q.s; });
    expect(fast).toBeGreaterThan(slow + 3);
  });
});
