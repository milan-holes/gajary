import * as THREE from 'three';
import type { BuildingData } from '../types';
import type { WallStyle } from '../textures';
import { MeshBucket, addBuilding, plateOf, type HouseFront } from './Footprint';
import { buildPlotFenceMeshes, type FenceMaterials, type PlannedFence } from './PlotFences';
import { Kit } from './Kit';
import { detailHouses } from './HouseDetails';
import { decorateHouses, hangBells } from './Decorations';
import { dropAfterUpload } from './StaticScene';
import type { Land } from './Land';
import type { Bell } from '../gameplay/Doorbells';

/** Size of one streamed neighborhood square in metres. */
export const REGION_CELL = 240;
const HALF_DIAG = (REGION_CELL * Math.SQRT2) / 2;

export interface StreamedBuilding {
  b: BuildingData;
  shown: BuildingData;
  front: { x: number; z: number } | null;
  ownFront: boolean;
  open: boolean;
  modelled: readonly [number, number] | null;
  ownRoof: boolean;
}

export interface SharedBuildingMaterials {
  walls: Record<WallStyle, THREE.MeshLambertMaterial>;
  plain: THREE.MeshLambertMaterial;
  roof: THREE.MeshLambertMaterial;
  flatRoof: THREE.MeshLambertMaterial;
  dark: THREE.MeshLambertMaterial;
}

interface LoadedTier {
  group: THREE.Group;
  geos: THREE.BufferGeometry[];
  ownMats: THREE.Material[];
  ownTex?: THREE.CanvasTexture | null;
  ownCanvas?: HTMLCanvasElement | null;
}

interface RegionCell {
  key: string;
  cx: number;
  cz: number;
  buildings: StreamedBuilding[];
  fences: PlannedFence[];
  /** L0: regular buildings + compact per-cell address texture. */
  l0: LoadedTier | null;
  /** Street-facing house fronts produced by L0, reused by L2 while loaded. */
  fronts: HouseFront[] | null;
  /** L1: plot fences (streamed only within `detail * 2`). */
  l1: LoadedTier | null;
  /** L2: house details, flower boxes, bins, balconies, bells (streamed only within `detail`). */
  l2: LoadedTier | null;
  /** True once this cell's door bells and house benches have been reported to the world. */
  recorded: boolean;
}

/** Ground that is not level, and how far something near a house has to be raised so that it stays with the house. */
export interface Slope {
  land: Land;
  /** How high the floor of a house lies. */
  floor: (b: BuildingData) => number;
  seat: (x: number, z: number) => number;
}

export interface RegionStreamerHost {
  slope?: Slope | null;
  buildingMats: SharedBuildingMaterials;
  fenceMats: FenceMaterials;
  occupied: (x: number, z: number, self: BuildingData) => boolean;
  fenced: (x: number, z: number) => boolean;
  roomAt: (x: number, z: number) => number;
  isFree: (x: number, z: number, r: number) => boolean;
  isPaved: (x: number, z: number) => boolean;
  onFirstLoad: (bells: Bell[], benches: { x: number; z: number; yaw: number }[]) => void;
}

const PLINTH = new THREE.Color();

/** On a slope a house stays level: it stands on a plinth where the ground falls away, and its back is in the hill where it rises. */
function standLevel(b: BuildingData, { land, floor }: Slope, all: MeshBucket[], had: number[], plain: MeshBucket): void {
  const y = floor(b);
  all.forEach((bucket, i) => bucket.seat(had[i], (x, z) => y - land.at(x, z)));
  PLINTH.set(b.wall).multiplyScalar(0.72);
  const out = b.pts.reduce((n, [x, z], i) => { const [u, v] = b.pts[(i + 1) % b.pts.length]; return n + x * v - u * z; }, 0) > 0 ? [...b.pts].reverse() : b.pts;
  out.forEach((p, i) => {
    const q = out[(i + 1) % out.length], [h, k] = [y - land.at(p[0], p[1]), y - land.at(q[0], q[1])];
    if (Math.max(h, k) < 0.12) return;
    plain.quad([p[0], Math.min(h, 0) - 0.6, p[1]], [q[0], Math.min(k, 0) - 0.6, q[1]], [q[0], k, q[1]], [p[0], h, p[1]], Math.hypot(q[0] - p[0], q[1] - p[1]) / 3, 0, Math.max(h, k) / 3, PLINTH);
  });
}

