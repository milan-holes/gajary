import * as THREE from 'three';
import { MeshBucket } from './Footprint';
import type { Level } from './StaticScene';

/** Tiles of the plant picture. */
export type Plant = 'red' | 'yellow' | 'pink' | 'white' | 'lavender' | 'grass' | 'shrub' | 'rose';
const PLANTS: Plant[] = ['red', 'yellow', 'pink', 'white', 'lavender', 'grass', 'shrub', 'rose'];

/** Painted flowers and shrubs, cut out by alpha. Drawn once, shared by the whole village. */
function plantTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S * 4;
  c.height = S * 2;
  const g = c.getContext('2d')!;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  PLANTS.forEach((p, n) => {
    const x0 = (n % 4) * S, y0 = Math.floor(n / 4) * S;
    g.save();
    g.beginPath();
    g.rect(x0 + 2, y0 + 2, S - 4, S - 4);
    g.clip();
    const blade = (x: number, h: number, lean: number, w: number, col: string) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x0 + x - w, y0 + S);
      g.quadraticCurveTo(x0 + x + lean * 0.3, y0 + S - h * 0.6, x0 + x + lean, y0 + S - h);
      g.quadraticCurveTo(x0 + x + lean * 0.3 + w, y0 + S - h * 0.6, x0 + x + w, y0 + S);
      g.fill();
    };
    const green = (l: number) => `hsl(${84 + rnd() * 26}, ${34 + rnd() * 18}%, ${l + rnd() * 14}%)`;
    const blob = (x: number, y: number, r: number, col: string) => {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x0 + x, y0 + y, r, 0, 7);
      g.fill();
    };
    if (p === 'grass') for (let i = 0; i < 90; i++) blade(S * (0.3 + rnd() * 0.4), 90 + rnd() * 150, (rnd() - 0.5) * 170, 3.5, `hsl(${62 + rnd() * 34}, 38%, ${34 + rnd() * 26}%)`);
    else if (p === 'shrub' || p === 'rose') {
      for (let i = 0; i < 420; i++) {
        const a = rnd() * 7, r = Math.sqrt(rnd());
        blob(S / 2 + Math.cos(a) * r * 104, S * 0.56 + Math.sin(a) * r * 98, 7 + rnd() * 8, green(17 + (1 - r) * 4));
      }
      g.fillStyle = '#4a3a2a';
      g.fillRect(x0 + S / 2 - 5, y0 + S - 26, 10, 26);
      if (p === 'rose') for (let i = 0; i < 34; i++) blob(34 + rnd() * 188, 44 + rnd() * 150, 7 + rnd() * 6, `hsl(${344 + rnd() * 14}, 70%, ${46 + rnd() * 16}%)`);
    } else {
      for (let i = 0; i < 80; i++) blade(20 + rnd() * 216, 50 + rnd() * 110, (rnd() - 0.5) * 60, 4.5, green(22));
      const hue = { red: [0, 78, 46], yellow: [46, 90, 55], pink: [326, 62, 62], white: [60, 20, 92], lavender: [262, 42, 58] }[p];
      for (let i = 0; i < 46; i++) {
        const x = 18 + rnd() * 220, y = 40 + rnd() * 128;
        const col = (l: number) => `hsl(${hue[0] + rnd() * 10 - 5}, ${hue[1]}%, ${Math.min(96, hue[2] + l)}%)`;
        if (p === 'lavender') for (let k = 0; k < 7; k++) blob(x + (rnd() - 0.5) * 5, y - 30 + k * 8, 4.4, col(rnd() * 14 - 6));
        else {
          for (let k = 0; k < 6; k++) blob(x + Math.cos(k * 1.05) * 7, y + Math.sin(k * 1.05) * 7, 6, col(rnd() * 12 - 6));
          blob(x, y, 4, p === 'yellow' ? '#7a4a16' : '#f1cf4a');
        }
      }
    }
    g.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let plantMat: THREE.MeshLambertMaterial | null = null;
let glassMat: THREE.MeshLambertMaterial | null = null;
const plantMaterial = () => (plantMat ??= new THREE.MeshLambertMaterial({ map: plantTexture(), alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true }));
const glassMaterial = () => (glassMat ??= new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.34, depthWrite: false }));

