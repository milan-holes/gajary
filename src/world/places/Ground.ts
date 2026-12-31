import * as THREE from 'three';
import type { AddWall } from '../Fences';
import { buildMasts } from '../Floodlights';
import type { Kit } from '../Kit';
import { buildGoal, netMaterial, pitchTexture, type GroundPlan } from '../Stadium';

type Pt = [number, number];

/** Pitch, goals, shelters and track of another place. Where they lie is measured in the orthophoto; the floodlights are a guess, as in Gajary. */
export function buildGround(p: GroundPlan, kit: Kit, addWall: AddWall, lanes = 0): THREE.Group {
  const group = new THREE.Group(), net = netMaterial(), g = kit.at(p.x, p.z, p.yaw);
  // The picture has the lines of a pitch of 62 by 101.4 m and three metres of grass around
  const grass = new THREE.Mesh(new THREE.PlaneGeometry((70 * p.halfWidth) / 31, (104 * p.halfLength) / 50.7), new THREE.MeshLambertMaterial({ map: pitchTexture() }));
  grass.rotation.set(-Math.PI / 2, 0, p.yaw, 'XYZ');
  grass.position.set(p.x, 0.07, p.z);
  grass.receiveShadow = true;
  group.add(grass);
  for (const s of [1, -1]) {
    const [x, , z] = g.p(0, 0, s * p.halfLength);
    buildGoal(group, kit, addWall, x, z, p.yaw + (s > 0 ? Math.PI : 0), 7.32, 2.44, 2, net);
    for (const e of [-1, 1]) g.cyl(0.02, 0.02, 1.5, e * p.halfWidth, 0, s * p.halfLength, 0xf2e24a, 5).box(0.4, 0.28, 0.02, e * p.halfWidth + 0.2, 1.2, s * p.halfLength, 0xd8232a);
  }
  for (const [x, z, w] of p.shelters) {
    const b = kit.at(x, z, p.yaw + Math.PI / 2);
    for (const e of [-w / 2, w / 2]) b.box(0.06, 2, 0.06, e, 0, 0.6, 0x8d9296).box(0.05, 1.9, 1.2, e, 0.1, 0, 0xc7d6dd);
    b.box(w + 0.2, 0.06, 1.6, 0, 2.02, 0, 0xdfe8ec, 0.06).box(w, 1.7, 0.05, 0, 0.3, -0.72, 0xc7d6dd).box(w - 0.3, 0.06, 0.36, 0, 0.44, -0.4, 0x2f5d9a);
    for (const i of [-1, 0, 1]) b.box(0.06, 0.44, 0.3, i * (w / 2 - 0.3), 0, -0.4, 0x4d5358);
    const [a, c] = [b.p(-w / 2, 0, -0.7), b.p(w / 2, 0, -0.7)];
    addWall(a[0], a[2], c[0], c[2], 0.12, 2);
  }
  if (lanes) {
    // Oval with 84.4 m straights, as every track of 400 m; here somewhat shorter in the bends
    const ring = (r: number): Pt[] => [1, -1].flatMap((s) => Array.from({ length: 21 }, (_, i): Pt => {
      const a = (i / 20) * Math.PI;
      return [Math.cos(a) * r * s, s * (42.2 + Math.sin(a) * r)];
    }));
    const inner = p.halfWidth + 3.2, band = (r0: number, r1: number, y: number, col: number) => {
      const [a, b] = [ring(r0), ring(r1)];
      a.forEach((q, i) => {
        const j = (i + 1) % a.length;
        g.flat([q, a[j], b[j], b[i]], y, col);
      });
    };
    band(inner, inner + lanes * 1.22, 0.072, 0xa8493a);
    for (let k = 0; k <= lanes; k++) band(inner + k * 1.22 - 0.03, inner + k * 1.22 + 0.03, 0.078, 0xe9e4da);
  }
  group.add(buildMasts(g, addWall));
  return group;
}
