import { beforeAll, describe, expect, it } from 'vitest';
import type { GajaryWorld } from '../../src/world/GajaryWorld';
import type { PlayerAndPeds } from '../../src/entities/PlayerAndPeds';
import type { VehicleSystem } from '../../src/entities/VehicleSystem';
import { discoOn, FEASTS } from '../../src/gameplay/Calendar';
import { TRACKS } from '../../src/gameplay/daily/Disko';
import { Ficak } from '../../src/gameplay/feasts/Ficak';
import { BANDS, PODIUM, PROGRAMME, fromStage, onStage, type BandId } from '../../src/gameplay/feasts/Podium';
import type { FeastHost, Scene } from '../../src/gameplay/feasts/Scene';
import { Silvester } from '../../src/gameplay/feasts/Silvester';
import { village } from './map';

let world: GajaryWorld, notes: string[] = [], earned = 0;
const peds = { perch: null, perched: null, state: { y: 0 } } as unknown as PlayerAndPeds;
const host = (): FeastHost => ({
  world, peds, vehicles: { closeStreets: () => undefined } as unknown as VehicleSystem, hour: 12, setHour: () => undefined, earn: (e) => (earned += e), heal: () => undefined, banner: () => undefined, place: () => undefined,
  sound: () => undefined, bang: () => undefined, music: (part, semitone) => notes.push(`${part}${semitone}`),
  keys: { x: 0, z: 0, space: false }, duel: () => undefined, drink: () => undefined, steal: () => undefined,
});
beforeAll(async () => {
  ({ world } = await village());
}, 180_000);

describe('the podium by the community hall', () => {
  it('has a programme in which every band plays within the hours of the feast, one after the other', () => {
    for (const [id, list] of Object.entries(PROGRAMME)) {
      const f = FEASTS.find((q) => q.id === id)!;
      let last = f.from;
      for (const [band, from, to] of list) {
        expect(from, `${id} ${band}`).toBeGreaterThanOrEqual(last);
        expect(to).toBeGreaterThan(from);
        expect(to).toBeLessThanOrEqual(f.to);
        last = to;
      }
    }
    expect(new Set(PROGRAMME.ficak!.map(([b]) => b))).toEqual(new Set<BandId>(['yamaha', 'tiptop', 'csakova']));
    expect(onStage('ficak', 10)).toBeNull();
    expect(onStage('hody', 18)).toBeNull();
    for (const b of Object.values(BANDS)) expect(b.tune.length).toBe(b.chords.length * 8);
  });

  it('gives way to the DJ on the night of the parish feast, until two in the morning', () => {
    const day = FEASTS.findIndex((f) => f.id === 'hody');
    expect([19.9, 20, 23.9].map((h) => discoOn(day, h))).toEqual([false, true, true]);
    expect([1.9, 2].map((h) => discoOn(day + 1, h))).toEqual([true, false]);
    expect(discoOn(day + 1, 21)).toBe(false);
    for (const t of TRACKS) expect(t.tune.length, t.name).toBe(t.chords.length * 8);
  });

  it('stands on free ground, clear of everything else at these feasts', () => {
    const { w, d } = PODIUM;
    for (const make of [Ficak, Silvester]) {
      const s: Scene = new make(host());
      s.close();
      // Trees have no walls of their own
      for (const [x, z, r] of world.mapData.trees ?? []) expect(Math.hypot(fromStage(0, 0).x - x, fromStage(0, 0).z - z), `tree ${x}, ${z}`).toBeGreaterThan(d / 2 + Math.min(1.6, r * 0.5));
      for (let a = -w / 2 - 1; a <= w / 2 + 1; a += 0.5) for (let b = -d / 2; b <= d / 2 + 4; b += 0.5) expect(world.resolveCircleCollision(fromStage(a, b).x, fromStage(a, b).z, 0.4).hit, `${s.feast.id}: ${a}, ${b}`).toBe(false);
    }
  });

  it('bands take turns, play, and leave with the feast; whoever dances is paid once', () => {
    const s = new Ficak(host()), me = fromStage(0, 5);
    const run = (hour: number, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 30) s.update(1 / 30, hour, me); };
    const playing = () => [...s.guests()].filter((g) => g.y > 0.9 && Math.abs(g.x - PODIUM.x) < 5).length;
    run(11.5, 1);
    expect(playing()).toBe(0);
    notes = [];
    run(12.5, 4);
    expect(playing()).toBe(2);
    expect(notes.length).toBeGreaterThan(30);
    run(15, 1);
    expect(playing()).toBe(4);
    run(18, 1);
    expect(s.podium!.playing).toBe('csakova');
    expect(playing()).toBe(5);
    earned = 0;
    expect(s.podium!.prompt(me.x, me.z)?.use).toBe('dance');
    expect(s.podium!.use(me.x, me.z)).toBe(true);
    run(18, 30);
    expect(earned).toBe(25);
    expect(s.podium!.dancing).toBe(true);
    // The concert is over: the dance as well
    s.close();
    expect(peds.perch).toBeNull();
    expect([...s.guests()]).toHaveLength(0);
  });
});
