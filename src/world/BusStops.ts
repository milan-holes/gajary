import * as THREE from 'three';
import type { BusStopData, LineData } from '../types';
import { TOWNS, isTown } from '../towns';
import type { AddWall } from './Fences';
import type { MapIndex } from './Footprint';
import type { Kit } from './Kit';
import { textPanel } from './RoadSigns';

const STEEL = 0xb6babd, DARK = 0x3a3e43, WOOD = 0x9a6b42, PAVING = 0x5b5e61, TACTILE = 0xb9502f, KERB = 0xe4e3de;

/** Blue-framed IDS BK stop plate: bus symbol, stop name, line and direction. */
function stopPlate(town: string, name: string, line: string, to: string): THREE.Group {
  return textPanel(0.52, 0.72, '#f7f7f4', '#0b57a4', (c, w, h) => {
    c.fillStyle = '#0b57a4';
    c.fillRect(0, 0, w, h * 0.4);
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.roundRect(w * 0.27, h * 0.07, w * 0.46, h * 0.23, 9);
    c.fill();
    c.fillStyle = '#0b57a4';
    for (let i = 0; i < 3; i++) c.fillRect(w * (0.31 + i * 0.135), h * 0.1, w * 0.11, h * 0.09);
    c.beginPath();
    c.arc(w * 0.38, h * 0.3, 9, 0, 7);
    c.arc(w * 0.62, h * 0.3, 9, 0, 7);
    c.fillStyle = '#ffffff';
    c.fill();
    c.fillStyle = '#14181c';
    c.textAlign = 'center';
    c.font = `bold ${h * 0.085}px Arial, sans-serif`;
    c.fillText(town, w / 2, h * 0.49, w * 0.9);
    c.font = `bold ${h * 0.115}px Arial, sans-serif`;
    c.fillText(name, w / 2, h * 0.6, w * 0.9);
    c.fillStyle = '#d8232a';
    c.beginPath();
    c.roundRect(w * 0.08, h * 0.7, w * 0.34, h * 0.14, 6);
    c.fill();
    c.fillStyle = '#ffffff';
    c.fillText(line, w * 0.25, h * 0.777);
    c.fillStyle = '#14181c';
    c.font = `${h * 0.07}px Arial, sans-serif`;
    c.fillText(`→ ${to}`, w * 0.7, h * 0.777, w * 0.5);
    c.font = `bold ${h * 0.07}px Arial, sans-serif`;
    c.fillStyle = '#0b57a4';
    c.fillText('IDS BK', w / 2, h * 0.93);
  });
}

function timetable(line: string): THREE.Group {
  return textPanel(0.34, 0.5, '#fbfbf8', '#3a3e43', (c, w, h) => {
    c.fillStyle = '#d8232a';
    c.fillRect(10, 10, w - 20, h * 0.13);
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.font = `bold ${h * 0.08}px Arial, sans-serif`;
    c.fillText(`${line} ARRIVA`, w / 2, h * 0.09);
    c.fillStyle = '#23272b';
    // Columns of small print; the real departures are at idsbk.sk
    for (let i = 0; i < 11; i++) for (let k = 0; k < 4; k++) if ((i * 5 + k * 3) % 7) c.fillRect(w * (0.12 + k * 0.2), h * (0.22 + i * 0.062), w * 0.13, h * 0.022);
  });
}

/**
 * The village's real stops of line 260. Shelters, bike shelters, planters and paving follow the photographs of
 * the 2024 rebuild on gajary.sk.
 */
