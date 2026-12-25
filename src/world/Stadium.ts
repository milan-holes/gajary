import * as THREE from 'three';
import type { AddWall } from './Fences';
import type { Kit } from './Kit';
import { meshPanelTexture } from './Fences';
import type { Platform } from './Interiors';

/** Pitch of ŠK Gajary, from the orthophoto: middle, direction of play and half sizes in metres. */
export const PITCH = { x: -109.14, z: -583.8, yaw: Math.atan2(82.89, 63.16), halfLength: 50.7, halfWidth: 31, goalWidth: 7.32, goalHeight: 2.44 };

/** Height at which the grass of the pitch is drawn. */
export const GRASS = 0.07;

/** Mown grass with thin worn lines, as it looks from the air. */
function pitchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 700;
  c.height = 1040;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 26; i++) {
    g.fillStyle = i % 2 ? '#5b7f41' : '#547839';
    g.fillRect(0, i * 40, 700, 40);
  }
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 15000; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(40,60,20,0.12)' : 'rgba(150,160,90,0.12)';
    g.fillRect(rnd() * 700, rnd() * 1040, 2, 5);
  }
  // Worn ground in the goal mouths
  for (const y of [20, 1020]) {
    const m = g.createRadialGradient(350, y, 4, 350, y, 60);
    m.addColorStop(0, 'rgba(150,130,90,0.7)');
    m.addColorStop(1, 'rgba(150,130,90,0)');
    g.fillStyle = m;
    g.fillRect(280, y - 60, 140, 120);
  }
  // 10 pixels to the metre
  g.strokeStyle = 'rgba(240,240,232,0.75)';
  g.lineWidth = 1.4;
  const [cx, cy, w, l] = [350, 520, 310, 507];
  g.strokeRect(cx - w, cy - l, w * 2, l * 2);
  g.beginPath();
  g.moveTo(cx - w, cy);
  g.lineTo(cx + w, cy);
  g.moveTo(cx + 91.5, cy);
  g.arc(cx, cy, 91.5, 0, 7);
  g.stroke();
  for (const s of [-1, 1]) {
    for (const [half, deep] of [[201.6, 165], [91.6, 55]]) g.strokeRect(cx - half, s < 0 ? cy - l : cy + l - deep, half * 2, deep);
    g.beginPath();
    g.arc(cx, cy + s * (l - 110), 91.5, s < 0 ? 0.64 : -Math.PI + 0.64, s < 0 ? Math.PI - 0.64 : -0.64);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Green court with the red tennis field in the middle. */
function courtTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 390;
  c.height = 800;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6f8f6a';
  g.fillRect(0, 0, 390, 800);
  g.fillStyle = '#a2574a';
  g.fillRect(85, 162, 220, 476);
  g.strokeStyle = '#eeece4';
  g.lineWidth = 2;
  g.strokeRect(85, 162, 220, 476);
  g.strokeRect(112, 162, 166, 476);
  g.strokeRect(112, 272, 166, 256);
  g.beginPath();
  g.moveTo(195, 272); g.lineTo(195, 528); g.moveTo(85, 400); g.lineTo(305, 400);
  g.stroke();
  g.strokeStyle = 'rgba(230,215,120,0.6)';
  g.strokeRect(14, 14, 362, 772);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function netMaterial(): THREE.MeshLambertMaterial {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#f2f2ee';
  g.lineWidth = 3;
  g.strokeRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false });
}

