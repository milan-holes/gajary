import type { BuildingData, GajaryMapData } from '../types';
import type { AddWall } from './Fences';
import { pointInPolygon, type MapIndex } from './Footprint';
import type { Kit, Place } from './Kit';

/**
 * Walls of single houses as the street photos (`1-maja-02`, `mladeznicka-03`, `gagarinova-04`, `stefanikova-04`, `pivovar-02`) show them. Positions along a wall are measured in
 * the photo from the known outline (error about half a metre), depths and steps are estimated.
 */

const FRAME = 0xf1f0ea, GLASS = 0x46545f, BRICK = 0x8a4b38, BRICKS_DARK = 0x6f3b2d;

interface Wall {
  g: Place;
  /** Local x of a distance from the end that is nearer to the street. */
  at: (fromStreet: number) => number;
  /** Direction of growing distance from the street, in local x. */
  back: 1 | -1;
  len: number;
}

/** Free wall that looks along the row of houses: the gable of the last house or of a pair. */
function gable(b: BuildingData, kit: Kit, index: MapIndex, street: string): Wall | null {
  const road = index.nearestRoad(b.cx, b.cz, 40, (r) => r.name === street);
  const w = b.wings?.[0];
  if (!road || !w) return null;
  const ridge = Math.atan2(w[3] - w[1], w[2] - w[0]);
  let best: Wall | null = null;
  b.pts.forEach((p, i) => {
    const q = b.pts[(i + 1) % b.pts.length];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len < 4.5 || (best && best.len >= len)) return;
    const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    let nx = -(q[1] - p[1]) / len, nz = (q[0] - p[0]) / len;
    if (pointInPolygon(mx + nx * 0.2, mz + nz * 0.2, b.pts)) [nx, nz] = [-nx, -nz];
    if (Math.abs(nx * Math.cos(ridge) + nz * Math.sin(ridge)) < 0.9 || index.buildingAt(mx + nx * 0.6, mz + nz * 0.6)) return;
    // Local x runs along (nz, -nx)
    const right = (q[0] - p[0]) * nz - (q[1] - p[1]) * nx > 0;
    const pNear = Math.hypot(p[0] - road.x, p[1] - road.z) < Math.hypot(q[0] - road.x, q[1] - road.z);
    const back = right === pNear ? 1 : -1;
    best = { g: kit.at(mx, mz, Math.atan2(nx, nz)), at: (d) => back * (d - len / 2), back, len };
  });
  return best;
}

/** The wall of a house that looks most towards a point, as a frame with its origin at the foot of the middle of the wall. */
function facingWall(b: BuildingData, x: number, z: number, kit: Kit): Place | null {
  let best: { g: Place; score: number } | null = null;
  b.pts.forEach((p, i) => {
    const q = b.pts[(i + 1) % b.pts.length];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len < 3) return;
    const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    let nx = -(q[1] - p[1]) / len, nz = (q[0] - p[0]) / len;
    if (pointInPolygon(mx + nx * 0.2, mz + nz * 0.2, b.pts)) [nx, nz] = [-nx, -nz];
    const d = Math.hypot(x - mx, z - mz) || 1;
    const score = (nx * (x - mx) + nz * (z - mz)) / d;
    if (score > 0.5 && (!best || score > best.score)) best = { g: kit.at(mx, mz, Math.atan2(nx, nz)), score };
  });
  return (best as { g: Place } | null)?.g ?? null;
}

function windowIn(g: Place, x: number, y: number, w: number, h: number, frame = FRAME): void {
  g.box(w + 0.14, h + 0.14, 0.05, x, y - 0.07, 0.02, frame).box(w, h, 0.03, x, y, 0.045, GLASS);
  if (w > 0.75) g.box(0.06, h, 0.02, x, y, 0.065, frame);
}