const cache = new Map<number | string, THREE.Color>();
const colour = (c: number | string): THREE.Color => {
  let k = cache.get(c);
  if (!k) cache.set(c, (k = new THREE.Color(c)));
  return k;
};

/**
 * Collects many small coloured parts into three meshes: solids, glass and plants.
 * With `indoor` the light is painted into the colours, so rooms are lit the same by day and by night.
 */
export class Kit {
  private readonly solid = new MeshBucket();
  private readonly glass = new MeshBucket();
  private readonly plants = new MeshBucket();

  constructor(private readonly indoor = false) {}

  tri(a: number[], b: number[], c: number[], col: THREE.Color): void {
    this.solid.tri(a, b, c, [0, 0, 1, 0, 1, 1], this.indoor ? this.lit(a, b, c, col) : col);
  }

  quad(a: number[], b: number[], c: number[], d: number[], col: THREE.Color | number | string): void {
    const k = col instanceof THREE.Color ? col : colour(col);
    this.solid.quad(a, b, c, d, 1, 0, 1, this.indoor ? this.lit(a, b, c, k) : k);
  }

  /** Ceiling lamps above, a little brighter from one side so corners stay readable. */
  private lit(a: number[], b: number[], c: number[], col: THREE.Color): THREE.Color {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    const k = Math.abs(n[1] / l) > 0.7 ? 0.92 : 0.66 + 0.14 * Math.abs(n[0] / l) + (0.05 * n[2]) / l;
    return col.clone().multiplyScalar(k);
  }

  pane(a: number[], b: number[], c: number[], d: number[], col: number | string = 0xdfeaf0): void {
    this.glass.quad(a, b, c, d, 1, 0, 1, colour(col));
  }

  sprite(p: Plant, a: number[], b: number[], c: number[], d: number[], tint: THREE.Color): void {
    const n = PLANTS.indexOf(p);
    const u = (n % 4) / 4, v = 1 - (Math.floor(n / 4) + 1) / 2;
    this.plants.quad(a, b, c, d, 0.25, v, v + 0.5, tint, u);
  }

  /** Local frame at a point: +X to the right, +Z towards the viewer it faces. */
  at(x: number, z: number, yaw: number, y = 0): Place {
    return new Place(this, x, y, z, Math.cos(yaw), Math.sin(yaw));
  }

  build(level: Level, shadows = false): THREE.Group {
    const g = new THREE.Group();
    g.userData.level = level;
    const solid = this.solid.build(this.indoor
      ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
      : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const glass = this.glass.build(glassMaterial());
    const plants = this.plants.build(plantMaterial());
    for (const m of [solid, glass, plants]) {
      if (!m) continue;
      m.castShadow = shadows && m === solid && !this.indoor;
      m.receiveShadow = !this.indoor && m === solid;
      g.add(m);
    }
    // Plants are lit from above, whichever way the card faces
    if (plants) {
      const n = plants.geometry.attributes.normal;
      for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    }
    return g;
  }
}

export class Place {
  constructor(private readonly kit: Kit, private readonly ox: number, private readonly oy: number, private readonly oz: number, private readonly c: number, private readonly s: number) {}

  p(x: number, y: number, z: number): number[] {
    return [this.ox + x * this.c + z * this.s, this.oy + y, this.oz - x * this.s + z * this.c];
  }