/** Build a compact house-number texture containing only the plates present in a single cell. */
function buildCellAddressTexture(buildings: StreamedBuilding[]): {
  texture: THREE.CanvasTexture | null;
  canvas: HTMLCanvasElement | null;
  uv: Map<string, [number, number, number, number]>;
} {
  const uv = new Map<string, [number, number, number, number]>();
  const numbers = [...new Set(buildings.filter((item) => item.shown.num).map((item) => plateOf(item.shown)))].sort();
  if (!numbers.length) return { texture: null, canvas: null, uv };
  const columns = Math.min(16, Math.max(1, numbers.length));
  const cellW = 64;
  const cellH = 40;
  const canvas = document.createElement('canvas');
  canvas.width = columns * cellW;
  canvas.height = Math.max(1, Math.ceil(numbers.length / columns)) * cellH;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [i, plate] of numbers.entries()) {
    const [num, reg] = plate.split('/');
    const x = (i % columns) * cellW;
    const y = Math.floor(i / columns) * cellH;
    ctx.fillStyle = '#e9e9df';
    ctx.fillRect(x, y, cellW, cellH);
    ctx.fillStyle = '#254768';
    ctx.fillRect(x + 2, y + 2, cellW - 4, cellH - 4);
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${reg ? 25 : 28}px Arial, sans-serif`;
    ctx.fillText(num, x + cellW / 2, y + cellH / 2 + (reg ? -5 : 1), cellW - 8);
    ctx.font = 'bold 10px Arial, sans-serif';
    if (reg) ctx.fillText(reg, x + cellW / 2, y + cellH - 8, cellW - 8);
    uv.set(plate, [
      (x + 1) / canvas.width,
      1 - (y + cellH - 1) / canvas.height,
      (x + cellW - 1) / canvas.width,
      1 - (y + 1) / canvas.height,
    ]);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, canvas, uv };
}

/**
 * Streams regular buildings (L0), plot fences (L1), and house details/decorations (L2) in 240 m × 240 m squares
 * around the camera — each tier at its own visibility radius — and disposes distant tiers so RAM and VRAM stay flat.
 */
export class RegionStreamer {
  public readonly group = new THREE.Group();
  private readonly cells = new Map<string, RegionCell>();
  private readonly sharedMats = new Set<THREE.Material>();
  private renderer: THREE.WebGLRenderer | null = null;
  private last = { x: Infinity, z: Infinity, view: 0, detail: 0 };
  private hasPending = true;

  constructor(
    buildings: StreamedBuilding[],
    fences: PlannedFence[],
    private readonly host: RegionStreamerHost
  ) {
    this.group.name = 'RegionStreamer';
    this.group.matrixAutoUpdate = false;
    for (const m of [
      ...Object.values(host.buildingMats.walls),
      host.buildingMats.plain,
      host.buildingMats.roof,
      host.buildingMats.flatRoof,
      host.buildingMats.dark,
      ...Object.values(host.fenceMats.mats),
    ]) this.sharedMats.add(m);

    const getCell = (x: number, z: number): RegionCell => {
      const gx = Math.floor(x / REGION_CELL);
      const gz = Math.floor(z / REGION_CELL);
      const key = `${gx},${gz}`;
      let c = this.cells.get(key);
      if (!c) {
        c = { key, cx: (gx + 0.5) * REGION_CELL, cz: (gz + 0.5) * REGION_CELL, buildings: [], fences: [], l0: null, fronts: null, l1: null, l2: null, recorded: false };
        this.cells.set(key, c);
      }
      return c;
    };
    for (const item of buildings) getCell(item.b.cx, item.b.cz).buildings.push(item);
    for (const pf of fences) getCell(pf.cx, pf.cz).fences.push(pf);
  }

  /** Upload shared material textures to GPU once and release their backing canvases. */
  public hangUp(renderer: THREE.WebGLRenderer): void {
    this.renderer = renderer;
    const seen = new Set<THREE.Texture>();
    const uploadTex = (t: THREE.Texture | null | undefined) => {
      if (!t || seen.has(t)) return;
      seen.add(t);
      const canvas = t.image as unknown;
      if (canvas instanceof HTMLCanvasElement && canvas.width > 1) {
        renderer.initTexture(t);
        canvas.width = canvas.height = 1;
      }
    };
    for (const m of this.sharedMats) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) uploadTex(v);
    }
    for (const cell of this.cells.values()) {
      uploadTex(cell.l0?.ownTex);
      if (cell.l2) {
        for (const child of cell.l2.group.children) {
          const mat = (child as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined;
          uploadTex(mat?.map);
        }
      }
    }
  }

  private disposeTier(tier: LoadedTier | null): null {
    if (!tier) return null;
    this.group.remove(tier.group);
    for (const g of tier.geos) g.dispose();
    for (const m of tier.ownMats) m.dispose();
    if (tier.ownCanvas) tier.ownCanvas.width = tier.ownCanvas.height = 1;
    tier.ownTex?.dispose();
    return null;
  }

  private loadL0(cell: RegionCell): void {
    if (cell.l0) return;
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    const geos: THREE.BufferGeometry[] = [];
    const ownMats: THREE.Material[] = [];
    const fronts: HouseFront[] = [];
    const { texture: addrTex, canvas: addrCanvas, uv: addressUV } = buildCellAddressTexture(cell.buildings);

    if (cell.buildings.length) {
      const buckets = {
        walls: {
          doubleWhite: new MeshBucket(), doubleBrown: new MeshBucket(), wideWhite: new MeshBucket(), wideBrown: new MeshBucket(),
          raisedWhite: new MeshBucket(), raisedBrown: new MeshBucket(), civic: new MeshBucket(),
        },
        plain: new MeshBucket(),
        roof: new MeshBucket(),
        flatRoof: new MeshBucket(),
        dark: new MeshBucket(),
        addresses: new MeshBucket(),
        addressUV,
        fronts,
      };
      const all = [...Object.values(buckets.walls), buckets.plain, buckets.roof, buckets.flatRoof, buckets.dark, buckets.addresses], { slope } = this.host;
      for (const item of cell.buildings) {
        const had = all.map((b) => b.count);
        addBuilding(
          item.shown,
          item.front,
          buckets,
          (x, z) => this.host.occupied(x, z, item.b),
          item.ownFront,
          item.open,
          item.modelled,
          this.host.fenced,
          item.ownRoof,
          this.host.roomAt
        );
        if (slope) standLevel(item.shown, slope, all, had, buckets.plain);
      }
      const bm = this.host.buildingMats;
      let addrMat: THREE.MeshLambertMaterial | null = null;
      if (addrTex) {
        addrMat = new THREE.MeshLambertMaterial({ map: addrTex, vertexColors: true, side: THREE.DoubleSide });
        ownMats.push(addrMat);
      }
      const meshes = [
        ...(Object.keys(buckets.walls) as WallStyle[]).map((k) => buckets.walls[k].build(bm.walls[k])),
        buckets.plain.build(bm.plain),
        buckets.roof.build(bm.roof),
        buckets.flatRoof.build(bm.flatRoof),
        buckets.dark.build(bm.dark),
        addrMat ? buckets.addresses.build(addrMat) : null,
      ];
      for (const mesh of meshes) {
        if (!mesh) continue;
        dropAfterUpload(mesh.geometry);
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        geos.push(mesh.geometry);
        group.add(mesh);
      }
      if (addrTex && addrCanvas && this.renderer) {
        this.renderer.initTexture(addrTex);
        addrCanvas.width = addrCanvas.height = 1;
      }
    }

    group.updateMatrixWorld(true);
    this.group.add(group);
    cell.fronts = fronts;
    cell.l0 = { group, geos, ownMats, ownTex: addrTex, ownCanvas: addrCanvas };
  }

  private loadL1(cell: RegionCell): void {
    if (cell.l1) return;
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    const geos: THREE.BufferGeometry[] = [];
    if (cell.fences.length) {
      for (const mesh of buildPlotFenceMeshes(cell.fences, this.host.fenceMats, 0)) {
        dropAfterUpload(mesh.geometry);
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        geos.push(mesh.geometry);
        group.add(mesh);
      }
    }
    group.updateMatrixWorld(true);
    this.group.add(group);
    cell.l1 = { group, geos, ownMats: [] };
  }

  private loadL2(cell: RegionCell): void {
    if (cell.l2) return;
    if (!cell.l0) this.loadL0(cell);
    const fronts = cell.fronts ?? [];
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    const geos: THREE.BufferGeometry[] = [];
    const ownMats: THREE.Material[] = [];

    if (fronts.length) {
      const small = new Kit();
      const benches = decorateHouses(fronts, small, this.host.isFree);
      const bells = hangBells(fronts, small);
      detailHouses(fronts, cell.buildings.map((item) => item.b), small, this.host.isPaved);
      if (!cell.recorded) {
        cell.recorded = true;
        this.host.onFirstLoad(bells, benches);
      }
      const built = small.build(2, true), seat = this.host.slope?.seat;
      for (const child of [...built.children]) {
        if (!(child instanceof THREE.Mesh)) continue;
        const geo = child.geometry as THREE.BufferGeometry;
        if (seat) {
          const p = geo.attributes.position;
          for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.3) p.setY(i, p.getY(i) + seat(p.getX(i), p.getZ(i)));
        }
        dropAfterUpload(geo);
        child.matrixAutoUpdate = false;
        child.updateMatrix();
        geos.push(geo);
        // Only dispose Kit's per-call solid Lambert material; never dispose Kit's module-shared plant/glass materials
        const mat = child.material as THREE.MeshLambertMaterial;
        if (!mat.map && !mat.transparent) ownMats.push(mat);
        group.add(child);
      }
    } else if (!cell.recorded) {
      cell.recorded = true;
    }

    group.updateMatrixWorld(true);
    this.group.add(group);
    cell.l2 = { group, geos, ownMats };
  }

  /**
   * Stream each tier (L0 buildings, L1 plot fences, L2 house details/decorations) at its own distance
   * and evict distant tiers to keep CPU RAM and GPU VRAM flat.
   */
  public update(x: number, z: number, view: number, detail: number, immediate = false): void {
    const l0Load = Math.max(view + 60, 320), l0Evict = l0Load + 180;
    const l1Reach = Math.min(view, detail * 2), l1Load = l1Reach + 50, l1Evict = l1Load + 140;
    const l2Reach = detail, l2Load = l2Reach + 50, l2Evict = l2Load + 120;

    const moved = Math.hypot(x - this.last.x, z - this.last.z) >= 6 || this.last.view !== view || this.last.detail !== detail;
    if (!immediate && !moved && !this.hasPending) return;
    this.last = { x, z, view, detail };

    const jobs: { cell: RegionCell; tier: 0 | 1 | 2; d: number }[] = [];
    for (const cell of this.cells.values()) {
      const d = Math.hypot(cell.cx - x, cell.cz - z) - HALF_DIAG;

      // L2 (nearest — details & decorations)
      if (cell.l2) {
        if (d > l2Evict) cell.l2 = this.disposeTier(cell.l2);
        else cell.l2.group.visible = d < l2Reach;
      } else if (d <= l2Load && cell.buildings.length) {
        jobs.push({ cell, tier: 2, d });
      }

      // L1 (mid — plot fences)
      if (cell.l1) {
        if (d > l1Evict) cell.l1 = this.disposeTier(cell.l1);
        else cell.l1.group.visible = d < l1Reach;
      } else if (d <= l1Load && cell.fences.length) {
        jobs.push({ cell, tier: 1, d });
      }

      // L0 (far — buildings & roofs)
      if (cell.l0) {
        if (d > l0Evict) {
          cell.l0 = this.disposeTier(cell.l0);
          cell.fronts = null;
        } else {
          cell.l0.group.visible = d < view;
        }
      } else if (d <= l0Load && cell.buildings.length) {
        jobs.push({ cell, tier: 0, d });
      }
    }

    if (!jobs.length) {
      this.hasPending = false;
      return;
    }

    jobs.sort((a, b) => a.d - b.d || a.tier - b.tier);
    const run = (job: (typeof jobs)[number]) => {
      if (job.tier === 0) {
        this.loadL0(job.cell);
        if (job.cell.l0) job.cell.l0.group.visible = job.d < view;
      } else if (job.tier === 1) {
        this.loadL1(job.cell);
        if (job.cell.l1) job.cell.l1.group.visible = job.d < l1Reach;
      } else {
        this.loadL2(job.cell);
        if (job.cell.l2) job.cell.l2.group.visible = job.d < l2Reach;
      }
    };

    if (immediate) {
      for (const job of jobs) run(job);
      this.hasPending = false;
      return;
    }

    const start = performance.now();
    let built = 0;
    for (const job of jobs) {
      run(job);
      built++;
      if (built >= 3 || performance.now() - start >= 7) break;
    }
    this.hasPending = built < jobs.length;
  }

  /** Whether the houses of this square are to be seen in full. */
  public shows = (key: string): boolean => this.cells.get(key)?.l0?.group.visible ?? false;

  public stats(): { totalCells: number; loadedCells: number; l1Cells: number; l2Cells: number; activeGeometries: number } {
    let loadedCells = 0, l1Cells = 0, l2Cells = 0, activeGeometries = 0;
    for (const c of this.cells.values()) {
      if (c.l0) { loadedCells++; activeGeometries += c.l0.geos.length; }
      if (c.l1) { l1Cells++; activeGeometries += c.l1.geos.length; }
      if (c.l2) { l2Cells++; activeGeometries += c.l2.geos.length; }
    }
    return { totalCells: this.cells.size, loadedCells, l1Cells, l2Cells, activeGeometries };
  }
}