/** Gable of the semi-detached houses on the north side of 1. mája: stairs behind a strip of glass bricks, side door above the cellar. */
function semiGable(w: Wall, b: BuildingData, addWall: AddWall, index: MapIndex): void {
  const { g, at } = w;
  const eave = b.h;
  // Number 15 has its eave at 5 m; the others keep the same distances from theirs
  const y = (h: number) => h + eave - 5;
  for (const [y0, y1] of [[y(3), y(4.45)], [y(5), y(7.2)]]) {
    g.box(0.86, y1 - y0, 0.04, at(4.8), y0, 0.02, FRAME);
    for (let k = 0; k < Math.round((y1 - y0) / 0.24); k++) for (const s of [-0.25, 0, 0.25]) g.box(0.22, 0.2, 0.02, at(4.8) + s, y0 + 0.04 + k * 0.24, 0.045, 0x8fa3a4);
  }
  for (const d of [6.1, 7]) windowIn(g, at(d), y(6.55), 0.4, 0.5);
  windowIn(g, at(9.1), y(5.8), 1.05, 1.3);
  windowIn(g, at(8), y(4.15), 0.4, 0.4);
  windowIn(g, at(9.1), y(4.15), 0.85, 0.4);

  // Dark hatch in the wall
  g.box(0.55, 0.55, 0.05, at(3.5), y(2.9), 0.02, 0x2b3036);

  // Red door at number 15, invented colours elsewhere
  const floor = y(2.35), door = at(6.5);
  const colour = b.num === '15' ? 0x9b2f2a : [0x6b4128, 0xe9e7e0, 0x7c5434, 0x4d3222][b.id % 4];
  g.box(1.06, 2.16, 0.05, door, floor, 0.02, FRAME).box(0.94, 2.05, 0.03, door, floor, 0.05, colour).box(0.5, 0.7, 0.02, door, floor + 1.1, 0.07, GLASS);
  g.box(1.7, 0.09, 0.95, door, floor + 2.4, 0.47, 0x7e8387);
  // Landing and steps down along the wall, away from the street; left out where the neighbour stands too close
  const steps = 12, run = 0.27, far = 7.3 + steps * run;
  const reach = g.p(at(8), 0, 2.4), corner = g.p(at(far), 0, 2.4);
  if (far > w.len || index.buildingAt(reach[0], reach[2]) || index.buildingAt(corner[0], corner[2])) return;
  const concrete = 0xb7b2a7, rail = 0x3c4043;
  g.box(1.6, floor, 1.15, door, 0, 0.6, concrete);
  for (let k = 0; k < steps; k++) g.box(run + 0.01, (floor * (steps - k)) / (steps + 1), 1.05, at(7.3 + (k + 0.5) * run), 0, 0.6, k % 2 ? concrete : 0xaea99e);
  const foot = floor / (steps + 1);
  g.bar([at(5.75), floor + 0.95, 1.14], [at(7.3), floor + 0.95, 1.14], 0.025, rail).bar([at(7.3), floor + 0.95, 1.14], [at(far), foot + 0.95, 1.14], 0.025, rail);
  for (const d of [5.75, 6.5, 7.3]) g.bar([at(d), floor, 1.14], [at(d), floor + 0.95, 1.14], 0.018, rail, 4);
  for (const t of [0.35, 0.7, 1]) {
    const d = 7.3 + t * steps * run, h = floor + (foot - floor) * t;
    g.bar([at(d), h, 1.14], [at(d), h + 0.95, 1.14], 0.018, rail, 4);
  }
  const [p, q] = [g.p(at(5.7), 0, 0.6), g.p(at(far), 0, 0.6)];
  addWall(p[0], p[2], q[0], q[2], 1.1, floor + 0.9);
}