/** Football ground, court and stand. The stand's outline is surveyed; its seats are modelled freely. */
export function buildStadium(kit: Kit, addWall: AddWall, platforms: Platform[]): THREE.Group {
  const group = new THREE.Group();
  const flat = (tex: THREE.Texture, w: number, l: number, x: number, z: number, yaw: number, y: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshLambertMaterial({ map: tex }));
    m.rotation.set(-Math.PI / 2, 0, yaw, 'XYZ');
    m.position.set(x, y, z);
    m.receiveShadow = true;
    group.add(m);
  };
  flat(pitchTexture(), 68.4, 104, PITCH.x, PITCH.z, PITCH.yaw, 0.07);
  const net = netMaterial();
  const goal = (x: number, z: number, yaw: number, w: number, h: number, deep: number) => {
    // Faces +Z: the net hangs behind
    const g = kit.at(x, z, yaw);
    const r = w > 6 ? 0.06 : 0.045;
    for (const s of [-1, 1]) {
      g.bar([(s * w) / 2, 0, 0], [(s * w) / 2, h, 0], r, 0xf6f6f3, 7).bar([(s * w) / 2, h, 0], [(s * w) / 2, h, -deep * 0.45], 0.025, 0xd5d7d8).bar([(s * w) / 2, h, -deep * 0.45], [(s * w) / 2, 0, -deep], 0.025, 0xd5d7d8);
      const [a, b] = [g.p((s * w) / 2, 0, 0), g.p((s * w) / 2, 0, -deep)];
      addWall(a[0], a[2], b[0], b[2], 0.12, h);
    }
    g.bar([-w / 2, h, 0], [w / 2, h, 0], r, 0xf6f6f3, 7).bar([-w / 2, 0.03, -deep], [w / 2, 0.03, -deep], 0.025, 0xd5d7d8);
    const [a, b] = [g.p(-w / 2, 0, -deep), g.p(w / 2, 0, -deep)];
    addWall(a[0], a[2], b[0], b[2], 0.12, h);
    const pos: number[] = [], uv: number[] = [];
    const quad = (p: number[][], u: number, v: number) => {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        pos.push(...g.p(p[i][0], p[i][1], p[i][2]));
        uv.push(i === 1 || i === 2 ? u : 0, i > 1 ? v : 0);
      }
    };
    const H = w / 2, m = -deep * 0.45, k = 5;
    quad([[-H, 0, -deep], [H, 0, -deep], [H, h, m], [-H, h, m]], w * k, h * k);
    quad([[-H, h, m], [H, h, m], [H, h, 0], [-H, h, 0]], w * k, deep * 0.45 * k);
    for (const s of [-H, H]) quad([[s, 0, 0], [s, 0, -deep], [s, h, m], [s, h, 0]], deep * k, h * k);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, net);
    mesh.userData.level = 2;
    group.add(mesh);
  };
  const dir = [Math.sin(PITCH.yaw), Math.cos(PITCH.yaw)];
  for (const s of [1, -1]) goal(PITCH.x + dir[0] * s * PITCH.halfLength, PITCH.z + dir[1] * s * PITCH.halfLength, PITCH.yaw + (s > 0 ? Math.PI : 0), PITCH.goalWidth, PITCH.goalHeight, 2);
  // Small training goals beside the pitch, standing where the photograph shows them
  goal(-164.3, -601.6, PITCH.yaw, 5, 2, 1.4);
  goal(-84.2, -537.8, PITCH.yaw + Math.PI, 5, 2, 1.4);

  // Team shelters along the south-west side
  const side = PITCH.yaw + Math.PI / 2;
  for (const [x, z, w, open] of [[-146.4, -567.6, 4.6, 0], [-137.6, -565.6, 4.4, 1], [-127.6, -553.6, 9, 0], [-113.8, -543.4, 4.4, 0]]) {
    const g = kit.at(x, z, side);
    for (const e of [-w / 2, w / 2]) g.box(0.06, 2, 0.06, e, 0, -0.7, 0x8d9296).box(0.06, 2.1, 0.06, e, 0, 0.7, 0x8d9296);
    if (!open) g.box(w + 0.2, 0.06, 1.8, 0, 2.05, 0, w > 8 ? 0x8fa6b5 : 0xeef0ef, 0.06).box(w, 1.6, 0.05, 0, 0.3, -0.72, 0xb9c6cc);
    g.box(w - 0.3, 0.06, 0.36, 0, 0.44, -0.4, 0x2f5d9a);
    for (let i = 0; i <= 2; i++) g.box(0.06, 0.44, 0.3, (i - 1) * (w / 2 - 0.3), 0, -0.4, 0x4d5358);
    const [a, b] = [g.p(-w / 2, 0, -0.7), g.p(w / 2, 0, -0.7)];
    addWall(a[0], a[2], b[0], b[2], 0.12, 2);
  }
  // Rail between spectators and the pitch, open at the stand's stairs
  const rail = kit.at(PITCH.x, PITCH.z, PITCH.yaw);
  for (const [a, b] of [[-49, -20], [-17, 6], [9, 34]]) {
    for (let v = a; v <= b + 0.1; v += (b - a) / Math.round((b - a) / 3)) rail.box(0.07, 1.05, 0.07, 33.6, 0, v, 0xd9dcdd);
    rail.bar([33.6, 1.03, a], [33.6, 1.03, b], 0.035, 0x2f5d9a);
    const [p, q] = [rail.p(33.6, 0, a), rail.p(33.6, 0, b)];
    addWall(p[0], p[2], q[0], q[2], 0.1, 1.05);
  }
  // Corner flags
  for (const u of [-31, 31]) for (const v of [-50.7, 50.7]) rail.cyl(0.02, 0.02, 1.5, u, 0, v, 0xf2e24a, 5).box(0.4, 0.28, 0.02, u + 0.2, 1.2, v, 0xd8232a);

  // Multi-purpose court with its tall net fence
  const court = { x: -60.03, z: -539.9, yaw: Math.atan2(24.48, -31.7) };
  flat(courtTexture(), 19.4, 40, court.x, court.z, court.yaw, 0.09);
  const g = kit.at(court.x, court.z, court.yaw);
  g.box(12, 0.95, 0.03, 0, 0.08, 0, 0x2e3b33).box(12.1, 0.07, 0.05, 0, 1.0, 0, 0xf0f0ec);
  const mesh = meshPanelTexture();
  mesh.wrapT = THREE.RepeatWrapping;
  const wire = new THREE.MeshLambertMaterial({ map: mesh, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const ring: [number, number][] = [[-9.7, -20], [9.7, -20], [9.7, 20], [-9.7, 20]];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // The side towards the pitch has the entrance
    const cuts = i === 3 ? [[0, l * 0.5 - 0.8], [l * 0.5 + 0.8, l]] : [[0, l]];
    for (const [s, t] of cuts) {
      const at = (d: number): [number, number] => [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l];
      const [p, q] = [at(s), at(t)];
      const n = Math.round((t - s) / 3);
      for (let k = 0; k <= n; k++) g.cyl(0.04, 0.04, 3.1, p[0] + ((q[0] - p[0]) * k) / n, 0, p[1] + ((q[1] - p[1]) * k) / n, 0x2b5437, 5);
      const [P, Q] = [g.p(p[0], 0, p[1]), g.p(q[0], 0, q[1])];
      addWall(P[0], P[2], Q[0], Q[2], 0.1, 3);
      const geo = new THREE.BufferGeometry();
      const u = (t - s) / 2.5;
      geo.setAttribute('position', new THREE.Float32BufferAttribute([P[0], 0.05, P[2], Q[0], 0.05, Q[2], Q[0], 3, Q[2], P[0], 0.05, P[2], Q[0], 3, Q[2], P[0], 3, P[2]], 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u, 0, u, 2, 0, 0, u, 2, 0, 2], 2));
      geo.computeVertexNormals();
      const fence = new THREE.Mesh(geo, wire);
      fence.userData.level = 1;
      group.add(fence);
    }
  });

  buildStand(kit, addWall, platforms);
  return group;
}

