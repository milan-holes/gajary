import * as THREE from 'three';
import type { BarrierData, ColliderBox } from '../types';
import { MeshBucket } from './Footprint';
import { addHedge, leafTexture } from './Hedge';

export type AddWall = (x1: number, z1: number, x2: number, z2: number, thick: number, top: number, wet?: ColliderBox['wet']) => ColliderBox;

/** Welded-mesh panel: 2.5 m wide, alpha-cut wires between flat steel posts. */
export function meshPanelTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d')!;
  x.strokeStyle = '#2f5b3c';
  x.lineWidth = 3;
  for (let i = 0; i <= 512; i += 512 / 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); }
  for (let j = 10; j < 256; j += 34) {
    x.lineWidth = j === 10 || j > 210 ? 6 : 4;
    x.beginPath(); x.moveTo(0, j); x.lineTo(512, j); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Walls, hedges, mesh fences and open gates along the surveyed or traced lines in the map data. */
export function buildBarriers(barriers: BarrierData[], addWall: AddWall): THREE.Group {
  const group = new THREE.Group();
  const box = new THREE.BoxGeometry(1, 1, 1);
  const mats = {
    wall: new THREE.MeshLambertMaterial({ color: 0xffffff }),
    coping: new THREE.MeshLambertMaterial({ color: 0xa8a297 }),
    post: new THREE.MeshLambertMaterial({ color: 0x2b5437 }),
    base: new THREE.MeshLambertMaterial({ color: 0xb4b0a7 }),
    mesh: new THREE.MeshLambertMaterial({ map: meshPanelTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false }),
  };
  const inst: Record<'wall' | 'coping' | 'post' | 'base', THREE.Matrix4[]> = { wall: [], coping: [], post: [], base: [] };
  const hedges = new MeshBucket();
  const d = new THREE.Object3D();
  const put = (list: THREE.Matrix4[], x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number) => {
    d.position.set(x, y, z);
    d.rotation.set(0, yaw, 0);
    d.scale.set(sx, sy, sz);
    d.updateMatrix();
    list.push(d.matrix.clone());
  };
  const pos: number[] = [], uv: number[] = [];
  const tints: THREE.Color[] = [];

  for (const b of barriers) {
    for (let i = 0; i < b.pts.length - 1; i++) {
      const [x1, z1] = b.pts[i];
      const [x2, z2] = b.pts[i + 1];
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 0.3) continue;
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, yaw = -Math.atan2(z2 - z1, x2 - x1);
      if (b.kind === 'gate') {
        // Two square posts with the leaves standing open, so people and cars get through
        for (const [x, z, s] of [[x1, z1, 1], [x2, z2, -1]]) {
          put(inst.post, x, 0.95, z, yaw, 0.14, 1.9, 0.14);
          const w = len / 2 - 0.1;
          const nx = -(z2 - z1) / len, nz = (x2 - x1) / len;
          const ex = x + nx * w + ((x2 - x1) / len) * 0.12 * s, ez = z + nz * w + ((z2 - z1) / len) * 0.12 * s;
          pos.push(x, 0.15, z, ex, 0.15, ez, ex, 1.65, ez, x, 0.15, z, ex, 1.65, ez, x, 1.65, z);
          uv.push(0, 0, w / 2.5, 0, w / 2.5, 1, 0, 0, w / 2.5, 1, 0, 1);
        }
        continue;
      }
      if (b.kind === 'wall') {
        const first = inst.wall.length;
        put(inst.wall, mx, 0.95, mz, yaw, len + 0.2, 1.9, 0.26);
        put(inst.coping, mx, 1.94, mz, yaw, len + 0.24, 0.09, 0.38);
        const n = Math.max(1, Math.round(len / 4));
        for (let k = 0; k <= n; k++) put(inst.wall, x1 + ((x2 - x1) * k) / n, 0.99, z1 + ((z2 - z1) * k) / n, yaw, 0.36, 1.98, 0.36);
        for (let k = first; k < inst.wall.length; k++) tints.push(new THREE.Color(b.color ?? 0xd9d4c8));
        addWall(x1, z1, x2, z2, 0.3, 2);
        continue;
      }
      if (b.kind === 'panel') {
        const top = b.h ?? 2, low = b.from ?? 0, tint = new THREE.Color(b.color ?? 0xd9d4c8);
        put(inst.wall, mx, (top + low) / 2, mz, yaw, len, top - low, 0.1);
        tints.push(tint);
        if (b.ribs) {
          const n = Math.round(len / 0.24), dark = tint.clone().multiplyScalar(0.72);
          for (let k = 0; k <= n; k++) {
            put(inst.wall, x1 + ((x2 - x1) * k) / n, top / 2, z1 + ((z2 - z1) * k) / n, yaw, 0.09, top - 0.02, 0.15);
            tints.push(dark);
          }
        }
        if (b.frame === 'slabs') {
          // Concrete slabs on edge between slim posts
          const n = Math.max(1, Math.round(len / 2)), [post, joint] = [tint.clone().multiplyScalar(1.12), tint.clone().multiplyScalar(0.7)];
          for (let k = 0; k <= n; k++) {
            put(inst.wall, x1 + ((x2 - x1) * k) / n, (top + 0.05) / 2, z1 + ((z2 - z1) * k) / n, yaw, 0.14, top + 0.05, 0.17);
            tints.push(post);
          }
          for (let y = 0.5; y < top - 0.1; y += 0.5) {
            put(inst.wall, mx, y, mz, yaw, len, 0.025, 0.112);
            tints.push(joint);
          }
        } else if (b.frame) {
          // Steel frame round the sheets, or pillars and coping of a block wall
          const n = Math.max(1, Math.round(len / 1.9)), [dark, w, d] = b.frame === 'steel' ? [tint.clone().multiplyScalar(0.7), 0.07, 0.17] : [tint.clone().multiplyScalar(0.86), 0.34, 0.22];
          for (let k = 0; k <= n; k++) {
            put(inst.wall, x1 + ((x2 - x1) * k) / n, (top + 0.04) / 2, z1 + ((z2 - z1) * k) / n, yaw, w, top + 0.04, d);
            tints.push(dark);
          }
          for (const y of b.frame === 'steel' ? [0.12, top * 0.5, top - 0.04] : [top + 0.03]) {
            put(inst.wall, mx, y, mz, yaw, len, 0.07, d);
            tints.push(dark);
          }
        }
        addWall(x1, z1, x2, z2, 0.15, top);
        continue;
      }
      if (b.kind === 'railing') {
        // Low steel railing of thin bars
        const top = b.h ?? 0.95, tint = new THREE.Color(b.color ?? 0x6d4a3a), n = Math.max(1, Math.round(len / 0.16));
        for (const y of [0.14, top]) { put(inst.wall, mx, y, mz, yaw, len, 0.035, 0.035); tints.push(tint); }
        for (let k = 0; k <= n; k++) {
          const w = k % 12 === 0 || k === n ? 0.05 : 0.016;
          put(inst.wall, x1 + ((x2 - x1) * k) / n, top / 2, z1 + ((z2 - z1) * k) / n, yaw, w, top, w);
          tints.push(tint);
        }
        addWall(x1, z1, x2, z2, 0.1, top);
        continue;
      }
      if (b.kind === 'hedge') {
        const top = b.h ?? 1.4;
        addHedge(hedges, [x1, z1], [x2, z2], top, 0.8);
        addWall(x1, z1, x2, z2, 0.7, top);
        continue;
      }
      const h = b.kind === 'mesh_tall' ? 3 : 1.6;
      put(inst.base, mx, 0.1, mz, yaw, len, 0.24, 0.16);
      const n = Math.max(1, Math.round(len / 2.5));
      for (let k = 0; k <= n; k++) put(inst.post, x1 + ((x2 - x1) * k) / n, (h + 0.06) / 2, z1 + ((z2 - z1) * k) / n, yaw, 0.055, h + 0.06, 0.055);
      const u = n, v = h / 1.6;
      pos.push(x1, 0.2, z1, x2, 0.2, z2, x2, h, z2, x1, 0.2, z1, x2, h, z2, x1, h, z1);
      uv.push(0, 0, u, 0, u, v, 0, 0, u, v, 0, v);
      addWall(x1, z1, x2, z2, 0.12, h);
    }
  }

  const leafy = new THREE.MeshLambertMaterial({ map: leafTexture(), vertexColors: true, side: THREE.DoubleSide });
  leafy.userData.bare = -0.1;
  const leaves = hedges.build(leafy);
  if (leaves) group.add(leaves);
  for (const key of ['wall', 'coping', 'post', 'base'] as const) {
    if (!inst[key].length) continue;
    const m = new THREE.InstancedMesh(box, mats[key], inst[key].length);
    inst[key].forEach((mat, i) => m.setMatrixAt(i, mat));
    if (key === 'wall') tints.forEach((c, i) => m.setColorAt(i, c));
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  if (pos.length) {
    mats.mesh.map!.wrapT = THREE.RepeatWrapping;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, mats.mesh));
  }
  return group;
}
