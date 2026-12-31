import * as THREE from 'three';
import type { AddWall } from './Fences';
import type { Place } from './Kit';
import { PITCH } from './Stadium';

/** Four masts at the corners of the pitch, from its middle: metres across and along. A wish of the user (2026-12-29); that the ground has them is not known, so places and height are a guess. */
const masts = (): [number, number][] => [-40, 40].flatMap((v): [number, number][] => [[-PITCH.halfWidth - 4.4, v], [PITCH.halfWidth + 3.2, v]]);
const HEIGHT = 15.5;

export function buildMasts(rail: Place, addWall: AddWall): THREE.Object3D {
  const group = new THREE.Group(), glass = new THREE.BoxGeometry(0.5, 0.36, 0.05), lenses: THREE.Matrix4[] = [];
  for (const [u, v] of masts()) {
    rail.cyl(0.13, 0.2, HEIGHT, u, 0, v, 0x8f969b, 8).box(0.7, 0.35, 0.7, u, 0, v, 0xaaa79f);
    const s = -Math.sign(u), turn = Math.atan2(-u, -v);
    for (const row of [0, 1]) {
      const y = HEIGHT - 0.6 + row * 0.62;
      rail.box(2.5, 0.08, 0.08, u, y - 0.08, v, 0x5b6166, 0, turn);
      for (const o of [-0.95, -0.32, 0.32, 0.95]) {
        const x = u + o * Math.cos(turn) + s * 0.02, z = v - o * Math.sin(turn);
        rail.box(0.56, 0.42, 0.2, x, y, z, 0x3a3f44, 0.45, turn);
        const p: [number, number, number] = [0, 0, 0];
        [p[0], p[1], p[2]] = rail.p(x + Math.sin(turn) * 0.16, y + 0.16, z + Math.cos(turn) * 0.16);
        lenses.push(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.45, turn + Math.atan2(rail.p(0, 0, 1)[0] - rail.p(0, 0, 0)[0], rail.p(0, 0, 1)[2] - rail.p(0, 0, 0)[2]), 0, 'YXZ')), new THREE.Vector3(1, 1, 1)));
      }
    }
    const c = rail.p(u, 0, v);
    addWall(c[0] - 0.2, c[2], c[0] + 0.2, c[2], 0.4, HEIGHT);
  }
  const lamps = new THREE.InstancedMesh(glass, LENS, lenses.length);
  lenses.forEach((m, i) => lamps.setMatrixAt(i, m));
  lamps.computeBoundingSphere();
  group.add(lamps);
  floods(0);
  return group;
}

const LENS = new THREE.MeshBasicMaterial({ color: 0x9aa1a6 });
const GLOW = new THREE.SpriteMaterial({ color: 0xfff4d8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

/** The shine round the lamps; not part of the village, whose parts are melted together. */
export function glows(): THREE.Object3D {
  const group = new THREE.Group(), s = Math.sin(PITCH.yaw), c = Math.cos(PITCH.yaw);
  for (const [u, v] of masts()) {
    const g = new THREE.Sprite(GLOW);
    g.position.set(PITCH.x + u * c + v * s, HEIGHT, PITCH.z - u * s + v * c);
    g.scale.setScalar(11);
    group.add(g);
  }
  return group;
}

/** How bright they are, 0 … 1. The light on the grass comes from `DayNight.flood`. */
export function floods(k: number): void {
  LENS.color.setHex(0x9aa1a6).lerp(new THREE.Color(0xfffbee), k).multiplyScalar(1 + k * 1.5);
  if (k > 0 && !GLOW.map) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.16, 'rgba(255,250,235,0.5)');
    r.addColorStop(1, 'rgba(255,245,220,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    GLOW.map = new THREE.CanvasTexture(c);
    GLOW.needsUpdate = true;
  }
  GLOW.opacity = k * 0.8;
  GLOW.visible = k > 0.01;
}
