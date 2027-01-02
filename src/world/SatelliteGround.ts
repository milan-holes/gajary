import * as THREE from 'three';
import type { MapBounds, MapMeta } from '../types';
import { groundTiles } from './GroundTiles';
import { weathered } from './Weather';
import { settings } from '../settings';
import type { Land } from './Land';

function lonToTileX(lon: number, z: number): number {
  return Math.floor(((lon + 180) / 360) * Math.pow(2, z));
}

function latToTileY(lat: number, z: number): number {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * Math.pow(2, z)
  );
}

function tileXToLon(tx: number, z: number): number {
  return (tx / Math.pow(2, z)) * 360 - 180;
}

function tileYToLat(ty: number, z: number): number {
  const n = Math.PI - (2 * Math.PI * ty) / Math.pow(2, z);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

/** Minimum/maximum radius (in metres) around the camera where fine aerial blocks are streamed in. */
const MIN_FETCH = 260;
const MAX_FETCH = 460;
/** Extra margin beyond load radius before an active fine block is evicted and disposed. */
const EVICT_MARGIN = 180;

/** Blocks whose picture has to go to the graphics card. One at a time: each is four megabytes, and dozens at once stop the game. */
const uploads: (() => void)[] = [];
let sending = 0;
function send(upload: () => void): void {
  uploads.push(upload);
  if (sending) return;
  sending = window.setInterval(() => {
    uploads.shift()?.();
    if (uploads.length) return;
    clearInterval(sending);
    sending = 0;
  }, 70);
}

interface ActiveBlock {
  mesh: THREE.Group;
  mat: THREE.Material;
  shapes: THREE.BufferGeometry[];
  tex: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
  imgs: HTMLImageElement[];
  timer: number;
  disposed: boolean;
}

interface BlockSlot {
  bx: number;
  by: number;
  block: number;
  zoom: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  height: number;
  active: ActiveBlock | null;
}

export class SatelliteGround {
  /** Who sends the photograph to the graphics card; without one (tests) it stays where it is. */
  public static renderer: THREE.WebGLRenderer | null = null;
  public readonly group = new THREE.Group();
  private tilesLoaded = 0;
  /** Some tiles could not be fetched. */
  private missing = false;
  /** Coarse base blocks that stay loaded for distant ground cover. */
  private baseBlocks: ActiveBlock[] = [];
  /** Fine blocks streamed around the camera and evicted when far away. */
  private slots: BlockSlot[] = [];
  private last = { x: Infinity, z: Infinity, loadR: 0 };

  constructor(private readonly meta: MapMeta, private readonly land: Land | null = null) {
    this.group.name = 'SatelliteGround';
    this.loadAll();
    // Played without the internet: fetch the photograph as soon as there is a connection
    window.addEventListener('online', () => this.missing && this.reload());
  }

  private disposeBlock(active: ActiveBlock): void {
    active.disposed = true;
    clearTimeout(active.timer);
    for (const img of active.imgs) {
      img.onload = img.onerror = null;
      img.src = '';
    }
    active.imgs.length = 0;
    active.canvas.width = active.canvas.height = 1;
    active.tex.dispose();
    active.mat.dispose();
    for (const g of active.shapes) g.dispose();
    this.group.remove(active.mesh);
  }

  /** Fetch the photograph again in the resolution the settings now ask for. */
  public reload(): void {
    const prevX = this.last.x, prevZ = this.last.z;
    for (const active of this.baseBlocks) this.disposeBlock(active);
    this.baseBlocks = [];
    for (const slot of this.slots) {
      if (slot.active) {
        this.disposeBlock(slot.active);
        slot.active = null;
      }
    }
    this.slots = [];
    this.loadAll();
    if (Number.isFinite(prevX) && Number.isFinite(prevZ)) this.near(prevX, prevZ);
  }

  private loadAll(): void {
    this.missing = false;
    this.last = { x: Infinity, z: Infinity, loadR: 0 };
    const { bounds, beyond = [] } = this.meta;
    // Always keep a tiny coarse base layer (4–6 blocks) for the horizon, and stream + evict all fine blocks by radius
    const huge = (bounds.maxX - bounds.minX) * (bounds.maxZ - bounds.minZ) > 6e6;
    this.loadTiles(this.meta, bounds, huge ? 15 : 16, null, 120, 0.02);
    this.loadTiles(this.meta, bounds, settings.fineGround ? 18 : 17, 0.04);
    for (const part of beyond) {
      this.loadTiles(this.meta, part, 17, 0.01);
      if (part.fine && settings.fineGround) this.loadTiles(this.meta, part.fine, 18, 0.03, 0);
    }
  }

  /** Stream fine blocks near the camera and evict + dispose distant ones to keep memory flat. */
  public near(x: number, z: number): void {
    if (!this.group.visible || !this.slots.length) return;
    const loadR = Math.min(Math.max(settings.view + 80, MIN_FETCH), MAX_FETCH);
    if (Math.hypot(x - this.last.x, z - this.last.z) < 30 && this.last.loadR === loadR) return;
    this.last = { x, z, loadR };
    const evictR = loadR + EVICT_MARGIN;
    for (const slot of this.slots) {
      const dx = Math.max(slot.x0 - x, 0, x - slot.x1);
      const dz = Math.max(slot.z0 - z, 0, z - slot.z1);
      const dist = Math.hypot(dx, dz);
      if (!slot.active && dist <= loadR) {
        slot.active = this.loadBlock(slot.bx, slot.by, slot.block, slot.zoom, slot, slot.height);
      } else if (slot.active && dist > evictR) {
        this.disposeBlock(slot.active);
        slot.active = null;
      }
    }
  }

  /** `later`: height of ground whose photograph waits until somebody comes near; `null` loads immediately into the coarse base layer. */
  private loadTiles(meta: MapMeta, area: MapBounds, zoom: number, later: number | null, margin = 120, height = later ?? 0.04): void {
    const block = 4; // tiles per side stitched into one 1024 px texture
    const { minX, maxX, minZ, maxZ } = area;

    const toLat = (z: number) => meta.lat0 - z / meta.metersPerDeg;
    const toLon = (x: number) => meta.lon0 + x / (meta.metersPerDeg * meta.cosLat);
    const toWorldX = (lon: number) => (lon - meta.lon0) * meta.metersPerDeg * meta.cosLat;
    const toWorldZ = (lat: number) => -(lat - meta.lat0) * meta.metersPerDeg;

    const latNorth = toLat(minZ - margin);
    const latSouth = toLat(maxZ + margin);
    const lonWest = toLon(minX - margin);
    const lonEast = toLon(maxX + margin);

    const txMin = lonToTileX(lonWest, zoom);
    const txMax = lonToTileX(lonEast, zoom);
    const tyMin = latToTileY(latNorth, zoom);
    const tyMax = latToTileY(latSouth, zoom);

    for (let bx = txMin; bx <= txMax; bx += block) {
      for (let by = tyMin; by <= tyMax; by += block) {
        const x0 = toWorldX(tileXToLon(bx, zoom));
        const x1 = toWorldX(tileXToLon(bx + block, zoom));
        const z0 = toWorldZ(tileYToLat(by, zoom));
        const z1 = toWorldZ(tileYToLat(by + block, zoom));
        if (later !== null) {
          this.slots.push({ bx, by, block, zoom, x0, x1, z0, z1, height, active: null });
        } else {
          this.baseBlocks.push(this.loadBlock(bx, by, block, zoom, { x0, x1, z0, z1 }, height));
        }
      }
    }
  }

  private loadBlock(bx: number, by: number, block: number, zoom: number, { x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }, height: number): ActiveBlock {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256 * block;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#7f8a5c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const tex = new THREE.CanvasTexture(canvas);
    // Two bytes per pixel instead of four: the photograph is by far the largest thing in memory. Such pictures are not decoded by the card,
    // so the shader below does it. three.js 0.170 has no constant for this kind, but passes on the name.
    tex.format = THREE.RGBFormat;
    tex.type = 'UNSIGNED_SHORT_5_6_5' as unknown as THREE.TextureDataType;
    tex.internalFormat = 'RGB565';
    tex.anisotropy = settings.fineGround ? 8 : 4;
    let left = block * block;
    let failed = 0;

    const mat = new THREE.MeshLambertMaterial({ map: tex });
    // Seen from eye height the raw orthophoto is far too dark and contrasty: lift the shadows.
    mat.onBeforeCompile = (shader) => {
      weathered(shader, mat);
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        'vec4 photo = texture2D(map, vMapUv);\n diffuseColor.rgb *= sRGBTransferEOTF(photo).rgb;\n diffuseColor.rgb = pow(diffuseColor.rgb, vec3(0.72)) * 0.86 + vec3(0.035, 0.036, 0.02);'
      );
    };
    mat.customProgramCacheKey = () => 'sat-rgb565';
    if (this.land) mat.defines = { ...mat.defines, BARE_GROUND: '' };
    const shapes = this.land ? groundTiles(this.land.sheet(x0, x1, z0, z1), 'y', this.land.top) : [new THREE.PlaneGeometry(x1 - x0, z1 - z0)], mesh = new THREE.Group();
    for (const g of shapes) {
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      mesh.add(m);
    }
    if (this.land) mesh.position.y = height;
    else {
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((x0 + x1) / 2, height, (z0 + z1) / 2);
    }
    this.group.add(mesh);

    const active: ActiveBlock = { mesh, mat, shapes, tex, canvas, imgs: [], timer: 0, disposed: false };

    // Show tiles as they come in, batching uploads; a tile that fails just stays meadow-coloured,
    // and a block without any gives way to the drawn ground beneath.
    const refresh = () => {
      if (active.disposed) return;
      if (active.timer && left > 0) return;
      window.clearTimeout(active.timer);
      // A slow connection shows what is there after a while; otherwise the block goes up once, when it is complete
      active.timer = window.setTimeout(() => {
        active.timer = 0;
        send(() => {
          if (active.disposed) return;
          tex.needsUpdate = true;
          // Complete: once it is on the graphics card, the copy in main memory can go. Not waiting until somebody looks that way
          const card = SatelliteGround.renderer;
          if (left > 0 || !card) return;
          card.initTexture(tex);
          canvas.width = canvas.height = 1;
        });
      }, left > 0 ? 2500 : 0);
    };
    for (let i = 0; i < block; i++) {
      for (let j = 0; j < block; j++) {
        // Public ESRI World Imagery orthophoto tiles (CORS enabled)
        const img = new Image();
        img.crossOrigin = 'anonymous';
        active.imgs.push(img);
        img.onload = () => {
          if (active.disposed) return;
          ctx.drawImage(img, i * 256, j * 256);
          this.tilesLoaded++;
          left--;
          refresh();
        };
        img.onerror = () => {
          if (active.disposed) return;
          left--;
          this.missing = true;
          if (++failed === block * block) mesh.visible = false;
          refresh();
        };
        img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${by + j}/${bx + i}`;
      }
    }
    return active;
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
    if (visible) this.last.x = Infinity;
  }

  public isVisible(): boolean {
    return this.group.visible;
  }

  public getLoadedCount(): number {
    return this.tilesLoaded;
  }

  /** Number of fine aerial blocks currently held in memory. */
  public getActiveBlocks(): number {
    let n = 0;
    for (const s of this.slots) if (s.active) n++;
    return n;
  }
}
