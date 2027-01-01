import * as THREE from 'three';
import { chair } from '../Interiors';
import type { Place } from '../Kit';
import type { Decor } from './Decor';
import type { PlaceSite } from './Rooms';

const OAK = 0x7a5232, GOLD = 0xd2a748, WHITE = 0xf8f5ec, STEEL = 0xb4b9bd;

/** A stand for spectators in a frame that looks at the pitch: `half` its half length, `deep` its depth, front edge at z = 0. */
export interface StandPlan { half: number; deep: number; rows: number; h: number; seat: number; other?: number; wall: number; edge: number; roof: number; tunnel?: boolean }

/** Rows of seats under a roof on posts; the back wall and the ends are solid. */
export function grandstand(site: PlaceSite, x: number, z: number, yaw: number, o: StandPlan): Place {
  const { out, addWall, platforms } = site, g = out.at(x, z, yaw), { half: H, deep: D, rows, h } = o, tread = (D - 1.4) / rows;
  const solid = (ax: number, az: number, bx: number, bz: number, top: number) => { const [p, q] = [g.p(ax, 0, az), g.p(bx, 0, bz)]; addWall(p[0], p[2], q[0], q[2], 0.2, top); };
  for (let r = 0; r < rows; r++) {
    const y = 0.4 * (r + 1), at = -(r + 0.5) * tread;
    for (const s of [-1, 1]) g.box(H - 0.9, y, tread, s * (H + 0.9) / 2, 0, at, r % 2 ? 0xa9a8a2 : 0xb6b5af);
    g.box(1.8, y, tread, 0, 0, at, 0x8f8e89);
    for (let i = 0, n = Math.floor((H * 2 - 1) / 0.58); i < n; i++) {
      const sx = -H + 0.7 + i * 0.58;
      if (Math.abs(sx) < 1.2) continue;
      const col = Math.floor(i / 11) % 2 ? o.other ?? o.seat : o.seat;
      g.box(0.44, 0.05, 0.4, sx, y + 0.36, at - 0.12, col).box(0.44, 0.34, 0.05, sx, y + 0.4, at - 0.33, col);
    }
  }
  const back = -rows * tread;
  g.box(H * 2, 0.4 * rows, D + back, 0, 0, (back - D) / 2, 0xb6b5af);
  const [px, , pz] = g.p(0, 0, back / 2);
  platforms.push({ x: px, z: pz, yaw, hw: H, hd: -back / 2, y0: 0.4 * rows, y1: 0.4, steps: rows });
  const [qx, , qz] = g.p(0, 0, (back - D) / 2);
  platforms.push({ x: qx, z: qz, yaw, hw: H, hd: (D + back) / 2, y0: 0.4 * rows, y1: 0.4 * rows });
  g.box(H * 2, h - 0.3, 0.16, 0, 0, -D + 0.08, o.wall);
  solid(-H, -D + 0.1, H, -D + 0.1, h);
  for (const s of [-1, 1]) {
    g.box(0.16, h - 0.5, D * 0.7, s * (H - 0.08), 0, -D * 0.65, o.wall);
    solid(s * (H - 0.1), -D, s * (H - 0.1), -D * 0.3, h);
  }
  // Roof on posts, higher in front
  g.box(H * 2 + 0.8, 0.12, D + 1.6, 0, h - 0.15, -D / 2 + 0.4, o.roof, 0.05).box(H * 2 + 0.8, 0.35, 0.1, 0, h - 0.18, 1.2, o.edge);
  for (let k = 0, n = Math.round(H / 3); k <= n; k++) {
    const sx = -H + 0.3 + ((H * 2 - 0.6) * k) / n;
    g.box(0.16, h - 0.1, 0.16, sx, 0, -0.1, 0x5b6166).bar([sx, h - 0.5, -0.1], [sx, h - 0.4, -D + 0.2], 0.06, 0x3d4348);
  }
  if (o.tunnel) g.box(1.7, 0.02, 0.6, 0, 0.42, 0.1, 0x2f3438).box(2, 0.3, 0.05, 0, 0, 0.03, 0x2f3438);
  return g;
}

