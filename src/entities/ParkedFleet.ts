import type { GajaryWorld } from '../world/GajaryWorld';
import { closestOnSegment, pointInPolygon } from '../world/Footprint';
import type { VehicleKind } from './VehicleSystem';
import type { Gate } from '../world/Gates';
import { fate } from '../world/StreetBays';
import { amongRamps } from '../world/SkatePark';

export interface ParkedSpot {
  kind: VehicleKind;
  x: number;
  z: number;
  yaw: number;
  color: number;
  plate: string;
}

/** Cars standing in the Street View frames, at the place and in the colour seen there. */
const SEEN: { kind: VehicleKind; x: number; z: number; color: number }[] = [
  { kind: 'golf', x: -184, z: -520, color: 0x1f2630 }, // Na Riadku 95, dark Golf
  { kind: 'van', x: -62, z: 38, color: 0xf0f1f0 }, // Hlavná 88, white Rifter
];

/** Cars seen on the driveways between 1. mája 15 and 17, nose to the houses; places measured from the photo to about a metre. */
const SEEN_ON_DRIVES: { kind: VehicleKind; x: number; z: number; yaw: number; color: number }[] = [
  { kind: 'suv', x: -26.6, z: -354.2, yaw: Math.PI, color: 0x8d8a86 },
  { kind: 'octavia', x: -30.6, z: -354.3, yaw: Math.PI, color: 0x23272d },
  { kind: 'golf', x: -34.4, z: -353.8, yaw: Math.PI, color: 0xc9ccd0 },
];

/** Where bicycles, scooters and mopeds lean: pubs, shops, school, church, stadium. The places are real, what stands there is a guess. */
const RACKS: { x: number; z: number; bikes: number; scooters?: number; moto?: 'jawa' | 'babetta' }[] = [
  { x: 104, z: 84.8, bikes: 3, scooters: 1, moto: 'babetta' }, // COOP Jednota, on the grass in front of the raised entrance
  { x: 446, z: -175, bikes: 2 }, // COOP, Záhradná
  { x: 152, z: -14, bikes: 4, scooters: 3 }, // ZŠ
  { x: -72, z: -9, bikes: 2, scooters: 1, moto: 'jawa' }, // Pizzeria Kino
  { x: 392, z: 196, bikes: 2, moto: 'jawa' }, // Pohostinstvo Čermák
  { x: -392, z: -378, bikes: 2, moto: 'babetta' }, // Pohostinstvo Fabiš
  { x: -36, z: -600, bikes: 2, scooters: 2, moto: 'jawa' }, // Matelko, ŠK Gajary
  { x: 92, z: -4, bikes: 2, scooters: 2 }, // Fontána
  { x: -60, z: 17, bikes: 1, scooters: 1, moto: 'jawa' }, // Church
  { x: 72, z: 112, bikes: 2 }, // Post office
  { x: 98, z: -96, bikes: 2, moto: 'babetta' }, // Ajka
  { x: 184, z: -222, bikes: 0, moto: 'jawa' }, // RAJA PNEU
  { x: 158, z: -51, bikes: 1, scooters: 1 }, // FUČO Barber Studio
];

export const CAR_KINDS: VehicleKind[] = ['octavia', 'fabia', 'golf', 'suv', 'felicia', 'octavia', 'van', 'fabia', 'golf'];
export const CAR_COLOURS = [0xc9ccd0, 0x23272d, 0xeeeeec, 0x7d1a1d, 0x27405f, 0x5d6369, 0xa9acb0, 0x3f4a3d, 0xb3231f, 0x6f5d49, 0x1b2f52];
export const SCOOTER_COLOURS = [0x24272b, 0xe4e4e0, 0x24272b, 0x4a5057, 0x1f8f88, 0xb43a2c];
export const BIKE_COLOURS = [0x1f4f8f, 0xa52a22, 0x2c6b3f, 0x23262b, 0xd9d7cf, 0x7a3d86];

