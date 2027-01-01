import * as THREE from 'three';
import type { Slope } from './RegionStreamer';

/** Side of a drawing cell in metres, by level, and for trees. */
const CELL = [240, 160, 100];
const TREE_CELL = 160;

/**
 * How far away a thing still matters: 0 = part of the skyline (walls, roofs, roads, trees),
 * 1 = fences, poles and signs, 2 = small things on the ground.
 * Builders mark a whole group with `userData.level`; `userData.live` keeps it out of the merging.
 */
export type Level = 0 | 1 | 2;

interface Bucket {
  material: THREE.Material;
  cast: boolean;
  receive: boolean;
  /** Corners and indices so far; the arrays have room for more. Plain lists took over three gigabytes while the village was built. */
  verts: number;
  marks: number;
  pos: Float32Array;
  nor: Int8Array;
  uv: Float32Array | null;
  col: Uint16Array;
  idx: Uint32Array;
}

type Movable = ArrayBuffer & { transfer?: (bytes: number) => ArrayBuffer };

/** The same numbers in a buffer of `bytes`; the old one is gone at once. Left to the browser, discarded arrays piled up to two gigabytes. */
function moved(from: ArrayBufferLike, bytes: number): ArrayBuffer {
  const old = from as Movable;
  if (old.transfer) return old.transfer(bytes);
  // Browsers before 2024
  const to = new ArrayBuffer(bytes);
  new Uint8Array(to).set(new Uint8Array(old, 0, Math.min(bytes, old.byteLength)));
  return to;
}

type Numbers = Float32Array | Int8Array | Uint16Array | Uint32Array;

function sized<T extends Numbers>(a: T, length: number): T {
  return new (a.constructor as new (b: ArrayBuffer) => T)(moved(a.buffer, length * a.BYTES_PER_ELEMENT));
}

/** The same array with room for `need` numbers. */
const roomy = <T extends Numbers>(a: T, need: number): T => (need <= a.length ? a : sized(a, Math.max(need, a.length * 2)));

interface Item {
  obj: THREE.Object3D;
  x: number;
  z: number;
  r: number;
  level: Level;
  /** Trees: full and simple crown. */
  near?: THREE.BufferGeometry;
  far?: THREE.BufferGeometry;
  /** Trees close by: single tufts of leaves. */
  close?: THREE.BufferGeometry;
}

/** Give the memory of an attribute back once the graphics card has it. */
export function dropAfterUpload(geo: THREE.BufferGeometry): void {
  geo.computeBoundingSphere();
  const free = function (this: THREE.BufferAttribute) {
    if (this.array?.buffer) moved(this.array.buffer, 0);
    (this as unknown as { array: unknown }).array = null;
  };
  for (const a of Object.values(geo.attributes)) (a as THREE.BufferAttribute).onUpload(free);
  if (geo.index) geo.index.onUpload(free);
}

/**
 * The village is built from thousands of small meshes, which is convenient to write but slow to draw.
 * This bakes them into a few meshes per cell and shows only the cells that are near enough.
 */
export class StaticScene {
  public readonly group = new THREE.Group();
  private readonly items: Item[] = [];
  private readonly cells = new Map<string, Map<string, Bucket>>();
  private readonly shared = new Map<string, THREE.Material>();
  private last = { x: Infinity, z: Infinity, view: 0, detail: 0 };

  /** `slope`: the ground is not level, see Land.ts. */
  constructor(private readonly slope: Slope | null = null) {
    this.group.name = 'StaticScene';
  }

  /** Take over everything below `source`, pausing now and then so that the page can breathe. */
  async bakeAll(source: THREE.Object3D, pause: (share: number) => Promise<void>): Promise<void> {
    source.updateMatrixWorld(true);
    const parts = source.children.flatMap((c) => (c.userData.live || !(c instanceof THREE.Group) || c.children.length < 40 ? [{ o: c, level: undefined }] : [...c.children].map((k) => ({ o: k, level: c.userData.level as Level | undefined }))));
    let last = performance.now();
    for (const [i, { o, level }] of parts.entries()) {
      this.collect(o, level ?? -1);
      if (performance.now() - last < 70) continue;
      await pause(i / parts.length);
      last = performance.now();
    }
    this.flush();
    this.clearAway(source);
    // Rooms keep a link to their signs, and each sign one to everything it was built with: 50 MB in Malacky
    source.clear();
    // Nothing here moves as a whole: otherwise three.js reckons the place of every wall anew in every frame
    this.group.updateMatrixWorld(true);
    this.group.matrixAutoUpdate = false;
    await pause(1);
  }

