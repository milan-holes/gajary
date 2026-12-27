import * as THREE from 'three';
import type { PlotFenceData } from '../types';
import type { TextureBundle } from '../textures';
import { MeshBucket, closestOnSegment } from './Footprint';
import { meshPanelTexture, type AddWall } from './Fences';
import { addHedge, leafTexture } from './Hedge';
import { Gates, type GateSpec } from './Gates';

export type FenceKind = 'concrete' | 'masonry' | 'corrugated' | 'wood' | 'hedge';
type Pt = [number, number];

/** Finds fence lines near a point; the village has thousands of them. */
export class SegmentGrid {
  private cells = new Map<string, [Pt, Pt][]>();

  constructor(lines: Pt[][]) {
    for (const l of lines) {
      for (let i = 0; i + 1 < l.length; i++) {
        const [a, b] = [l[i], l[i + 1]];
        for (let x = Math.floor(Math.min(a[0], b[0]) / 20); x <= Math.floor(Math.max(a[0], b[0]) / 20); x++) {
          for (let z = Math.floor(Math.min(a[1], b[1]) / 20); z <= Math.floor(Math.max(a[1], b[1]) / 20); z++) {
            const k = `${x},${z}`;
            const list = this.cells.get(k);
            if (list) list.push([a, b]);
            else this.cells.set(k, [[a, b]]);
          }
        }
      }
    }
  }

  /** Is there a line within `r` (up to a few metres) of the point? */
  near(x: number, z: number, r: number): boolean {
    for (let i = Math.floor((x - r) / 20); i <= Math.floor((x + r) / 20); i++) {
      for (let j = Math.floor((z - r) / 20); j <= Math.floor((z + r) / 20); j++) {
        if (this.cells.get(`${i},${j}`)?.some(([a, b]) => closestOnSegment(x, z, a, b).d < r)) return true;
      }
    }
    return false;
  }
}

/** Upright slats with gaps, cut out by alpha: the usual low street fence. */
function picketTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#ffffff';
  for (let i = 4; i < 128; i += 16) x.fillRect(i, 4, 10, 124);
  x.fillStyle = '#d5d5d5';
  x.fillRect(0, 26, 128, 9);
  x.fillRect(0, 100, 128, 9);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const tone = (h: number) => new THREE.Color(h);
const WHITE = tone(0xffffff);
const PLASTER = [0xe6dfd0, 0xd9d2c2, 0xeceae4, 0xcfc6b4, 0xdcc9b0].map(tone);
const COPING = [0xa9674c, 0x9b978f, 0x8a5a45].map(tone);
const GATES = [0x7a4a30, 0x4a4f55, 0x8d9296, 0x5b3a30, 0x3f5a44, 0xd8d5cc].map(tone);
const PICKETS = [0x6d4630, 0x8a5c3a, 0xe9e7e1, 0x555b60, 0x4a6b50].map(tone);
const POST = tone(0x2b5437);
const BELL = tone(0xf0eee6);

/**
 * Fences and walls on the plot boundaries of the cadastre. The lines and the driveways are real;
 * the kind of fence follows the street's usual look, since no survey records it.
 */
