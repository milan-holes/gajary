import * as THREE from 'three';

/** Slovak road signs as cut metal plates on galvanised posts, drawn at 2 px per millimetre or better. */
export type SignKind = 'yield' | 'priority' | 'crossing' | 'children' | 'parking' | 'bus';

const RED = '#c4161c';
const BLUE = '#0b4ea2';
const INK = '#15171a';
const S = 512;

type Outline = [number, number][];

/** Plate outlines in a unit square, y up. */
const OUTLINE: Record<'down' | 'up' | 'diamond' | 'square', Outline> = {
  down: [[0, 0.933], [1, 0.933], [0.5, 0.067]],
  up: [[0, 0.067], [0.5, 0.933], [1, 0.067]],
  diamond: [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]],
  square: [[0, 0], [1, 0], [1, 1], [0, 1]],
};

const SPEC: Record<SignKind, { outline: keyof typeof OUTLINE; size: number; draw: (c: CanvasRenderingContext2D) => void }> = {
  yield: { outline: 'down', size: 0.9, draw: (c) => triangle(c, true) },
  children: { outline: 'up', size: 0.9, draw: (c) => { triangle(c, false); c.fillStyle = INK; walker(c, 215, 392, 150, 1); walker(c, 306, 392, 122, 1); } },
  priority: {
    outline: 'diamond', size: 0.72,
    draw: (c) => {
      const d = (k: number, col: string) => { c.fillStyle = col; poly(c, [[256, 256 - k], [256 + k, 256], [256, 256 + k], [256 - k, 256]]); };
      d(256, INK); d(248, '#f7f7f4'); d(172, INK); d(164, '#f6b800');
    },
  },
  crossing: {
    outline: 'square', size: 0.7,
    draw: (c) => {
      frame(c, BLUE);
      c.fillStyle = '#ffffff';
      poly(c, [[256, 66], [456, 420], [56, 420]]);
      c.fillStyle = INK;
      for (let i = 0; i < 5; i++) poly(c, [[128 + i * 56, 384], [158 + i * 56, 384], [146 + i * 60, 408], [108 + i * 60, 408]]);
      walker(c, 256, 380, 218, 1);
    },
  },
  parking: {
    outline: 'square', size: 0.6,
    draw: (c) => { frame(c, BLUE); c.fillStyle = '#fff'; c.font = 'bold 390px Arial, Helvetica, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('P', 262, 276); },
  },
  bus: {
    outline: 'square', size: 0.6,
    draw: (c) => {
      frame(c, BLUE);
      c.fillStyle = '#ffffff';
      c.fillRect(86, 86, 340, 340);
      c.fillStyle = INK;
      c.beginPath(); c.roundRect(118, 170, 276, 148, 16); c.fill();
      c.fillRect(150, 318, 44, 28); c.fillRect(318, 318, 44, 28);
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 4; i++) c.fillRect(134 + i * 63, 188, 52, 54);
      c.beginPath(); c.arc(172, 322, 25, 0, 7); c.arc(340, 322, 25, 0, 7); c.fill();
      c.fillStyle = INK;
      c.beginPath(); c.arc(172, 322, 18, 0, 7); c.fill();
      c.beginPath(); c.arc(340, 322, 18, 0, 7); c.fill();
    },
  },
};

function poly(c: CanvasRenderingContext2D, p: number[][]): void {
  c.beginPath();
  p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}

function frame(c: CanvasRenderingContext2D, colour: string): void {
  c.fillStyle = '#f7f7f4';
  c.fillRect(0, 0, S, S);
  c.fillStyle = colour;
  c.beginPath();
  c.roundRect(12, 12, S - 24, S - 24, 30);
  c.fill();
}

