import fs from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { lamac as town } from '../../src/towns/lamac';
import { Kit } from '../../src/world/Kit';
import type { BuildingData, GajaryMapData } from '../../src/types';

const map = (id: string): GajaryMapData => JSON.parse(fs.readFileSync(new URL(`../../public/data/${id}-map.json`, import.meta.url), 'utf8')) as GajaryMapData;
const KINDS = new Set(['concrete', 'masonry', 'corrugated', 'wood', 'hedge', 'picket', 'mesh', 'railing']);
const lamac = map('lamac');
const at = (id: number, m: GajaryMapData = lamac): BuildingData => m.buildings.find((b) => b.id === id)!;
const off = (x: number, z: number, pts: number[][]): number => Math.min(...pts.slice(1).map((b, i) => {
  const a = pts[i], [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}));
const fence = (x: number, z: number, m = lamac) => m.plotFences!.filter((f) => off(x, z, f.pts) < 0.8);

/** Highest point of a landmark, drawn for itself. */
const top = (id: number): THREE.Vector3 => {
  const kit = new Kit(), best = new THREE.Vector3(0, -1, 0), v = new THREE.Vector3();
  town.landmarks[id](at(id), kit);
  kit.build(2).traverse((o) => {
    const p = (o as THREE.Mesh).geometry?.attributes.position;
    for (let i = 0; p && i < p.count; i++) if (v.fromBufferAttribute(p, i).y > best.y) best.copy(v);
  });
  return best;
};

describe('fences as they stand', () => {
  it('a fence seen in Street View has the kind and place it has there', () => {
    expect(fence(9958, 30523)[0]).toMatchObject({ kind: 'masonry', h: 2.4 });
    expect(fence(9853, 31563).some((f) => f.kind === 'railing')).toBe(true);
    expect(fence(8048, 31958).some((f) => f.kind === 'mesh')).toBe(true);
  });
  it('none stands where the street is open', () => {
    expect(lamac.plotFences!.filter((f) => f.s === 'Plachého' && f.front === 'low')).toEqual([]);
    expect(map('stupava').plotFences!.filter((f) => f.front && off(6883, 21540, f.pts) < 2.5)).toEqual([]);
  });
  it.each(['lamac', 'raca', 'stupava', 'karlova-ves', 'malacky'])('%s: gardens have fences towards the street, each of a known kind and not all alike', (place) => {
    const fronts = map(place).plotFences!.filter((f) => f.front);
    expect(fronts.length).toBeGreaterThan(500);
    expect(fronts.every((f) => KINDS.has(f.kind!))).toBe(true);
    expect(new Set(fronts.map((f) => f.kind)).size).toBeGreaterThan(4);
  });
  it('a building has the entrances seen on it and no others', () => {
    expect(at(69026616).ways).toHaveLength(1);
    expect(at(8000002497).ways!.map((w) => w[3])).toEqual(['garage', 'garage']);
    expect(at(8000002497).door).toBe(0);
  });
});

describe('landmarks of Lamač and Dúbravka stand the right way round', () => {
  it('the tower of St Margaret is by the street in the north', () => {
    const t = top(61818039);
    expect(t.z).toBeLessThan(30527);
    expect(t.y).toBeGreaterThan(28);
  });
  it('the sail of the Holy Spirit church rises over the middle of its hall', () => {
    const t = top(149465137);
    expect(Math.hypot(t.x - 8355, t.z - 31356)).toBeLessThan(3);
    expect(t.y).toBeGreaterThan(26);
  });
  it('the ice rink is one vault across its whole width', () => {
    const t = top(25055971);
    expect(Math.abs(t.x - 9323)).toBeLessThan(10);
    expect(t.y).toBeCloseTo(22.45, 1);
    expect(lamac.buildings.some((b) => b.id === 8000004721)).toBe(false);
  });
});
