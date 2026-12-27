import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { around, pubNoise } from '../../src/audio/Ears';
import { revs, SoundEngine } from '../../src/audio/SoundEngine';
import { FILES, nearestNote, seamless } from '../../src/audio/Samples';
import { eighth } from '../../src/audio/Tunes';

describe('siren', () => {
  it('falls silent while the map is open and comes back afterwards', () => {
    const levels = new Map<string, number[]>(), loop = (name: string) => ({ level: (v: number) => void levels.set(name, [...(levels.get(name) ?? []), v]), rate: vi.fn() });
    const sound = new SoundEngine(), last = (name: string) => levels.get(name)!.at(-1)!;
    Object.assign(sound, { ctx: { state: 'running', currentTime: 0 }, samples: { loop, play: vi.fn(), note: vi.fn() } });
    sound.update('car', 10, 2, 30);
    expect(last('siren')).toBeGreaterThan(0);
    expect(last('engine-low')).toBeGreaterThan(0);
    const said = levels.get('siren')!.length;
    for (let i = 0; i < 3; i++) sound.hush();
    expect(last('siren')).toBe(0);
    expect(last('engine-low')).toBe(0);
    // Said once, not in every frame
    expect(levels.get('siren')).toHaveLength(said + 1);
    sound.update('car', 10, 2, 30);
    expect(last('siren')).toBeGreaterThan(0);
  });

  it('gets louder as the police come nearer', () => {
    const heard: number[] = [], sound = new SoundEngine();
    Object.assign(sound, { ctx: { state: 'running', currentTime: 0 }, samples: { loop: () => ({ level: (v: number) => heard.push(v), rate: vi.fn() }), play: vi.fn(), note: vi.fn() } });
    for (const d of [120, 60, 10]) sound.update(null, 0, 1, d);
    expect(heard).toEqual([...heard].sort((a, b) => a - b));
  });
});

describe('recordings', () => {
  it('has every file, and says where each comes from', () => {
    const credits = fs.readFileSync('public/sounds/CREDITS.md', 'utf8'), files = fs.readdirSync('public/sounds').filter((f) => f.endsWith('.mp3'));
    expect(files.map((f) => f.slice(0, -4)).sort()).toEqual([...FILES].sort());
    for (const f of FILES) expect(credits).toContain(`| ${f} |`);
  });

  it('loops without a jump', () => {
    const rate = 1000, data = Float32Array.from({ length: 2000 }, (_, i) => (i < 40 || i > 1950 ? 0 : Math.sin(i * 0.37)));
    const out = seamless(data, rate);
    let jump = 0;
    for (let i = 1; i < out.length; i++) jump = Math.max(jump, Math.abs(out[i] - out[i - 1]));
    expect(Math.abs(out[0] - out.at(-1)!)).toBeLessThanOrEqual(jump * 1.1);
    expect(out.length).toBeLessThan(data.length);
  });

  it('bends a recorded note by half an octave at most', () => {
    for (const n of [0, 1, 2]) for (let step = 0; step < 128; step++) for (const h of n ? eighth(n, step) : []) {
      if (h.what === 'kick' || h.what === 'snare' || h.what === 'hat') continue;
      expect(Math.abs(Math.log2(nearestNote(h.what, h.midi).rate) * 12), `${h.what} ${h.midi}`).toBeLessThanOrEqual(6);
    }
  });
});

describe('engine', () => {
  it('changes gear: the revolutions rise, fall and rise again', () => {
    expect(revs(0)).toBe(0);
    expect(revs(5.9)).toBeGreaterThan(revs(6.1));
    expect(revs(11)).toBeGreaterThan(revs(7));
    for (let v = -20; v < 90; v++) expect(revs(v)).toBeLessThanOrEqual(1);
  });
});

describe('surroundings', () => {
  const day = { x: 0, z: 0, night: 0, hour: 12, snow: 0, rain: 0, indoors: false, room: null, crowd: 0 };
  it('has birds by day, crickets at night, neither in rain or snow', () => {
    expect(around(day, 99).village).toBe(1);
    expect(around({ ...day, night: 1 }, 99)).toMatchObject({ village: 0, night: 1 });
    expect(around({ ...day, night: 1, snow: 1 }, 99).night).toBe(0);
    expect(around({ ...day, rain: 1 }, 99).village).toBe(0);
  });

  it('hears the pub loudest inside, in the evening', () => {
    expect(around({ ...day, hour: 20, room: 'cermak' }, 0).pub).toBeGreaterThan(around({ ...day, hour: 20 }, 5).pub);
    expect(pubNoise(4)).toBe(0);
  });
});