export function buildSeenHouses(map: GajaryMapData, kit: Kit, small: Kit, index: MapIndex, addWall: AddWall): void {
  const byId = new Map(map.buildings.map((b) => [b.id, b]));
  const low = (a: [number, number], b: [number, number], h: number, thick: number, colour: number, cap: number) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const g = kit.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]));
    g.box(len, h, thick, 0, 0, 0, colour).box(len + 0.06, 0.06, thick + 0.08, 0, h, 0, cap);
    addWall(a[0], a[1], b[0], b[1], thick, h);
    return { g, len };
  };

  for (const b of map.buildings) {
    if (b.street !== '1. mája' || b.blank !== 'sides' || !(Number(b.num) % 2)) continue;
    const w = gable(b, kit, index, b.street);
    if (w && w.len > 11) semiGable(w, b, addWall, index);
  }

  // 1. mája 8: a white window under the ridge, one below it and a wider one further back
  const eight = byId.get(69870262);
  const side = eight && gable(eight, kit, index, '1. mája');
  if (eight && side) {
    const { g, at, len } = side;
    windowIn(g, at(len / 2 - 0.5), eight.h + 0.35, 1.25, 1.25);
    windowIn(g, at(len / 2 - 0.5), 3.2, 1.15, 0.95);
    windowIn(g, at(len / 2 + 2.4), 3.2, 1.9, 0.9);
  }

  // Bowl of flowers on the lawn and the low brick edge of the drive in front of number 10
  small.at(-26, -338.4, 0).cyl(0.22, 0.2, 0.22, 0, 0, 0, 0xb0aa9e, 9).cyl(0.26, 0.62, 0.34, 0, 0.22, 0, 0xb5532f, 12).plant('yellow', 0, 0.5, 0, 0.95, 0.42, 0.3).plant('red', 0, 0.5, 0, 0.8, 0.36, 1.1);
  low([-31.7, -337.5], [-32.3, -340.4], 0.32, 0.25, BRICK, BRICKS_DARK);

  // Front garden of number 17: low wall of reddish stone with creeping juniper behind it, dish at the corner of the house
  const seventeen = low([-20.4, -355.2], [-13.4, -354.9], 0.45, 0.3, BRICK, 0x9d6a58);
  for (let x = -seventeen.len / 2 + 0.6; x < seventeen.len / 2; x += 1.05) small.at(-16.9 + x, -356.3, 0).ball(0.72, 0, 0.36, 0, Math.round(x * 3) % 2 ? 0x5e7a3a : 0x6d8a44, 0.6).ball(0.5, 0.4, 0.5, -0.5, 0x587238, 0.6);
  small.at(-29.75, -358.5, 0.5).bar([0, 4.4, 0], [0, 5.5, 0], 0.03, 0x8d9296).box(0.72, 0.72, 0.05, 0, 5.2, 0.14, 0xd9dbd8, -0.3).box(0.95, 0.44, 0.04, 0, 5.34, 0.14, 0xd9dbd8, -0.3).box(0.44, 0.95, 0.04, 0, 5.08, 0.14, 0xd9dbd8, -0.3);

  // Clipped bushes in front of 13 and 15
  for (const [i, [x, z]] of ([[-50.2, -347.3], [-48.4, -347.9], [-46.7, -348.2], [-44.9, -348.9]] as const).entries()) small.at(x, z, i).ball(0.85, 0, 0.72, 0, i % 2 ? 0x8a9440 : 0x4d6b32, 0.95, 9);

  // Mládežnícka 21: brown foot of the wall, coping, letterbox in the door, white pillar, concrete box before the door
  const wall = -Math.atan2(3.05, 6.12);
  const g = kit.at(-9.78, -510.62, wall);
  g.box(2.25, 0.1, 0.34, 1.12, 2.5, 0, 0xc9c4b8);
  g.box(1.55, 0.35, 0.08, -0.4, 0, 0.1, 0x8d6e56);
  g.box(0.42, 0.3, 0.08, 0.86, 1.35, 0.1, 0x35302c);
  g.box(0.38, 2.25, 0.38, 5.87, 0, 0, 0xf0eee8).box(0.46, 0.08, 0.46, 5.87, 2.25, 0, 0xc9c4b8);
  g.bar([3.95, 0.05, 0.06], [3.95, 1.9, 0.06], 0.03, 0x6d7478);
  small.at(-9.2, -508.8, wall).box(0.95, 1.15, 0.45, 0, 0, 0, 0xc4c1b8).box(0.95, 0.03, 0.47, 0, 0.62, 0, 0x98958c);
  addWall(-9.62, -509, -8.78, -508.6, 0.45, 1.15);
  const own = byId.get(69872141);
  if (own) {
    const foot = kit.at((-9.6 - 16.36) / 2, (-510.98 - 513.71) / 2, -Math.atan2(-2.73, -6.76) + Math.PI);
    foot.box(7.3, 0.45, 0.06, 0, 0, 0, 0x8d6e56);
  }

  // Štefánikova 12: the gable beside the gate has a single window, up under the roof
  const twelve = byId.get(69871820);
  const yardSide = twelve && facingWall(twelve, 788, -201, kit);
  if (twelve && yardSide) windowIn(yardSide, 0, twelve.h + 0.55, 0.85, 1.15, 0x8a4f2c);

  // Gagarinova 17: one window near the far end of the gable, a small one under the ridge
  const mint = map.buildings.find((b) => pointInPolygon(827, 11.5, b.pts));
  const end = mint && facingWall(mint, 834.6, 14, kit);
  if (mint && end) {
    windowIn(end, 0.7, 1.15, 1.7, 1.35);
    windowIn(end, 0.15, mint.h + 0.75, 0.42, 0.62, 0x6b5a4a);
  }

  // Skuteckého 90 (pictures in issue 5): bare gable with two small holes under the ridge, damp patches on it and at the foot of the white wall
  const ninety = byId.get(69870519);
  const [rough, white] = [ninety && facingWall(ninety, -170, -402, kit), ninety && facingWall(ninety, -182, -379, kit)];
  if (ninety && rough) {
    for (const x of [-0.75, 0.75]) rough.box(0.24, 0.32, 0.03, x, ninety.h + 1.15, 0.01, 0x23211f);
    for (const [x, y, w, h, c] of [[-1.6, 0.5, 1.7, 1.3, 0x858880], [1.1, 1.7, 1.9, 1, 0x7b7f7c], [0.1, 3.3, 1.9, 0.6, 0x868a87], [2, 0.1, 1.2, 1, 0x8c8a80], [-0.6, 2.4, 1, 0.7, 0x74787a]]) rough.box(w, h, 0.012, x, y, 0.006, c).box(w * 0.6, h * 1.4, 0.012, x + w * 0.12, y - h * 0.15, 0.007, c);
  }
  if (white) for (const [x, w, h] of [[-6.3, 1.4, 0.75], [-3.6, 1.1, 0.5], [0.4, 1.7, 0.42], [3.4, 1, 0.55], [6.2, 1.5, 0.6]]) white.box(w, h, 0.012, x, 0, 0.012, 0xb59a86);

  // The corner of Mládežnícka: orange pillars of fence and gate, cabinet for the power at the grey wall
  for (const [x, z, h] of [[-163.35, -395.65, 1.9], [-155.85, -401.72, 1.9], [-151.8, -404.32, 1.9]]) {
    kit.at(x, z, 0.65).box(0.42, h, 0.42, 0, 0, 0, 0xb4683c).box(0.48, 0.06, 0.48, 0, h, 0, 0x8d5a3e);
    addWall(x - 0.2, z, x + 0.2, z, 0.4, h);
  }
  kit.at(-165.95, -394.3, Math.atan2(-0.58, -0.815)).box(0.85, 1.3, 0.35, 0, 0, 0, 0xc3c4bd).box(0.02, 1.15, 0.36, 0, 0.08, 0, 0x8f918b).box(0.95, 0.06, 0.42, 0, 1.3, 0, 0xa9aaa4);
  addWall(-166.3, -394.05, -165.6, -394.55, 0.35, 1.3);

  // Gagarinova 38: weathered gable with one small dark window
  const worn = byId.get(69871534);
  const bare = worn && facingWall(worn, 847, 15, kit);
  if (worn && bare) {
    windowIn(bare, 0, worn.h + 0.5, 0.5, 0.65, 0x8c877d);
    for (const [x, y, w, h, c] of [[-1.3, 0.8, 1.2, 0.8, 0xc9c3b6], [0.9, 2.4, 1, 0.7, 0xcfcabd], [0.2, 0.3, 1.5, 0.5, 0xb9b2a4]]) bare.box(w, h, 0.012, x, y, 0.006, c).box(w * 0.6, h * 1.5, 0.012, x + w * 0.12, y - h * 0.2, 0.007, c);
  }

  // Pivovar 2: caravan parked beside the bungalow. The survey took it for a building.
  const van = kit.at(-636.6, -153.5, 1.28);
  van.box(2.2, 2.1, 4.9, 0, 0.4, 0, 0xf1f1ec).box(1.9, 0.18, 4.4, 0, 2.5, 0, 0xe6e6e0).box(2.24, 0.16, 4.94, 0, 1.15, 0, 0x5e7486);
  for (const s of [-1, 1]) {
    for (const z of [-1.4, 0.4]) van.box(0.03, 0.6, 1.1, s * 1.11, 1.45, z, 0x4b5862);
    for (const turn of [0, 0.52, 1.05]) van.box(0.14, 0.44, 0.44, s * 1.08, 0.06, -0.2, 0x26282a, turn);
    van.box(1.5, 0.65, 0.03, 0, 1.42, s * 2.46, 0x4b5862);
  }
  van.bar([0, 0.5, 2.4], [0, 0.45, 3.5], 0.05, 0x6b7075).bar([0, 0, 3.4], [0, 0.45, 3.4], 0.03, 0x6b7075);
  const [front, back] = [van.p(0, 0, -2.5), van.p(0, 0, 2.5)];
  addWall(front[0], front[2], back[0], back[2], 2.2, 2.7);

  // Mládežnícka 23: one dark hatch in the weathered gable, patches where the plaster has gone
  const old = byId.get(309097108);
  const face = old && gable(old, kit, index, 'Mládežnícka');
  if (old && face) {
    const { g: f, len } = face;
    f.box(0.95, 1.3, 0.04, 0, old.h + 0.25, 0.02, 0x8c877d).box(0.75, 1.1, 0.03, 0, old.h + 0.35, 0.045, 0x2a2724);
    for (const [x, y, w, h, c] of [[-1.7, 0.9, 1.3, 0.7, 0xbdb7ab], [1.4, 1.9, 1.1, 0.9, 0xc6c1b6], [-0.4, 2.7, 1.6, 0.4, 0xc0bbb0], [2, 0.3, 0.8, 0.8, 0xaaa498], [-2.1, 2.2, 0.6, 1, 0xcac6bc], [0.9, 4.1, 0.5, 0.9, 0xbdb7ab]]) {
      if (Math.abs(x) + w / 2 > len / 2) continue;
      f.box(w, h, 0.012, x, y, 0.006, c).box(w * 0.6, h * 1.5, 0.012, x + w * 0.12, y - h * 0.2, 0.007, c);
    }
  }

  // Štúrova 25 (reality report + July 2026 Street View pano cFMaAIcPAUL1uppdVOyYmA): symmetric 2-storey semi-detached gable front
  // with white left / dark-brown right joinery, central taupe band, twin basement garages with ramp curbs, recessed balconies, and twin attic windows.
  const st25 = byId.get(69871402);
  const stFront = st25 && facingWall(st25, -230, -314, kit);
  if (st25 && stFront) {
    const taupe = 0x9a816b, darkFrame = 0x3b2d26, railDark = 0x4b4f54, curb = 0xb9afa2;
    // Central taupe vertical band dividing the twin halves (garage level up to 1st-floor balcony ceiling)
    stFront.box(0.85, 6.2, 0.05, 0, 0, 0.025, taupe);
    // Basement garages: left white sectional door, right dark-brown door, flanked by low concrete ramp retaining walls
    stFront.box(2.7, 2.0, 0.06, -2.05, 0, 0.02, 0x3e3a36).box(2.54, 1.9, 0.04, -2.05, 0.04, 0.05, 0xeae9e3);
    stFront.box(2.7, 2.0, 0.06, 2.05, 0, 0.02, 0x26201d).box(2.54, 1.9, 0.04, 2.05, 0.04, 0.05, 0x332824);
    for (const s of [-1, 1]) {
      stFront.box(0.24, 0.55, 3.6, s * 3.85, 0, 1.8, curb);
      const [ra, rb] = [stFront.p(s * 3.85, 0, 0.2), stFront.p(s * 3.85, 0, 3.5)];
      addWall(ra[0], ra[2], rb[0], rb[2], 0.25, 0.55);
    }
    // Ground-floor wide windows: white-framed on left, dark-brown on right, plus outer horizontal slit windows
    windowIn(stFront, -2.05, 2.35, 2.25, 1.32, FRAME);
    windowIn(stFront, 2.05, 2.35, 2.25, 1.32, darkFrame);
    windowIn(stFront, -5.5, 2.8, 1.05, 0.42, FRAME);
    windowIn(stFront, 5.5, 2.8, 1.05, 0.42, darkFrame);
    // 1st-floor twin recessed balconies: white balustrade left, dark-grey railing right, plus outer slit windows
    stFront.box(2.8, 2.05, 0.05, -2.05, 4.15, 0.02, 0xd8d5ce);
    windowIn(stFront, -2.05, 4.25, 2.2, 1.8, FRAME);
    stFront.box(2.82, 0.92, 0.08, -2.05, 4.15, 0.14, 0xeae9e4);
    stFront.box(2.8, 2.05, 0.05, 2.05, 4.15, 0.02, 0x433b36);
    windowIn(stFront, 2.05, 4.25, 2.2, 1.8, darkFrame);
    stFront.box(2.82, 0.92, 0.08, 2.05, 4.15, 0.14, railDark);
    windowIn(stFront, -5.5, 4.95, 1.0, 0.4, FRAME);
    windowIn(stFront, 5.5, 4.95, 1.0, 0.4, darkFrame);
    // Attic gable: twin square windows under the ridge (white left, dark-brown right)
    windowIn(stFront, -1.85, st25.h + 0.65, 1.2, 1.25, FRAME);
    windowIn(stFront, 1.85, st25.h + 0.65, 1.2, 1.25, darkFrame);
  }
}