export function planParkedFleet(world: GajaryWorld): ParkedSpot[] {
  let seed = 90061;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const pick = <T,>(l: T[]) => l[Math.floor(rand() * l.length)];
  const plate = () => `MA${100 + Math.floor(rand() * 900)}${pick(['AB', 'BC', 'CK', 'DL', 'EH', 'FN'])}`;
  const spots: ParkedSpot[] = [];
  const { bounds } = world.mapData.meta;

  const free = (x: number, z: number, r: number): boolean =>
    x > bounds.minX + 5 && x < bounds.maxX - 5 && z > bounds.minZ + 5 && z < bounds.maxZ - 5 &&
    !world.resolveCircleCollision(x, z, r).hit &&
    !world.roomAt(x, z) &&
    spots.every((s) => Math.hypot(s.x - x, s.z - z) > (s.kind === 'bicycle' || s.kind === 'scooter' ? 1.6 : r * 2 + 0.8)) &&
    world.serviceZones.every((s) => Math.hypot(s.x - x, s.z - z) > 7);
  const onRoad = (x: number, z: number, margin: number) => world.index.nearestRoad(x, z, 9, (r) => r.drivable, margin) !== null;
  /** Whole car length clear of walls and of the carriageway. */
  // Nothing is parked inside a garden closed by a hedge: it could not get out
  const closed = (world.mapData.barriers ?? []).filter((b) => b.kind === 'hedge' && b.pts.length > 3 && b.pts[0].join() === b.pts[b.pts.length - 1].join());
  const fits = (x: number, z: number, yaw: number, roadMargin: number): boolean =>
    !closed.some((b) => pointInPolygon(x, z, b.pts)) &&
    [-1.5, 0, 1.5].every((o) => {
      const px = x + Math.sin(yaw) * o;
      const pz = z + Math.cos(yaw) * o;
      return free(px, pz, 1.1) && !onRoad(px, pz, roadMargin);
    });
  /** Some part of a car stands on a footpath. */
  const onFoot = (x: number, z: number, yaw: number): boolean => [-2.2, 0, 2.2].some((a) => world.index.nearestRoad(x + Math.sin(yaw) * a, z + Math.cos(yaw) * a, 5, (r) => !r.drivable, 1) !== null);
  /** The whole outline of a car clear of walls, streets, pavements and other cars; `gate` is open. */
  const stands = (x: number, z: number, yaw: number, gate?: Gate): boolean => {
    const s = Math.sin(yaw), c = Math.cos(yaw), was = gate?.wall.off;
    if (gate) gate.wall.off = true;
    const ok = !closed.some((b) => pointInPolygon(x, z, b.pts)) && spots.every((o) => Math.hypot(o.x - x, o.z - z) > 4.8) && [-2.3, -1.2, 0, 1.2, 2.3].every((a) => {
      const px = x + s * a, pz = z + c * a;
      return !world.resolveCircleCollision(px, pz, 1.05).hit && !world.roomAt(px, pz) && world.index.nearestRoad(px, pz, 6, () => true, 1) === null;
    });
    if (gate) gate.wall.off = was;
    return ok;
  };
  const car = (x: number, z: number, yaw: number, kind = pick(CAR_KINDS), color = pick(CAR_COLOURS)) => spots.push({ kind, x, z, yaw, color, plate: plate() });

  for (const s of SEEN) {
    const near = world.index.nearestRoad(s.x, s.z, 40, (r) => r.drivable && r.name !== '');
    if (!near) continue;
    const l = near.d || 1;
    const off = near.road.width / 2 + 1.7;
    const x = near.x + ((s.x - near.x) / l) * off;
    const z = near.z + ((s.z - near.z) / l) * off;
    const yaw = Math.atan2(-(s.z - near.z), s.x - near.x);
    if (fits(x, z, yaw, 0.6)) car(x, z, yaw, s.kind, s.color);
  }

  for (const s of SEEN_ON_DRIVES) if (fits(s.x, s.z, s.yaw, 0.3)) car(s.x, s.z, s.yaw, s.kind, s.color);

  // Surveyed car parks: rows square to the longest edge
  // In a town these are worked out one by one as somebody comes near, see StreetFleet
  for (const lot of world.town.city ? [] : world.mapData.parkings ?? []) {
    const pts = lot.pts;
    let long = 0, yaw = 0;
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d > long) { long = d; yaw = Math.atan2(-(q[1] - p[1]), q[0] - p[0]); }
    });
    let n = 0;
    const ux = Math.cos(yaw), uz = -Math.sin(yaw);
    for (let a = -40; a <= 40 && n < 9; a += 2.8) {
      for (const b of [-6, 0, 6]) {
        const x = lot.cx + ux * a - uz * b;
        const z = lot.cz + uz * a + ux * b;
        if (!pointInPolygon(x, z, pts) || pts.some((p, i) => closestOnSegment(x, z, p, pts[(i + 1) % pts.length]).d < 1.4)) continue;
        if (rand() > 0.6 || !fits(x, z, yaw, 0.2) || amongRamps(x, z) || onFoot(x, z, yaw)) continue;
        car(x, z, yaw + (rand() < 0.5 ? Math.PI : 0) + (rand() - 0.5) * 0.06);
        n++;
      }
    }
  }

  // In the driveways: behind a real gate of the cadastre, which stands open for it. Until 2026-12-29 they stood on the verge of the street,
  // that is on pavements and lawns
  const drives = world.gates.list.filter((g) => g.leaves === 2);
  // In a town with thousands of gates a smaller share of them, or its cars would weigh more than its houses
  const every = Math.max(7, Math.round(drives.length / 220));
  let since = 3;
  for (const g of drives) {
    since++;
    if (since < every || rand() < 0.4) continue;
    const mx = (g.a[0] + g.b[0]) / 2, mz = (g.a[1] + g.b[1]) / 2, road = world.index.nearestRoad(mx, mz, 30, (r) => r.drivable && r.name !== '');
    if (!road) continue;
    const l = Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]);
    let nx = -(g.b[1] - g.a[1]) / l, nz = (g.b[0] - g.a[0]) / l;
    if (nx * (road.x - mx) + nz * (road.z - mz) > 0) [nx, nz] = [-nx, -nz];
    const kind = pick(CAR_KINDS), yaw = Math.atan2(nx, nz);
    // As far in as there is room, the gate leaves turned in beside it
    const at = [3.4, 3, 2.7].map((d) => ({ x: mx + nx * d, z: mz + nz * d })).find((p) => stands(p.x, p.z, yaw, g));
    if (!at) continue;
    car(at.x, at.z, yaw + (rand() < 0.3 ? Math.PI : 0) + (rand() - 0.5) * 0.04, kind);
    g.host = { x: -nx, z: -nz };
    since = 0;
  }

  world.gates.leaveOpen();

  // Every third space of the block of flats is taken. Own numbers again; which ones is a guess
  (world.mapData.stalls ?? []).forEach((ring, i) => {
    const [a, b, c] = ring, along = Math.hypot(b[0] - a[0], b[1] - a[1]) > Math.hypot(c[0] - b[0], c[1] - b[1]) ? [a, b] : [b, c];
    const x = (a[0] + c[0]) / 2, z = (a[1] + c[1]) / 2, yaw = Math.atan2(along[1][0] - along[0][0], along[1][1] - along[0][1]) + (i % 2 ? Math.PI : 0);
    if ((i * 7) % 5 < 2 && fits(x, z, yaw, 0.2)) spots.push({ kind: CAR_KINDS[(i * 3) % CAR_KINDS.length], x, z, yaw, color: CAR_COLOURS[(i * 5) % CAR_COLOURS.length], plate: `MA ${310 + i * 17} BD` });
  });

  for (const k of RACKS) {
    const at = world.resolveCircleCollision(k.x, k.z, 1.2);
    let placed = 0;
    for (let i = 0; i < 14 && placed < k.bikes; i++) {
      const x = at.x + (i % 7) * 1.65 - 3.3;
      const z = at.z + Math.floor(i / 7) * 2.4;
      if (!free(x, z, 0.8) || onRoad(x, z, 0.5)) continue;
      spots.push({ kind: 'bicycle', x, z, yaw: 0.3 + (rand() - 0.5) * 0.3, color: pick(BIKE_COLOURS), plate: '' });
      placed++;
    }
    // A row of its own behind the bicycles. Own numbers instead of `rand`, which everything after it depends on
    for (let i = 0, n = 0; i < 14 && n < (k.scooters ?? 0); i++) {
      const x = at.x + (i % 7) * 1.65 - 2.5;
      const z = at.z + 2.4 + Math.floor(i / 7) * 2.4;
      if (!free(x, z, 0.8) || onRoad(x, z, 0.5)) continue;
      spots.push({ kind: 'scooter', x, z, yaw: 0.3 + Math.sin(x * 7) * 0.2, color: SCOOTER_COLOURS[Math.abs(Math.round(x + n * 3)) % SCOOTER_COLOURS.length], plate: '' });
      n++;
    }
    for (let i = 0; k.moto && i < 10; i++) {
      const x = at.x - 4.5 + i * 1.2;
      const z = at.z - 2.6;
      if (!free(x, z, 0.9) || onRoad(x, z, 0.5)) continue;
      spots.push({ kind: k.moto, x, z, yaw: 0.5 + rand() * 0.5, color: k.moto === 'jawa' ? 0x7d1416 : pick([0x2f5f9a, 0xb5541f, 0x3a6b46]), plate: plate() });
      break;
    }
  }
  return spots;
}

