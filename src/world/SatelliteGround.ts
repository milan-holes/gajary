import * as THREE from 'three';
import type { MapBounds, MapMeta } from '../types';
import { weathered } from './Weather';
import { settings } from '../settings';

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

/** From this far on a block of the photograph is fetched; what lies outside the village is only loaded for whoever goes there. */
const FETCH = 700;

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

export class SatelliteGround {
  /** Who sends the photograph to the graphics card; without one (tests) it stays where it is. */
  public static renderer: THREE.WebGLRenderer | null = null;
  public readonly group = new THREE.Group();
  private tilesLoaded = 0;
  /** Some tiles could not be fetched. */
  private missing = false;
  /** Blocks outside the village that nobody has come near to yet. */
  private waiting: { x0: number; x1: number; z0: number; z1: number; load: () => void }[] = [];
  private last = { x: Infinity, z: Infinity };

  constructor(private readonly meta: MapMeta) {
    this.group.name = 'SatelliteGround';
    this.loadAll();
    // Played without the internet: fetch the photograph as soon as there is a connection
    window.addEventListener('online', () => this.missing && this.reload());
  }

  /** Fetch the photograph again in the resolution the settings now ask for. */
  public reload(): void {
    for (const m of [...this.group.children] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>[]) {
      m.material.map?.dispose();
      m.material.dispose();
      m.geometry.dispose();
      this.group.remove(m);
    }
    this.loadAll();
  }

  private loadAll(): void {
    this.missing = false;
    this.waiting = [];
    this.last.x = Infinity;
    const { bounds, beyond = [] } = this.meta;
    // A whole town is far more photograph than a village: coarse everywhere at first, and fine only where somebody goes
    if ((bounds.maxX - bounds.minX) * (bounds.maxZ - bounds.minZ) > 6e6) {
      this.loadTiles(this.meta, bounds, 16, null, 120, 0.02);
      this.loadTiles(this.meta, bounds, settings.fineGround ? 18 : 17, 0.04);
    } else this.loadTiles(this.meta, bounds, settings.fineGround ? 18 : 17, null);
    for (const part of beyond) {
      this.loadTiles(this.meta, part, 17, 0.01);
      if (part.fine && settings.fineGround) this.loadTiles(this.meta, part.fine, 18, 0.03, 0);
    }
  }

  /** Fetch what the eye is getting close to. */
  public near(x: number, z: number): void {
    if (!this.waiting.length || Math.hypot(x - this.last.x, z - this.last.z) < 40) return;
    this.last = { x, z };
    this.waiting = this.waiting.filter((b) => {
      if (x < b.x0 - FETCH || x > b.x1 + FETCH || z < b.z0 - FETCH || z > b.z1 + FETCH) return true;
      b.load();
      return false;
    });
  }

  /** `later`: height of ground whose photograph waits until somebody comes near; it lies under that of the village. */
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
        const load = () => this.loadBlock(bx, by, block, zoom, { x0, x1, z0, z1 }, height);
        if (later !== null) this.waiting.push({ x0, x1, z0, z1, load });
        else load();
      }
    }
  }

  private loadBlock(bx: number, by: number, block: number, zoom: number, { x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }, height: number): void {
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
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((x0 + x1) / 2, height, (z0 + z1) / 2);
    mesh.receiveShadow = true;
    this.group.add(mesh);

    // Show tiles as they come in, batching uploads; a tile that fails just stays meadow-coloured,
    // and a block without any gives way to the drawn ground beneath.
    let timer = 0;
    const refresh = () => {
      if (timer && left > 0) return;
      window.clearTimeout(timer);
      // A slow connection shows what is there after a while; otherwise the block goes up once, when it is complete
      timer = window.setTimeout(() => {
        timer = 0;
        send(() => {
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
        img.onload = () => {
          ctx.drawImage(img, i * 256, j * 256);
          this.tilesLoaded++;
          left--;
          refresh();
        };
        img.onerror = () => {
          left--;
          this.missing = true;
          if (++failed === block * block) mesh.visible = false;
          refresh();
        };
        img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${by + j}/${bx + i}`;
      }
    }
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public isVisible(): boolean {
    return this.group.visible;
  }

  public getLoadedCount(): number {
    return this.tilesLoaded;
  }
}
