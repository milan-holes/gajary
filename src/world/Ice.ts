import * as THREE from 'three';
import { Kit, type Place } from './Kit';
import { WATER_LEVEL, type Lakes } from './Lakes';

/** Top of the ice, where one stands: over the leaves that float on the ponds in summer. */
export const ICE = WATER_LEVEL + 0.04;

/** Swept for hockey: `yaw` is the direction from one goal to the other. */
export interface Rink {
  id: 'haban' | 'spek' | 'arena' | 'kuchajda';
  /** In a hall: ice in summer too. */
  indoor?: boolean;
  x: number;
  z: number;
  yaw: number;
  halfLength: number;
  halfWidth: number;
}

/**
 * A rink on each of the two ponds the user named. That people skate and play there is their wish; the places are the widest parts of the ponds, smaller than a real rink
 * of 60 by 30 m because the ponds are.
 */
export const RINKS: readonly Rink[] = [
  { id: 'haban', x: -926, z: 122, yaw: Math.PI / 2, halfLength: 19, halfWidth: 9 },
  { id: 'spek', x: -12, z: -981, yaw: 0, halfLength: 20, halfWidth: 10 },
];
/** The goal: 1.83 m wide and 1.22 m high as in the rules, its line this far from the end of the rink. */
export const GOAL = { width: 1.83, height: 1.22, line: 3 };

/** Metres from the middle of the rink towards the goal the home team attacks, and to the side. */
export function onRink(r: Rink, x: number, z: number): { along: number; across: number } {
  const dx = x - r.x, dz = z - r.z, s = Math.sin(r.yaw), c = Math.cos(r.yaw);
  return { along: dx * s + dz * c, across: dx * c - dz * s };
}

export function fromRink(r: Rink, along: number, across: number): { x: number; z: number } {
  const s = Math.sin(r.yaw), c = Math.cos(r.yaw);
  return { x: r.x + along * s + across * c, z: r.z + along * c - across * s };
}

/** Pale ice with the traces of skates in it. */
function iceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#b9ccd6';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    const x = rand() * 512, y = rand() * 512, r = 20 + rand() * 70, f = g.createRadialGradient(x, y, 0, x, y, r), light = rand() < 0.6;
    f.addColorStop(0, light ? 'rgba(232,242,247,0.34)' : 'rgba(120,150,166,0.22)');
    f.addColorStop(1, 'rgba(200,220,230,0)');
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.strokeStyle = 'rgba(244,250,253,0.55)';
  for (let i = 0; i < 150; i++) {
    g.lineWidth = 0.6 + rand() * 0.9;
    g.beginPath();
    g.arc(rand() * 512, rand() * 512, 40 + rand() * 190, rand() * 6.28, rand() * 6.28 + 0.6);
    g.stroke();
  }
  // Cracks
  g.strokeStyle = 'rgba(92,122,140,0.4)';
  for (let i = 0; i < 7; i++) {
    let x = rand() * 512, y = rand() * 512;
    const a = rand() * 6.28;
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 9; k++) g.lineTo((x += Math.cos(a) * 22 + (rand() - 0.5) * 18), (y += Math.sin(a) * 22 + (rand() - 0.5) * 18));
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Goal with its line at `z`, open towards the middle: red frame, white net. */
export function hockeyGoal(g: Place, z: number, s: number): void {
  const RED = 0xc02a2e;
  const w = GOAL.width / 2, h = GOAL.height, back = z + s * 1.05;
  for (const e of [-w, w]) g.bar([e, 0, z], [e, h, z], 0.03, RED, 7).bar([e, h, z], [e * 0.95, h * 0.75, back - s * 0.45], 0.02, RED, 5).bar([e * 0.95, h * 0.75, back - s * 0.45], [e * 0.9, 0, back], 0.02, RED, 5).bar([e, 0.02, z], [e * 0.9, 0.02, back], 0.02, RED, 5);
  g.bar([-w, h, z], [w, h, z], 0.03, RED, 7).bar([-w * 0.9, 0.02, back], [w * 0.9, 0.02, back], 0.02, RED, 5);
  for (let i = 1; i < 12; i++) {
    const x = -w * 0.95 + (i / 12) * w * 1.9;
    g.bar([x, h * 0.76, back - s * 0.45], [x * 0.95, 0.02, back], 0.006, 0xe9edf0, 3);
    g.bar([x, h, z], [x, h * 0.76, back - s * 0.45], 0.006, 0xe9edf0, 3);
  }
  for (let i = 1; i < 7; i++) {
    const y = (h * 0.76 * i) / 7, at = back - (s * 0.45 * i) / 7;
    g.bar([-w * 0.92, y, at], [w * 0.92, y, at], 0.006, 0xe9edf0, 3);
    for (const e of [-w, w]) g.bar([e * 0.96, y, z], [e * 0.92, y, at], 0.006, 0xe9edf0, 3);
  }
}