/** Beer table with two benches, solid. */
export function beerTable(site: PlaceSite, g: Place, x: number, z: number, turn = 0): void {
  const c = Math.cos(turn), s = Math.sin(turn);
  g.box(2.1, 0.05, 0.6, x, 0.74, z, 0xc98a3c, 0, turn);
  for (const e of [-1, 1]) g.box(2.1, 0.04, 0.26, x + s * e * 0.62, 0.44, z + c * e * 0.62, 0xb9782f, 0, turn).box(0.06, 0.74, 0.5, x + c * e * 0.85, 0, z - s * e * 0.85, 0x4d5358, 0, turn).box(0.05, 0.44, 1.4, x + c * e * 0.9, 0, z - s * e * 0.9, 0x4d5358, 0, turn);
  const [p, q] = [g.p(x - c * 1.05, 0, z + s * 1.05), g.p(x + c * 1.05, 0, z - s * 1.05)];
  site.addWall(p[0], p[2], q[0], q[2], 0.6, 0.8);
}

/** Desks for pupils in rows looking to `ry`, two to a desk. Gives back the chairs. */
export function desks(d: Decor, x0: number, z0: number, cols: number, rows: number, ry: number, dx = 1.75, dz = 1.5, kit?: (x: number, z: number) => void): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [], s = Math.sin(ry), c = Math.cos(ry);
  for (let i = 0; i < cols; i++) for (let k = 0; k < rows; k++) {
    const x = x0 + i * dx, z = z0 - k * dz, side = Math.abs(s) > 0.7;
    d.g.box(side ? 0.5 : 1.25, 0.04, side ? 1.25 : 0.5, x, 0.72, z, 0xd9b98a);
    for (const e of [-0.55, 0.55]) d.g.box(0.05, 0.72, 0.05, x + (side ? 0 : e), 0, z + (side ? e : 0), 0x4a7a5a);
    for (const e of [-0.32, 0.32]) {
      const [px, pz] = [x - s * 0.55 + (side ? 0 : e), z - c * 0.55 + (side ? e : 0)];
      chair(d.g, px, pz, ry, 0xc9a36c, 0x4a7a5a);
      out.push({ x: px, z: pz });
    }
    kit?.(x, z);
    d.fit.solid(x, z, side ? 0.5 : 1.2, side ? 1.2 : 0.5, 0.75);
  }
  return out;
}

/** Bench press: bench, stands and bar with plates, head towards -Z. */
export function benchPress(d: Decor, x: number, z: number): void {
  const { g } = d;
  g.box(0.32, 0.08, 1.3, x, 0.42, z, 0x26282b).box(0.08, 0.42, 1.1, x, 0, z, STEEL);
  for (const s of [-1, 1]) g.box(0.07, 1.05, 0.07, x + s * 0.55, 0, z - 0.6, STEEL).box(0.06, 0.05, 0.6, x + s * 0.55, 0, z - 0.6, STEEL);
  g.bar([x - 1, 1.05, z - 0.55], [x + 1, 1.05, z - 0.55], 0.018, 0xd9dcde, 7);
  for (const s of [-1, 1]) for (const [o, r] of [[0.78, 0.22], [0.86, 0.18]]) g.bar([x + s * o, 1.05, z - 0.55], [x + s * (o + 0.05), 1.05, z - 0.55], r, o < 0.8 ? 0xc02a2e : 0x2b5aa0, 12);
  d.fit.solid(x, z - 0.2, 1.4, 1.2, 1.1);
}

/** Rack with pairs of dumbbells along X. */
export function dumbbells(d: Decor, x: number, z: number, l: number): void {
  for (const y of [0.35, 0.75]) {
    d.g.box(l, 0.05, 0.4, x, y, z, 0x3d4348);
    for (let i = 0; i * 0.3 < l - 0.3; i++) {
      const px = x - l / 2 + 0.25 + i * 0.3, r = 0.05 + (i % 5) * 0.012;
      d.g.bar([px, y + 0.13, z - 0.14], [px, y + 0.13, z + 0.14], 0.014, 0xd9dcde, 5);
      for (const s of [-1, 1]) d.g.bar([px, y + 0.13, z + s * 0.08], [px, y + 0.13, z + s * 0.17], r, 0x1d2024, 8);
    }
  }
  d.fit.solid(x, z, l, 0.45, 1);
}

