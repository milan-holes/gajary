import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { Football } from '../../src/gameplay/Football';
import { DOORS, WAYS, along } from '../../src/gameplay/daily/SchoolKids';
import { SchoolSports } from '../../src/gameplay/SchoolSports';
import { setSettings, settings } from '../../src/settings';
import { JUMP, LAP_LENGTH, SMALL_PITCH, fromTrack, lapAt, placeAt } from '../../src/world/SchoolGrounds';
import { toSchool } from '../../src/world/SchoolRooms';
import { map, reachable, village } from './map';

const host = () => ({ banner: vi.fn(), sound: vi.fn(), track: vi.fn() });

describe('the track by the school', () => {
  beforeEach(() => setSettings({ bestLap: 0, bestJump: 0 }));

  it('measures 120 m along the middle lane, and every place on it is found again', () => {
    expect(LAP_LENGTH).toBeGreaterThan(117);
    expect(LAP_LENGTH).toBeLessThan(134);
    for (let s = 0.5; s < LAP_LENGTH; s += 3) for (const off of [-1, 0, 1]) {
      const p = placeAt(s, off), back = lapAt(p.x, p.z);
      expect(back.s).toBeCloseTo(s, 1);
      expect(back.off).toBeCloseTo(off, 2);
    }
  });

  it('times a lap, and counts neither a false start nor a short cut', () => {
    const run = (path: (t: number) => { x: number; z: number }, seconds: number, wait = 2.4) => {
      const h = host(), sports = new SchoolSports(h), from = placeAt(0);
      expect(sports.use(from.x, from.z)).toBe(true);
      for (let t = 0; t < wait; t += 0.05) sports.update(0.05, from, 0, true);
      for (let t = 0; t < seconds && sports.running; t += 0.05) sports.update(0.05, path(t), 0, true);
      return { h, running: sports.running };
    };
    const lap = run((t) => placeAt((t * 6) % LAP_LENGTH), 40);
    expect(lap.running).toBe(false);
    expect(settings.bestLap).toBeCloseTo(LAP_LENGTH / 6, 0);
    expect(lap.h.track).toHaveBeenCalledWith('school_lap', expect.anything());
    setSettings({ bestLap: 0 });
    // Before the signal
    run((t) => placeAt(t * 6), 40, 0.5);
    expect(settings.bestLap).toBe(0);
    // Across the pitch
    const a = placeAt(0), b = placeAt(LAP_LENGTH / 2);
    run((t) => ({ x: a.x + (b.x - a.x) * Math.min(1, t / 5), z: a.z + (b.z - a.z) * Math.min(1, t / 5) }), 40);
    expect(settings.bestLap).toBe(0);
  });

  it('measures a long jump from the board, and calls a foul', () => {
    const leap = (from: number, to: number) => {
      const h = host(), sports = new SchoolSports(h);
      sports.update(0.05, fromTrack(JUMP.x, from), 0, true);
      sports.update(0.05, fromTrack(JUMP.x, from), 0.3, true);
      sports.update(0.05, fromTrack(JUMP.x, to), 0, true);
      return h;
    };
    const good = leap(JUMP.board + 0.2, JUMP.board - 4);
    expect(good.track).toHaveBeenCalledWith('long_jump', { metres: 4 });
    expect(settings.bestJump).toBe(4);
    expect(leap(JUMP.board - 0.6, JUMP.board - 5).track).not.toHaveBeenCalled();
    expect(leap(JUMP.board + 3, JUMP.board + 1).banner).not.toHaveBeenCalled();
    expect(settings.bestJump).toBe(4);
  });

  it('has nothing standing on it, and a ball rolls into the small goal', async () => {
    const { world } = await village();
    const blocked: string[] = [];
    for (let s = 0; s < LAP_LENGTH; s += 1) for (const off of [-1, 0, 1]) {
      const p = placeAt(s, off);
      if (world.resolveCircleCollision(p.x, p.z, 0.35).hit) blocked.push(`${s} ${off}`);
    }
    for (let v = JUMP.from; v > JUMP.z0; v--) if (((p) => world.resolveCircleCollision(p.x, p.z, 0.35).hit)(fromTrack(JUMP.x, v))) blocked.push(`jump ${v}`);
    expect(blocked).toEqual([]);
    expect(map.trees!.filter(([x, z]) => Math.abs(lapAt(x, z).off) < 1.8).length).toBe(0);
    const ball = new Football(world, SMALL_PITCH), centre = fromTrack(0, 0), goal = vi.fn();
    ball.kickOff();
    const end = fromTrack(0, SMALL_PITCH.halfLength), d = new THREE.Vector2(end.x - centre.x, end.z - centre.z).normalize().multiplyScalar(14);
    ball.kick(d.x, 0.5, d.y);
    for (let t = 0; t < 4 && !goal.mock.calls.length; t += 1 / 60) ball.update(1 / 60, { x: centre.x - 30, z: centre.z, vx: 0, vz: 0, r: 0.35, y: 0, yaw: 0, feet: true }, () => undefined, goal);
    expect(goal).toHaveBeenCalled();
  }, 30_000);
});

describe('school buildings', () => {
  it('can be walked through: both wings, the canteen, the covered walk, the yard', async () => {
    const { world } = await village(), get = reachable(world, 0.32);
    const at = (x: number, z: number): [number, number] => [159.04 + x * 0.9595 - z * 0.2818, -12.48 + x * 0.2818 + z * 0.9595];
    for (const [name, door] of Object.entries(DOORS)) expect(get(...door), name).toBe(true);
    const inside = new Map<string, number>();
    // Every room of the school grounds, metre by metre
    for (let x = -34; x < 100; x += 0.5) for (let z = -4; z < 60; z += 0.5) {
      const p = at(x, z), room = world.roomAt(...p);
      if (room && get(...p)) inside.set(room.id, (inside.get(room.id) ?? 0) + 1);
    }
    for (const id of ['school', 'schoolLobby', 'schoolLink', 'schoolSouth', 'schoolSouthDoor', 'schoolWalk', 'canteen', 'gym']) expect(inside.get(id) ?? 0, `${id} ${[...inside.keys()].join(' ')}`).toBeGreaterThan(10);
    expect(toSchool({ W: at }, ...at(7, 9))[0]).toBeCloseTo(7, 2);
  }, 40_000);

  it('leaves the ways of the children free', async () => {
    const { world } = await village(), hit: string[] = [];
    for (const [name, way] of Object.entries(WAYS)) for (let s = 0.6; ; s += 0.5) {
      const p = along(way, s);
      if (p.done) break;
      if (world.resolveCircleCollision(p.x, p.z, 0.25).hit) hit.push(`${name} ${s}`);
    }
    expect(hit).toEqual([]);
  });
});
