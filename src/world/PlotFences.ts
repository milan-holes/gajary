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
const PLASTER = [0xeeeae2, 0xe4ddd0, 0xd8d2c4, 0xcfc6b4, 0xe8e2d5].map(tone);
const COPING = [0xa9674c, 0x9b978f, 0x8a5a45].map(tone);
// Real July 2026 Gajary gate & yard-door colours: anthracite, slate grey, warm brown, rust-brown, dark forest green, muted cream
const GATES = [0x464c52, 0x6e4533, 0x5e646a, 0x864434, 0x2f533c, 0xd8d5cc].map(tone);
const PICKETS = [0x6d4630, 0x8a5c3a, 0x3a3e42, 0xe9e7e1, 0x4a6b50].map(tone);
const RAIL_IRON = tone(0x32363a);
const POST = tone(0x2b5437);
const BELL = tone(0xf0eee6);

/** The ribs of the sheet picture are darker than the sheet: a colour seen in a photo is lifted by as much. */
const lit = (c: THREE.Color) => c.multiplyScalar(1.7);
const FENCE_MAT_NAMES = ['plain', 'concrete', 'wood', 'corrugated', 'mesh', 'picket', 'leaves'] as const;
type FenceMatName = (typeof FENCE_MAT_NAMES)[number];
type ResolvedFenceKind = FenceKind | 'mesh' | 'picket' | 'railing';

export interface FenceMaterials {
  mats: Record<FenceMatName, THREE.Material>;
  pickets: THREE.CanvasTexture;
}

export interface PlannedFence {
  f: PlotFenceData;
  cx: number;
  cz: number;
  n: number;
  kind: ResolvedFenceKind;
  top: number;
  cuts: [number, number][];
  wallTint: THREE.Color | null;
  postCol: THREE.Color;
  low: boolean;
  gatePosts: Pt[];
  bellPosts: Pt[];
}

/** Shared materials for all plot fences (reused across streamed cells so no extra shaders compile). */
export function createFenceMaterials(textures: TextureBundle): FenceMaterials {
  const pickets = picketTexture();
  const wire = meshPanelTexture();
  wire.wrapT = THREE.RepeatWrapping;
  const lambert = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o });
  return {
    pickets,
    mats: {
      plain: lambert({}),
      concrete: lambert({ map: textures.fenceConcrete }),
      wood: lambert({ map: textures.fenceWood }),
      corrugated: lambert({ map: textures.fenceCorrugated }),
      mesh: lambert({ map: wire, transparent: true, depthWrite: false }),
      picket: lambert({ map: pickets, alphaTest: 0.5 }),
      leaves: lambert({ map: leafTexture() }),
    },
  };
}

/** The part of a line between two distances along it, as straight pieces. */
function between(pts: Pt[], from: number, to: number): [Pt, Pt][] {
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
}

/**
 * Plan all plot fences across the town: registers every solid wall collider, gate and gate bell up front,
 * while leaving the heavy 3D fence geometry to be built either all at once or cell-by-cell as the player moves.
 */
