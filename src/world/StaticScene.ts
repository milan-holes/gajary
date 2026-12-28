import * as THREE from 'three';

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
  pos: number[];
  nor: number[];
  uv: number[] | null;
  col: number[];
  idx: number[];
}

interface Item {
  obj: THREE.Object3D;
  x: number;
  z: number;
  r: number;
  level: Level;
  /** Trees: full and simple crown. */
  near?: THREE.BufferGeometry;
  far?: THREE.BufferGeometry;
}

/** Give the memory of an attribute back once the graphics card has it. */
export function dropAfterUpload(geo: THREE.BufferGeometry): void {
  geo.computeBoundingSphere();
  const free = function (this: THREE.BufferAttribute) {
    (this as unknown as { array: unknown }).array = null;
  };
  for (const a of Object.values(geo.attributes)) (a as THREE.BufferAttribute).onUpload(free);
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

  constructor() {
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
    // Nothing here moves as a whole: otherwise three.js reckons the place of every wall anew in every frame
    this.group.updateMatrixWorld(true);
    this.group.matrixAutoUpdate = false;
    await pause(1);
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
      c.set(key, (b = { material: mat, cast, receive, pos: [], nor: [], uv: uv ? [] : null, col: [], idx: [] }));
    }
    return b;
  }

  private bake(geo: THREE.BufferGeometry, material: THREE.Material, world: THREE.Matrix4, cast: boolean, receive: boolean, level: Level, extra: THREE.Color | null): void {
    const p = geo.attributes.position;
    if (!p) return;
    const n = geo.attributes.normal;
    const uv = (material as THREE.MeshLambertMaterial).map || (material as THREE.MeshLambertMaterial).emissiveMap ? geo.attributes.uv : undefined;
    const vc = material.vertexColors ? geo.attributes.color : undefined;
    const m = this.materialFor(material);
    const e = world.elements;
    const normal = new THREE.Matrix3().getNormalMatrix(world).elements;
    const mirrored = world.determinant() < 0;
    const count = p.count;
    const P = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      P[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
      P[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      P[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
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
    const remap = new Map<Bucket, Int32Array>();
    const fine = (v: number) => Math.max(0, Math.min(65535, Math.round(v * 65535)));
    const put = (b: Bucket, i: number): number => {
      let r = remap.get(b);
      if (!r) remap.set(b, (r = new Int32Array(count).fill(-1)));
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
      const N = [Math.round(nx * 127), Math.round(ny * 127), Math.round(nz * 127)];
      const U = uv ? [uv.getX(i), uv.getY(i)] : null;
      // Two triangles of one quad repeat two corners: look back a few vertices for the same one
      const have = b.pos.length / 3;
      for (let k = have - 1; k >= Math.max(0, have - 4) && !ix; k--) {
        if (b.pos[k * 3] === P[i * 3] && b.pos[k * 3 + 1] === P[i * 3 + 1] && b.pos[k * 3 + 2] === P[i * 3 + 2] &&
          b.nor[k * 4] === N[0] && b.nor[k * 4 + 1] === N[1] && b.nor[k * 4 + 2] === N[2] &&
          b.col[k * 4] === cr && b.col[k * 4 + 1] === cg && b.col[k * 4 + 2] === cb &&
          (!U || (b.uv![k * 2] === U[0] && b.uv![k * 2 + 1] === U[1]))) return (r[i] = k);
      }
      b.pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      b.nor.push(N[0], N[1], N[2], 0);
      b.col.push(cr, cg, cb, 65535);
      if (U) b.uv!.push(U[0], U[1]);
      return (r[i] = have);
    };
    for (let t = 0; t + 2 < total; t += 3) {
      const a = ix ? ix.getX(t) : t, q = ix ? ix.getX(t + 1) : t + 1, c = ix ? ix.getX(t + 2) : t + 2;
      const b = whole ?? this.bucket((P[a * 3] + P[q * 3] + P[c * 3]) / 3, (P[a * 3 + 2] + P[q * 3 + 2] + P[c * 3 + 2]) / 3, level, m, cast, receive, Boolean(uv));
      const [i, j, k] = [put(b, a), put(b, q), put(b, c)];
      if (mirrored) b.idx.push(i, k, j);
      else b.idx.push(i, j, k);
    }
  }

  private flush(): void {
    for (const [cell, buckets] of this.cells) {
      const level = +cell.split(',')[2] as Level;
      for (const b of buckets.values()) {
        if (!b.idx.length) continue;
        const g = new THREE.BufferGeometry();
        const verts = b.pos.length / 3;
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.pos), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b.nor), 4, true));
        g.setAttribute('color', new THREE.BufferAttribute(new Uint16Array(b.col), 4, true));
        if (b.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.uv), 2));
        g.setIndex(new THREE.BufferAttribute(verts > 65535 ? new Uint32Array(b.idx) : new Uint16Array(b.idx), 1));
        dropAfterUpload(g);
        const mesh = new THREE.Mesh(g, b.material);
        mesh.castShadow = b.cast;
        mesh.receiveShadow = b.receive;
        this.keep(mesh, level);
      }
    }
    this.cells.clear();
  }

  /** Show what is near enough to the eye. Cheap enough to call every frame; works only after a few metres. */
  update(x: number, z: number, view: number, detail: number): void {
    const l = this.last;
    if (Math.hypot(x - l.x, z - l.z) < 6 && l.view === view && l.detail === detail) return;
    this.last = { x, z, view, detail };
    const reach = [view, Math.min(view, detail * 2), detail];
    const lod = Math.min(150, detail);
    for (const it of this.items) {
      const d = Math.hypot(it.x - x, it.z - z) - it.r;
      it.obj.visible = d < reach[it.level];
      if (it.far) (it.obj as THREE.InstancedMesh).geometry = d < lod ? it.near! : it.far;
    }
  }

  stats(): { items: number; shown: number } {
    return { items: this.items.length, shown: this.items.filter((i) => i.obj.visible).length };
  }
}
