import * as THREE from 'three';
import type { BuildingData, GajaryMapData } from '../types';
import type { TextureBundle } from '../textures';

/** Buildings modelled entirely in this file. All others get their walls and roof from the map data. */
export const HERO_BUILDING_IDS = new Set<number>([
  1154716096, // Kaplnka Blahoslavenej Panny Márie (East Hlavná)
]);

/** Shop fronts and garage bays drawn below replace the generic windows of these buildings. */
export const OWN_FRONT_IDS = new Set<number>([
  69871708,   // COOP Jednota Center (Hlavná)
  69871937,   // COOP Jednota East (Záhradná 47)
  904706064,  // Pizzeria Kino (Gráfova 1A)
  69870151,   // DHZO Gajary
]);

export interface MinOBB {
  cx: number;
  cz: number;
  lenX: number; // extent along local +X
  lenZ: number; // extent along local +Z
  rotY: number; // Three.js rotation.y such that local +Z points toward the nearest road!
  fillRatio: number;
  roadDirX: number;
  roadDirZ: number;
}

/**
 * Compute exact Minimum-Area Oriented Bounding Box from a real OSM building polygon,
 * with local +Z automatically flipped to face the nearest drivable road centerline!
 */
export function computeMinOBB(
  pts: [number, number][],
  area: number,
  nearestRoadPt?: { x: number; z: number }
): MinOBB {
  let bestArea = Infinity;
  let bestU = 1;
  let bestV = 1;
  let bestAng = 0; // angle of local +X in world XZ: (cos(ang), sin(ang))
  let bestCx = 0;
  let bestCz = 0;

  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    const dx = x2 - x1;
    const dz = z2 - z1;
    if (Math.hypot(dx, dz) < 0.2) continue;

    const ang = Math.atan2(dz, dx);
    const c = Math.cos(-ang);
    const s = Math.sin(-ang);
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const [px, pz] of pts) {
      const u = px * c - pz * s;
      const v = px * s + pz * c;
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    const w = maxU - minU;
    const d = maxV - minV;
    const boxArea = w * d;
    if (boxArea < bestArea) {
      bestArea = boxArea;
      bestU = w;
      bestV = d;
      bestAng = ang;
      const mu = (minU + maxU) * 0.5;
      const mv = (minV + maxV) * 0.5;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      bestCx = mu * ca - mv * sa;
      bestCz = mu * sa + mv * ca;
    }
  }

  // In Three.js, rotation.y = theta maps:
  //   local +X (1,0,0) -> ( cos(theta), 0, -sin(theta))
  //   local +Z (0,0,1) -> ( sin(theta), 0,  cos(theta))
  // We want local +X along (cos(bestAng), sin(bestAng)) => theta = -bestAng.
  let rotY = -bestAng;
  let lenX = bestU;
  let lenZ = bestV;

  // Ensure local +X is the street-parallel facade and local +Z points OUT toward the nearest road!
  if (nearestRoadPt) {
    const toRoadX = nearestRoadPt.x - bestCx;
    const toRoadZ = nearestRoadPt.z - bestCz;

    // Test all 4 cardinal rotations of the OBB (+0, +PI/2, +PI, +3PI/2) and pick the one whose local +Z best aligns with toRoad
    let bestDot = -Infinity;
    let bestPick = { rotY, lenX, lenZ };
    const candidates = [
      { r: rotY, lx: lenX, lz: lenZ },
      { r: rotY + Math.PI, lx: lenX, lz: lenZ },
      { r: rotY + Math.PI / 2, lx: lenZ, lz: lenX },
      { r: rotY - Math.PI / 2, lx: lenZ, lz: lenX },
    ];
    for (const cand of candidates) {
      const zx = Math.sin(cand.r);
      const zz = Math.cos(cand.r);
      const dot = zx * toRoadX + zz * toRoadZ;
      if (dot > bestDot) {
        bestDot = dot;
        bestPick = { rotY: cand.r, lenX: cand.lx, lenZ: cand.lz };
      }
    }
    rotY = bestPick.rotY;
    lenX = bestPick.lenX;
    lenZ = bestPick.lenZ;
  }

  return {
    cx: bestCx,
    cz: bestCz,
    lenX,
    lenZ,
    rotY,
    fillRatio: bestArea > 0.1 ? area / bestArea : 1,
    roadDirX: Math.sin(rotY),
    roadDirZ: Math.cos(rotY),
  };
}

