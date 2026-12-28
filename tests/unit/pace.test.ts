import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { thriftyLights } from '../../src/world/LightShader';
import { cardLevel, lower, Pace, pixelRatio, type Tier } from '../../src/Pace';

/** A machine: milliseconds for the processor by level, for all pixels at full sharpness, and the rate of the screen. */
interface Machine { cpu: Record<Tier, number>; gpu: Record<Tier, number>; hz: number }
const run = (m: Machine, seconds: number, free = true, start: Tier = 'high') => {
  const pace = new Pace();
  let tier = start, changes = 0, lateChanges = 0;
  const fps = () => Math.min(m.hz, 1000 / Math.max(m.cpu[tier], m.gpu[tier] * pace.sharpness ** 2));
  let smoothAfter = -1;
  for (let s = 0; s < seconds; s++) {
    const a = pace.note(fps(), tier, free);
    if (a) {
      changes++;
      if (s > seconds / 2) lateChanges++;
      if (a.tier) tier = a.tier;
    }
    if (smoothAfter < 0 && fps() >= 48) smoothAfter = s;
  }
  return { tier, sharpness: pace.sharpness, fps: fps(), changes, lateChanges, smoothAfter };
};
const flat = (v: number) => ({ low: v, medium: v, high: v });

describe('pace', () => {
  it('leaves a fast machine alone', () => {
    expect(run({ cpu: flat(5), gpu: flat(8), hz: 60 }, 300)).toMatchObject({ tier: 'high', sharpness: 1, changes: 0 });
    expect(run({ cpu: flat(5), gpu: flat(8), hz: 50 }, 300).changes).toBe(0);
  });

  it('helps at 40 frames per second within a few seconds, where nothing was done before', () => {
    const r = run({ cpu: flat(6), gpu: flat(25), hz: 60 }, 120);
    expect(r.fps).toBeGreaterThanOrEqual(48);
    expect(r.smoothAfter).toBeLessThan(12);
    expect(r.tier).toBe('high');
  });

  it('lowers details as well on a weak graphics card, and settles', () => {
    const r = run({ cpu: flat(8), gpu: { high: 90, medium: 40, low: 18 }, hz: 60 }, 600);
    expect(r.fps).toBeGreaterThanOrEqual(48);
    expect(r.tier).not.toBe('high');
    expect(r.lateChanges).toBeLessThan(8);
  });

  it('gives the sharpness back when the processor is what is slow, and takes fewer details instead', () => {
    const r = run({ cpu: { high: 28, medium: 18, low: 10 }, gpu: flat(6), hz: 60 }, 200);
    expect(r).toMatchObject({ tier: 'medium' });
    expect(r.sharpness).toBeGreaterThan(0.9);
    expect(r.fps).toBeGreaterThan(48);
  });

  it('does not spoil the picture for nothing on a screen with 30 pictures a second', () => {
    const r = run({ cpu: flat(5), gpu: flat(6), hz: 30 }, 200);
    expect(r).toMatchObject({ tier: 'high', sharpness: 1 });
    expect(r.lateChanges).toBe(0);
  });

  it('leaves details the player has chosen alone', () => {
    expect(run({ cpu: flat(8), gpu: { high: 90, medium: 40, low: 18 }, hz: 60 }, 200, false).tier).toBe('high');
  });

  it('limits the pixels on big monitors, not on small ones', () => {
    expect(pixelRatio(1920, 1080, 1, 2, 'high')).toBe(1);
    const k4 = pixelRatio(3840, 2160, 1, 2, 'high');
    expect(3840 * 2160 * k4 * k4).toBeCloseTo(3.69e6, -3);
    expect(pixelRatio(3840, 2160, 1, 2, null)).toBe(1);
  });

  it('knows cards by name', () => {
    const names: [string, string][] = [
      ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'medium'], ['Mesa Intel(R) UHD Graphics 620 (KBL GT2)', 'medium'],
      ['ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11)', 'high'], ['ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0)', 'medium'],
      ['ANGLE (AMD, AMD Radeon RX 6700 XT Direct3D11)', 'high'], ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)', 'high'], ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 'high'],
      ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)', 'software'], ['ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)', 'software'], ['', 'high'],
    ];
    for (const [name, level] of names) expect(cardLevel(name), name).toBe(level);
    expect(lower('high', 'medium')).toBe('medium');
  });

  it('still finds its places in the shaders of three.js', () => {
    expect(() => thriftyLights()).not.toThrow();
    const c = THREE.ShaderChunk.lights_fragment_begin;
    expect(c.match(/if \( directLight\.visible \) RE_Direct/g)).toHaveLength(2);
    expect(c.match(/#pragma unroll_loop_end/g)!.length).toBe(c.match(/#pragma unroll_loop_start/g)!.length);
  });
});
