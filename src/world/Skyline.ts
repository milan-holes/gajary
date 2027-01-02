import * as THREE from 'three';
import type { BuildingData, GajaryMapData } from '../types';
import { REGION_CELL } from './RegionStreamer';

const TONES = ['#d9d2c2', '#cfc6b4', '#c9c9c4', '#bdb5a6', '#d6c7ae', '#b9bec2'];

/** The box that stands for a house far away: along its longest wall, and no larger than the house itself. */
export function boxOf(b: Pick<BuildingData, 'pts' | 'h'>): { x: number; z: number; yaw: number; w: number; d: number } {
  let yaw = 0, longest = 0, area = 0;
  b.pts.forEach(([x, z], i) => {
    const [u, v] = b.pts[(i + 1) % b.pts.length], l = Math.hypot(u - x, v - z);
    area += (x * v - u * z) / 2;
    if (l > longest) { longest = l; yaw = -Math.atan2(v - z, u - x); }
  });
  const c = Math.cos(yaw), s = Math.sin(yaw), us = b.pts.map(([x, z]) => x * c - z * s), vs = b.pts.map(([x, z]) => x * s + z * c);
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)], u = (u0 + u1) / 2, v = (v0 + v1) / 2, k = Math.sqrt(Math.abs(area) / ((u1 - u0) * (v1 - v0) || 1));
  return { x: u * c + v * s, z: -u * s + v * c, yaw, w: (u1 - u0) * k, d: (v1 - v0) * k };
}

/**
 * The houses of a city beyond those that are built in full: one plain box each, all in a single draw call. Each square of the town shows either its boxes or its houses. Villages do without.
 */
export class Skyline {
  public readonly mesh: THREE.InstancedMesh;
  private readonly cells = new Map<string, { from: number; boxes: THREE.Matrix4[]; shown: boolean }>();

  /** `beyond`: boxes past the edge of the map, with their ground over the one here. */
  constructor(buildings: readonly BuildingData[], beyond: NonNullable<GajaryMapData['beyond']> = []) {
    const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), tone = geo.attributes.normal, shade = new Float32Array(tone.count * 3);
    for (let i = 0; i < tone.count; i++) shade.fill(tone.getY(i) > 0.5 ? 0.72 : 1, i * 3, i * 3 + 3);
    geo.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    const groups = new Map<string, BuildingData[]>();
    for (const b of buildings) {
      if (b.h < 5 || b.area < 60) continue;
      const key = `${Math.floor(b.cx / REGION_CELL)},${Math.floor(b.cz / REGION_CELL)}`, all = groups.get(key);
      if (all) all.push(b);
      else groups.set(key, [b]);
    }
    const count = [...groups.values()].reduce((n, g) => n + g.length, 0), colour = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), count + beyond.length);
    this.mesh.frustumCulled = false;
    this.mesh.name = 'Skyline';
    let n = 0;
    for (const [key, list] of groups) {
      const from = n, boxes = list.map((b) => {
        const { x, z, yaw, w, d } = boxOf(b), m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(up, yaw), new THREE.Vector3(w, b.h, d));
        this.mesh.setMatrixAt(n, m);
        this.mesh.setColorAt(n++, colour.set(b.wall ?? TONES[b.id % TONES.length]));
        return m;
      });
      this.cells.set(key, { from, boxes, shown: true });
    }
    // Down into the ground a little: the slope in between is not known here
    for (const [x, z, yaw, w, d, h, y] of beyond) {
      this.mesh.setMatrixAt(n, new THREE.Matrix4().compose(new THREE.Vector3(x, y - 12, z), new THREE.Quaternion().setFromAxisAngle(up, yaw), new THREE.Vector3(w, h + 12, d)));
      this.mesh.setColorAt(n++, colour.set(TONES[Math.round(x + z) % TONES.length]));
    }
  }

  /** `built` tells whether the houses of a square stand there in full. */
  public update(built: (key: string) => boolean): void {
    for (const [key, c] of this.cells) {
      const shown = !built(key);
      if (shown === c.shown) continue;
      c.shown = shown;
      c.boxes.forEach((m, i) => this.mesh.setMatrixAt(c.from + i, shown ? m : NONE));
      this.mesh.instanceMatrix.addUpdateRange(c.from * 16, c.boxes.length * 16);
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
