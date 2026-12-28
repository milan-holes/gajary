import * as THREE from 'three';
import type { Blob, Loft, Ring } from './Humanoid';

const FUR = new THREE.Color(0x3d322b), DARK = new THREE.Color(0x17120f), FACE = new THREE.Color(0xc49a7a), HIDE = new THREE.Color(0x4a3a32), EAR = new THREE.Color(0xb98d70), WHITE = new THREE.Color(0xd8cbb8), IRIS = new THREE.Color(0x4a2a12);

/**
 * A chimpanzee on the skeleton of the people, so that everything the player can do goes on working: long arms that reach the ground, a barrel of a chest, bent legs with
 * hands for feet, a flat forehead, brows, a pale muzzle and big ears. Proportions after the look of the animal, not measured.
 */
export function apeParts(loft: Loft, blob: Blob, bone: Record<'hips' | 'spine' | 'head' | 'armL' | 'foreL' | 'armR' | 'foreR' | 'thighL' | 'shinL' | 'thighR' | 'shinR', number>): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [], tint = FUR.clone().multiplyScalar(1.25);
  const T = (y: number, rx: number, rz: number, z: number, w: number, color = FUR): Ring => ({ y, rx, rz, z, color, skin: [bone.spine, bone.hips, w] });
  parts.push(loft([
    T(1.54, 0.075, 0.075, -0.01, 0), T(1.48, 0.15, 0.1, -0.015, 0), T(1.42, 0.21, 0.13, -0.012, 0), T(1.33, 0.218, 0.155, 0, 0), T(1.22, 0.205, 0.165, 0.014, 0.1, tint),
    T(1.1, 0.195, 0.168, 0.024, 0.45, tint), T(1, 0.185, 0.155, 0.014, 0.8), T(0.9, 0.17, 0.135, 0, 1), T(0.82, 0.13, 0.11, -0.008, 1), T(0.78, 0.06, 0.05, 0, 1),
  ], 20));
  parts.push(loft([{ y: 1.62, rx: 0.075, rz: 0.08, z: 0.005, color: FUR, skin: [bone.spine, bone.head, 1] }, { y: 1.53, rx: 0.09, rz: 0.09, z: -0.005, color: FUR, skin: [bone.spine, bone.head, 0.5] }, { y: 1.46, rx: 0.11, rz: 0.1, z: -0.012, color: FUR, skin: [bone.spine, bone.head, 0] }], 12));
  const h = bone.head;
  parts.push(
    blob(h, FUR, 0, 1.68, -0.012, 0.094, 0.1, 0.112, { seg: 18 }), blob(h, FACE, 0, 1.655, 0.05, 0.073, 0.07, 0.06, { seg: 16 }), blob(h, HIDE, 0, 1.705, 0.082, 0.07, 0.016, 0.028, { seg: 12 }),
    blob(h, FACE, 0, 1.607, 0.082, 0.059, 0.045, 0.068, { seg: 16 }), blob(h, EAR, 0, 1.576, 0.076, 0.046, 0.026, 0.056, { seg: 12 }), blob(h, DARK, 0, 1.596, 0.126, 0.041, 0.0035, 0.026, { seg: 10 }),
    blob(h, DARK, 0.011, 1.639, 0.127, 0.0055, 0.0045, 0.008, { seg: 6 }), blob(h, DARK, -0.011, 1.639, 0.127, 0.0055, 0.0045, 0.008, { seg: 6 }), blob(h, HIDE, 0, 1.646, 0.114, 0.021, 0.012, 0.018, { seg: 8 }),
  );
  for (const s of [1, -1]) {
    parts.push(blob(h, HIDE, s * 0.031, 1.678, 0.09, 0.02, 0.015, 0.014, { seg: 8 }), blob(h, WHITE, s * 0.031, 1.678, 0.0975, 0.012, 0.0085, 0.009, { seg: 8 }), blob(h, IRIS, s * 0.0305, 1.678, 0.1035, 0.0075, 0.0078, 0.005, { seg: 7 }));
    parts.push(blob(h, EAR, s * 0.109, 1.672, -0.004, 0.012, 0.046, 0.035, { seg: 12, rot: [0, -s * 0.45, 0] }), blob(h, HIDE, s * 0.114, 1.67, 0.004, 0.009, 0.029, 0.02, { seg: 9, rot: [0, -s * 0.45, 0] }));
    const up = s > 0 ? bone.armL : bone.armR, lo = s > 0 ? bone.foreL : bone.foreR;
    const A = (y: number, x: number, r: number, a: number, b: number, w: number, color = FUR): Ring => ({ x: s * x, y, z: 0, rx: r, rz: r * 1.1, color, skin: [a, b, w] });
    parts.push(loft([
      A(1.47, 0.15, 0.03, up, bone.spine, 0.75), A(1.44, 0.18, 0.06, up, bone.spine, 0.4), A(1.38, 0.2, 0.066, up, lo, 0), A(1.24, 0.222, 0.057, up, lo, 0), A(1.135, 0.232, 0.052, up, lo, 0.5),
      A(1.02, 0.238, 0.054, up, lo, 1), A(0.86, 0.242, 0.047, up, lo, 1), A(0.7, 0.244, 0.034, up, lo, 1), A(0.68, 0.244, 0.026, up, lo, 1, HIDE), A(0.64, 0.244, 0.025, up, lo, 1, HIDE),
    ], 12));
    parts.push(blob(lo, HIDE, s * 0.244, 0.605, 0.004, 0.022, 0.056, 0.04, { seg: 10 }), blob(lo, DARK, s * 0.238, 0.553, 0.016, 0.02, 0.026, 0.038, { seg: 9 }), blob(lo, HIDE, s * 0.232, 0.612, 0.04, 0.011, 0.03, 0.012, { seg: 7, rot: [-0.5, 0, 0] }));
    const th = s > 0 ? bone.thighL : bone.thighR, sh = s > 0 ? bone.shinL : bone.shinR;
    const L = (y: number, x: number, r: number, a: number, b: number, w: number, z = 0): Ring => ({ x: s * x, y, z, rx: r, rz: r * 1.14, color: FUR, skin: [a, b, w] });
    parts.push(loft([
      L(0.94, 0.08, 0.075, th, bone.hips, 0.7), L(0.88, 0.095, 0.1, th, bone.hips, 0.35), L(0.76, 0.1, 0.1, th, sh, 0), L(0.6, 0.098, 0.082, th, sh, 0.08), L(0.5, 0.096, 0.07, th, sh, 0.5, 0.004),
      L(0.4, 0.096, 0.066, th, sh, 0.95, -0.006), L(0.27, 0.096, 0.056, th, sh, 1, -0.01), L(0.12, 0.096, 0.04, th, sh, 1, -0.004), L(0.07, 0.096, 0.036, th, sh, 1),
    ], 14));
    parts.push(blob(sh, HIDE, s * 0.099, 0.032, 0.052, 0.045, 0.03, 0.125, { seg: 12 }), blob(sh, HIDE, s * 0.06, 0.03, 0.06, 0.018, 0.017, 0.05, { seg: 8, rot: [0, -s * 0.7, 0] }));
    for (const k of [-1, 0, 1]) parts.push(blob(sh, HIDE, s * 0.1 + k * 0.025, 0.02, 0.172, 0.0125, 0.0125, 0.035, { seg: 7 }));
  }
  return parts;
}