function findNearestRoadPoint(mapData: GajaryMapData, cx: number, cz: number, street?: string): { x: number; z: number } | undefined {
  let bestD = Infinity;
  let best: { x: number; z: number } | undefined;
  for (const r of mapData.roads) {
    if (!r.drivable || !r.name || (street && r.name !== street)) continue;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [x1, z1] = r.pts[i];
      const [x2, z2] = r.pts[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const lenSq = dx * dx + dz * dz;
      const t = lenSq > 1e-4 ? Math.max(0, Math.min(1, ((cx - x1) * dx + (cz - z1) * dz) / lenSq)) : 0;
      const px = x1 + dx * t;
      const pz = z1 + dz * t;
      const d = (cx - px) ** 2 + (cz - pz) ** 2;
      if (d < bestD) {
        bestD = d;
        best = { x: px, z: pz };
      }
    }
  }
  return best;
}

/**
 * Extrude the EXACT real OSM building polygon (0.0° error, pixel-perfect match to satellite & roads!)
 */
function extrudeExactFootprint(
  pts: [number, number][],
  height: number,
  wallMat: THREE.Material,
  roofMat?: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], -pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], -pts[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, steps: 1 });
  geo.rotateX(-Math.PI / 2);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * 0.14, uv.getY(i) * 0.14);
  }
  const walls = new THREE.Mesh(geo, wallMat);
  walls.castShadow = true;
  walls.receiveShadow = true;
  g.add(walls);

  if (roofMat) {
    const capGeo = new THREE.ShapeGeometry(shape);
    capGeo.rotateX(-Math.PI / 2);
    const cap = new THREE.Mesh(capGeo, roofMat);
    cap.position.y = height + 0.04;
    g.add(cap);
  }

  return g;
}

function makeHippedRoof(width: number, depth: number, height: number, mat: THREE.Material): THREE.Mesh {
  const geo = new THREE.ConeGeometry(1 / Math.SQRT2, height, 4);
  geo.rotateY(Math.PI / 4);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(width, 1, depth);
  return mesh;
}