/** Treadmill looking to -Z. */
export function treadmill(d: Decor, x: number, z: number): void {
  d.g.box(0.75, 0.16, 1.6, x, 0, z, 0x2f3438).box(0.5, 0.01, 1.4, x, 0.165, z, 0x111315).box(0.7, 0.3, 0.08, x, 1.05, z - 0.7, 0x1d2024).box(0.4, 0.16, 0.02, x, 1.13, z - 0.65, 0x4fb3d9);
  for (const s of [-1, 1]) d.g.bar([x + s * 0.33, 0.1, z - 0.7], [x + s * 0.33, 1.1, z - 0.7], 0.025, STEEL).bar([x + s * 0.33, 0.95, z - 0.7], [x + s * 0.33, 0.95, z - 0.2], 0.02, STEEL);
  d.fit.solid(x, z, 0.75, 1.6, 0.9);
}

/** Basket on a board at the wall behind it, looking to `s` along Z. */
export function basket(d: Decor, x: number, z: number, s: 1 | -1): void {
  d.g.box(1.8, 1.05, 0.05, x, 2.9, z, 0xf4f5f5).box(0.6, 0.45, 0.02, x, 3.05, z + s * 0.035, 0xd8433a).box(0.5, 0.36, 0.03, x, 3.1, z + s * 0.036, 0xf4f5f5);
  for (let i = 0; i < 12; i++) {
    const [a, b] = [(i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2], c = z + s * 0.4;
    d.g.bar([x + Math.cos(a) * 0.23, 3.05, c + Math.sin(a) * 0.23], [x + Math.cos(b) * 0.23, 3.05, c + Math.sin(b) * 0.23], 0.012, 0xe0632a, 4).bar([x + Math.cos(a) * 0.22, 3.05, c + Math.sin(a) * 0.22], [x + Math.cos(b) * 0.13, 2.65, c + Math.sin(b) * 0.13], 0.005, 0xf4f5f5, 3);
  }
}

/** Who is on the painting over the high altar. */
export type Saint = 'martin' | 'apostles' | 'mary' | 'stephen';

/** Painting for a high altar, made for the game: `martin` on his horse sharing the cloak, two apostles, `mary` with the child, `stephen` the king. The real pictures are not copied. */
function altarpiece(who: Saint): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const g = c.getContext('2d')!, sky = g.createLinearGradient(0, 0, 0, 384);
  sky.addColorStop(0, '#e2c06a');
  sky.addColorStop(0.45, '#8fa3ab');
  sky.addColorStop(1, '#5b4a34');
  g.fillStyle = sky;
  g.fillRect(0, 0, 256, 384);
  const blob = (col: string, x: number, y: number, a: number, b: number, turn = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, 7); g.fill(); };
  const head = (x: number, y: number, hair: string) => { blob('#f3dc98', x, y, 23, 23); blob(hair, x, y - 3, 15, 17); blob('#d9a884', x, y + 2, 11, 14); };
  if (who === 'martin') {
    blob('#6f7a4a', 128, 372, 150, 40);
    blob('#efe9dc', 120, 238, 68, 36); // horse
    blob('#efe9dc', 188, 190, 20, 46, 0.5);
    blob('#efe9dc', 212, 158, 27, 13, 0.5);
    for (const [x, t] of [[70, 0.1], [90, -0.15], [150, 0.1], [172, -0.25]]) blob('#e2dac8', x, 300, 9, 52, t);
    blob('#7d8890', 124, 170, 25, 46);
    blob('#b3262c', 88, 176, 34, 66, 0.45);
    blob('#b3262c', 58, 236, 24, 52, 0.25);
    head(128, 104, '#5a3a22');
    g.strokeStyle = '#dfe4e8'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(146, 160); g.lineTo(76, 214); g.stroke();
    blob('#7a6248', 40, 318, 24, 46); // beggar
    head(42, 258, '#8d8d88');
  } else if (who === 'mary') {
    // A small statue in a robe like a bell before golden rays, as pilgrims know it from any Marian shrine
    g.strokeStyle = '#f6d873';
    g.lineWidth = 5;
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * 62, 190 + Math.sin(a) * 84); g.lineTo(128 + Math.cos(a) * (i % 2 ? 108 : 122), 190 + Math.sin(a) * (i % 2 ? 140 : 160)); g.stroke(); }
    g.fillStyle = '#f4f0e4';
    g.beginPath(); g.moveTo(128, 120); g.lineTo(202, 320); g.lineTo(54, 320); g.closePath(); g.fill();
    g.fillStyle = '#3f6fae';
    g.beginPath(); g.moveTo(128, 116); g.lineTo(212, 322); g.lineTo(172, 322); g.lineTo(128, 150); g.lineTo(84, 322); g.lineTo(44, 322); g.closePath(); g.fill();
    head(128, 108, '#5a3a22');
    head(160, 176, '#7a5232');
    for (const [x, y, w] of [[128, 84, 34], [160, 156, 22]]) { g.fillStyle = '#e8b93a'; g.fillRect(x - w / 2, y - 6, w, 10); for (const k of [-1, 0, 1]) blob('#e8b93a', x + (k * w) / 2.6, y - 10, 4, 7); }
  } else if (who === 'stephen') {
    blob('#8a2430', 128, 270, 72, 120);
    blob('#efe6d0', 128, 280, 30, 108);
    head(128, 116, '#8d8272');
    blob('#8d8272', 128, 136, 12, 15);
    g.fillStyle = '#e8b93a';
    g.fillRect(104, 82, 48, 14);
    for (const k of [-1, 0, 1]) blob('#e8b93a', 128 + k * 18, 78, 6, 11);
    blob('#e8b93a', 176, 236, 15, 15); // orb
    g.strokeStyle = '#e8b93a'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(176, 222); g.lineTo(176, 200); g.moveTo(168, 208); g.lineTo(184, 208); g.moveTo(76, 130); g.lineTo(84, 300); g.stroke();
  } else {
    for (const [x, robe, cloak, hair] of [[84, '#3f6b8a', '#c98a3a', '#6a4a2c'], [172, '#8a3a34', '#5f7a4a', '#b9b2a4']] as const) {
      blob(robe, x, 262, 42, 116);
      blob(cloak, x + 16, 270, 28, 108, 0.12);
      head(x, 122, hair);
      blob('#d9a884', x - 10, 214, 9, 13);
    }
    g.strokeStyle = '#6a4526'; g.lineWidth = 8;
    g.beginPath(); g.moveTo(40, 90); g.lineTo(40, 340); g.moveTo(16, 126); g.lineTo(64, 126); g.stroke();
    g.beginPath(); g.moveTo(222, 150); g.lineTo(206, 340); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Inside of a village church: pews, vault, pulpit, high altar and a confessional. That it is so, and where things stand, is a guess unless the caller says otherwise. */
export function nave(d: Decor, who: Saint, pulpit: number): void {
  const { g, room } = d, W = (room.x1 - room.x0) / 2, m = (room.x0 + room.x1) / 2, D = room.deep, H = room.top, S = -D + 5.6;
  // Barrel vault: strips from the walls up to the crown, with ribs
  const n = 12, foot = H * 0.62, arc = (i: number): [number, number] => { const a = Math.PI * (1 - i / n); return [m + Math.cos(a) * (W - 0.02), foot + Math.sin(a) * (H - 0.08 - foot)]; };
  for (let i = 0; i < n; i++) {
    const [[ax, ay], [bx, by]] = [arc(i), arc(i + 1)], l = Math.hypot(bx - ax, by - ay), turn = Math.atan2(by - ay, bx - ax), k = 0.93 + 0.07 * Math.sin((Math.PI * (i + 0.5)) / n);
    const strip = (z: number, w: number, col: THREE.Color | number, drop: number) => {
      const c = Math.cos(turn) * l / 2, s = Math.sin(turn) * l / 2, x = (ax + bx) / 2 + Math.sin(turn) * drop, y = (ay + by) / 2 - Math.cos(turn) * drop;
      d.site.inn.quad(g.p(x - c, y - s, z), g.p(x + c, y + s, z), g.p(x + c, y + s, z - w), g.p(x - c, y - s, z - w), col);
    };
    strip(0, D, new THREE.Color(0xf6efdf).multiplyScalar(k), 0);
    for (let z = -2.5; z > -D + 1; z -= 4.2) strip(z, 0.5, GOLD, 0.05);
  }
  for (const s of [-1, 1]) {
    g.box(0.3, 0.3, D, m + s * (W - 0.15), foot - 0.3, -D / 2, WHITE).box(0.34, 0.07, D, m + s * (W - 0.17), foot - 0.02, -D / 2, GOLD);
    for (let z = -4.6; z > S; z -= 4.2) d.window(m + s * W, z, 1.2, foot * 0.55, foot * 0.36, (-s * Math.PI) / 2);
  }
  // Pews left and right of the aisle
  const pew = W - 1.35;
  for (let z = -4; z > S - 0.2 + 1.6; z -= 1.05) for (const s of [-1, 1]) {
    const x = m + s * (0.75 + pew / 2);
    g.box(pew, 0.05, 0.38, x, 0.44, z, OAK).box(pew, 0.5, 0.06, x, 0.48, z + 0.24, OAK).box(pew, 0.05, 0.16, x, 0.16, z - 0.42, 0x8a5c36);
    for (const e of [-1, 1]) g.box(0.07, 0.98, 0.5, x + (e * pew) / 2, 0, z + 0.05, 0x5d3b24);
    d.fit.solid(x, z + 0.06, pew, 0.42, 0.95);
  }
  // Sanctuary: two steps, altar table, high altar with the painting
  g.box(W * 2, 0.16, 5.6, m, 0, -D + 2.8, 0xe6ddcb).box(W * 2, 0.3, 5.1, m, 0, -D + 2.55, 0xd9cdb6);
  const p = d.at(m, -D + 2.55);
  d.site.platforms.push({ ...p, yaw: d.yaw, hw: W, hd: 2.55, y0: d.F + 0.3, y1: d.F + 0.3 });
  g.box(2.2, 0.95, 0.85, m, 0.3, -D + 2.7, WHITE).box(2.4, 0.07, 1, m, 1.25, -D + 2.7, 0xb98a78).box(1.2, 0.5, 0.02, m, 0.5, -D + 3.13, GOLD);
  d.fit.solid(m, -D + 2.7, 2.3, 0.9, 1.4);
  g.box(3, 1.3, 0.8, m, 0.3, -D + 0.5, 0xa8574a).box(2.5, H * 0.62, 0.3, m, 1.4, -D + 0.3, 0x7a4a34);
  for (const s of [-1, 1]) g.cyl(0.14, 0.16, H * 0.5, m + s * 1.15, 1.6, -D + 0.55, GOLD, 10).box(0.5, 0.18, 0.5, m + s * 1.15, 1.6 + H * 0.5, -D + 0.5, GOLD).cyl(0.03, 0.03, 0.5, m + s * 0.7, 1.32, -D + 2.7, 0xf6f0dc, 6).ball(0.04, m + s * 0.7, 1.86, -D + 2.7, 0xffcf5a, 1.8, 5);
  g.box(2.9, 0.2, 0.55, m, 1.8 + H * 0.5, -D + 0.45, GOLD).box(0.09, 0.8, 0.06, m, 2 + H * 0.5, -D + 0.5, GOLD).box(0.5, 0.09, 0.06, m, 2.45 + H * 0.5, -D + 0.5, GOLD);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.8, H * 0.46), new THREE.MeshBasicMaterial({ map: altarpiece(who) })), at = g.p(m, 1.75 + H * 0.23, -D + 0.48);
  pic.position.set(at[0], at[1], at[2]);
  pic.rotation.y = d.yaw;
  pic.userData.level = 1;
  d.site.signs.add(pic);
  // Pulpit, and a confessional at the back
  const px = m - W + 0.75;
  g.cyl(0.18, 0.3, 1.1, px, 0, S + 0.5, pulpit, 8).cyl(0.55, 0.62, 1, px, 1.1, S + 0.5, pulpit, 8).cyl(0.66, 0.66, 0.08, px, 2.1, S + 0.5, GOLD, 8).cyl(0.75, 0.5, 0.14, px, 3.3, S + 0.5, pulpit, 8).ball(0.12, px, 3.55, S + 0.5, GOLD, 1.3, 7);
  d.fit.solid(px, S + 0.5, 0.9, 0.9, 2);
  const cx = m + W - 0.6;
  g.box(1, 2.2, 1.9, cx, 0, -1.6, 0x6a4326).box(1.1, 0.12, 2, cx, 2.2, -1.6, 0x8a5c36).box(0.04, 1.5, 0.6, cx - 0.51, 0.5, -1.6, 0x7a1f2a);
  d.fit.solid(cx, -1.6, 1, 1.9, 2.2);
  // Table with candles
  g.box(0.5, 0.8, 1.1, m - W + 0.4, 0, -1.8, 0x3d4348);
  for (let i = 0; i < 8; i++) g.cyl(0.03, 0.03, 0.12, m - W + 0.28 + (i % 2) * 0.24, 0.8, -2.2 + i * 0.12, 0xc8352c, 6).ball(0.025, m - W + 0.28 + (i % 2) * 0.24, 0.94, -2.2 + i * 0.12, 0xffcf5a, 1.7, 5);
  d.fit.solid(m - W + 0.4, -1.8, 0.5, 1.1, 0.9);

  d.venue.hours = [7, 20];
  d.person(m, -D + 1.7, 0, 911, { act: 'stand', y: d.F + 0.3, pose: (b, t) => { b.walk(t, 0, 0.016); b.bless(t); }, look: { build: 'm', hairStyle: 'short', hair: 0x8d8d88, top: 0x1c1c20, accent: 0xf4f4f1, bottoms: 0x1c1c20, lower: 'trousers', sleeves: 'long', beard: false }, lines: [
    ['Pokoj s vami. A mobil si, prosím, vypnite.', 'Peace be with you. And please switch off your phone.'],
    ['Dvere sú otvorené celý deň, hriechy tiež počkajú.', 'The door is open all day, and the sins can wait too.'],
  ] });
  for (const [i, s] of [[0, -1], [1, 1], [3, -1]]) d.person(m + s * (1.2 + (i % 2)), -5.1 - i * 1.05, Math.PI, 920 + i * 7, { act: 'sit', look: { hairStyle: 'scarf', build: 'f' }, lines: i ? [] : [['Tichšie, tu sa modlí!', 'Quiet, people are praying here!'], ['Aj ty si tu? No to bude na dedine reči.', 'You here too? The village will talk about this.']] });
  d.errand(cx - 1.1, -1.6, { icon: 'church', sk: 'Vyspovedať sa', en: 'Make a confession', seconds: 6, pose: 'kneel', at: { x: cx - 0.9, z: -1.6, yaw: Math.PI / 2 }, does: 'forgive', title: ['ROZHREŠENIE', 'ABSOLUTION'], text: ['Hriechy odpustené. Tri otčenáše a už nekradnúť autá', 'Your sins are forgiven. Three Our Fathers, and no more stealing cars'] });
  d.errand(m - W + 1, -1.8, { icon: 'candle', sk: 'Zapáliť sviečku', en: 'Light a candle', price: 1, seconds: 2, hp: 5, title: ['SVIEČKA HORÍ', 'THE CANDLE BURNS'], text: ['Za všetkých, čo ešte len budú jazdiť s tebou', 'For everybody who will yet have to ride with you'] });
  d.errand(m, S + 1.1, { icon: 'church', sk: 'Pomodliť sa', en: 'Pray', seconds: 4, pose: 'kneel', at: { x: m, z: S + 1.1, yaw: Math.PI }, hp: 15, title: ['ĽAHŠIE NA DUŠI', 'A LIGHTER HEART'] });
}
