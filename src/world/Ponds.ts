import type { GajaryMapData, RoadData, SpekData } from '../types';
import type { Lakes } from './Lakes';
import type { AddWall } from './Fences';
import { pointInPolygon } from './Footprint';
import type { Platform } from './Interiors';
import type { Kit, Place } from './Kit';
import { hash } from './Decorations';
import { RIVER } from './Lakes';
import { HARBOUR } from './Morava';

type Pt = [number, number];

const DECK = 0.42;
/** Length of the slope at each end of a footbridge. */
const RAMP = 2.2;

/** Parts of a line that lie outside all bridges. */
function outsideBridges(a: Pt, b: Pt, bridges: SpekData['bridges']): [Pt, Pt][] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const steps = Math.max(1, Math.ceil(len / 0.4));
  const at = (t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const onBridge = ([x, z]: Pt) => bridges.some(([x1, z1, x2, z2, w]) => {
    const l = Math.hypot(x2 - x1, z2 - z1), dx = (x2 - x1) / l, dz = (z2 - z1) / l;
    const u = (x - x1) * dx + (z - z1) * dz, v = (x - x1) * -dz + (z - z1) * dx;
    return u > -0.6 && u < l + 0.6 && Math.abs(v) < w / 2 + 0.25;
  });
  const out: [Pt, Pt][] = [];
  let from: number | null = null;
  for (let i = 0; i < steps; i++) {
    const free = !onBridge(at((i + 0.5) / steps));
    if (free) from ??= i;
    if (from !== null && (!free || i === steps - 1)) {
      out.push([at(from / steps), at((free ? i + 1 : i) / steps)]);
      from = null;
    }
  }
  return out;
}

/** Railings along both sides of the bridges over the river, wherever there is water beside them and not the next carriageway. */
export function buildRailings(lakes: Lakes, kit: Kit, addWall: AddWall): void {
  for (const r of lakes.bridges) for (let i = 1; i < r.pts.length; i++) {
    const [a, b] = [r.pts[i - 1], r.pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 4), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    for (const s of [-1, 1]) {
      const at = (k: number, o: number): Pt => [a[0] + (b[0] - a[0]) * (k / n) + uz * s * (r.width / 2 + o), a[1] + (b[1] - a[1]) * (k / n) - ux * s * (r.width / 2 + o)];
      for (let k = 0; k < n; k++) {
        const out = at(k + 0.5, 1.4);
        if (!lakes.under(...out) || lakes.bridged(...out)) continue;
        const [p, q] = [at(k, 0.2), at(k + 1, 0.2)];
        addWall(p[0], p[1], q[0], q[1], 0.15, 1.3);
        const g = kit.at(0, 0, 0);
        g.cyl(0.05, 0.05, 1.1, p[0], 0.1, p[1], 0x59666b, 5);
        for (const y of [0.55, 1.15]) g.bar([p[0], y, p[1]], [q[0], y, q[1]], 0.035, 0x59666b, 4);
      }
    }
  }
}

/**
 * Ponds: Habán, the fishing lake behind Pivovar, and Špek with its fire-water basin, channel and dam. Shorelines from OpenStreetMap, reeds,
 * duckweed and colours after the aerial photo. The bank stops cars and villagers but not the player, who can swim
 * (Lakes.ts); bridges leave a gap in it.
 * The water itself is one sheet, see Water.ts.
 */