export function planPlotFences(
  fences: PlotFenceData[],
  textures: TextureBundle,
  kindsOf: (street: string) => FenceKind[],
  addWall: AddWall
): { planned: PlannedFence[]; gates: Gates; bells: Pt[]; mats: FenceMaterials } {
  const mats = createFenceMaterials(textures);
  const gates: GateSpec[] = [], bells: Pt[] = [], planned: PlannedFence[] = [];

  for (const f of fences) {
    const pts = f.pts;
    if (pts.length < 2) continue;
    const length = pts.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
    // The same fence every time, different from its neighbours
    const n = Math.abs(Math.round(pts[0][0] * 73 + pts[0][1] * 179 + length * 31)) % 1000;
    const pick = <T,>(l: T[], salt = 1) => l[Math.floor(n / salt) % l.length];
    const wallTint = f.wallColor ? new THREE.Color(f.wallColor) : null;
    const mid = pts[Math.floor(pts.length / 2)];
    const cx = (pts[0][0] + pts[pts.length - 1][0] + mid[0]) / 3;
    const cz = (pts[0][1] + pts[pts.length - 1][1] + mid[1]) / 3;

    const addColliders = (cuts: [number, number][], top: number) => {
      for (const [from, to] of cuts) {
        for (const [a, b] of between(pts, from, to)) addWall(a[0], a[1], b[0], b[1], 0.2, top);
      }
    };

    if (!f.front && !f.kind) {
      const kind: ResolvedFenceKind = n < 560 ? 'mesh' : n < 800 ? 'concrete' : n < 930 ? 'wood' : 'corrugated';
      const top = f.h ?? (kind === 'mesh' ? 1.5 : kind === 'concrete' ? 1.85 : 1.6);
      const cuts: [number, number][] = [[0, length]];
      addColliders(cuts, top);
      planned.push({ f, cx, cz, n, kind, top, cuts, wallTint, postCol: wallTint ?? pick(PLASTER), low: false, gatePosts: [], bellPosts: [] });
      continue;
    }

    const low = f.front === 'low' || f.kind === 'railing';
    const usual = pick(kindsOf(f.s ?? ''), 11);
    const kind: ResolvedFenceKind = f.kind ?? (low ? (usual === 'hedge' ? 'hedge' : n % 5 === 0 ? 'mesh' : 'picket') : usual === 'hedge' ? 'wood' : usual);
    const top = f.h ?? (low ? 1.3 : 1.85);
    const postCol = wallTint ?? pick(PLASTER);
    if (f.gate === undefined && typeof f.door !== 'number') {
      const cuts: [number, number][] = [[0, length]];
      addColliders(cuts, top);
      planned.push({ f, cx, cz, n, kind, top, cuts, wallTint, postCol, low, gatePosts: [], bellPosts: [] });
      continue;
    }

    let g0 = 0, g1 = 0;
    if (f.gate !== undefined) {
      const wide = Math.min(f.gateW ?? 3.4, length - 0.3);
      g0 = Math.max(0.1, Math.min(length - wide - 0.1, f.gate - wide / 2));
      g1 = g0 + wide;
      // No splinters of fence beside the gate
      if (g0 < 0.7) g0 = 0.1;
      if (length - g1 < 0.7) g1 = length - 0.1;
    }
    const colour = f.colour ? new THREE.Color(f.colour) : pick(low ? PICKETS : GATES, 5);
    const doorCol = f.doorColor ? new THREE.Color(f.doorColor) : colour;
    // Pedestrian door ("bránka"): observed position, explicitly suppressed (false), or default beside a wide gate
    let d0 = 0, d1 = 0, hasDoor = false;
    if (typeof f.door === 'number') {
      d0 = Math.max(0.1, Math.min(length - 1.1, f.door - 0.5));
      d1 = Math.min(length - 0.1, d0 + 1.0);
      hasDoor = d1 - d0 >= 0.5;
    } else if (f.door !== false && f.gate !== undefined) {
      const door = length - g1 > 2.4 ? 1 : g0 > 2.4 ? -1 : 0;
      if (door > 0) { d0 = g1 + 0.25; d1 = g1 + 1.25; hasDoor = true; }
      else if (door < 0) { d0 = g0 - 1.25; d1 = g0 - 0.25; hasDoor = true; }
    }
    const holes: [number, number][] = [];
    if (g1 - g0 >= 0.5) holes.push([g0, g1]);
    if (hasDoor) holes.push([d0, d1]);
    holes.sort((a, b) => a[0] - b[0]);
    const cuts: [number, number][] = [];
    let cur = 0;
    for (const [h0, h1] of holes) {
      if (h0 - cur > 0.05) cuts.push([cur, h0]);
      cur = Math.max(cur, h1);
    }
    if (length - cur > 0.05) cuts.push([cur, length]);
    addColliders(cuts, top);

    const gatePosts: Pt[] = [];
    const bellPosts: Pt[] = [];
    const entries: [number, number, 1 | 2, THREE.Color][] = [];
    if (g1 - g0 >= 0.5) entries.push([g0, g1, 2, colour]);
    if (hasDoor) entries.push([d0, d1, 1, doorCol]);
    for (const [from, to, leaves, col] of entries) {
      const ends = [from, to].map((s) => between(pts, Math.min(s, length - 0.1), length)[0]?.[0]);
      for (const p of ends) if (p) gatePosts.push(p);
      const [a, b] = ends;
      if (!a || !b) continue;
      gates.push({ a, b, leaves, low, top, colour: low ? col : col.clone().lerp(WHITE, 0.15), wall: addWall(a[0], a[1], b[0], b[1], 0.15, top - 0.05) });
      // Doorbell on the post of the door for people, or of the only gate
      if (leaves === 1 || !hasDoor) {
        bellPosts.push(a);
        bells.push([a[0], a[1]]);
      }
    }
    planned.push({ f, cx, cz, n, kind, top, cuts, wallTint, postCol, low, gatePosts, bellPosts });
  }

  return { planned, bells, mats, gates: new Gates(gates, { picket: mats.pickets, sheet: textures.fenceCorrugated }) };
}