/** The lid on the still waters in winter, with the two rinks marked on it, their goals, and benches of snow around them. */
export function buildIce(lakes: Lakes): THREE.Group {
  const all = new THREE.Group(), pos: number[] = [], uv: number[] = [];
  for (const w of lakes.waters.filter((q) => lakes.still(q))) {
    for (const f of THREE.ShapeUtils.triangulateShape(w.pts.map(([x, z]) => new THREE.Vector2(x, -z)), [])) for (const i of f) {
      pos.push(w.pts[i][0], ICE, w.pts[i][1]);
      uv.push(w.pts[i][0] / 14, w.pts[i][1] / 14);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const mat = new THREE.MeshPhongMaterial({ map: iceTexture(), side: THREE.DoubleSide, shininess: 90, specular: 0x66737a });
  // The wind keeps it clear: only some of the snow stays
  mat.userData.bare = 0.8;
  const sheet = new THREE.Mesh(geo, mat);
  sheet.receiveShadow = true;
  all.add(sheet);

  const kit = new Kit(), painted = new Kit(), RED = 0xc02a2e, BLUE = 0x2a55a8;
  for (const r of RINKS) {
    const g = kit.at(r.x, r.z, r.yaw, ICE), marks = painted.at(r.x, r.z, r.yaw, ICE), L = r.halfLength, W = r.halfWidth, line = (z: number, w: number, c: number) => marks.flat([[-W, z - w / 2], [W, z - w / 2], [W, z + w / 2], [-W, z + w / 2]], 0.004, c);
    line(0, 0.3, RED);
    for (const s of [-1, 1]) {
      line(s * L * 0.33, 0.3, BLUE);
      line(s * (L - GOAL.line), 0.06, RED);
      hockeyGoal(g, s * (L - GOAL.line), s);
    }
    marks.flat(Array.from({ length: 24 }, (_, i): [number, number] => [Math.cos(i * 0.262) * 0.25, Math.sin(i * 0.262) * 0.25]), 0.006, BLUE);
    // Snow pushed aside, with gaps to skate in and out
    for (const [ax, az, bx, bz] of [[-W, -L, W, -L], [-W, L, W, L], [-W, -L, -W, L], [W, -L, W, L]]) {
      const n = Math.round(Math.hypot(bx - ax, bz - az) / 0.7), across = az === bz;
      for (let i = 0; i < n; i++) {
        if (!across && Math.abs(i - n / 2) < 2.2) continue;
        const t = (i + 0.5) / n, k = Math.sin(i * 12.9898 + ax) * 43758.5453, v = k - Math.floor(k);
        g.cyl(0.34 + v * 0.16, 0.12 + v * 0.1, 0.2 + v * 0.16, ax + (bx - ax) * t, -0.02, az + (bz - az) * t, v > 0.5 ? 0xeef3f6 : 0xe2eaef, 7);
      }
    }
  }
  const lines = painted.build(1);
  // Trodden and swept: the paint shows whatever falls
  lines.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).userData.bare = 1; });
  all.add(kit.build(1, true), lines);
  return all;
}