export function buildPonds(map: GajaryMapData, kit: Kit, small: Kit, addWall: AddWall, platforms: Platform[], over: RoadData[] = []): void {
  const g = kit.at(0, 0, 0);
  const s = small.at(0, 0, 0);
  const bridges: SpekData['bridges'] = [...(map.spek?.bridges ?? []), ...over.flatMap((r) => r.pts.slice(1).map((b, i): SpekData['bridges'][number] => [...r.pts[i], ...b, r.width + 1]))];
  const water = map.areas.filter((a) => a.kind === 'water' && a.pts.length > 2);
  water.forEach((pond, n) => {
    const { pts, cx, cz, holes = [] } = pond;
    const wet = (x: number, z: number) => pointInPolygon(x, z, pts) && !holes.some((h) => pointInPolygon(x, z, h));
    const others = water.filter((o) => o !== pond);
    const channel = pts.length < 5 && Math.hypot(cx + 110, cz + 830) < 110;
    const overgrown = pond.name === 'Špek' || pond.name === 'Zohorský kanál';
    for (const ring of [pts, ...holes]) {
      let turn = 0;
      ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; turn += a[0] * b[1] - b[0] * a[1]; });
      // The bank of an island lies on its inside
      const side = (Math.sign(turn) || 1) * (ring === pts ? 1 : -1);
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 0.05) return;
        // Outwards, seen from the water
        const nx = (side * (b[1] - a[1])) / len, nz = (-side * (b[0] - a[0])) / len;
        const joined = (x: number, z: number) => others.some((o) => pointInPolygon(x + nx * 0.4, z + nz * 0.4, o.pts));
        if (!joined((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) for (const [p, q] of outsideBridges(a, b, bridges)) addWall(p[0], p[1], q[0], q[1], 0.3, 3, 'shore');
        // The straight south-west side of the fire-water basin is concrete
        const concrete = pond.name === 'Požiarna nádrž' && a[0] < -148 && b[0] < -148 && len > 40;
        if (concrete) {
          const mx = (a[0] + b[0]) / 2 + nx * 0.25, mz = (a[1] + b[1]) / 2 + nz * 0.25;
          g.box(0.5, 0.24, len, mx, 0, mz, 0xc9c5b8, 0, Math.atan2(b[0] - a[0], b[1] - a[1]));
          return;
        }
        if (channel) return;
        // Muddy bank
        const e = 0.9;
        kit.quad([a[0], 0.1, a[1]], [b[0], 0.1, b[1]], [b[0] + nx * e, 0.085, b[1] + nz * e], [a[0] + nx * e, 0.085, a[1] + nz * e], 0x5c6240);
        for (let t = 0.5; t < len; t += pond.name === RIVER ? 2.2 : 0.9) {
          const k = Math.round(a[0] * 7 + a[1] * 3 + t * 10);
          const x = a[0] + ((b[0] - a[0]) * t) / len, z = a[1] + ((b[1] - a[1]) * t) / len;
          if (joined(x, z) || bridges.some(([x1, z1, x2, z2]) => Math.abs((x - x1) * (z2 - z1) - (z - z1) * (x2 - x1)) / Math.hypot(x2 - x1, z2 - z1) < 2.2 && Math.hypot(x - (x1 + x2) / 2, z - (z1 + z2) / 2) < 10)) continue;
          // Duckweed collects along the shore
          if (overgrown && hash(k, 8) < 0.6) s.cyl(0.5 + hash(k, 9) * 0.9, 0.5 + hash(k, 9) * 0.9, 0.01, x - nx * (0.8 + hash(k, 10) * 1.4), 0.1, z - nz * (0.8 + hash(k, 10) * 1.4), hash(k, 11) < 0.5 ? 0x8fae4c : 0x7d9c43, 7);
          // Reeds in stretches, with open shore between them
          if (Math.sin((a[0] + t) * 0.13 + n) + Math.cos((a[1] - t) * 0.11) < -0.35) continue;
          const o = (hash(k, 1) - 0.65) * 1.4;
          // Open bank at the harbour
          if (pond.name === RIVER && Math.hypot(x - HARBOUR.x, z - HARBOUR.z) < 66) continue;
          g.plant('grass', x + nx * o, 0.06, z + nz * o, 1.1 + hash(k, 2) * 0.5, 1.2 + hash(k, 3) * 0.9, hash(k, 4) * 3, 0.72 + hash(k, 5) * 0.2);
        }
      });
    }
    // Floating leaves: a few on the ponds, whole patches on Špek
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    const [x0, z0] = [Math.min(...xs), Math.min(...zs)], [w, h] = [Math.max(...xs) - x0, Math.max(...zs) - z0];
    const patches = pond.name === RIVER ? 0 : pond.name === 'Špek' ? 110 : pond.name === 'Požiarna nádrž' || channel || overgrown ? 0 : 7;
    for (let i = 0; i < patches; i++) {
      const x = x0 + hash(i, n + 50) * w, z = z0 + hash(i, n + 60) * h;
      if (!wet(x, z)) continue;
      const r = 1 + hash(i, 72) * 2.2;
      for (let j = 0; j < 5 + r * 4; j++) {
        const t = hash(i * 31 + j, 73) * 6.283, d = Math.sqrt(hash(i * 31 + j, 74)) * r;
        const [px, pz] = [x + Math.cos(t) * d, z + Math.sin(t) * d];
        if (wet(px, pz)) s.cyl(0.3 + hash(j, 75) * 0.35, 0.3 + hash(j, 75) * 0.35, 0.012, px, 0.102, pz, [0x5d7a3a, 0x6f8c45, 0x7c9a4c][j % 3], 7);
      }
    }
  });
  if (map.spek) buildSpek(map.spek, g, s, addWall, platforms);
  // Reedbed north of Špek
  for (const reeds of map.areas.filter((a) => a.kind === 'wetland')) {
    const xs = reeds.pts.map((p) => p[0]), zs = reeds.pts.map((p) => p[1]);
    let k = 0;
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 2.6) for (let z = Math.min(...zs); z < Math.max(...zs); z += 2.6) {
      k++;
      const px = x + hash(k, 80) * 2.4, pz = z + hash(k, 81) * 2.4;
      if (!pointInPolygon(px, pz, reeds.pts) || water.some((o) => pointInPolygon(px, pz, o.pts))) continue;
      g.plant('grass', px, 0, pz, 2 + hash(k, 82), 1.7 + hash(k, 83) * 0.9, hash(k, 84) * 3, 0.7 + hash(k, 85) * 0.22);
    }
  }
}

