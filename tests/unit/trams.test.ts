import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Trams } from '../../src/entities/Trams';
import { isTown, TOWNS, type TownId } from '../../src/towns';
import { tunnelled } from '../../src/world/Tramway';
import type { GajaryMapData } from '../../src/types';
import { place } from './map';

const nothing = () => undefined;
const SERVED: TownId[] = ['lamac', 'karlova-ves', 'stare-mesto', 'nove-mesto', 'trnavka', 'ruzinov', 'raca', 'koliba', 'petrzalka'];
const far = { x: 0, y: 0, z: 0 };
const ride = async (id: TownId) => {
  const gone: string[] = [], stops: string[] = [], rang: number[] = [], fleet = { people: [] as { x: number; z: number }[], near: [], ghosts: [] };
  const t = new Trams(await place(id), fleet, { hit: nothing, bell: (d) => rang.push(d), clack: nothing, chime: nothing, stop: (name) => stops.push(name), away: (to, no, driven) => gone.push(`${to} ${no}${driven ? ' driven' : ''}`) });
  return { t, gone, stops, rang, fleet, wait: (until: () => boolean, me = far, lever = 0) => { let n = 0; while (!until() && n++ < 9000) t.update(0.1, me, false, lever); return n < 9000; } };
};

describe('trams of Bratislava', () => {
  for (const id of SERVED) it(`${id}: every way follows its tracks without a jump, with its stops in order, and the next borough takes the tram on`, async () => {
    const { t } = await ride(id);
    expect(t.ways.length).toBeGreaterThan(0);
    for (const w of t.ways) {
      const name = `${id} ${w.no} ${w.from} → ${w.to}`;
      for (let i = 2; i < w.pts.length; i++) {
        const [a, b, c] = [w.pts[i - 2], w.pts[i - 1], w.pts[i]], u = Math.hypot(b[0] - a[0], b[1] - a[1]), v = Math.hypot(c[0] - b[0], c[1] - b[1]);
        if (u > 1.5 && v > 1.5) expect(((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / u / v, `${name} at ${b.join()}`).toBeGreaterThan(0.4);
      }
      w.stops.forEach(([stop, at], i) => expect(at, `${name}: ${stop}`).toBeGreaterThan(i ? w.stops[i - 1][1] : -0.01));
      expect(w.stops[w.stops.length - 1][1]).toBeLessThanOrEqual(w.length);
      if (w.loop) expect(Math.hypot(w.pts[0][0] - w.pts[w.pts.length - 1][0], w.pts[0][1] - w.pts[w.pts.length - 1][1]), name).toBeLessThan(0.5);
      else {
        // Somewhere over there a way begins with the same number, where this one ends
        if (!isTown(w.to)) throw new Error(name);
        const map = (JSON.parse(fs.readFileSync(new URL(`../../public/data/${TOWNS[w.to].id}-map.json`, import.meta.url), 'utf8')) as GajaryMapData).trams!, on = map.lines.filter((l) => l.no === w.no && l.from === id), end = w.pts[w.pts.length - 1];
        expect(on.length, name).toBe(1);
        expect(Math.min(...on[0].pts.slice(0, 40).map((p) => Math.hypot(p[0] - end[0], p[1] - end[1]))), name).toBeLessThan(400);
      }
    }
  }, 120000);

  it('one boards at the stop, the tram calls at every stop of its line and goes on into the next borough', async () => {
    const { t, gone, stops, wait } = await ride('koliba');
    const way = t.ways.findIndex((w) => w.to === 'stare-mesto'), run = t.runs.find((r) => r.way === way)!;
    expect(wait(() => run.wait > 0)).toBe(true);
    const p = run.parts[2], door = { x: p.x - Math.cos(p.yaw) * 2, z: p.z + Math.sin(p.yaw) * 2 };
    expect(t.prompt(door.x, door.z)?.text).toContain('3 → Petržalka');
    expect(t.enter(door.x, door.z)).toMatchObject({ no: '3', driven: false });
    const left = t.ways[way].stops.length - 1 - run.next;
    expect(wait(() => gone.length > 0)).toBe(true);
    expect(stops).toEqual(t.ways[way].stops.slice(-left).map((s) => s[0]));
    expect(gone[0]).toBe('stare-mesto 3');
    const over = await ride('stare-mesto');
    expect(over.t.arrive('koliba', '3', false)).toBe(true);
    expect(over.t.heading).toBe('Ursínyho');
  }, 60000);

  it('at the front door one takes the lever: it goes only when told to, and may be left where it stands', async () => {
    const { t, gone, wait } = await ride('koliba'), run = t.runs[0];
    wait(() => run.wait > 0);
    const p = run.parts[0], on = 3, door = { x: p.x - Math.cos(p.yaw) * 2 + Math.sin(p.yaw) * on, z: p.z + Math.sin(p.yaw) * 2 + Math.cos(p.yaw) * on };
    expect(t.enter(door.x, door.z)).toMatchObject({ driven: true });
    const was = run.s;
    for (let i = 0; i < 50; i++) t.update(0.1, far, false, 0);
    expect(run.s - was).toBeLessThan(3);
    for (let i = 0; i < 80; i++) t.update(0.1, far, false, 1);
    expect(t.speed).toBeGreaterThan(6);
    expect(t.prompt(0, 0)).toBeNull();
    for (let i = 0; i < 80; i++) t.update(0.1, far, false, -1);
    expect(t.speed).toBe(0);
    const out = t.leave()!, c = run.parts[0];
    expect(Math.hypot(out.x - c.x, out.z - c.z)).toBeCloseTo(2.15, 1);
    expect(t.on).toBeNull();
    expect(gone).toEqual([]);
  }, 60000);

  it('it stops for somebody on the track and rings, and never runs into the tram in front', async () => {
    const { t, rang, fleet } = await ride('stare-mesto'), run = t.runs[0], w = t.ways[run.way], n = w.pts.findIndex((_, i) => w.at[i] > run.s + 70), at = w.pts[n];
    fleet.people = [{ x: at[0], z: at[1] }];
    for (let i = 0; i < 600; i++) t.update(0.1, { x: at[0], y: 0, z: at[1] + 20 }, false);
    expect(run.s).toBeLessThan(w.at[n]);
    expect(rang.length).toBeGreaterThan(0);
    fleet.people = [];
    let touching = 0;
    for (let i = 0; i < 9000; i++) {
      t.update(0.1, far, false);
      if (i % 20) continue;
      for (const a of t.runs) for (const b of t.runs) if (a.parts !== b.parts && a.away <= 0 && b.away <= 0 && a.v > 1 && b.v > 1) for (const p of a.parts) for (const q of b.parts) if (Math.cos(p.yaw - q.yaw) > 0.9 && p.under === q.under && Math.hypot(p.x - q.x, p.z - q.z) < 1.5) touching++;
    }
    expect(touching).toBeLessThan(40);
  }, 60000);

  it('the tunnel under the castle hides the tram from outside, and its floor runs straight while the hill goes up and down', async () => {
    const { t, wait } = await ride('stare-mesto'), { tunnel } = t.ways.length ? (await place('stare-mesto')).mapData.trams! : { tunnel: undefined }, land = (await place('stare-mesto')).land!;
    expect(Math.hypot(tunnel![1][0] - tunnel![0][0], tunnel![1][1] - tunnel![0][1])).toBeCloseTo(792, -1);
    const inside = tunnelled({ tunnel });
    expect(inside(12800, 36024)).toBe(true);
    expect(inside(12300, 36190)).toBe(false);
    for (const w of t.ways.filter((q) => q.no === '9')) expect(w.under![1] - w.under![0]).toBeGreaterThan(740);
    expect(t.ways.find((w) => w.no === '4')!.under).toBeNull();
    expect(t.arrive('karlova-ves', '9', false)).toBe(true);
    expect(wait(() => t.inTunnel)).toBe(true);
    wait(() => t.on!.s > t.ways[t.on!.way].under![0] + 330);
    const deep = t.on!.parts[1];
    expect(deep.group.position.y).toBeLessThan(-30);
    expect(land.at(deep.x, deep.z) + deep.group.position.y).toBeLessThan(40);
  }, 60000);
});