export function buildPhase2HeroLandmarks(
  mapData: GajaryMapData,
  textures: TextureBundle
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Phase2HeroLandmarks';

  const byId = new Map<number, BuildingData>();
  for (const b of mapData.buildings) byId.set(b.id, b);

  // 1. Obecný úrad Gajary + Attached Pošta Gajary + Flower-Skirt Mannequin (Hlavná 67/105)
  // Uses exact 11-point L-shaped OSM polygon so it NEVER clips sidewalks or roads!
  const obec = byId.get(69871598);
  if (obec) {
    const roadPt = findNearestRoadPoint(mapData, obec.cx, obec.cz);
    const obb = computeMinOBB(obec.pts, obec.area, roadPt);
    const h = obec.h;


    // Street-facing architectural attachments aligned to exact OBB & facing Hlavná (+Z)
    const g = new THREE.Group();
    g.position.set(obb.cx, 0, obb.cz);
    g.rotation.y = obb.rotY;

    const trimMat = new THREE.MeshLambertMaterial({ color: 0xf5f0dc });
    const frontZ = obb.lenZ * 0.5;

    // Subtle ridge parapet & civil siren mast
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 3.8, 6),
      new THREE.MeshLambertMaterial({ color: 0x64748b })
    );
    mast.position.set(0, h + 3.4, 0);
    g.add(mast);

    // Slovak national flag & green Gajary municipal flag on front facade
    const poleMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    for (const [fx, flagColor] of [[-2.4, 0x1d4ed8], [2.4, 0x2b6a3e]] as const) {
      const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.8, 6), poleMat);
      fp.position.set(fx, 5.6, frontZ + 0.6);
      fp.rotation.x = 0.5;
      const flag = new THREE.Mesh(
        new THREE.PlaneGeometry(1.3, 0.8),
        new THREE.MeshLambertMaterial({ color: flagColor, side: THREE.DoubleSide })
      );
      flag.position.set(fx, 6.4, frontZ + 1.2);
      g.add(fp, flag);
    }

    // OBECNÝ ÚRAD GAJARY nameplate facing Hlavná
    const obecSign = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 1.2, 0.14),
      new THREE.MeshLambertMaterial({
        map: textures.createSignTexture('OBECNÝ ÚRAD GAJARY', 'HLAVNÁ 67/105', '#f5f0dc', '#1e293b', '#2b6a3e'),
      })
    );
    obecSign.position.set(0, 5.1, frontZ + 0.2);
    g.add(obecSign);

    // Yellow SLOVENSKÁ POŠTA sign on right wing
    const postaSign = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.95, 0.14),
      new THREE.MeshLambertMaterial({
        map: textures.createSignTexture('SLOVENSKÁ POŠTA', 'GAJARY', '#f2c229', '#1a1a1a', '#1d4ed8'),
      })
    );
    postaSign.position.set(-obb.lenX * 0.28, 3.8, frontZ + 0.25);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, 1.8), trimMat);
    canopy.position.set(-obb.lenX * 0.28, 3.0, frontZ + 0.9);
    g.add(postaSign, canopy);

    // Iconic corner flower-skirt mannequin sculpture in round planter (kept neatly inside yard)
    const planter = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.0, 0.65, 14),
      new THREE.MeshLambertMaterial({ color: 0xb5aea2 })
    );
    planter.position.set(obb.lenX * 0.42, 0.32, frontZ + 1.6);
    const skirt = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 1.5, 12),
      new THREE.MeshLambertMaterial({ color: 0xe11d48 })
    );
    skirt.position.set(obb.lenX * 0.42, 1.35, frontZ + 1.6);
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.25, 0.7, 8),
      new THREE.MeshLambertMaterial({ color: 0xf8fafc })
    );
    torso.position.set(obb.lenX * 0.42, 2.35, frontZ + 1.6);
    g.add(planter, skirt, torso);

    group.add(g);
  }

  // 2. COOP Jednota Center: hipped roof from the map data; canopy on columns and U Býka as on the Hlavná frame
  const coopC = byId.get(69871708);
  if (coopC) {
    // The back lane is nearer than Hlavná, so ask for the street the shop front looks at
    const roadPt = findNearestRoadPoint(mapData, coopC.cx, coopC.cz, 'Hlavná');
    const obb = computeMinOBB(coopC.pts, coopC.area, roadPt);
    const h = coopC.h;

    const g = new THREE.Group();
    g.position.set(obb.cx, 0, obb.cz);
    g.rotation.y = obb.rotY;

    // The front steps back along its length: find the wall in front of every piece
    const [c, s] = [Math.cos(obb.rotY), Math.sin(obb.rotY)];
    const outline = coopC.pts.map(([x, z]) => [(x - obb.cx) * c - (z - obb.cz) * s, (x - obb.cx) * s + (z - obb.cz) * c]);
    const wallAt = (x: number): number => {
      let best = -Infinity;
      outline.forEach(([x1, z1], i) => {
        const [x2, z2] = outline[(i + 1) % outline.length];
        if (x1 === x2 || (x1 - x) * (x2 - x) > 0) return;
        best = Math.max(best, z1 + ((z2 - z1) * (x - x1)) / (x2 - x1));
      });
      return best;
    };
    const glass = new THREE.MeshLambertMaterial({ color: 0x3d4c5a });
    const white = new THREE.MeshLambertMaterial({ color: 0xf0e6d4 });
    const railMat = new THREE.MeshLambertMaterial({ color: 0x5c6368 });
    const step = 3.2;
    const half = Math.floor((obb.lenX * 0.46) / step);
    for (let i = -half; i <= half; i++) {
      const x = i * step;
      const z = Math.min(wallAt(x - 1.2), wallAt(x + 1.2));
      if (!Number.isFinite(z) || Math.abs(wallAt(x - 1.2) - wallAt(x + 1.2)) > 0.4) continue;
      const door = i === -1 || i === 3;
      const pane = new THREE.Mesh(new THREE.BoxGeometry(door ? 1.8 : 2.4, door ? 2.4 : 1.7, 0.1), glass);
      pane.position.set(x, door ? 1.5 : 1.9, z + 0.05);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(step + 0.02, 0.4, 0.8), white);
      slab.position.set(x, h - 0.15, z + 0.4);
      const column = new THREE.Mesh(new THREE.BoxGeometry(0.5, h - 0.35, 0.4), white);
      column.position.set(x + step / 2, (h - 0.35) / 2, z + 0.25);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(step + 0.02, 0.3, 2.6), new THREE.MeshLambertMaterial({ color: 0xa9a69e }));
      plinth.position.set(x, 0.15, z + 1.3);
      g.add(pane, slab, column, plinth);
      if (door) {
        const stairs = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.15, 0.5), plinth.material);
        stairs.position.set(x, 0.075, z + 2.85);
        g.add(stairs);
        // Handrails beside the steps
        for (const o of [-1.25, 1.25]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.5), railMat);
          rail.position.set(x + o, 1.2, z + 2.35);
          g.add(rail);
          for (const d of [1.7, 2.95]) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 0.05), railMat);
            post.position.set(x + o, 0.6, z + d);
            g.add(post);
          }
        }
      }
    }

    const board = (x: number, w: number, t: number, title: string, sub: string) => {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(w, t, 0.14), new THREE.MeshLambertMaterial({ map: textures.createSignTexture(title, sub, '#c82829', '#ffffff', '#f4f4f0') }));
      sign.position.set(x, h - 0.05, wallAt(x) + 0.88);
      g.add(sign);
    };
    board(step * 3, 6, 0.8, 'COOP JEDNOTA', 'POTRAVINY • GAJARY');
    // Square red board of the butcher, on the wall by the west porch
    const butcher = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.25, 0.08), new THREE.MeshLambertMaterial({ map: textures.createSignTexture('MÄSIARSTVO', 'U BÝKA', '#c4232b', '#ffffff', '#c4232b') }));
    const bx = (76 - obb.cx) * c - (69 - obb.cz) * s;
    butcher.position.set(bx, 3.5, wallAt(bx) + 0.85);
    g.add(butcher);

    // Bike racks in front
    const rackMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
    for (let i = 0; i < 4; i++) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.04, 6, 12, Math.PI), rackMat);
      hoop.position.set(1 + i * 1.1, 0.1, wallAt(2.5) + 3.9);
      g.add(hoop);
    }

    group.add(g);
  }

  // 3. COOP Jednota East (Záhradná 47 — exact OSM polygon + red band + textile bins)
  const coopE = byId.get(69871937);
  if (coopE) {
    // The shop front looks south over its lawn to the Záhradná fork, not at the nearer back lane.
    const roadPt = { x: 444, z: -150 };
    const obb = computeMinOBB(coopE.pts, coopE.area, roadPt);
    const h = coopE.h;

    const g = new THREE.Group();
    g.position.set(obb.cx, 0, obb.cz);
    g.rotation.y = obb.rotY;

    const frontZ = obb.lenZ * 0.5;
    const glass = new THREE.MeshLambertMaterial({ color: 0x3d4c5a });
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(obb.lenX + 0.06, 0.5, 0.1),
      new THREE.MeshLambertMaterial({ color: 0x9a5a44 })
    );
    plinth.position.set(0, 0.25, frontZ + 0.03);
    g.add(plinth);
    // Left to right as photographed: three windows, white double door, two shop windows with a door between
    const frame = new THREE.MeshLambertMaterial({ color: 0xf2f1ec });
    for (const [k, w, door] of [[-0.41, 2.3, 0], [-0.26, 2.3, 0], [-0.07, 2.9, 0], [0.1, 1.5, 1], [0.27, 1.9, 0], [0.4, 1.5, 0]]) {
      const [ph, y] = door ? [2.3, 1.2] : [1.35, 1.75];
      const rim = new THREE.Mesh(new THREE.BoxGeometry(w, ph, 0.1), frame);
      rim.position.set(k * obb.lenX, y, frontZ + 0.05);
      g.add(rim);
      for (const o of [-0.25, 0.25]) {
        const pane = new THREE.Mesh(new THREE.BoxGeometry(w / 2 - 0.12, ph - 0.2, 0.12), glass);
        pane.position.set(k * obb.lenX + o * w, y, frontZ + 0.06);
        g.add(pane);
      }
      // Red strip above every opening, as in the Záhradná photo
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.2, 0.12), new THREE.MeshLambertMaterial({ color: 0xc82829 }));
      strip.position.set(k * obb.lenX, 2.55, frontZ + 0.07);
      g.add(strip);
      if (door) for (const o of [-1.1, 1.1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.95, 1.3), new THREE.MeshLambertMaterial({ color: 0x9aa0a4 }));
        rail.scale.y = 0.06;
        rail.position.set(k * obb.lenX + o, 0.95, frontZ + 0.75);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.95, 0.05), rail.material);
        post.position.set(k * obb.lenX + o, 0.475, frontZ + 1.38);
        g.add(rail, post);
      }
    }
    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 1.2, 0.16),
      new THREE.MeshLambertMaterial({
        map: textures.createSignTexture('COOP JEDNOTA', 'ZÁHRADNÁ 47', '#c82829', '#ffffff', '#ffffff'),
      })
    );
    fascia.position.set(0, h - 0.55, frontZ + 0.1);
    fascia.scale.set(0.7, 0.6, 1);

    for (const bx of [-5.5, -3.9]) {
      const bin = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.85, 1.0),
        new THREE.MeshLambertMaterial({ color: 0x84cc16 })
      );
      bin.position.set(bx, 0.92, -frontZ - 1.2);
      g.add(bin);
    }

    g.add(fascia);
    group.add(g);
  }

  // 4. Hostinec U Čermáka (Hlavná 53 — exact OSM polygon in white/maroon + street-facing timber pergola!)
  const cermak = byId.get(69871118);
  if (cermak) {
    const roadPt = findNearestRoadPoint(mapData, cermak.cx, cermak.cz);
    const obb = computeMinOBB(cermak.pts, cermak.area, roadPt);
    const h = cermak.h;

    const g = new THREE.Group();
    g.position.set(obb.cx, 0, obb.cz);
    g.rotation.y = obb.rotY;
    const frontZ = obb.lenZ * 0.5;

    // Timber pergola terrace facing Hlavná
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x7a5438 });
    const pergW = Math.min(9.5, obb.lenX * 0.8);
    const pergRoof = new THREE.Mesh(
      new THREE.BoxGeometry(pergW, 0.22, 3.2),
      new THREE.MeshLambertMaterial({ color: 0x8f342e })
    );
    pergRoof.position.set(0, 2.95, frontZ + 1.7);
    pergRoof.rotation.x = 0.1;
    for (const px of [-pergW * 0.44, 0, pergW * 0.44]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.9, 0.2), woodMat);
      post.position.set(px, 1.45, frontZ + 3.1);
      g.add(post);
    }
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.25, 0.16),
      new THREE.MeshLambertMaterial({
        map: textures.createSignTexture('HOSTINEC U ČERMÁKA', 'HLAVNÁ 53 • PIVO', '#6e2b2a', '#f2efe9', '#d4b483'),
      })
    );
    sign.position.set(0, 3.65, frontZ + 3.2);
    g.add(pergRoof, sign);
    group.add(g);
  }

  // 5. Pizzeria Kino (Gráfova 1A — exact 20x6.3m OSM footprint + dark hipped roof + pergola + black signboard!)
  const kino = byId.get(904706064);
  if (kino) {
    const roadPt = findNearestRoadPoint(mapData, kino.cx, kino.cz);
    const obb = computeMinOBB(kino.pts, kino.area, roadPt);
    const h = kino.h;

    const g = new THREE.Group();
    g.position.set(obb.cx, 0, obb.cz);
    g.rotation.y = obb.rotY;
    const frontZ = obb.lenZ * 0.5;


    // Wooden pergola terrace on street-facing side
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x7c4d2b });
    const pergW = obb.lenX * 0.88;
    const pergTop = new THREE.Mesh(new THREE.BoxGeometry(pergW, 0.12, 2.9), new THREE.MeshLambertMaterial({ color: 0xcfc8bc }));
    const beam = new THREE.Mesh(new THREE.BoxGeometry(pergW, 0.2, 0.14), woodMat);
    beam.position.set(0, 2.75, frontZ + 2.75);
    g.add(beam);
    pergTop.position.set(0, 2.9, frontZ + 1.5);
    for (const sx of [-0.49, -0.33, -0.17, 0, 0.17, 0.33, 0.49].map((k) => k * pergW)) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.9, 0.18), woodMat);
      p.position.set(sx, 1.45, frontZ + 2.75);
      g.add(p);
    }

    // Front as in the Gráfova 1 frame: brick plinth, dark windows, a glazed double door, log tables
    const part = (w: number, ph: number, d: number, x: number, y: number, z: number, color: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, ph, d), new THREE.MeshLambertMaterial({ color }));
      m.position.set(x, y, z);
      m.castShadow = true;
      g.add(m);
    };
    part(obb.lenX * 0.96, 0.55, 0.06, 0, 0.28, frontZ + 0.02, 0x9a5b45);
    for (const x of [-0.4, -0.26, -0.13, 0.13, 0.27, 0.41].map((k) => k * obb.lenX)) {
      part(1.5, 1.35, 0.06, x, 1.65, frontZ + 0.03, 0xeceae4);
      part(1.34, 1.19, 0.08, x, 1.65, frontZ + 0.04, 0x2b343b);
      part(0.06, 1.19, 0.1, x, 1.65, frontZ + 0.04, 0xeceae4);
    }
    part(1.8, 2.3, 0.08, 0, 1.15, frontZ + 0.05, 0xeceae4);
    for (const x of [-0.43, 0.43]) part(0.7, 2.05, 0.1, x, 1.12, frontZ + 0.06, 0x2b343b);
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * (pergW / 7.2);
      if (i === 3) continue;
      part(0.8, 0.07, 0.8, x, 0.76, frontZ + 1.7, 0xb07a45);
      part(0.12, 0.74, 0.12, x, 0.37, frontZ + 1.7, 0x9a683a);
      for (const o of [-0.68, 0.68]) {
        part(0.4, 0.06, 0.45, x + o, 0.46, frontZ + 1.7, 0xb07a45);
        part(0.06, 0.55, 0.45, x + o * 1.3, 0.72, frontZ + 1.7, 0xb07a45);
      }
    }

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.75, 0.12),
      new THREE.MeshLambertMaterial({
        map: textures.createSignTexture('PIZZERIA KINO', 'GRÁFOVÁ 1A • PIZZA', '#1d1e20', '#ffffff', '#c82829'),
      })
    );
    sign.position.set(0, h + 1.1, frontZ - 0.5);
    g.add(pergTop, sign);
    group.add(g);
  }

  // 6. DHZO Gajary Fire Station + Tall 19.5m Steel-Lattice Fire-Hose Drying Tower!
  const dhzo = byId.get(69870151);
  if (dhzo) {
    const roadPt = findNearestRoadPoint(mapData, dhzo.cx, dhzo.cz);
    const obb = computeMinOBB(dhzo.pts, dhzo.area, roadPt);
    const h = dhzo.h;

    const g = new THREE.Group();
    g.position.set(obb.cx, 0, obb.cz);
    g.rotation.y = obb.rotY;
    const frontZ = obb.lenZ * 0.5;

    // Red Garage Bay Doors aligned with real street-facing wall
    const bayMat = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
    const bayCount = obb.lenX > 14 ? 3 : 2;
    const bayStep = (obb.lenX * 0.72) / bayCount;
    for (let i = 0; i < bayCount; i++) {
      const bx = -((bayCount - 1) * bayStep) / 2 + i * bayStep;
      const door = new THREE.Mesh(new THREE.BoxGeometry(Math.min(3.2, bayStep * 0.78), 3.6, 0.2), bayMat);
      door.position.set(bx, 1.8, frontZ + 0.12);
      g.add(door);
    }

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(9.5, obb.lenX * 0.85), 1.3, 0.16),
      new THREE.MeshLambertMaterial({
        map: textures.createSignTexture('DHZO GAJARY', 'HASIČSKÁ ZBROJNICA • 150', '#dc2626', '#ffffff', '#fef08a'),
      })
    );
    sign.position.set(0, 4.9, frontZ + 0.16);
    g.add(sign);

    // Tall Steel-Lattice Fire-Hose Drying Tower (19.5m) behind station
    const steelMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
    const tx = -obb.lenX * 0.45 - 2.2;
    const tz = -obb.lenZ * 0.2;
    const towerH = 19.5;
    for (const sx of [-1.05, 1.05]) {
      for (const sz of [-1.05, 1.05]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, towerH, 6), steelMat);
        leg.position.set(tx + sx, towerH / 2, tz + sz);
        g.add(leg);
      }
    }
    for (let y = 3; y <= 18; y += 3) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 2.2), steelMat);
      brace.position.set(tx, y, tz);
      g.add(brace);
    }
    const towerCap = new THREE.Mesh(
      new THREE.ConeGeometry(2.0, 1.8, 4),
      new THREE.MeshLambertMaterial({ color: 0xb91c1c })
    );
    towerCap.rotation.y = Math.PI / 4;
    towerCap.position.set(tx, towerH + 0.9, tz);
    g.add(towerCap);

    group.add(g);
  }

  // 7. Signs for landmarks drawn by the generic builder (their gabled roofs come from the map data)
  for (const [id, title, sub, bg, fg, y] of [
    [69871494, 'SPOLOČENSKÝ DOM', 'GAJARY', '#e6dec1', '#2b2d2f', 6.0],
    [308706278, 'ZDRAVOTNÉ STREDISKO', 'GAJARY', '#ffffff', '#1d4ed8', 2.75],
  ] as const) {
    const b = byId.get(id);
    if (!b) continue;
    const obb = computeMinOBB(b.pts, b.area, findNearestRoadPoint(mapData, b.cx, b.cz));
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.8, 0.1),
      new THREE.MeshLambertMaterial({ map: textures.createSignTexture(title, sub, bg, fg, bg) })
    );
    sign.position.set(obb.cx + obb.roadDirX * (obb.lenZ / 2 + 0.12), y, obb.cz + obb.roadDirZ * (obb.lenZ / 2 + 0.12));
    sign.rotation.y = obb.rotY;
    group.add(sign);
  }

  // Roadside Zmrzlina & Bistro Kiosk at real GPS (55.5, -61.9)
  {
    const kg = new THREE.Group();
    kg.position.set(55.5, 0, -61.9);
    const kiosk = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 2.8, 2.8),
      new THREE.MeshLambertMaterial({ color: 0xfef3c7 })
    );
    kiosk.position.y = 1.4;
    kiosk.castShadow = true;
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.24, 3.6),
      new THREE.MeshLambertMaterial({ color: 0x0284c7 })
    );
    awning.position.set(0, 2.9, 0.3);
    const kSign = new THREE.Mesh(
      new THREE.BoxGeometry(4.0, 0.8, 0.12),
      new THREE.MeshLambertMaterial({
        map: textures.createSignTexture('ZMRZLINA & BISTRO', 'GAJARY', '#0284c7', '#ffffff', '#fde047'),
      })
    );
    kSign.position.set(0, 3.4, 1.65);

    for (const [ux, uz, col] of [[-2.2, 3.0, 0xef4444], [1.7, 3.2, 0x2563eb]] as const) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6),
        new THREE.MeshLambertMaterial({ color: 0xf8fafc })
      );
      pole.position.set(ux, 1.1, uz);
      const umb = new THREE.Mesh(
        new THREE.ConeGeometry(1.35, 0.52, 8),
        new THREE.MeshLambertMaterial({ color: col })
      );
      umb.position.set(ux, 2.25, uz);
      const table = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.6, 0.1, 10),
        new THREE.MeshLambertMaterial({ color: 0xffffff })
      );
      table.position.set(ux, 0.85, uz);
      kg.add(pole, umb, table);
    }

    kg.add(kiosk, awning, kSign);
    group.add(kg);
  }

  // 9. KOVIAN, s.r.o. (exact OSM footprints + modern dark-grey cladding + red cornice band + totem)
  for (const kid of [69872363, 69871286]) {
    const kb = byId.get(kid);
    if (!kb) continue;
    const roadPt = findNearestRoadPoint(mapData, kb.cx, kb.cz);
    const obb = computeMinOBB(kb.pts, kb.area, roadPt);
    const h = kb.h;

    const g = new THREE.Group();
    g.position.set(obb.cx, 0, obb.cz);
    g.rotation.y = obb.rotY;
    const kSign = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 2.0, 0.2),
      new THREE.MeshLambertMaterial({
        map: textures.createSignTexture('KOVIAN, s.r.o.', 'KOVOVÝROBA • GAJARY', '#1f2937', '#ffffff', '#dc2626'),
      })
    );
    kSign.position.set(0, h - 1.4, obb.lenZ * 0.5 + 0.25);
    g.add(kSign);
    group.add(g);
  }

  // Red-and-white KOVIAN directional totem at Gráfova / 18 Športová corner
  {
    const totem = new THREE.Group();
    totem.position.set(145, 0, -172);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 4.4, 0.35),
      new THREE.MeshLambertMaterial({
        map: textures.createSignTexture('KOVIAN ↗', '350 m', '#ffffff', '#dc2626', '#dc2626'),
      })
    );
    body.position.y = 2.2;
    totem.add(body);
    group.add(totem);
  }

  // 11. Kaplnka Blahoslavenej Panny Márie (exact OSM footprint + terracotta-pink chapel + pyramid roof)
  const kap = byId.get(1154716096);
  if (kap) {
    const roadPt = findNearestRoadPoint(mapData, kap.cx, kap.cz);
    const obb = computeMinOBB(kap.pts, kap.area, roadPt);
    const h = 4.0;
    group.add(
      extrudeExactFootprint(
        kap.pts,
        h,
        new THREE.MeshLambertMaterial({ color: 0xd68c78 }),
        new THREE.MeshLambertMaterial({ color: 0x7d3b32 })
      )
    );
    const g = new THREE.Group();
    g.position.set(obb.cx, 0, obb.cz);
    g.rotation.y = obb.rotY;
    const roof = makeHippedRoof(obb.lenX + 0.5, obb.lenZ + 0.5, 2.5, new THREE.MeshLambertMaterial({ color: 0x7d3b32 }));
    roof.position.y = h + 1.25;
    const gate = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 2.4, 0.16),
      new THREE.MeshLambertMaterial({ color: 0x222426 })
    );
    gate.position.set(0, 1.2, obb.lenZ * 0.5 + 0.1);
    g.add(roof, gate);
    group.add(g);
  }

  // 13. West Hlavná Corner Lot: Farm Trailer Painted "STAVEBNÝ POZEMOK"
  {
    const tg = new THREE.Group();
    tg.position.set(-552, 0, -172);
    tg.rotation.y = 0.25;
    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.4, 5.2),
      new THREE.MeshLambertMaterial({ color: 0x3b82f6 })
    );
    bed.position.y = 1.35;
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 1.15),
      new THREE.MeshLambertMaterial({
        map: textures.createSignTexture('STAVEBNÝ POZEMOK', 'GAJARY • HLAVNÁ', '#ffffff', '#dc2626', '#1e293b'),
        side: THREE.DoubleSide,
      })
    );
    banner.position.set(1.25, 1.45, 0);
    banner.rotation.y = Math.PI / 2;
    tg.add(bed, banner);
    group.add(tg);
  }

  return group;
}
