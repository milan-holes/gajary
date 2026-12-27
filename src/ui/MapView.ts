import type { MapBounds } from '../types';

/** Window onto the big map: which part is seen, and how large. Free of drawing, so that it can be tested. Lengths are CSS pixels and metres. */
export class MapView {
  /** 1 shows everything, `MOST` a few houses. */
  public zoom = 1;
  private x = 0;
  private z = 0;
  public w = 840;
  public h = 580;

  constructor(private b: MapBounds) {
    this.fit(b);
  }

  /** Another part of the world, seen as a whole. */
  public fit(b: MapBounds): void {
    this.b = b;
    this.zoom = 1;
    this.x = (b.minX + b.maxX) / 2;
    this.z = (b.minZ + b.maxZ) / 2;
  }

  /** Pixels per metre. */
  public get scale(): number {
    return this.base * this.zoom;
  }

  private get base(): number {
    return Math.min((this.w - 24) / (this.b.maxX - this.b.minX), (this.h - 24) / (this.b.maxZ - this.b.minZ));
  }

  public px(x: number): number {
    return this.w / 2 + (x - this.x) * this.scale;
  }

  public py(z: number): number {
    return this.h / 2 + (z - this.z) * this.scale;
  }

  public world(px: number, py: number): { x: number; z: number } {
    return { x: this.x + (px - this.w / 2) / this.scale, z: this.z + (py - this.h / 2) / this.scale };
  }

  /** Larger or smaller; what lies under the finger stays there. */
  public zoomBy(k: number, px = this.w / 2, py = this.h / 2): void {
    const at = this.world(px, py);
    this.zoom = Math.max(1, Math.min(MOST / this.base, this.zoom * k));
    this.x = at.x - (px - this.w / 2) / this.scale;
    this.z = at.z - (py - this.h / 2) / this.scale;
    this.hold();
  }

  public pan(dx: number, dy: number): void {
    this.x -= dx / this.scale;
    this.z -= dy / this.scale;
    this.hold();
  }

  /** Look at a place, at least this many pixels a metre. */
  public show(x: number, z: number, scale: number): void {
    this.zoom = Math.max(this.zoom, Math.min(MOST, scale) / this.base);
    [this.x, this.z] = [x, z];
    this.hold();
  }

  /** Show a stretch of land with some room round it. */
  public frame(x0: number, z0: number, x1: number, z1: number): void {
    const k = Math.min((this.w * 0.8) / Math.max(60, x1 - x0), (this.h * 0.8) / Math.max(60, z1 - z0));
    this.zoom = Math.max(1, Math.min(MOST, k) / this.base);
    [this.x, this.z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    this.hold();
  }

  /** The middle never leaves the map, and a map that fits stays in the middle. */
  private hold(): void {
    const { b } = this, along = (v: number, lo: number, hi: number, size: number): number => {
      const half = size / 2 / this.scale - 12 / this.scale;
      return hi - lo <= half * 2 ? (lo + hi) / 2 : Math.max(lo + half, Math.min(hi - half, v));
    };
    this.x = along(this.x, b.minX, b.maxX, this.w);
    this.z = along(this.z, b.minZ, b.maxZ, this.h);
  }
}

/** Pixels per metre at the closest look. */
const MOST = 9;
