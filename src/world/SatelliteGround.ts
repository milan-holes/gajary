import * as THREE from 'three';
import type { MapMeta } from '../types';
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

export class SatelliteGround {
  public readonly group = new THREE.Group();
  private tilesLoaded = 0;
  /** Some tiles could not be fetched. */
  private missing = false;

  constructor(private readonly meta: MapMeta) {
    this.group.name = 'SatelliteGround';
    this.loadTiles(meta);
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
    this.loadTiles(this.meta);
  }

  private loadTiles(meta: MapMeta): void {
    this.missing = false;
    const zoom = settings.fineGround ? 18 : 17;
    const block = 4; // tiles per side stitched into one 1024 px texture
    const { minX, maxX, minZ, maxZ } = meta.bounds;

    const toLat = (z: number) => meta.lat0 - z / meta.metersPerDeg;
    const toLon = (x: number) => meta.lon0 + x / (meta.metersPerDeg * meta.cosLat);
    const toWorldX = (lon: number) => (lon - meta.lon0) * meta.metersPerDeg * meta.cosLat;
    const toWorldZ = (lat: number) => -(lat - meta.lat0) * meta.metersPerDeg;

    const latNorth = toLat(minZ - 120);
    const latSouth = toLat(maxZ + 120);
    const lonWest = toLon(minX - 120);
    const lonEast = toLon(maxX + 120);

    const txMin = lonToTileX(lonWest, zoom);
    const txMax = lonToTileX(lonEast, zoom);
    const tyMin = latToTileY(latNorth, zoom);
    const tyMax = latToTileY(latSouth, zoom);

    for (let bx = txMin; bx <= txMax; bx += block) {
      for (let by = tyMin; by <= tyMax; by += block) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 256 * block;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#7f8a5c';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = settings.fineGround ? 8 : 4;
        let left = block * block;
        let failed = 0;

        const x0 = toWorldX(tileXToLon(bx, zoom));
        const x1 = toWorldX(tileXToLon(bx + block, zoom));
        const z0 = toWorldZ(tileYToLat(by, zoom));
        const z1 = toWorldZ(tileYToLat(by + block, zoom));
        const mat = new THREE.MeshLambertMaterial({ map: tex });
        // Seen from eye height the raw orthophoto is far too dark and contrasty: lift the shadows.
        mat.onBeforeCompile = (shader) => {
          weathered(shader, mat);
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <map_fragment>',
            '#include <map_fragment>\n diffuseColor.rgb = pow(diffuseColor.rgb, vec3(0.72)) * 0.86 + vec3(0.035, 0.036, 0.02);'
          );
        };
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set((x0 + x1) / 2, 0.04, (z0 + z1) / 2);
        mesh.receiveShadow = true;
        this.group.add(mesh);

        // Show tiles as they come in, batching uploads; a tile that fails just stays meadow-coloured,
        // and a block without any gives way to the drawn ground beneath.
        let timer = 0;
        const refresh = () => {
          if (timer) return;
          timer = window.setTimeout(() => {
            timer = 0;
            tex.needsUpdate = true;
            // Complete: once it is on the graphics card, the copy in main memory can go
            if (left === 0) tex.onUpdate = () => { canvas.width = canvas.height = 1; };
          }, 400);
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