export function buildBusStops(stops: BusStopData[], index: MapIndex, kit: Kit, addWall: AddWall, net?: { town: string; lines: LineData[] }): THREE.Group {
  const signs = new THREE.Group();
  signs.userData.level = 1;
  // Plates with the same words on them share one picture
  const made = new Map<string, THREE.Group>();
  const shared = (key: string, make: () => THREE.Group): THREE.Group => {
    const old = made.get(key) ?? make();
    made.set(key, old);
    return old.clone();
  };
  for (const s of stops) {
    const road = index.nearestRoad(s.x, s.z, 30, (r) => r.drivable && r.type === 'tertiary') ?? index.nearestRoad(s.x, s.z, 30, (r) => r.drivable);
    const look = s.face ?? (road ? [road.x, road.z] : [s.x, s.z + 1]);
    const yaw = Math.atan2(look[0] - s.x, look[1] - s.z);
    const g = kit.at(s.x, s.z, yaw);
    const wall = (x0: number, z0: number, x1: number, z1: number, top: number) => {
      const [a, b] = [g.p(x0, 0, z0), g.p(x1, 0, z1)];
      addWall(a[0], a[2], b[0], b[2], 0.14, top);
    };
    // Free ground between the stop and the carriageway
    const edge = s.face ? 3.1 : Math.max(1.4, (road ? road.d - road.road.width / 2 : 3) - 0.1);
    const out = s.x < -700 || s.z > (road?.z ?? 0) || /Riadku/.test(s.name);
    const name = s.name.replace('Gajary, ', '');
    // Outside Gajary the map says which line stops here, and which way it goes
    const served = net?.lines.flatMap((l) => [{ l, to: l.to, at: l.to ? l.stopsOut : l.stopsOut.slice(0, -1) }, ...(l.to ? [] : [{ l, to: l.from, at: l.stopsOut.slice(-1) }]), { l, to: l.from, at: l.stopsBack }]).filter((q) => q.at.some((p) => Math.hypot(p[1] - s.x, p[2] - s.z) < 14))[0];
    const line = net ? served?.l.no ?? s.route.split(/[;,]/)[0].slice(0, 5) : '260';
    const to = net ? served && (isTown(served.to) ? TOWNS[served.to].name : served.to || 'Žel. stanica') : out ? 'Malacky' : 'Garáže';

    // Block paving with the warning strip and the white boarding kerb
    const left = s.extras ? -8.2 : -3.4, right = 4.6;
    const back = s.shelter ? -1.5 : -0.6;
    g.flat([[left, back], [right, back], [right, edge], [left, edge]], 0.176, PAVING);
    g.flat([[-3.2, edge - 0.75], [4.4, edge - 0.75], [4.4, edge - 0.45], [-3.2, edge - 0.45]], 0.182, TACTILE);
    if (!s.face) g.box(right - left, 0.24, 0.22, (left + right) / 2, 0, edge, KERB);

    // Anthracite post with the plate and the timetable box
    const px = 3.4, pz = Math.min(edge - 0.95, 1.5);
    g.cyl(0.045, 0.045, 3, px, 0.17, pz, DARK, 8).cyl(0.16, 0.16, 0.05, px, 0.17, pz, DARK, 10);
    for (const face of [1, -1]) {
      const plate = shared([name, line, to].join('|'), () => stopPlate(net?.town ?? 'Gajary', name, line, to ?? 'IDS BK'));
      const box = shared(line, () => timetable(line));
      for (const [m, y] of [[plate, 2.72], [box, 1.6]] as const) {
        const at = g.p(px, y, pz + face * 0.07);
        m.position.set(at[0], at[1], at[2]);
        m.rotation.y = yaw + (face > 0 ? 0 : Math.PI);
        signs.add(m);
      }
    }
    g.box(0.38, 0.54, 0.1, px, 1.33, pz, DARK);
    // Round grey litter bin
    g.cyl(0.2, 0.2, 0.62, 2.75, 0.34, pz - 0.5 < back + 0.4 ? back + 0.5 : pz - 0.5, 0x8d9296, 10).cyl(0.05, 0.05, 0.2, 2.75, 0.17, pz - 0.5 < back + 0.4 ? back + 0.5 : pz - 0.5, DARK, 6);

    if (!s.shelter) continue;
    // Steel frame, glass on three sides, curved translucent roof, wooden bench
    const w = 3.9, d = 1.45, z0 = -1.25;
    for (const x of [-w / 2, -w / 6, w / 6, w / 2]) g.box(0.07, 2.3, 0.07, x, 0.17, z0, STEEL);
    for (const x of [-w / 2, w / 2]) g.box(0.07, 2.42, 0.07, x, 0.17, z0 + d, STEEL);
    for (const y of [0.42, 2.38]) g.box(w, 0.06, 0.06, 0, y, z0, STEEL);
    for (const x of [-1, 0, 1]) g.pane(w / 3 - 0.1, 1.86, (x * w) / 3, 0.5, z0);
    for (const x of [-w / 2, w / 2]) g.pane(d - 0.12, 1.86, x, 0.5, z0 + d / 2, true).box(0.05, 0.05, d, x, 0.44, z0 + d / 2, STEEL).box(0.06, 0.06, d, x, 2.44, z0 + d / 2, STEEL);
    const arc = (t: number): [number, number] => [z0 - 0.2 + t * (d + 0.55), 2.5 + Math.sin(t * Math.PI) * 0.3];
    for (let i = 0; i < 6; i++) {
      const [za, ya] = arc(i / 6), [zb, yb] = arc((i + 1) / 6);
      kit.quad(g.p(-w / 2 - 0.15, ya, za), g.p(w / 2 + 0.15, ya, za), g.p(w / 2 + 0.15, yb, zb), g.p(-w / 2 - 0.15, yb, zb), 0xcfdadf);
      for (const x of [-w / 2, -w / 6, w / 6, w / 2]) g.bar([x, ya - 0.04, za], [x, yb - 0.04, zb], 0.025, STEEL, 4);
    }
    for (let i = 0; i < 3; i++) g.box(2.6, 0.045, 0.11, -0.3, 0.6, z0 + 0.3 + i * 0.14, WOOD);
    for (const x of [-1.4, 0.8]) g.box(0.06, 0.42, 0.36, x, 0.17, z0 + 0.44, DARK);
    wall(-w / 2, z0, w / 2, z0, 2.4);
    wall(-w / 2, z0, -w / 2, z0 + d * 0.9, 2.4);
    wall(w / 2, z0, w / 2, z0 + d * 0.9, 2.4);

    if (!s.extras) continue;
    // Matching bicycle shelter with hoops, two dark planters and the notice board
    const b = kit.at(...(([x, , z]) => [x, z] as const)(g.p(-5.6, 0, 0) as [number, number, number]), yaw);
    for (const x of [-1.6, 1.6]) for (const z of [-1.25, 0.2]) b.box(0.07, 2.2, 0.07, x, 0.17, z, STEEL);
    for (let i = 0; i < 6; i++) {
      const [za, ya] = arc(i / 6), [zb, yb] = arc((i + 1) / 6);
      kit.quad(b.p(-1.8, ya - 0.08, za), b.p(1.8, ya - 0.08, za), b.p(1.8, yb - 0.08, zb), b.p(-1.8, yb - 0.08, zb), 0xcfdadf);
    }
    for (let i = 0; i < 5; i++) {
      const x = -1.2 + i * 0.6;
      b.bar([x, 0.17, -0.85], [x, 0.95, -0.85], 0.025, STEEL).bar([x, 0.95, -0.85], [x, 0.95, -0.2], 0.025, STEEL).bar([x, 0.95, -0.2], [x, 0.17, -0.2], 0.025, STEEL);
    }
    for (const x of [-2.65, 2.3]) {
      g.box(1.1, 0.5, 0.5, x, 0.17, edge - 1.35 > 0.5 ? edge - 1.35 : 0.7, 0x44484d);
      for (let i = 0; i < 4; i++) g.plant((['red', 'white', 'pink', 'red'] as const)[i], x - 0.38 + i * 0.25, 0.62, edge - 1.35 > 0.5 ? edge - 1.35 : 0.7, 0.42, 0.42, i);
    }
    const n = [-8.6, -0.4];
    g.box(1.7, 1.15, 0.12, n[0], 0.95, n[1], 0x5b4632).box(1.55, 1, 0.14, n[0], 1.02, n[1], 0xd9d2bf);
    for (const [x, y, w1, h1, c] of [[-0.5, 1.5, 0.3, 0.42, 0xf4f3ee], [-0.12, 1.45, 0.3, 0.42, 0xf2df8a], [0.28, 1.52, 0.42, 0.3, 0xcfe3f2], [0.35, 1.1, 0.3, 0.38, 0xf4f3ee], [-0.35, 1.08, 0.42, 0.3, 0xf0c5b8]]) g.box(w1, h1, 0.15, n[0] + x, y, n[1], c);
    for (const x of [-0.8, 0.8]) g.box(0.1, 2.2, 0.1, n[0] + x, 0, n[1], 0x5b4632);
    g.box(1.9, 0.06, 0.4, n[0], 2.2, n[1], 0x7b3a2c);
  }
  return signs;
}