/**
 * Places in a surveyed car park of a town. A strip as narrow as a car is parked along, everything else in rows square to its longest edge with lanes of six metres between them, as is usual; the
 * marks themselves are on no map.
 */
export function planLot(world: GajaryWorld, lot: { cx: number; cz: number; pts: [number, number][] }): { x: number; z: number; yaw: number }[] {
  const { pts } = lot, out: { x: number; z: number; yaw: number }[] = [];
  let long = 0, yaw = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d > long) { long = d; yaw = Math.atan2(-(q[1] - p[1]), q[0] - p[0]); }
  });
  // u along the longest edge, v across
  const c = Math.cos(yaw), s = Math.sin(yaw), us = pts.map(([x, z]) => x * c - z * s), vs = pts.map(([x, z]) => x * s + z * c);
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), wide = v1 - v0;
  if (wide < 2 || u1 - u0 < 4.5) return out;
  const slim = wide < 4.1, at = (u: number, v: number): [number, number] => [u * c + v * s, -u * s + v * c];
  const rows: number[] = [];
  if (slim) rows.push((v0 + v1) / 2);
  else for (let v = v0 + 2.5, k = 0; v < v1 - 1.9; v += k++ % 2 ? 4.9 : 11) rows.push(v);
  const step = slim ? 5.7 : 2.6, [hu, hv] = slim ? [2.1, 0.8] : [0.85, 1.9];
  for (const v of rows) for (let u = u0 + step / 2 + 0.2, k = 0; u < u1 - step / 2 + 0.3; u += step, k++) {
    const [x, z] = at(u, v);
    if (fate(x, z, 2) > 0.72 || out.length > 260) continue;
    if (![[hu, hv], [hu, -hv], [-hu, hv], [-hu, -hv]].every(([a, b]) => pointInPolygon(...at(u + a, v + b), pts))) continue;
    const face = slim ? yaw + Math.PI / 2 : yaw, fx = Math.sin(face), fz = Math.cos(face);
    if (![-1.5, 0, 1.5].every((a) => {
      const px = x + fx * a, pz = z + fz * a;
      return !world.resolveCircleCollision(px, pz, 1).hit && world.index.nearestRoad(px, pz, 9, () => true, 0.5) === null && !world.roomAt(px, pz) && world.decks.at(px, pz, 0) < 0.3 && world.lakes.depth(px, pz) <= 0;
    })) continue;
    if (world.serviceZones.some((q) => Math.hypot(q.x - x, q.z - z) < 7)) continue;
    out.push({ x, z, yaw: face + (fate(x, z, 3) < 0.5 ? Math.PI : 0) });
  }
  return out;
}
