import * as THREE from 'three';
import type { TextureBundle } from '../textures';
import type { AddWall } from './Fences';
import type { Kit } from './Kit';
import type { Ridge } from './Relief';

type Pt = [number, number];

/**
 * Autocross track. That Gajary has a motor club whose drivers raced in the Carpathian autocross cup, and that it once held a race in the village, is known from the village
 * paper (1-2/2015). Where the track was is not: place and shape are invented. It lies in the fields south-west of the crossroads "pri kruhu", at the end of a real lane.
 */
const BENDS: Pt[] = [
  [-1886, 706], [-1836, 711], [-1770, 709], [-1706, 704], [-1678, 676], [-1688, 641], [-1728, 630], [-1764, 616], [-1759, 583], [-1722, 566], [-1734, 545], [-1790, 541],
  [-1846, 553], [-1866, 590], [-1846, 628], [-1862, 657], [-1908, 652], [-1936, 668], [-1927, 698],
];
/** Width of the clay. */
export const TRACK_WIDTH = 13;
/** Metres after the start line of each hump one jumps over. */
const HUMPS = [92, 345, 545];

/** Middle line of one lap, a point every four metres; the first is the start line and the last lies on it again. */
export const LAP: { x: number; z: number }[] = (() => {
  const curve = new THREE.CatmullRomCurve3(BENDS.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
  const n = Math.round(curve.getLength() / 4);
  return Array.from({ length: n + 1 }, (_, i) => curve.getPointAt((i % n) / n)).map((p) => ({ x: p.x, z: p.z }));
})();
export const LAP_LENGTH = LAP.reduce((s, p, i) => (i ? s + Math.hypot(p.x - LAP[i - 1].x, p.z - LAP[i - 1].z) : 0), 0);

const along = (s: number): { x: number; z: number; ux: number; uz: number } => {
  const n = LAP.length - 1, i = Math.floor(((((s % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH) / LAP_LENGTH) * n), a = LAP[i], b = LAP[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z);
  return { x: a.x, z: a.z, ux: (b.x - a.x) / l, uz: (b.z - a.z) / l };
};

/** Cars of the club stand here when nobody races, their noses to the track. */
export const PADDOCK = { x: -1722, z: 520, yaw: 0 };
/** Whoever stands in front of the race office can enter. */
export const OFFICE = { x: -1702, z: 512 };

/** Is this the clay of the track? */
export function onClay(x: number, z: number): boolean {
  if (x < -1960 || x > -1660 || z < 525 || z > 725) return false;
  return LAP.some((p) => Math.hypot(p.x - x, p.z - z) < TRACK_WIDTH / 2 + 1);
}

/** Humps across the track, and the low bank behind which people watch. */
export function trackRidges(): Ridge[] {
  const humps = HUMPS.map((s): Ridge => {
    const p = along(s), w = TRACK_WIDTH / 2 + 0.5;
    return { pts: [[p.x - p.uz * w, p.z + p.ux * w], [p.x + p.uz * w, p.z - p.ux * w]], half: 0.8, height: 1.05, slope: 6 };
  });
  return [...humps, { pts: [[-1880, 737], [-1720, 733]], half: 1.6, height: 1.5, slope: 4.5 }];
}

/** Everything that stands beside the clay; the clay itself is laid by GajaryWorld over the humps. */
export function buildAutocross(kit: Kit, small: Kit, addWall: AddWall, textures: TextureBundle, group: THREE.Group): void {
  const g = kit.at(0, 0, 0), s = small.at(0, 0, 0);
  const board = (title: string, sub: string, w: number, h: number, x: number, y: number, z: number, yaw: number, bg: string, fg: string) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: textures.createSignTexture(title, sub, bg, fg, fg), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.rotation.y = yaw;
    m.userData.level = 1;
    group.add(m);
  };
  // Earth thrown up along the edge, and tyres where cars fly off: outside of every bend
  const n = LAP.length - 1, w = TRACK_WIDTH / 2;
  const turn = (i: number): number => {
    const [a, b, c] = [LAP[(i - 3 + n) % n], LAP[i % n], LAP[(i + 3) % n]];
    const t = Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z);
    return Math.atan2(Math.sin(t), Math.cos(t));
  };
  for (let i = 0; i < n; i++) {
    const p = LAP[i], q = LAP[i + 1], l = Math.hypot(q.x - p.x, q.z - p.z), ux = (q.x - p.x) / l, uz = (q.z - p.z) / l, bend = turn(i);
    for (const side of [1, -1]) {
      const at = (off: number, on = 0): Pt => [p.x + uz * side * off + ux * on, p.z - ux * side * off + uz * on];
      // Turning left (positive) throws one to the right
      const outside = Math.abs(bend) > 0.13 && Math.sign(bend) !== side;
      if (outside) {
        const a = at(w + 0.9), b: Pt = [q.x + uz * side * (w + 0.9), q.z - ux * side * (w + 0.9)];
        // The other arm of the track may pass here
        if (LAP.some((o, k) => Math.min(Math.abs(k - i), n - Math.abs(k - i)) > 8 && Math.hypot(o.x - a[0], o.z - a[1]) < w + 1.5)) continue;
        addWall(a[0], a[1], b[0], b[1], 0.8, 0.95);
        for (let k = 0; k < 5; k++) {
          const t = at(w + 0.9, k * 0.8);
          for (let h = 0; h < 3; h++) s.cyl(0.36, 0.36, 0.25, t[0], 0.04 + h * 0.26, t[1], h === 1 && (i + k) % 2 ? 0xe9e6dd : k % 2 ? 0x1c1d1f : 0x232427, 9);
        }
      } else if (i % 5 === 0) {
        const t = at(w + 0.7);
        s.cyl(0.05, 0.05, 0.8, t[0], 0, t[1], side > 0 ? 0xd62828 : 0xf1efe8, 5);
      }
    }
  }
  // Start line and gantry
  const st = along(0), yaw = Math.atan2(st.ux, st.uz), gate = kit.at(st.x, st.z, yaw), line = small.at(st.x, st.z, yaw);
  for (const e of [-1, 1]) {
    const x = e * (w + 1.6), p = gate.p(x, 0, 0);
    gate.box(0.35, 5.2, 0.35, x, 0, 0, 0x30363d).box(1.1, 0.25, 1.1, x, 0, 0, 0x8d8f8c);
    addWall(p[0] - 0.3, p[2], p[0] + 0.3, p[2], 0.6, 6);
  }
  gate.box(w * 2 + 3.6, 0.3, 0.3, 0, 5.1, 0, 0x30363d);
  for (let i = 0; i < 24; i++) for (const r of [0, 1]) line.box((w * 2) / 24, 0.012, 0.5, -w + ((i + 0.5) * w * 2) / 24, 0.13, r * 0.5, (i + r) % 2 ? 0x141518 : 0xf2f1ec);
  for (const back of [0, 1]) board('AUTOKROS GAJARY', back ? 'ŠTART' : 'CIEĽ', 9, 1.4, st.x - Math.sin(yaw) * (back ? 0.2 : -0.2), 4.2, st.z - Math.cos(yaw) * (back ? 0.2 : -0.2), yaw + (back ? Math.PI : 0), '#101418', '#facc15');

  // Race office: a trailer with a counter, an awning, fuel cans and a trophy table
  const o = kit.at(OFFICE.x + 2, OFFICE.z - 6, 0), oz = small.at(OFFICE.x + 2, OFFICE.z - 6, 0);
  o.box(6.4, 2.5, 2.4, 0, 0.45, 0, 0xf0efe9).box(6.4, 0.35, 2.42, 0, 0.9, 0, 0xd62828).box(2.4, 1, 0.06, -0.6, 1.45, 1.2, 0x22272c).box(2.6, 0.06, 0.6, -0.6, 1.4, 1.45, 0xb9bec2);
  o.box(3.2, 0.05, 1.9, -0.6, 2.75, 2.1, 0xd62828, 0.12);
  for (const e of [-1.6, 1.6]) oz.cyl(0.4, 0.4, 0.22, e, 0.1, 1.15, 0x1c1d1f, 10);
  for (const e of [-2.1, 0.9]) oz.bar([e, 0, 2.95], [e, 2.62, 2.95], 0.03, 0xb9bec2);
  addWall(OFFICE.x - 1.2, OFFICE.z - 6, OFFICE.x + 5.2, OFFICE.z - 6, 2.4, 3);
  board('PRIHLÁŠKY', 'AUTO MOTO KLUB GAJARY', 2.6, 0.62, OFFICE.x + 1.4, 3.2, OFFICE.z - 4.75, 0, '#d62828', '#ffffff');
  // Marquees of the paddock
  for (const [i, x] of [-1742, -1731].entries()) {
    const m = kit.at(x, 505, 0), t = small.at(x, 505, 0);
    for (const [a, b] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) t.bar([a, 0, b], [a, 2.2, b], 0.035, 0xb9bec2);
    const roof = i ? 0x1d4ed8 : 0xf0efe9, top = m.p(0, 3.2, 0);
    for (const [a, b] of [[[-2.5, -2.5], [2.5, -2.5]], [[2.5, -2.5], [2.5, 2.5]], [[2.5, 2.5], [-2.5, 2.5]], [[-2.5, 2.5], [-2.5, -2.5]]] as [Pt, Pt][]) {
      kit.tri(m.p(b[0], 2.2, b[1]), m.p(a[0], 2.2, a[1]), top, new THREE.Color(roof));
    }
    t.box(1.8, 0.06, 0.7, 0, 0.8, -1.4, 0x9aa0a4).cyl(0.18, 0.18, 0.5, 1.6, 0, 1.2, 0xc62828).cyl(0.18, 0.18, 0.5, 1.2, 0, 1.5, 0x1f5fbf).cyl(0.34, 0.34, 0.24, -1.6, 0, 0.9, 0x1c1d1f, 10).cyl(0.34, 0.34, 0.24, -1.6, 0.25, 0.9, 0x1c1d1f, 10);
  }
  // Banners along the straight
  for (const [i, x] of [-1856, -1812, -1768].entries()) {
    const z = 722.5;
    for (const e of [-3, 3]) s.bar([x + e, 0, z], [x + e, 1.25, z], 0.04, 0x6b7075);
    board(['PNEU · OLEJE · DIELY', 'KARPATSKÝ POHÁR', 'DRŽ TO POD PLYNOM'][i], '', 6, 0.9, x, 0.75, z - 0.03, Math.PI, ['#1d4ed8', '#d62828', '#15803d'][i], '#ffffff');
    addWall(x - 3, z, x + 3, z, 0.15, 1.2);
  }
  g.box(0.12, 2.6, 0.12, -1690, 0, 497, 0x6b4a2c);
  board('AUTOKROS', '← TRAŤ', 1.9, 0.8, -1690, 2.3, 497.1, 0, '#facc15', '#111827');
}