  /** What the village was built from has been copied; only what goes on by itself still needs its shapes. */
  private clearAway(source: THREE.Object3D): void {
    const needed = new Set<unknown>();
    const each = (o: THREE.Object3D, what: (b: unknown) => void) => o.traverse((c) => {
      const g = (c as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (g) for (const a of [...Object.values(g.attributes), g.index]) if (a) what((a as THREE.BufferAttribute).array?.buffer);
    });
    each(this.group, (b) => needed.add(b));
    for (const i of this.items) for (const g of [i.near, i.far, i.close]) if (g) each(new THREE.Mesh(g), (b) => needed.add(b));
    each(source, (b) => {
      if (b instanceof ArrayBuffer && !needed.has(b) && b.byteLength > 4096) moved(b, 0);
    });
  }

  private collect(o: THREE.Object3D, inherited: Level | -1): void {
    if (o.userData.live) {
      if (o.parent) {
        // Anything animated keeps its own meshes
        o.matrixWorld.decompose(o.position, o.quaternion, o.scale);
      }
      this.group.add(o);
      return;
    }
    const level = (o.userData.level ?? inherited) as Level | -1;
    for (const c of [...o.children]) this.collect(c, level);
    if (o instanceof THREE.InstancedMesh) this.addInstances(o as THREE.InstancedMesh, level === -1 ? 0 : level);
    else if (o instanceof THREE.Mesh) this.addMesh(o as THREE.Mesh, level === -1 ? 0 : level);
    else if (o instanceof THREE.Line) {
      (o.geometry as THREE.BufferGeometry).applyMatrix4(o.matrixWorld);
      o.position.set(0, 0, 0);
      this.keep(o, 1);
    }
  }

  private keep(o: THREE.Object3D & { geometry: THREE.BufferGeometry }, level: Level, at?: { x: number; z: number; r: number }): Item {
    o.geometry.computeBoundingSphere();
    const s = at ?? { x: o.geometry.boundingSphere!.center.x, z: o.geometry.boundingSphere!.center.z, r: o.geometry.boundingSphere!.radius };
    o.matrixAutoUpdate = false;
    o.updateMatrix();
    const item: Item = { obj: o, x: s.x, z: s.z, r: s.r, level };
    this.items.push(item);
    this.group.add(o);
    return item;
  }

  /** Trees stay instanced (cell by cell); everything else that is instanced is small and gets baked. */
  private addInstances(m: THREE.InstancedMesh, level: Level): void {
    if (!m.userData.trees) {
      const tmp = new THREE.Matrix4();
      const tint = new THREE.Color();
      for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, tmp);
        tmp.premultiply(m.matrixWorld);
        if (m.instanceColor) m.getColorAt(i, tint);
        this.bake(m.geometry, m.material as THREE.Material, tmp, m.castShadow, m.receiveShadow, level, m.instanceColor ? tint : null);
      }
      return;
    }
    const cells = new Map<string, number[]>();
    const e = m.instanceMatrix.array;
    for (let i = 0; i < m.count; i++) {
      const k = `${Math.floor(e[i * 16 + 12] / TREE_CELL)},${Math.floor(e[i * 16 + 14] / TREE_CELL)}`;
      const list = cells.get(k);
      if (list) list.push(i);
      else cells.set(k, [i]);
    }
    const mat = new THREE.Matrix4();
    const col = new THREE.Color();
    for (const [k, list] of cells) {
      const inst = new THREE.InstancedMesh(m.geometry, m.material, list.length);
      list.forEach((n, i) => {
        m.getMatrixAt(n, mat);
        inst.setMatrixAt(i, mat);
        if (m.instanceColor) {
          m.getColorAt(n, col);
          inst.setColorAt(i, col);
        }
      });
      inst.castShadow = m.castShadow;
      inst.computeBoundingSphere();
      const [cx, cz] = k.split(',').map((v) => (+v + 0.5) * TREE_CELL);
      const item = this.keep(inst, level, { x: cx, z: cz, r: TREE_CELL * 0.75 });
      if (m.userData.far) {
        item.near = m.geometry;
        item.far = m.userData.far as THREE.BufferGeometry;
        item.close = m.userData.close as THREE.BufferGeometry | undefined;
      }
    }
    m.dispose();
  }

  private addMesh(m: THREE.Mesh, level: Level): void {
    if (Array.isArray(m.material)) {
      const flat = m.material[0];
      this.bake(m.geometry, flat, m.matrixWorld, m.castShadow, m.receiveShadow, level, null);
      return;
    }
    this.bake(m.geometry, m.material, m.matrixWorld, m.castShadow, m.receiveShadow, level, null);
  }

  /** Materials that differ only in colour become one, with the colour moved into the vertices. */
  private materialFor(m: THREE.Material): { key: string; make: () => THREE.Material; tint: THREE.Color | null } {
    const own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') || Boolean(m.userData.keep);
    const L = m instanceof THREE.MeshLambertMaterial, S = m instanceof THREE.MeshStandardMaterial;
    if (own || !(L || S) || (m as THREE.MeshLambertMaterial).wireframe) return { key: m.uuid, make: () => m, tint: null };
    const a = m as THREE.MeshStandardMaterial;
    // Matt or barely metallic things do not need the costly physical shader
    const shiny = S && a.metalness > 0.4;
    const glow = a.emissive.getHex() !== 0 ? `${a.emissive.getHex()}/${a.emissiveMap?.uuid ?? ''}/${a.emissiveIntensity}` : '';
    const key = [shiny ? `S${a.metalness}/${a.roughness}` : 'L', a.map?.uuid ?? '', a.side, a.transparent, a.opacity, a.alphaTest, a.depthWrite, glow, (a.userData.bare as number | undefined) ?? ''].join('|');
    return {
      key,
      tint: a.color,
      make: () => {
        const o = {
          map: a.map, side: a.side, transparent: a.transparent, opacity: a.opacity, alphaTest: a.alphaTest, depthWrite: a.depthWrite,
          emissive: a.emissive, emissiveMap: a.emissiveMap, emissiveIntensity: a.emissiveIntensity, vertexColors: true,
        };
        const made = shiny ? new THREE.MeshStandardMaterial({ ...o, metalness: a.metalness, roughness: a.roughness }) : new THREE.MeshLambertMaterial(o);
        made.userData.bare = a.userData.bare as unknown;
        return made;
      },
    };
  }

  private bucket(x: number, z: number, level: Level, m: { key: string; make: () => THREE.Material }, cast: boolean, receive: boolean, uv: boolean): Bucket {
    const cell = `${Math.floor(x / CELL[level])},${Math.floor(z / CELL[level])},${level}`;
    let c = this.cells.get(cell);
    if (!c) this.cells.set(cell, (c = new Map<string, Bucket>()));
    const key = `${m.key}|${cast}|${receive}|${uv}`;
    let b = c.get(key);
    if (!b) {
      let mat = this.shared.get(m.key);
      if (!mat) this.shared.set(m.key, (mat = m.make()));
      c.set(key, (b = { material: mat, cast, receive, verts: 0, marks: 0, pos: new Float32Array(96), nor: new Int8Array(128), uv: uv ? new Float32Array(64) : null, col: new Uint16Array(128), idx: new Uint32Array(96) }));
    }
    return b;
  }

  /** Scratch paper, used again for every mesh: where its corners lie, and which number each has in the bucket. */
  private places = new Float32Array(3000);
  private sheet = new Int32Array(1000).fill(-1);

  private bake(raw: THREE.BufferGeometry, material: THREE.Material, world: THREE.Matrix4, cast: boolean, receive: boolean, level: Level, extra: THREE.Color | null): void {
    if (!raw.attributes.position) return;
    const { slope } = this, geo = slope ? slope.land.cut(raw, world) : raw, p = geo.attributes.position;
    const n = geo.attributes.normal;
    const uv = (material as THREE.MeshLambertMaterial).map || (material as THREE.MeshLambertMaterial).emissiveMap ? geo.attributes.uv : undefined;
    const vc = material.vertexColors ? geo.attributes.color : undefined;
    const m = this.materialFor(material);
    const e = world.elements;
    const normal = new THREE.Matrix3().getNormalMatrix(world).elements;
    const mirrored = world.determinant() < 0;
    const count = p.count;
    const P = (this.places = roomy(this.places, count * 3));
    for (let i = 0; i < count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      P[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
      P[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      P[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (slope && P[i * 3 + 1] > 0.3) P[i * 3 + 1] += slope.seat(P[i * 3], P[i * 3 + 2]);
    }
    const tint = m.tint ? m.tint.clone() : new THREE.Color(1, 1, 1);
    if (extra) tint.multiply(extra);
    const ix = geo.index;
    const total = ix ? ix.count : count;
    let whole: Bucket | null = null;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    // A small thing goes into one cell in one piece; whatever covers half the village is cut up by triangle
    const scale = world.getMaxScaleOnAxis();
    if (geo.boundingSphere!.radius * scale < 60) {
      const c = geo.boundingSphere!.center.clone().applyMatrix4(world);
      whole = this.bucket(c.x, c.z, level, m, cast, receive, Boolean(uv));
    }
    if (this.sheet.length < count) this.sheet = new Int32Array(count * 2).fill(-1);
    const r = this.sheet;
    const fine = (v: number) => Math.max(0, Math.min(65535, Math.round(v * 65535)));
    const put = (b: Bucket, i: number): number => {
      if (r[i] >= 0) return r[i];
      let nx = 0, ny = 1, nz = 0;
      if (n) {
        const x = n.getX(i), y = n.getY(i), z = n.getZ(i);
        nx = normal[0] * x + normal[3] * y + normal[6] * z;
        ny = normal[1] * x + normal[4] * y + normal[7] * z;
        nz = normal[2] * x + normal[5] * y + normal[8] * z;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l;
      }
      const cr = fine(tint.r * (vc ? vc.getX(i) : 1)), cg = fine(tint.g * (vc ? vc.getY(i) : 1)), cb = fine(tint.b * (vc ? vc.getZ(i) : 1));
      const n0 = Math.round(nx * 127), n1 = Math.round(ny * 127), n2 = Math.round(nz * 127);
      const u = uv ? Math.fround(uv.getX(i)) : 0, v = uv ? Math.fround(uv.getY(i)) : 0;
      // Two triangles of one quad repeat two corners: look back a few vertices for the same one
      const have = b.verts;
      for (let k = have - 1; k >= Math.max(0, have - 4) && !ix; k--) {
        if (b.pos[k * 3] === P[i * 3] && b.pos[k * 3 + 1] === P[i * 3 + 1] && b.pos[k * 3 + 2] === P[i * 3 + 2] &&
          b.nor[k * 4] === n0 && b.nor[k * 4 + 1] === n1 && b.nor[k * 4 + 2] === n2 &&
          b.col[k * 4] === cr && b.col[k * 4 + 1] === cg && b.col[k * 4 + 2] === cb &&
          (!b.uv || (b.uv[k * 2] === u && b.uv[k * 2 + 1] === v))) return (r[i] = k);
      }
      b.verts++;
      b.pos = roomy(b.pos, b.verts * 3);
      b.nor = roomy(b.nor, b.verts * 4);
      b.col = roomy(b.col, b.verts * 4);
      for (let k = 0; k < 3; k++) b.pos[have * 3 + k] = P[i * 3 + k];
      b.nor[have * 4] = n0; b.nor[have * 4 + 1] = n1; b.nor[have * 4 + 2] = n2;
      b.col[have * 4] = cr; b.col[have * 4 + 1] = cg; b.col[have * 4 + 2] = cb; b.col[have * 4 + 3] = 65535;
      if (b.uv) {
        b.uv = roomy(b.uv, b.verts * 2);
        b.uv[have * 2] = u; b.uv[have * 2 + 1] = v;
      }
      return (r[i] = have);
    };
    const corner = (t: number) => (ix ? ix.getX(t) : t);
    const cut = new Map<Bucket, number[]>();
    if (!whole) for (let t = 0; t + 2 < total; t += 3) {
      const a = corner(t), q = corner(t + 1), c = corner(t + 2);
      const b = this.bucket((P[a * 3] + P[q * 3] + P[c * 3]) / 3, (P[a * 3 + 2] + P[q * 3 + 2] + P[c * 3 + 2]) / 3, level, m, cast, receive, Boolean(uv));
      const list = cut.get(b);
      if (list) list.push(t);
      else cut.set(b, [t]);
    }
    const triangle = (b: Bucket, t: number) => {
      const i = put(b, corner(t)), j = put(b, corner(t + 1)), k = put(b, corner(t + 2));
      b.idx = roomy(b.idx, b.marks + 3);
      b.idx[b.marks++] = i;
      b.idx[b.marks++] = mirrored ? k : j;
      b.idx[b.marks++] = mirrored ? j : k;
    };
    if (whole) for (let t = 0; t + 2 < total; t += 3) triangle(whole, t);
    for (const [b, list] of cut) {
      for (const t of list) triangle(b, t);
      for (const t of list) r[corner(t)] = r[corner(t + 1)] = r[corner(t + 2)] = -1;
    }
    r.fill(-1, 0, count);
  }

  private flush(): void {
    for (const [cell, buckets] of this.cells) {
      const level = +cell.split(',')[2] as Level;
      for (const b of buckets.values()) {
        if (!b.marks) continue;
        const g = new THREE.BufferGeometry(), { verts } = b;
        g.setAttribute('position', new THREE.BufferAttribute(sized(b.pos, verts * 3), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(sized(b.nor, verts * 4), 4, true));
        g.setAttribute('color', new THREE.BufferAttribute(sized(b.col, verts * 4), 4, true));
        if (b.uv) g.setAttribute('uv', new THREE.BufferAttribute(sized(b.uv, verts * 2), 2));
        g.setIndex(new THREE.BufferAttribute(verts > 65535 ? sized(b.idx, b.marks) : Uint16Array.from(b.idx.subarray(0, b.marks)), 1));
        if (verts <= 65535) moved(b.idx.buffer, 0);
        dropAfterUpload(g);
        const mesh = new THREE.Mesh(g, b.material);
        mesh.castShadow = b.cast;
        mesh.receiveShadow = b.receive;
        this.keep(mesh, level);
      }
      buckets.clear();
    }
    this.cells.clear();
    this.sheet = new Int32Array(1000).fill(-1);
    this.places = new Float32Array(3000);
  }

  /**
   * Send every painted picture of the scenery to the graphics card and give the canvas back: each was held twice, over 100 MB in all.
   * `live` things may paint theirs again and keep them.
   */
  async hangUp(renderer: THREE.WebGLRenderer, pause: () => Promise<void>): Promise<void> {
    const pictures = new Set<THREE.Texture>(), kept = new Set<unknown>();
    const of = (m: THREE.Material) => Object.values(m).filter((v): v is THREE.Texture => v instanceof THREE.Texture);
    for (const m of this.shared.values()) for (const t of of(m)) pictures.add(t);
    this.group.traverse((o) => {
      const own = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      for (const m of own ? [own].flat() : []) for (const t of of(m)) if (!pictures.has(t)) kept.add(t.source);
    });
    let last = performance.now();
    for (const t of pictures) {
      const canvas = t.image as unknown;
      if (!(canvas instanceof HTMLCanvasElement) || kept.has(t.source)) continue;
      renderer.initTexture(t);
      if (performance.now() - last < 70) continue;
      await pause();
      last = performance.now();
    }
    for (const t of pictures) {
      const canvas = t.image as unknown;
      if (canvas instanceof HTMLCanvasElement && !kept.has(t.source)) canvas.width = canvas.height = 1;
    }
  }

  /** Show what is near enough to the eye. Cheap enough to call every frame; works only after a few metres. */
  update(x: number, z: number, view: number, detail: number): void {
    const l = this.last;
    if (Math.hypot(x - l.x, z - l.z) < 6 && l.view === view && l.detail === detail) return;
    this.last = { x, z, view, detail };
    const reach = [view, Math.min(view, detail * 2), detail];
    const lod = Math.min(150, detail), tufts = Math.min(30, detail / 6);
    for (const it of this.items) {
      const d = Math.hypot(it.x - x, it.z - z) - it.r;
      it.obj.visible = d < reach[it.level];
      if (it.far) (it.obj as THREE.InstancedMesh).geometry = it.close && d < tufts ? it.close : d < lod ? it.near! : it.far;
    }
  }

  stats(): { items: number; shown: number } {
    return { items: this.items.length, shown: this.items.filter((i) => i.obj.visible).length };
  }
}