  /** Box by width, height, depth; (x, z) is its middle and y its underside. `rx` tips it, `ry` turns it. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, col: number | string, rx = 0, ry = 0): this {
    const [cx, sx, cy, sy] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry)];
    const v = (i: number, j: number, k: number) => {
      const lx = (i * w) / 2, ly = (j * h) / 2, lz = (k * d) / 2;
      const ty = ly * cx - lz * sx, tz = ly * sx + lz * cx;
      return this.p(x + lx * cy + tz * sy, y + h / 2 + ty, z - lx * sy + tz * cy);
    };
    const c = colour(col);
    this.kit.quad(v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1), c);
    this.kit.quad(v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1), c);
    this.kit.quad(v(1, -1, 1), v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), c);
    this.kit.quad(v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), c);
    this.kit.quad(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1), c);
    if (y > 0.25 || this.oy > 0) this.kit.quad(v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1), c);
    return this;
  }

  /** Upright cylinder or cone standing on y. */
  cyl(r0: number, r1: number, h: number, x: number, y: number, z: number, col: number | string, seg = 8): this {
    const c = colour(col);
    const ring = (r: number, yy: number, i: number) => this.p(x + Math.cos((i / seg) * Math.PI * 2) * r, yy, z + Math.sin((i / seg) * Math.PI * 2) * r);
    for (let i = 0; i < seg; i++) {
      const [a, b] = [ring(r0, y, i + 1), ring(r0, y, i)];
      if (r1 > 0.001) {
        this.kit.quad(a, b, ring(r1, y + h, i), ring(r1, y + h, i + 1), c);
        this.kit.tri(ring(r1, y + h, i + 1), ring(r1, y + h, i), this.p(x, y + h, z), c);
      } else this.kit.tri(a, b, this.p(x, y + h, z), c);
    }
    return this;
  }

  /** Round bar between two local points. */
  bar(a: number[], b: number[], r: number, col: number | string, seg = 5): this {
    const c = colour(col);
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize();
    const v = d.clone().cross(u);
    const at = (q: number[], i: number) => {
      const t = (i / seg) * Math.PI * 2, k = Math.cos(t) * r, l = Math.sin(t) * r;
      return this.p(q[0] + u.x * k + v.x * l, q[1] + u.y * k + v.y * l, q[2] + u.z * k + v.z * l);
    };
    for (let i = 0; i < seg; i++) this.kit.quad(at(a, i), at(a, i + 1), at(b, i + 1), at(b, i), c);
    return this;
  }

  /** Flat polygon at a height, given as local corners. */
  flat(pts: [number, number][], y: number, col: number | string): this {
    const c = colour(col);
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts.map(([x, z]) => new THREE.Vector2(x, -z)), [])) {
      this.kit.tri(this.p(pts[i][0], y, pts[i][1]), this.p(pts[j][0], y, pts[j][1]), this.p(pts[k][0], y, pts[k][1]), c);
    }
    return this;
  }

  pane(w: number, h: number, x: number, y: number, z: number, side = false, col: number | string = 0xdfeaf0): this {
    const o = w / 2;
    if (side) this.kit.pane(this.p(x, y, z - o), this.p(x, y, z + o), this.p(x, y + h, z + o), this.p(x, y + h, z - o), col);
    else this.kit.pane(this.p(x - o, y, z), this.p(x + o, y, z), this.p(x + o, y + h, z), this.p(x - o, y + h, z), col);
    return this;
  }

  /** Two crossed cards; one card when `flat`. */
  plant(kind: Plant, x: number, y: number, z: number, w: number, h: number, turn = 0.6, shade = 1, flat = false): this {
    const tint = new THREE.Color(shade, shade, shade);
    for (const a of flat ? [turn] : [turn, turn + Math.PI / 2]) {
      const dx = (Math.cos(a) * w) / 2, dz = (Math.sin(a) * w) / 2;
      this.kit.sprite(kind, this.p(x - dx, y, z - dz), this.p(x + dx, y, z + dz), this.p(x + dx, y + h, z + dz), this.p(x - dx, y + h, z - dz), tint);
    }
    return this;
  }

  /** Low-poly ball for clipped bushes and lamps. */
  ball(r: number, x: number, y: number, z: number, col: number | string, tall = 1, seg = 7): this {
    const c = colour(col);
    const rows = 4;
    const at = (i: number, j: number) => {
      const t = (j / rows) * Math.PI, a = (i / seg) * Math.PI * 2;
      return this.p(x + Math.sin(t) * Math.cos(a) * r, y - Math.cos(t) * r * tall, z + Math.sin(t) * Math.sin(a) * r);
    };
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) this.kit.quad(at(i + 1, j), at(i, j), at(i, j + 1), at(i + 1, j + 1), c);
    return this;
  }
}
