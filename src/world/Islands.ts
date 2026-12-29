/** Raised islands in the middle of a street. Traffic keeps to the outer half of the widened carriageway beside them. */
export interface Island {
  /** Middle, length of the part where the lanes stand furthest apart, and how fast they come together again. */
  x: number;
  z: number;
  reach: number;
  fade: number;
  /** How much further out the lanes run, in metres. */
  aside: number;
  /** Outline, clockwise from the north. */
  pts: [number, number][];
}

/** Crossing on Športová before KOVIAN, picture of July 2026: outline by projecting the picture onto the ground, within about half a metre. The south end is estimated. */
export const ISLANDS: Island[] = [
  { x: 139.8, z: -482.6, reach: 9, fade: 7, aside: 2.2, pts: [[138.3, -490.6], [139.2, -490.0], [139.9, -487.2], [140.6, -484.0], [141.2, -480.0], [141.8, -475.6], [141.4, -475.0], [140.6, -475.3], [139.6, -480.6], [138.7, -484.0], [137.8, -486.8], [137.0, -489.4], [137.4, -490.4]] },
];

/** Metres a lane runs further from the middle line at a point, because of an island. */
export function lanesApart(x: number, z: number): number {
  let out = 0;
  for (const i of ISLANDS) {
    const t = Math.max(0, Math.min(1, (i.reach + i.fade - Math.hypot(x - i.x, z - i.z)) / i.fade));
    out = Math.max(out, i.aside * t * t * (3 - 2 * t));
  }
  return out;
}
