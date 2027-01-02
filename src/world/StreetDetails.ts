import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GajaryMapData, RoadData } from '../types';
import type { TextureBundle } from '../textures';
import { closestOnSegment, inAny, type MapIndex } from './Footprint';
import type { AddWall } from './Fences';
import { SegmentGrid, buildPlotFences, planPlotFences } from './PlotFences';
import type { StreetProfile, Town } from '../towns/Town';
import { BAY, drawBays, inBays, type Bay } from './StreetBays';
import { directionBoard, roadSign, signPost, streetNamePlate, type SignKind } from './RoadSigns';

/** Direction board and the Street View position it was read from. */
const BOARD = { x: -66, z: -13.5, lookX: -47, lookZ: -23 };

/** Lanes to garages and yards have neither pavement nor kerb anywhere. */
const BARE: StreetProfile = { fences: ['wood', 'concrete', 'masonry'] };

interface Station {
  x: number;
  z: number;
  /** Unit travel direction. */
  dx: number;
  dz: number;
}

/** Points every `step` metres along a way. */
function walkRoad(r: RoadData, step: number): Station[] {
  const out: Station[] = [];
  let carry = step / 2;
  for (let i = 0; i < r.pts.length - 1; i++) {
    const [x1, z1] = r.pts[i];
    const [x2, z2] = r.pts[i + 1];
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.01) continue;
    const dx = (x2 - x1) / len;
    const dz = (z2 - z1) / len;
    let s = carry;
    for (; s < len; s += step) out.push({ x: x1 + dx * s, z: z1 + dz * s, dx, dz });
    carry = s - len;
  }
  return out;
}

/** Half-metre cell of a point; the group's `userData.walks` lists the cells under generated pavements. */
export const cellOf = (x: number, z: number): string => `${Math.round(x * 2)},${Math.round(z * 2)}`;

/** Streets one drives through a place on, as against those one lives in. */
const MAJOR = /^(primary|secondary|tertiary|unclassified)/;

