import * as THREE from 'three';
import { hash } from './Decorations';
import type { MeshBucket } from './Footprint';

type Pt = [number, number];

/** Leaves of a clipped hedge, in grey: the colour comes from the vertices. */
export function leafTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#5a5a5a';
  g.fillRect(0, 0, S, S);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * S, y = rnd() * S, r = 4 + rnd() * 5, turn = rnd() * 3.14;
    // Later leaves lie on top and catch more light
    const l = Math.round(96 + (i / 1500) * 90 + rnd() * 60);
    g.fillStyle = `rgb(${l},${l},${Math.round(l * 0.86)})`;
    // Drawn again over the edges, so that the picture repeats without a seam
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      if (x + dx < -9 || x + dx > S + 9 || y + dy < -9 || y + dy > S + 9) continue;
      g.beginPath();
      g.ellipse(x + dx, y + dy, r, r * 0.5, turn, 0, 7);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const GREENS = [0x7f9f56, 0x86a45c, 0x74964f, 0x8ea65a].map((h) => new THREE.Color(h));

/** Hedge from a to b: rounded at the top, uneven like a clipped shrub, always the same at the same place. */
export function addHedge(out: MeshBucket, a: Pt, b: Pt, top: number, thick: number): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 0.05) return;
  const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
  const n = Math.max(1, Math.round(len / 0.7));
  const w = thick / 2;
  const profile: Pt[] = [[-w * 0.9, 0], [-w * 1.05, top * 0.5], [-w * 0.86, top * 0.92], [0, top * 1.01], [w * 0.86, top * 0.92], [w * 1.05, top * 0.5], [w * 0.9, 0]];
  const seed = Math.round(a[0] * 13 + a[1] * 37);
  const green = GREENS[Math.abs(seed) % GREENS.length];
  const at = (i: number, k: number): number[] => {
    const [v, y] = profile[k];
    // The feet stay put; everything above bulges a little, less on low hedges
    const j = k === 0 || k === 6 ? 0 : Math.min(0.09, top * 0.06);
    const s = (len * i) / n + (i === 0 ? -0.12 : i === n ? 0.12 : 0);
    const o = v + (hash(seed + i, k) - 0.5) * 2 * j, h = y + (hash(seed + i, k + 20) - 0.5) * 1.4 * j;
    return [a[0] + dx * s - dz * o, h, a[1] + dz * s + dx * o];
  };
  const tile = 1.3;
  let run = 0;
  for (let k = 0; k + 1 < profile.length; k++) {
    const next = run + Math.hypot(profile[k + 1][0] - profile[k][0], profile[k + 1][1] - profile[k][1]) / tile;
    // Darker near the ground
    const shade = green.clone().multiplyScalar(k === 0 || k === 5 ? 0.78 : 1);
    for (let i = 0; i < n; i++) {
      out.quad(at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1), len / n / tile, run, next, shade, (len * i) / n / tile);
    }
    run = next;
  }
  for (const i of [0, n]) {
    for (let k = 0; k < 3; k++) out.quad(at(i, k), at(i, 6 - k), at(i, k === 2 ? 3 : 5 - k), at(i, k + 1), thick / tile, (k * top) / 3 / tile, ((k + 1) * top) / 3 / tile, green);
  }
}
