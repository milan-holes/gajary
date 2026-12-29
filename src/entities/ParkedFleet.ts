import type { GajaryWorld } from '../world/GajaryWorld';
import { closestOnSegment, pointInPolygon } from '../world/Footprint';
import type { VehicleKind } from './VehicleSystem';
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
  { x: 165, z: -30, bikes: 1, scooters: 1 }, // Krtek
];

const CAR_KINDS: VehicleKind[] = ['octavia', 'fabia', 'golf', 'suv', 'felicia', 'octavia', 'van', 'fabia', 'golf'];
const CAR_COLOURS = [0xc9ccd0, 0x23272d, 0xeeeeec, 0x7d1a1d, 0x27405f, 0x5d6369, 0xa9acb0, 0x3f4a3d, 0xb3231f, 0x6f5d49, 0x1b2f52];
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
  for (const lot of world.mapData.parkings ?? []) {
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
        if (rand() > 0.42 || !fits(x, z, yaw, 0.2) || amongRamps(x, z)) continue;
        car(x, z, yaw + (rand() < 0.5 ? Math.PI : 0) + (rand() - 0.5) * 0.06);
        n++;
      }
    }
  }

  // Along the streets, on the verge in front of the houses
  for (const r of world.drivableRoads) {
    if (!r.name) continue;
    let since = rand() * 80;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [x1, z1] = r.pts[i];
      const [x2, z2] = r.pts[i + 1];
      const len = Math.hypot(x2 - x1, z2 - z1);
      const dx = (x2 - x1) / len, dz = (z2 - z1) / len;
      for (let s = 3; s < len - 3; s += 4) {
        since += 4;
        if (since < 92) continue;
        const side = rand() < 0.5 ? 1 : -1;
        const off = r.width / 2 + 1.65;
        const x = x1 + dx * s - dz * side * off;
        const z = z1 + dz * s + dx * side * off;
        const yaw = Math.atan2(dx, dz) + (side < 0 ? Math.PI : 0);
        // Only outside homes, never in front of open country
        if (!world.index.nearestBuilding(x, z, 13) || !fits(x, z, yaw, 0.55)) continue;
        car(x, z, yaw + (rand() - 0.5) * 0.07);
        since = rand() * 30;
      }
    }
  }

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