export function buildPlotFences(fences: PlotFenceData[], textures: TextureBundle, kindsOf: (street: string) => FenceKind[], addWall: AddWall): { group: THREE.Group; gates: Gates; bells: Pt[] } {
  const group = new THREE.Group();
  group.name = 'PlotFences';
  const gates: GateSpec[] = [], bells: Pt[] = [], pickets = picketTexture();
  const names = ['plain', 'concrete', 'wood', 'corrugated', 'mesh', 'picket', 'leaves'] as const;
  type Name = (typeof names)[number];
  const wire = meshPanelTexture();
  wire.wrapT = THREE.RepeatWrapping;
  const lambert = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o });
  const mats: Record<Name, THREE.Material> = {
    plain: lambert({}),
    concrete: lambert({ map: textures.fenceConcrete }),
    wood: lambert({ map: textures.fenceWood }),
    corrugated: lambert({ map: textures.fenceCorrugated }),
    mesh: lambert({ map: wire, transparent: true, depthWrite: false }),
    picket: lambert({ map: pickets, alphaTest: 0.5 }),
    leaves: lambert({ map: leafTexture() }),
  };
  // In 320 m squares, so that only the part in view is drawn
  const cells = new Map<string, Record<Name, MeshBucket>>();
  const cell = (x: number, z: number): Record<Name, MeshBucket> => {
    const k = `${Math.floor(x / 320)},${Math.floor(z / 320)}`;
    let c = cells.get(k);
    if (!c) cells.set(k, (c = Object.fromEntries(names.map((n) => [n, new MeshBucket()])) as Record<Name, MeshBucket>));
    return c;
  };

  /** Upright slab from a to b with its texture repeated `u` times. */
  const slab = (out: MeshBucket, a: Pt, b: Pt, y0: number, y1: number, thick: number, colour: THREE.Color, u: number) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const ox = (-(b[1] - a[1]) / l) * (thick / 2), oz = ((b[0] - a[0]) / l) * (thick / 2);
    const p = (q: Pt, s: number, y: number) => [q[0] + ox * s, y, q[1] + oz * s];
    if (thick < 0.02) {
      out.quad(p(a, 0, y0), p(b, 0, y0), p(b, 0, y1), p(a, 0, y1), u, 0, 1, colour);
      return;
    }
    out.quad(p(a, 1, y0), p(b, 1, y0), p(b, 1, y1), p(a, 1, y1), u, 0, 1, colour);
    out.quad(p(b, -1, y0), p(a, -1, y0), p(a, -1, y1), p(b, -1, y1), u, 0, 1, colour);
    out.quad(p(a, 1, y1), p(b, 1, y1), p(b, -1, y1), p(a, -1, y1), u, 0.96, 0.99, colour);
    out.quad(p(a, -1, y0), p(a, 1, y0), p(a, 1, y1), p(a, -1, y1), 0.05, 0, 1, colour);
    out.quad(p(b, 1, y0), p(b, -1, y0), p(b, -1, y1), p(b, 1, y1), 0.05, 0, 1, colour);
  };
  const post = (out: MeshBucket, p: Pt, top: number, w: number, colour: THREE.Color) => out.box(p[0], p[1], 1, 0, w, w, 0, top, colour);

  /** The part of a line between two distances along it, as straight pieces. */
  const between = (pts: Pt[], from: number, to: number): [Pt, Pt][] => {
    const parts: [Pt, Pt][] = [];
    let s = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [f, t] = [Math.max(from - s, 0), Math.min(to - s, l)];
      const at = (d: number): Pt => [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l];
      if (l > 0.02 && t - f > 0.05) parts.push([at(f), at(t)]);
      s += l;
    }
    return parts;
  };

  for (const f of fences) {
    const pts = f.pts;
    const length = pts.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
    // The same fence every time, different from its neighbours
    const n = Math.abs(Math.round(pts[0][0] * 73 + pts[0][1] * 179 + length * 31)) % 1000;
    const pick = <T,>(l: T[], salt = 1) => l[Math.floor(n / salt) % l.length];
    const draw = (kind: FenceKind | 'mesh' | 'picket', top: number, from: number, to: number) => {
      for (const [a, b] of between(pts, from, to)) {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const c = cell((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        if (kind === 'concrete') slab(c.concrete, a, b, 0, top, 0.1, WHITE, l / 4);
        else if (kind === 'wood') slab(c.wood, a, b, 0, top, 0.12, WHITE, l / 4.8);
        else if (kind === 'corrugated') slab(c.corrugated, a, b, 0, top, 0.06, pick(GATES, 7).clone().lerp(WHITE, 0.45), l / 6);
        else if (kind === 'hedge') addHedge(c.leaves, a, b, top, 0.6);
        else if (kind === 'masonry') {
          slab(c.plain, a, b, 0, top, 0.24, pick(PLASTER), 1);
          slab(c.plain, a, b, top, top + 0.07, 0.34, pick(COPING, 3), 1);
        } else if (kind === 'picket') {
          slab(c.plain, a, b, 0, 0.42, 0.22, pick(PLASTER, 3), 1);
          slab(c.picket, a, b, 0.42, top, 0, pick(PICKETS), l / 1.1);
          const bays = Math.max(1, Math.round(l / 2.6));
          for (let k = 0; k <= bays; k++) post(c.plain, [a[0] + ((b[0] - a[0]) * k) / bays, a[1] + ((b[1] - a[1]) * k) / bays], top + 0.05, 0.14, pick(PLASTER, 3));
        } else {
          slab(c.mesh, a, b, 0.05, top, 0, WHITE, l / 2.5);
          const bays = Math.max(1, Math.round(l / 2.8));
          for (let k = 0; k <= bays; k++) post(c.plain, [a[0] + ((b[0] - a[0]) * k) / bays, a[1] + ((b[1] - a[1]) * k) / bays], top + 0.05, 0.025, POST);
        }
        addWall(a[0], a[1], b[0], b[1], 0.2, top);
      }
    };

    if (!f.front) {
      const kind = n < 560 ? 'mesh' : n < 800 ? 'concrete' : n < 930 ? 'wood' : 'corrugated';
      draw(kind, kind === 'mesh' ? 1.5 : kind === 'concrete' ? 1.85 : 1.6, 0, length);
      continue;
    }
    const low = f.front === 'low';
    const usual = pick(kindsOf(f.s ?? ''), 11);
    const kind = low ? (usual === 'hedge' ? 'hedge' : n % 5 === 0 ? 'mesh' : 'picket') : usual === 'hedge' ? 'wood' : usual;
    const top = low ? 1.25 : 1.85;
    if (f.gate === undefined) {
      draw(kind, top, 0, length);
      continue;
    }
    const wide = Math.min(3.4, length - 0.3);
    let g0 = Math.max(0.1, Math.min(length - wide - 0.1, f.gate - wide / 2));
    let g1 = g0 + wide;
    // No splinters of fence beside the gate
    if (g0 < 0.7) g0 = 0.1;
    if (length - g1 < 0.7) g1 = length - 0.1;
    const colour = f.colour ? new THREE.Color(f.colour) : pick(low ? PICKETS : GATES, 5);
    // A door for people where there is room beside the gate
    const door = length - g1 > 2.4 ? 1 : g0 > 2.4 ? -1 : 0;
    const [d0, d1] = door > 0 ? [g1 + 0.25, g1 + 1.25] : door < 0 ? [g0 - 1.25, g0 - 0.25] : [0, 0];
    const cuts: [number, number][] = door > 0 ? [[0, g0], [g1, d0], [d1, length]] : door < 0 ? [[0, d0], [d1, g0], [g1, length]] : [[0, g0], [g1, length]];
    for (const [from, to] of cuts) if (to - from > 0.05) draw(kind, top, from, to);
    for (const [from, to, leaves] of [[g0, g1, 2], [d0, d1, 1]]) {
      if (to - from < 0.5) continue;
      const ends = [from, to].map((s) => between(pts, Math.min(s, length - 0.1), length)[0]?.[0]);
      for (const p of ends) if (p) post(cell(p[0], p[1]).plain, p, top + 0.1, low ? 0.1 : 0.17, pick(PLASTER));
      const [a, b] = ends;
      if (!a || !b) continue;
      gates.push({ a, b, leaves: leaves as 1 | 2, low, top, colour: low ? colour : colour.clone().lerp(WHITE, 0.25), wall: addWall(a[0], a[1], b[0], b[1], 0.15, top - 0.05) });
      // Doorbell on the post of the door for people, or of the only gate
      if (leaves === 1 || !door) {
        const w = low ? 0.115 : 0.185;
        cell(a[0], a[1]).plain.box(a[0], a[1], 1, 0, w, w, 1, 1.16, BELL);
        bells.push([a[0], a[1]]);
      }
    }
  }

  for (const c of cells.values()) {
    for (const k of names) {
      const mesh = c[k].build(mats[k]);
      if (!mesh) continue;
      if (k === 'mesh') mesh.castShadow = false;
      group.add(mesh);
    }
  }
  return { group, bells, gates: new Gates(gates, { picket: pickets, sheet: textures.fenceCorrugated }) };
}