/** Build 3D fence meshes for a set of planned fences. `cellSize = 0` merges the whole list into one bucket set (for a single streamed cell). */
export function buildPlotFenceMeshes(planned: PlannedFence[], fenceMats: FenceMaterials, cellSize = 0): THREE.Mesh[] {
  const cells = new Map<string, Record<FenceMatName, MeshBucket>>();
  const makeCell = () => Object.fromEntries(FENCE_MAT_NAMES.map((n) => [n, new MeshBucket()])) as Record<FenceMatName, MeshBucket>;
  const single = cellSize > 0 ? null : makeCell();
  const cell = (x: number, z: number): Record<FenceMatName, MeshBucket> => {
    if (single) return single;
    const k = `${Math.floor(x / cellSize)},${Math.floor(z / cellSize)}`;
    let c = cells.get(k);
    if (!c) cells.set(k, (c = makeCell()));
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

  for (const pf of planned) {
    const { f, n, kind, top, cuts, wallTint, postCol, low, gatePosts, bellPosts } = pf;
    const pts = f.pts;
    const pick = <T,>(l: T[], salt = 1) => l[Math.floor(n / salt) % l.length];
    for (const [from, to] of cuts) {
      for (const [a, b] of between(pts, from, to)) {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const c = cell((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        if (kind === 'concrete') slab(c.concrete, a, b, 0, top, 0.1, wallTint ?? WHITE, l / 4);
        else if (kind === 'wood' && f.colour) {
          // Boards of a colour somebody saw, on a low wall and between posts of their own colour; the brown timber of the picture would swallow it
          const posts = wallTint ?? pick(PLASTER, 3), bays = Math.max(1, Math.round(l / 2.6));
          slab(c.plain, a, b, 0, 0.3, 0.2, posts, 1);
          slab(c.corrugated, a, b, 0.3, top, 0.06, lit(new THREE.Color(f.colour)), l / 2.6);
          for (let k = 0; k <= bays; k++) post(c.plain, [a[0] + ((b[0] - a[0]) * k) / bays, a[1] + ((b[1] - a[1]) * k) / bays], top + 0.06, 0.16, posts);
        } else if (kind === 'wood') slab(c.wood, a, b, 0, top, 0.12, wallTint ?? WHITE, l / 4.8);
        else if (kind === 'corrugated') slab(c.corrugated, a, b, 0, top, 0.06, (wallTint && lit(wallTint.clone())) ?? pick(GATES, 7).clone().lerp(WHITE, 0.45), l / 6);
        else if (kind === 'hedge') addHedge(c.leaves, a, b, top, 0.6);
        else if (kind === 'masonry') {
          slab(c.plain, a, b, 0, top, 0.24, wallTint ?? pick(PLASTER), 1);
          slab(c.plain, a, b, top, top + 0.07, 0.34, pick(COPING, 3), 1);
        } else if (kind === 'railing') {
          const baseCol = wallTint ?? pick(PLASTER, 3);
          const barCol = f.colour ? new THREE.Color(f.colour) : RAIL_IRON;
          const baseH = Math.min(0.55, top * 0.42);
          slab(c.plain, a, b, 0, baseH, 0.24, baseCol, 1);
          slab(c.picket, a, b, baseH, top, 0, barCol, l / 0.9);
          const bays = Math.max(1, Math.round(l / 2.6));
          for (let k = 0; k <= bays; k++) post(c.plain, [a[0] + ((b[0] - a[0]) * k) / bays, a[1] + ((b[1] - a[1]) * k) / bays], top + 0.06, 0.22, baseCol);
        } else if (kind === 'picket') {
          const foot = (f.colour && wallTint) || pick(PLASTER, 3);
          slab(c.plain, a, b, 0, 0.42, 0.22, foot, 1);
          slab(c.picket, a, b, 0.42, top, 0, f.colour ? new THREE.Color(f.colour) : wallTint ?? pick(PICKETS), l / 1.1);
          const bays = Math.max(1, Math.round(l / 2.6));
          for (let k = 0; k <= bays; k++) post(c.plain, [a[0] + ((b[0] - a[0]) * k) / bays, a[1] + ((b[1] - a[1]) * k) / bays], top + 0.05, 0.14, foot);
        } else {
          slab(c.mesh, a, b, 0.05, top, 0, WHITE, l / 2.5);
          const bays = Math.max(1, Math.round(l / 2.8));
          for (let k = 0; k <= bays; k++) post(c.plain, [a[0] + ((b[0] - a[0]) * k) / bays, a[1] + ((b[1] - a[1]) * k) / bays], top + 0.05, 0.025, wallTint ?? POST);
        }
      }
    }
    for (const p of gatePosts) post(cell(p[0], p[1]).plain, p, top + 0.1, low ? 0.14 : 0.18, postCol);
    for (const a of bellPosts) {
      const w = low ? 0.115 : 0.185;
      cell(a[0], a[1]).plain.box(a[0], a[1], 1, 0, w, w, 1, 1.16, BELL);
    }
  }

  const meshes: THREE.Mesh[] = [];
  const all = single ? [single] : [...cells.values()];
  for (const c of all) {
    for (const k of FENCE_MAT_NAMES) {
      const mesh = c[k].build(fenceMats.mats[k]);
      if (!mesh) continue;
      if (k === 'mesh') mesh.castShadow = false;
      meshes.push(mesh);
    }
  }
  return meshes;
}

/**
 * Fences and walls on the plot boundaries of the cadastre. The lines and the driveways are real;
 * the kind of fence follows the street's usual look, since no survey records it.
 */
export function buildPlotFences(fences: PlotFenceData[], textures: TextureBundle, kindsOf: (street: string) => FenceKind[], addWall: AddWall): { group: THREE.Group; gates: Gates; bells: Pt[] } {
  const group = new THREE.Group();
  group.name = 'PlotFences';
  const { planned, gates, bells, mats } = planPlotFences(fences, textures, kindsOf, addWall);
  const meshes = buildPlotFenceMeshes(planned, mats, 320);
  if (meshes.length) group.add(...meshes);
  return { group, bells, gates };
}