function triangle(c: CanvasRenderingContext2D, down: boolean): void {
  const cx = 256, cy = down ? 34 + 443 / 3 : 34 + (443 * 2) / 3;
  const base = down ? [[0, 34], [512, 34], [256, 477]] : [[0, 477], [256, 34], [512, 477]];
  const at = (k: number) => base.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
  c.fillStyle = '#f7f7f4'; poly(c, at(1));
  c.fillStyle = RED; poly(c, at(0.955));
  c.fillStyle = '#f7f7f4'; poly(c, at(0.62));
}

/** Striding pictogram figure; feet at (x, y). */
function walker(c: CanvasRenderingContext2D, x: number, y: number, h: number, dir: number): void {
  const u = h / 100;
  const P = (a: number, b: number) => [x + a * u * dir, y - b * u] as const;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  const line = (w: number, ...pts: [number, number][]) => {
    c.lineWidth = w * u;
    c.beginPath();
    pts.forEach(([a, b], i) => (i ? c.lineTo(...P(a, b)) : c.moveTo(...P(a, b))));
    c.stroke();
  };
  c.beginPath();
  c.arc(...P(4, 91), 8.5 * u, 0, Math.PI * 2);
  c.fill();
  line(15, [1, 72], [-1, 46]);
  line(9.5, [0, 44], [12, 25], [14, 3], [21, 3]);
  line(9.5, [-2, 44], [-8, 24], [-22, 5]);
  line(7, [3, 74], [16, 58], [25, 53]);
  line(7, [-1, 74], [-14, 60], [-18, 46]);
}

const postMat = new THREE.MeshStandardMaterial({ color: 0x9ba0a4, roughness: 0.5, metalness: 0.55 });
const backMat = new THREE.MeshStandardMaterial({ color: 0x8b9095, roughness: 0.6, metalness: 0.45 });
const plates = new Map<SignKind, { front: THREE.BufferGeometry; back: THREE.BufferGeometry; mat: THREE.Material }>();

/** Retroreflective sheeting: lit by the scene, with a faint glow of its own so it reads at dusk. */
export function sheeting(map: THREE.Texture): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map, roughness: 0.45, metalness: 0, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.07 });
}

function plate(kind: SignKind) {
  const hit = plates.get(kind);
  if (hit) return hit;
  const { outline, size, draw } = SPEC[kind];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  draw(canvas.getContext('2d')!);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  // Rounded corners: replace each corner by a short arc.
  const raw = OUTLINE[outline].map(([x, y]) => new THREE.Vector2(x, y));
  if (THREE.ShapeUtils.area(raw) < 0) raw.reverse();
  const shape = new THREE.Shape();
  raw.forEach((p, i) => {
    const a = raw[(i + raw.length - 1) % raw.length].clone().sub(p).normalize().multiplyScalar(0.055).add(p);
    const b = raw[(i + 1) % raw.length].clone().sub(p).normalize().multiplyScalar(0.055).add(p);
    if (i) shape.lineTo(a.x, a.y);
    else shape.moveTo(a.x, a.y);
    shape.quadraticCurveTo(p.x, p.y, b.x, b.y);
  });
  shape.closePath();
  const front = new THREE.ShapeGeometry(shape, 5);
  front.translate(-0.5, -0.5, 0).scale(size, size, 1).translate(0, 0, 0.0205);
  const back = new THREE.ExtrudeGeometry(shape, { depth: 0.016, bevelEnabled: false, curveSegments: 5 });
  back.translate(-0.5, -0.5, 0).scale(size, size, 1).translate(0, 0, 0.003);
  const made = { front, back, mat: sheeting(map) };
  plates.set(kind, made);
  return made;
}

/** A post with one or more plates, top one first. Faces +Z before rotation. */
export function roadSign(kinds: SignKind[], x: number, z: number, faceYaw: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = faceYaw;
  const heights = kinds.map((k) => SPEC[k].size);
  const total = heights.reduce((a, b) => a + b + 0.06, 0);
  let y = 2.1 + total;
  for (const k of kinds) {
    const p = plate(k);
    const h = SPEC[k].size;
    y -= h / 2;
    for (const [geo, mat] of [[p.front, p.mat], [p.back, backMat]] as const) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(0, y, 0.035);
      g.add(m);
    }
    for (const o of [0.16, -0.16]) {
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.035, 0.085), postMat);
      clamp.position.set(0, y + o, 0.005);
      g.add(clamp);
    }
    y -= h / 2 + 0.06;
  }
  g.add(signPost(0, 0, 2.1 + total + 0.03));
  return g;
}