/** Dam, footbridges and the promenade of concrete panels. Places and widths from the aerial photo, heights and railings are guesses. */
function buildSpek(spek: SpekData, g: Place, s: Place, addWall: AddWall, platforms: Platform[]): void {
  // Pale stones along both edges of the dam
  const { dam } = spek;
  for (let i = 0; i + 1 < dam.length; i++) {
    const [a, b] = [dam[i], dam[i + 1]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
    for (let t = 0.4; t < len; t += 0.75) for (const e of [-1, 1]) {
      const k = Math.round((a[0] + t) * 13 + e);
      if (hash(k, 20) < 0.25) continue;
      const o = e * (1.95 + hash(k, 21) * 0.3);
      s.box(0.5 + hash(k, 22) * 0.3, 0.08 + hash(k, 23) * 0.1, 0.4 + hash(k, 24) * 0.2, a[0] + dx * t - dz * o, 0.06, a[1] + dz * t + dx * o, [0xbdb9aa, 0xa9a698, 0xcac5b4][k & 1 ? 0 : hash(k, 25) < 0.5 ? 1 : 2], 0, Math.atan2(dx, dz) + hash(k, 26) * 0.4);
    }
  }

  spek.bridges.forEach(([x1, z1, x2, z2, w], n) => {
    const len = Math.hypot(x2 - x1, z2 - z1), dx = (x2 - x1) / len, dz = (z2 - z1) / len, yaw = Math.atan2(dx, dz);
    const at = (u: number, v: number): Pt => [x1 + dx * u - dz * v, z1 + dz * u + dx * v];
    const wood = n > 0;
    const y = (u: number) => DECK * Math.min(1, u / RAMP, (len - u) / RAMP);
    // Planks, or concrete over the sluice
    const step = wood ? 0.22 : 1.1;
    for (let u = step / 2; u < len; u += step) {
      const [x, z] = at(u, 0), k = Math.round(u * 50);
      s.box(w, 0.07, step - (wood ? 0.02 : 0.03), x, y(u) + 0.05, z, wood ? [0x8d7a62, 0x7f6d57, 0x97856c][k % 3] : 0xbfbbad, 0, yaw);
    }
    for (const e of [-1, 1]) {
      const [a, b] = [at(RAMP * 0.6, (e * w) / 2), at(len - RAMP * 0.6, (e * w) / 2)];
      addWall(...at(0.3, e * (w / 2 + 0.12)), ...at(len - 0.3, e * (w / 2 + 0.12)), 0.1, 3, 'rail');
      g.bar([a[0], DECK * 0.6 + 0.02, a[1]], [b[0], DECK * 0.6 + 0.02, b[1]], 0.07, wood ? 0x6b5a45 : 0x9a978c, 5);
      for (const h of [0.5, 1]) s.bar([a[0], DECK + h, a[1]], [b[0], DECK + h, b[1]], 0.028, 0x707a80, 5);
      for (let u = RAMP * 0.6; u <= len - RAMP * 0.6 + 0.01; u += (len - RAMP * 1.2) / Math.max(2, Math.round((len - RAMP * 1.2) / 1.8))) {
        const p = at(u, (e * w) / 2);
        s.bar([p[0], 0.05, p[1]], [p[0], DECK + 1.02, p[1]], 0.032, 0x707a80, 5);
      }
    }
    const [cx, cz] = at(len / 2, 0), top = 0.12;
    platforms.push({ x: cx, z: cz, yaw, hw: w / 2, hd: len / 2 - RAMP, y0: DECK + top, y1: DECK + top });
    for (const [u, y0, y1] of [[RAMP / 2, DECK + top, 0], [len - RAMP / 2, 0, DECK + top]]) {
      const [x, z] = at(u, 0);
      platforms.push({ x, z, yaw, hw: w / 2, hd: RAMP / 2, y0, y1 });
    }
  });
  // Wheel of the sluice gate
  const [sx, sz] = [spek.gaps[0][0][0], spek.gaps[0][0][1] + 4.6];
  g.box(0.12, 1.5, 0.12, sx - 0.5, 0.3, sz, 0x4d5a52).box(0.12, 1.5, 0.12, sx + 0.5, 0.3, sz, 0x4d5a52).box(1.2, 0.12, 0.16, sx, 1.75, sz, 0x4d5a52).box(1.7, 0.9, 0.08, sx, 0, sz + 0.05, 0x6a5a48);

  // Concrete panels laid in rows, none quite level
  spek.slabs.forEach(({ pts, width }, n) => {
    const rows = Math.max(1, Math.round(width / 1.6));
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
      const count = Math.max(1, Math.round(len / 2.4));
      for (let c = 0; c < count; c++) for (let r = 0; r < rows; r++) {
        const k = n * 1000 + i * 300 + c * 7 + r;
        const u = ((c + 0.5) * len) / count, v = ((r + 0.5) / rows - 0.5) * width;
        g.box(width / rows - 0.07, 0.03 + hash(k, 30) * 0.02, len / count - 0.07, a[0] + dx * u - dz * v, 0.105 + hash(k, 32) * 0.012, a[1] + dz * u + dx * v, [0xcfcabb, 0xc4beae, 0xd6d1c3][Math.floor(hash(k, 31) * 3)], 0, Math.atan2(dx, dz) + (hash(k, 33) - 0.5) * 0.03);
      }
    }
  });
}