export function buildPhase1StreetDetails(
  town: Town,
  mapData: GajaryMapData,
  textures: TextureBundle,
  lampGlowMat: THREE.MeshBasicMaterial,
  index: MapIndex,
  addWall: AddWall,
  lamps: { x: number; y: number; z: number }[],
  deferFences = false,
  raised: (r: RoadData, x: number, z: number) => boolean = () => false,
  bays: readonly Bay[] = []
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Phase1StreetDetails';
  const profile = (r: RoadData): StreetProfile => town.streets[r.name] ?? (r.type === 'residential' || r.type === 'living_street' ? town.plain.minor : MAJOR.test(r.type) ? town.plain.major : BARE);
  const streets = mapData.roads.filter((r) => r.drivable && r.name);
  const bounds = mapData.meta.bounds;
  const inMap = (x: number, z: number) => x > bounds.minX && x < bounds.maxX && z > bounds.minZ && z < bounds.maxZ;

  /** True when a point lies on (or within `margin` of) the surface of any drivable way. */
  const onRoad = (x: number, z: number, margin: number, except?: RoadData): boolean =>
    index.nearestRoad(x, z, 8, (o) => o.drivable && o !== except, margin) !== null;

  const surfaces = mapData.surfaces ?? [];
  const gardens = (mapData.barriers ?? []).filter((b) => b.kind === 'hedge' && b.pts.length > 3 && b.pts[0].join() === b.pts[b.pts.length - 1].join());
  /** Ground a photo shows as open: no generated sidewalk, fence or pole there. */
  const open = inAny([...surfaces, ...gardens].map((s) => s.pts)), parked = inBays(bays);
  const paved = (x: number, z: number): boolean => open(x, z) || parked(x, z, 0.3);
  if (bays.length) group.add(drawBays(bays, textures.asphaltSide));

  /** Plot boundaries along the streets: private ground begins there. */
  const fronts = new SegmentGrid((mapData.plotFences ?? []).filter((f) => f.front).map((f) => f.pts));

  // 1. SIDEWALKS AND KERBS
  const strips: Record<'tan' | 'grey' | 'kerb', THREE.BufferGeometry[]> = { tan: [], grey: [], kerb: [] };
  const STEP = 2;
  const walks = new Set<string>();
  group.userData.walks = walks;
  const strip = (st: Station, side: number, from: number, width: number, y: number): THREE.BufferGeometry => {
    const nx = -st.dz * side;
    const nz = st.dx * side;
    const h = STEP / 2 + 0.06;
    const p = (a: number, o: number) => [st.x + st.dx * a + nx * o, y, st.z + st.dz * a + nz * o];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...p(-h, from), ...p(h, from), ...p(h, from + width), ...p(-h, from + width)], 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, STEP / 2, 0, STEP / 2, width / 2, 0, width / 2], 2));
    geo.setIndex(side > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
    return geo;
  };
  for (const r of streets) {
    const prof = profile(r);
    if (!prof.walk && !prof.kerb) continue;
    for (const st of walkRoad(r, STEP)) {
      if (!inMap(st.x, st.z) || raised(r, st.x, st.z)) continue;
      for (const side of [-1, 1]) {
        const nx = -st.dz * side;
        const nz = st.dx * side;
        // The pavement gives way to the parked cars
        const half = r.width / 2 + (parked(st.x + nx * (r.width / 2 + 0.6), st.z + nz * (r.width / 2 + 0.6)) ? BAY.wide + 0.1 : 0);
        const clear = (o: number) => !onRoad(st.x + nx * o, st.z + nz * o, 0.2, r) && !index.buildingAt(st.x + nx * o, st.z + nz * o, 0.1) && !open(st.x + nx * o, st.z + nz * o);
        if (prof.kerb && clear(half + 0.1)) strips.kerb.push(strip(st, side, half - 0.02, 0.2, 0.165));
        if (!prof.walk) continue;
        if (prof.walk.side === 'N' && nz > 0) continue;
        if (prof.walk.side === 'S' && nz < 0) continue;
        const from = half + prof.walk.verge;
        // A surveyed footway already renders in buildRoads at its own coordinates.
        const px = st.x + nx * (from + 0.75);
        const pz = st.z + nz * (from + 0.75);
        const mappedWalk = index.nearestRoad(px, pz, 3, (o) => !o.drivable, 0.65);
        // Nor is there a second one where the mapped footway runs alongside further back.
        const back = mappedWalk ? null : index.nearestRoad(px, pz, 12, (o) => !o.drivable);
        const beside = back !== null && (back.x - px) * nx + (back.z - pz) * nz > 0.9 * Math.hypot(back.x - px, back.z - pz);
        if (!mappedWalk && !beside && clear(from + 0.25) && clear(from + 1.25) && !fronts.near(px, pz, 0.7)) {
          strips[prof.walk.tan ? 'tan' : 'grey'].push(strip(st, side, from, 1.5, 0.105));
          for (let a = -1; a <= 1; a += 0.5) for (let o = 0; o <= 1.5; o += 0.5) walks.add(cellOf(st.x + st.dx * a + nx * (from + o), st.z + st.dz * a + nz * (from + o)));
        }
      }
    }
  }
  for (const b of bays) for (let a = -2.5; a <= 2.5; a += 0.5) for (let o = -1; o <= 1; o += 0.5) walks.add(cellOf(b.x + b.nz * a + b.nx * o, b.z - b.nx * a + b.nz * o));
  const addStrips = (geos: THREE.BufferGeometry[], mat: THREE.Material) => {
    if (!geos.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
    mesh.receiveShadow = true;
    group.add(mesh);
    geos.forEach((g) => g.dispose());
  };
  addStrips(strips.tan, new THREE.MeshLambertMaterial({ map: textures.paverTan, side: THREE.DoubleSide }));
  addStrips(strips.grey, new THREE.MeshLambertMaterial({ map: textures.paverGrey, side: THREE.DoubleSide }));
  addStrips(strips.kerb, new THREE.MeshLambertMaterial({ color: 0xc4c0b6, side: THREE.DoubleSide }));

  // 2. FENCES, WALLS AND GATES on the plot boundaries
  const dummy = new THREE.Object3D();
  const kindsOf = (street: string) => (town.streets[street] ?? town.plain.minor).fences;
  if (deferFences) {
    const planned = planPlotFences(mapData.plotFences ?? [], textures, kindsOf, addWall);
    group.userData.gates = planned.gates;
    group.userData.bells = planned.bells;
    group.userData.plannedFences = { planned: planned.planned, mats: planned.mats };
  } else {
    const fences = buildPlotFences(mapData.plotFences ?? [], textures, kindsOf, addWall);
    group.add(fences.group);
    group.userData.gates = fences.gates;
    group.userData.bells = fences.bells;
  }
  // Surveyed walls and fences
  const known = (mapData.barriers ?? []).flatMap((b) => b.pts.slice(1).map((p, i) => [...b.pts[i], ...p]));

  // 3. UTILITY POLES, OVERHEAD LINES, LAMPS AND THE VILLAGE PA (obecný rozhlas)
  const poles: { x: number; z: number; yaw: number; hasPA: boolean }[] = [];
  const wirePoints: number[] = [];
  // Poles seen in street photos stand where they really are; the others are spaced along the street
  const seenPoles = (mapData.streetPoles ?? []).map(([x, z, type]) => ({ x, z, type, used: false }));
  for (const r of streets) {
    let prev: { x: number; z: number } | null = null;
    for (const st of walkRoad(r, 38)) {
      if (raised(r, st.x, st.z)) {
        prev = null;
        continue;
      }
      let placed: { x: number; z: number } | null = null;
      const real = seenPoles.find((p) => p.type === 0 && Math.hypot(p.x - st.x, p.z - st.z) < 22);
      if (real) {
        if (real.used) continue;
        real.used = true;
        const near = index.nearestRoad(real.x, real.z, 30, (o) => o === r) ?? st;
        poles.push({ x: real.x, z: real.z, yaw: Math.atan2(near.x - real.x, near.z - real.z), hasPA: false });
        if (prev && Math.hypot(real.x - prev.x, real.z - prev.z) < 80) {
          for (const y of [7.7, 7.2]) wirePoints.push(prev.x, y, prev.z, real.x, y, real.z);
        }
        prev = real;
        continue;
      }
      for (const extra of [1.1, 0.7, 1.8]) {
        const o = r.width / 2 + extra;
        const x = st.x - st.dz * o;
        const z = st.z + st.dx * o;
        if (!inMap(x, z) || onRoad(x, z, 0.4) || index.buildingAt(x, z, 0.3) || paved(x, z) || fronts.near(x, z, 0.25) || known.some((b) => closestOnSegment(x, z, [b[0], b[1]], [b[2], b[3]]).d < 0.7)) continue;
        placed = { x, z };
        break;
      }
      if (!placed) continue;
      poles.push({ ...placed, yaw: Math.atan2(st.dz, -st.dx), hasPA: poles.length % 7 === 0 });
      if (prev && Math.hypot(placed.x - prev.x, placed.z - prev.z) < 80) {
        for (const y of [7.7, 7.2]) wirePoints.push(prev.x, y, prev.z, placed.x, y, placed.z);
      }
      prev = placed;
    }
  }
  for (const p of seenPoles) {
    if (p.type !== 0 || p.used) continue;
    const near = index.nearestRoad(p.x, p.z, 40, (o) => o.drivable);
    poles.push({ x: p.x, z: p.z, yaw: near ? Math.atan2(near.x - p.x, near.z - p.z) : 0, hasPA: false });
  }
  // The lamp arm reaches out over the street
  for (const p of poles) lamps.push({ x: p.x + Math.sin(p.yaw) * 1.3, y: 6.7, z: p.z + Math.cos(p.yaw) * 1.3 });
  const place = (geo: THREE.BufferGeometry, mat: THREE.Material, list: typeof poles, y: number, set?: (p: (typeof poles)[0]) => void) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    inst.userData.trees = true;
    list.forEach((p, i) => {
      dummy.position.set(p.x, y, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      set?.(p);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    group.add(inst);
  };
  place(new THREE.CylinderGeometry(0.11, 0.17, 8.2, 6), new THREE.MeshLambertMaterial({ color: 0xaba8a0 }), poles, 4.1);
  place(new THREE.BoxGeometry(0.06, 0.06, 1.2).translate(0, 0.05, 0.6), new THREE.MeshLambertMaterial({ color: 0x8b8f92 }), poles, 6.95, (p) => (dummy.rotation.y = p.yaw));
  place(new THREE.BoxGeometry(0.24, 0.09, 0.62).translate(0, 0, 1.3), lampGlowMat, poles, 6.95, (p) => (dummy.rotation.y = p.yaw));
  place(new THREE.ConeGeometry(0.24, 0.42, 8), new THREE.MeshLambertMaterial({ color: 0xd6d3cd }), poles.filter((p) => p.hasPA), 6.2, () =>
    dummy.rotation.set(0, 0, -Math.PI / 2.4)
  );
  // Low steel posts that only carry a loudspeaker
  const posts = seenPoles.filter((p) => p.type === 1).map((p) => ({ x: p.x, z: p.z, yaw: 0, hasPA: true }));
  place(new THREE.CylinderGeometry(0.07, 0.09, 6, 8), new THREE.MeshLambertMaterial({ color: 0x5f4636 }), posts, 3);
  place(new THREE.ConeGeometry(0.24, 0.42, 8), new THREE.MeshLambertMaterial({ color: 0xd6d3cd }), posts, 5.7, () => dummy.rotation.set(0, 0, -Math.PI / 2.4));
  // Surveyed power poles from OSM (mostly the line around the village edge)
  const surveyed = (mapData.powerPoles ?? []).map(([x, z]) => ({ x, z, yaw: 0, hasPA: false }));
  place(new THREE.CylinderGeometry(0.13, 0.2, 9.5, 6), new THREE.MeshLambertMaterial({ color: 0x8d8a82 }), surveyed, 4.75);
  if (wirePoints.length) {
    const wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePoints, 3));
    group.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x2b2d30, transparent: true, opacity: 0.6 })));
  }

  // 4. ZEBRA CROSSINGS at their surveyed positions, square to the street
  const post = (x: number, z: number, h: number) => group.add(signPost(x, z, h));
  const heading = (x: number, z: number, r: RoadData): [number, number] => {
    let best: Station | null = null;
    let bd = Infinity;
    for (const st of walkRoad(r, 1)) {
      const d = Math.hypot(st.x - x, st.z - z);
      if (d < bd) { bd = d; best = st; }
    }
    return best ? [best.dx, best.dz] : [1, 0];
  };
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xefede6 });
  for (const [x, z] of mapData.crossings ?? []) {
    const on = index.nearestRoad(x, z, 6, (r) => r.drivable);
    if (!on || raised(on.road, on.x, on.z)) continue;
    const [dx, dz] = heading(on.x, on.z, on.road);
    const w = on.road.width;
    const bars = Math.floor(w / 1.0);
    for (let i = 0; i < bars; i++) {
      const o = (i - (bars - 1) / 2) * 1.0;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.012, 0.5), whiteMat);
      bar.position.set(on.x - dz * o, 0.172, on.z + dx * o);
      bar.rotation.y = -Math.atan2(dz, dx);
      group.add(bar);
    }
    for (const s of [-1, 1]) {
      const px = on.x - dz * s * (w / 2 + 0.8) - dx * s * 2.2;
      const pz = on.z + dx * s * (w / 2 + 0.8) - dz * s * 2.2;
      // Faces the drivers coming towards it on this side of the street
      group.add(roadSign(['crossing'], px, pz, Math.atan2(-dx * s, -dz * s)));
    }
  }

  // 5. STREET-NAME PLATES AND YIELD SIGNS where a street ends on another one
  const rank = (r: RoadData) => (r.name === town.main ? 3 : r.type === 'tertiary' ? 2 : 1);
  const priorities: { x: number; z: number; road: RoadData }[] = [];
  const done: { x: number; z: number; name: string }[] = [];
  for (const r of streets) {
    for (const atStart of [true, false]) {
      const [ex, ez] = atStart ? r.pts[0] : r.pts[r.pts.length - 1];
      if (!inMap(ex, ez) || raised(r, ex, ez)) continue;
      const meets = index.nearestRoad(ex, ez, 1.5, (o) => o.drivable && o.name !== '' && o.name !== r.name);
      if (!meets || done.some((d) => d.name === r.name && Math.hypot(d.x - ex, d.z - ez) < 12)) continue;
      done.push({ x: ex, z: ez, name: r.name });

      const line = walkRoad(r, 1);
      const back = Math.min(line.length - 1, Math.round(meets.road.width / 2 + 5));
      const st = atStart ? line[back] : line[line.length - 1 - back];
      if (!st) continue;
      // Direction of travel towards the junction; signs stand on the driver's right.
      const tx = atStart ? -st.dx : st.dx;
      const tz = atStart ? -st.dz : st.dz;
      const o = r.width / 2 + 0.9;
      const px = st.x - tz * o;
      const pz = st.z + tx * o;
      if (!onRoad(px, pz, 0.2)) {
        const minor = rank(meets.road) > rank(r);
        if (minor) group.add(roadSign(['yield'], px, pz, Math.atan2(-tx, -tz)));
        else post(px, pz, 2.75);
        const name = streetNamePlate(r.name);
        name.position.set(px, minor ? 3.2 : 2.6, pz);
        if (minor) post(px, pz, 3.36);
        name.rotation.y = Math.atan2(tz, -tx);
        group.add(name);
        if (rank(meets.road) === 3) priorities.push({ x: meets.x, z: meets.z, road: meets.road });
      }
    }
  }

  // Signs beside a road for drivers heading along (tx, tz), on their right
  const beside = (kinds: SignKind[], x: number, z: number, road: RoadData, tx: number, tz: number): boolean => {
    for (const extra of [1.1, 1.6, 0.8]) {
      const o = road.width / 2 + extra;
      const px = x - tz * o;
      const pz = z + tx * o;
      if (raised(road, x, z) || parked(px, pz, 0.3) || onRoad(px, pz, 0.3) || index.buildingAt(px, pz, 0.4)) continue;
      group.add(roadSign(kinds, px, pz, Math.atan2(-tx, -tz)));
      return true;
    }
    return false;
  };
  // Main-road diamonds on Hlavná ahead of its junctions, not more often than every 150 m
  const diamonds: [number, number][] = [];
  for (const p of priorities) {
    if (diamonds.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 150)) continue;
    diamonds.push([p.x, p.z]);
    const [dx, dz] = heading(p.x, p.z, p.road);
    for (const d of [1, -1]) {
      const at = index.nearestRoad(p.x - dx * d * 24, p.z - dz * d * 24, 8, (r) => r.id === p.road.id);
      if (at) beside(['priority'], at.x, at.z, p.road, dx * d, dz * d);
    }
  }
  // Car parks: a P at the end nearest the street
  for (const lot of mapData.parkings ?? []) {
    let best: { x: number; z: number; d: number; rx: number; rz: number } | null = null;
    for (const [x, z] of lot.pts) {
      const r = index.nearestRoad(x, z, 60, (o) => o.drivable);
      if (r && (!best || r.d < best.d) && !onRoad(x, z, 0.5) && !index.buildingAt(x, z, 0.5)) best = { x, z, d: r.d, rx: r.x, rz: r.z };
    }
    if (best) group.add(roadSign(['parking'], best.x, best.z, Math.atan2(best.rx - best.x, best.rz - best.z)));
  }
  // What was seen only in the streets of Gajary
  if (!town.home) return group;
  // "Deti" warnings on the approaches to the school and the kindergarten
  for (const [x, z, street, away] of [[190, -25, 'Skuteckého', 70], [131, 15, 'Športová', 62], [-205, -35, 'Hlavná', 62]] as const) {
    const at = index.nearestRoad(x, z, 40, (r) => r.name === street);
    if (!at) continue;
    const [dx, dz] = heading(at.x, at.z, at.road);
    for (const d of [1, -1]) {
      const p = index.nearestRoad(at.x - dx * d * away, at.z - dz * d * away, 25, (r) => r.name === street);
      if (!p) continue;
      const [hx, hz] = heading(p.x, p.z, p.road);
      const s = Math.sign(hx * dx + hz * dz) || 1;
      beside(['children'], p.x, p.z, p.road, hx * d * s, hz * d * s);
    }
  }
  // Direction board by Pizzeria Kino, as in the Gráfova 1 frame
  {
    const board = new THREE.Group();
    const face = directionBoard([['8', 'Malacky'], ['5', 'Kostolište']], 'left');
    face.position.set(0, 2.5, 0.05);
    board.add(face, signPost(-0.7, 0, 2.85), signPost(0.7, 0, 2.85));
    board.position.set(BOARD.x, 0, BOARD.z);
    board.rotation.y = Math.atan2(BOARD.lookX - BOARD.x, BOARD.lookZ - BOARD.z);
    group.add(board);
  }

  // 6. CONVEX MIRRORS (1310 Levárska, 94 Gráfova / Štefánikova), seen in Street View
  for (const [x, z, yaw] of [[452, -416, -0.6], [438, -380, 0.8]]) {
    const road = index.nearestRoad(x, z, 40, (r) => r.drivable);
    if (!road) continue;
    const l = Math.max(road.d, 0.1);
    const off = road.road.width / 2 + 1;
    const mx = road.x + ((x - road.x) / l) * off;
    const mz = road.z + ((z - road.z) / l) * off;
    post(mx, mz, 3);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.14), new THREE.MeshLambertMaterial({ color: 0xdc2626 }));
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.56, 0.16), new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.9, roughness: 0.08 }));
    for (const m of [frame, glass]) {
      m.position.set(mx, 2.85, mz);
      m.rotation.y = yaw;
      group.add(m);
    }
  }

  // 7. ROAD GANTRY AND GUARDRAIL on the eastern stretch of road III/1114
  const steelMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
  const gate = index.nearestRoad(660, 244, 40, (r) => r.name === 'Hlavná');
  if (gate) {
    const [dx, dz] = heading(gate.x, gate.z, gate.road);
    const g = new THREE.Group();
    g.position.set(gate.x, 0, gate.z);
    g.rotation.y = Math.atan2(dx, dz);
    for (const x of [-5.8, 5.8]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.4, 0.4), steelMat);
      leg.position.set(x, 3.2, 0);
      g.add(leg);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(12, 0.6, 0.5), steelMat);
    beam.position.y = 6.2;
    g.add(beam);
    group.add(g);
  }
  const railRoad = index.nearestRoad(842, 318, 40, (r) => r.drivable);
  if (railRoad) {
    const [dx, dz] = heading(railRoad.x, railRoad.z, railRoad.road);
    const o = railRoad.road.width / 2 + 0.9;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 40), steelMat);
    rail.position.set(railRoad.x - dz * o, 0.65, railRoad.z + dx * o);
    rail.rotation.y = Math.atan2(dx, dz);
    group.add(rail);
  }

  return group;
}