export function signPost(x: number, z: number, h: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, h, 10), postMat);
  pole.position.y = h / 2;
  pole.castShadow = true;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.03, 10), new THREE.MeshLambertMaterial({ color: 0x2a2c2e }));
  cap.position.y = h;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 10), new THREE.MeshLambertMaterial({ color: 0xa5a29b }));
  foot.position.y = 0.04;
  g.add(pole, cap, foot);
  return g;
}

/** White-on-blue lettering on a flat panel: street names and direction boards. */
export function textPanel(w: number, h: number, bg: string, fg: string, draw: (c: CanvasRenderingContext2D, pw: number, ph: number) => void): THREE.Group {
  const canvas = document.createElement('canvas');
  const k = 360;
  canvas.width = Math.round(w * k);
  canvas.height = Math.round(h * k);
  const c = canvas.getContext('2d')!;
  c.fillStyle = fg;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = bg;
  c.beginPath();
  c.roundRect(5, 5, canvas.width - 10, canvas.height - 10, 12);
  c.fill();
  c.fillStyle = fg;
  c.strokeStyle = fg;
  c.textBaseline = 'middle';
  draw(c, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const g = new THREE.Group();
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sheeting(map));
  front.position.z = 0.013;
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.022), backMat);
  g.add(front, back);
  return g;
}

const names = new Map<string, THREE.Group>();

/** Both sides, and every corner of the street, share one picture: in a town there are hundreds of these plates. */
export function streetNamePlate(name: string): THREE.Group {
  const w = Math.min(1.25, 0.42 + name.length * 0.066);
  let panel = names.get(name);
  if (!panel) {
    names.set(name, (panel = textPanel(w, 0.24, BLUE, '#ffffff', (c, pw, ph) => {
      c.font = `600 ${Math.round(ph * 0.52)}px "Arial Narrow", Arial, sans-serif`;
      c.textAlign = 'center';
      c.fillText(name, pw / 2, ph * 0.54, pw * 0.9);
    })));
  }
  const g = new THREE.Group();
  for (const yaw of [0, Math.PI]) {
    const p = panel.clone();
    p.rotation.y = yaw;
    p.position.z = yaw ? -0.04 : 0.04;
    g.add(p);
  }
  return g;
}

/** Direction board: rows of [distance, place], arrow to the left (−X as read) or right. */
export function directionBoard(rows: [string, string][], arrow: 'left' | 'right'): THREE.Group {
  const h = 0.12 + rows.length * 0.24;
  return textPanel(1.9, h, BLUE, '#ffffff', (c, w, ph) => {
    const ax = arrow === 'left' ? 70 : w - 70;
    const d = arrow === 'left' ? 1 : -1;
    c.lineWidth = 15;
    c.beginPath();
    c.moveTo(ax + 48 * d, ph / 2); c.lineTo(ax - 34 * d, ph / 2);
    c.moveTo(ax - 4 * d, ph / 2 - 32); c.lineTo(ax - 38 * d, ph / 2); c.lineTo(ax - 4 * d, ph / 2 + 32);
    c.stroke();
    c.font = 'bold 64px "Arial Narrow", Arial, sans-serif';
    rows.forEach(([km, place], i) => {
      const y = (ph / (rows.length * 2)) * (i * 2 + 1) + 3;
      const left = arrow === 'left' ? 190 : 40;
      c.textAlign = 'left';
      c.fillText(km, left, y);
      c.textAlign = 'right';
      c.fillText(place.toUpperCase(), arrow === 'left' ? w - 34 : w - 170, y, w - 330);
    });
  });
}
