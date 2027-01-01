import * as THREE from 'three';
import type { Place } from './Kit';

/** Lettering on a board of its own, `w` by `h` metres, facing +Z of the frame turned by `turn`. Signs in the village stay Slovak. `lit`: readable without light, for rooms. `px`: pixels across. */
export function lettering(group: THREE.Group, g: Place, text: string[], w: number, h: number, x: number, y: number, z: number, paper: string, ink: string, turn = 0, lit = false, px = 1024): void {
  const c = document.createElement('canvas');
  c.width = px;
  c.height = Math.max(16, Math.round((px * h) / w));
  const t = c.getContext('2d')!;
  t.fillStyle = paper;
  t.fillRect(0, 0, c.width, c.height);
  t.fillStyle = ink;
  t.textAlign = 'center';
  t.textBaseline = 'middle';
  const font = (px: number) => `900 ${px}px Arial, sans-serif`;
  t.font = font(100);
  const widest = Math.max(1, ...text.map((s) => t.measureText(s).width || 0)) / 100;
  // Side by side on one line, or one under the other when that gives clearly bigger letters. Letters are never squeezed below three quarters of their width
  const size = (w: number, h: number) => Math.max(8, Math.round(Math.min(h, (w * 0.92) / (widest * 0.75))));
  const n = text.length, side = size(c.width / n, c.height * 0.74), stack = size(c.width, (c.height / n) * 0.8);
  if (stack > side * 1.3) {
    t.font = font(stack);
    text.forEach((s, i) => t.fillText(s, c.width / 2, ((i + 0.54) * c.height) / n, c.width * 0.92));
  } else {
    t.font = font(side);
    text.forEach((s, i) => t.fillText(s, ((i + 0.5) * c.width) / n, c.height * 0.54, (c.width / n) * 0.92));
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshBasicMaterial({ map }) : new THREE.MeshLambertMaterial({ map }));
  const [p, q] = [g.p(x, y + h / 2, z), g.p(x + Math.sin(turn), 0, z + Math.cos(turn))];
  m.position.set(p[0], p[1], p[2]);
  m.rotation.y = Math.atan2(q[0] - p[0], q[2] - p[2]);
  m.userData.level = 1;
  group.add(m);
}

/** Custom-painted sign plane (logos, borderless lettering, freestanding roof letters via `cutout`). */
export function paintSign(
  group: THREE.Group,
  g: Place,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  paint: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void,
  turn = 0,
  cutout = false,
  px = 512
): void {
  const c = document.createElement('canvas');
  c.width = px;
  c.height = Math.max(32, Math.round((px * h) / w));
  const ctx = c.getContext('2d')!;
  paint(ctx, c.width, c.height);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mat = new THREE.MeshLambertMaterial({
    map,
    ...(cutout ? { alphaTest: 0.35, side: THREE.DoubleSide } : {}),
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  const [p, q] = [g.p(x, y + h / 2, z), g.p(x + Math.sin(turn), 0, z + Math.cos(turn))];
  m.position.set(p[0], p[1], p[2]);
  m.rotation.y = Math.atan2(q[0] - p[0], q[2] - p[2]);
  m.userData.level = 1;
  group.add(m);
}