/** Roofed grandstand (building 69872391) with rows of seats that can be climbed. */
function buildStand(kit: Kit, addWall: AddWall, platforms: Platform[]): void {
  // Local frame: X along the pitch side, Z towards the pitch; origin in the middle of the front edge
  const a = [-102.63, -628.2], b = [-60.79, -595.02];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
  const yaw = Math.atan2(-dz, dx);
  const g = kit.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, yaw);
  // The front of the frame must look at the pitch (south-west)
  const L = len / 2 - 0.2, rows = 7, rise = 0.4, tread = 0.86, first = -1.6;
  const deep = 13.2, back = first - rows * tread;
  g.box(len, 0.3, 1.5, 0, 0, -0.85, 0xa9a69e);
  for (let r = 0; r < rows; r++) {
    const y = (r + 1) * rise, z = first - (r + 0.5) * tread;
    // Concrete step; two aisles stay free of seats
    g.box(len - 0.4, y, tread, 0, 0, z, r % 2 ? 0xb3b0a8 : 0xaba89f);
    for (let x = -L + 0.6; x < L - 0.3; x += 0.55) {
      if ([-L / 2, 0, L / 2].some((c) => Math.abs(x - c) < 0.75)) continue;
      const c = (Math.floor((x + L) / 5.5) + r) % 3 ? 0x2f62a8 : 0xe8e9e6;
      g.box(0.44, 0.05, 0.38, x, y + 0.36, z - 0.05, c).box(0.44, 0.34, 0.05, x, y + 0.42, z - 0.25, c).box(0.06, 0.36, 0.3, x, y, z - 0.08, 0x50555a);
    }
  }
  const top = rows * rise;
  g.box(len - 0.4, top, deep + back, 0, 0, (back - deep) / 2, 0xb3b0a8);
  platforms.push({ ...frame(g, 0, (first - rows * tread / 2)), hw: L, hd: (rows * tread) / 2, y0: rise, y1: top, steps: rows });
  platforms.push({ ...frame(g, 0, (back - deep) / 2), hw: L, hd: (deep + back) / 2, y0: top, y1: top });
  platforms.push({ ...frame(g, 0, -0.85), hw: len / 2, hd: 0.75, y0: 0.3, y1: 0.3 });
  // Back and side walls, columns, sloping blue-grey roof
  const wall = (x0: number, z0: number, x1: number, z1: number, h: number) => {
    const [p, q] = [g.p(x0, 0, z0), g.p(x1, 0, z1)];
    addWall(p[0], p[2], q[0], q[2], 0.2, h);
  };
  g.box(len, 4.6, 0.2, 0, 0, -deep, 0xe2dfd7);
  wall(-len / 2, -deep, len / 2, -deep, 4.6);
  for (const s of [-1, 1]) {
    g.box(0.2, 4.4, deep - 1.6, (s * len) / 2, 0, -deep / 2 - 0.8, 0xe2dfd7);
    wall((s * len) / 2, -1.7, (s * len) / 2, -deep, 4.4);
  }
  const roof = (z: number) => 5.15 + (z / deep) * 0.55;
  kit.quad(g.p(-len / 2 - 0.4, roof(0.6), 0.6), g.p(len / 2 + 0.4, roof(0.6), 0.6), g.p(len / 2 + 0.4, roof(-deep - 0.4), -deep - 0.4), g.p(-len / 2 - 0.4, roof(-deep - 0.4), -deep - 0.4), 0x8d9ca6);
  g.box(len + 0.8, 0.45, 0.1, 0, roof(0.6) - 0.4, 0.6, 0x2f62a8);
  for (let i = 0; i <= 8; i++) {
    const x = -len / 2 + 0.15 + ((len - 0.3) * i) / 8;
    g.box(0.18, 4.95, 0.18, x, 0, -1.25, 0x5d676e).bar([x, roof(0.5) - 0.12, 0.5], [x, roof(-deep) - 0.12, -deep], 0.08, 0x5d676e, 4);
    if (i % 4) wall(x - 0.1, -1.25, x + 0.1, -1.25, 4.9);
  }
}

const frame = (g: ReturnType<Kit['at']>, x: number, z: number) => {
  const [o, u] = [g.p(x, 0, z), g.p(x + 1, 0, z)];
  return { x: o[0], z: o[2], yaw: Math.atan2(-(u[2] - o[2]), u[0] - o[0]) };
};
