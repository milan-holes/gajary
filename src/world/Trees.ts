import * as THREE from 'three';
import { LAND } from './Land';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Feast } from '../gameplay/Calendar';
import type { GajaryMapData } from '../types';

type Tree = NonNullable<GajaryMapData['trees']>[number];

const CELL = 160;
/** Radius of the crown as it is modelled; each tree scales it to its own. */
const CROWN = 2.5;

function random(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

/** Brightness only, as plain numbers: the green comes from the colour of each tree. */
const grey = (v: number) => `rgb(${Math.round(v * 255)},${Math.round(v * 255)},${Math.round(v * 255)})`;

function picture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  // With the shader below: the smaller pictures for afar get no dark rims
  t.premultiplyAlpha = true;
  t.anisotropy = 4;
  return t;
}

function leaf(ctx: CanvasRenderingContext2D, x: number, y: number, long: number, turn: number, light: number): void {
  ctx.fillStyle = grey(light);
  ctx.beginPath();
  ctx.ellipse(x, y, long, long * 0.5, turn, 0, Math.PI * 2);
  ctx.fill();
}

/** A bough that forks a few times. */
function bough(ctx: CanvasRenderingContext2D, rand: () => number, x: number, y: number, way: number, long: number, thick: number): void {
  const tx = x + Math.cos(way) * long, ty = y + Math.sin(way) * long;
  ctx.strokeStyle = grey(0.55 + rand() * 0.3);
  ctx.lineWidth = thick;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  if (long < 13) return;
  for (let i = 0; i < 3; i++) bough(ctx, rand, x + (tx - x) * (0.55 + i * 0.22), y + (ty - y) * (0.55 + i * 0.22), way + (i - 1) * (0.5 + rand() * 0.35), long * (0.6 + rand() * 0.16), Math.max(2, thick * 0.66));
}

/**
 * One picture for all crowns, in four squares: above two tufts for the cards, below left the closed foliage behind them, below right the same
 * for trees far away. In winter twigs take the place of the tufts, and the square of the closed foliage is empty, so that one sees through.
 */
function crownPicture(bare: boolean): THREE.CanvasTexture {
  const rand = random(bare ? 71 : 17), H = 256;
  return picture(H * 4, H * 4, (ctx) => {
    ctx.scale(2, 2);
    ctx.lineCap = 'round';
    for (const ox of [0, H]) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox + 2, 2, H - 4, H - 4);
      ctx.clip();
      if (bare) for (let i = 0; i < 7; i++) bough(ctx, rand, ox + H / 2, H / 2, (i / 7) * Math.PI * 2 + rand() * 0.5, 48, 6);
      else {
        for (let i = 0; i < 620; i++) {
          // Thick in the middle, single leaves at the edge
          const a = rand() * Math.PI * 2, d = Math.pow(rand(), 0.62) * 108 * (0.8 + 0.2 * Math.sin(a * 5 + ox));
          leaf(ctx, ox + H / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d, 5.5 + rand() * 3.5, a + (rand() - 0.5) * 2, 0.5 + (i / 620) * 0.35 + rand() * 0.15);
        }
      }
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, H, H, H);
      ctx.clip();
      if (!bare) {
        ctx.fillStyle = grey(0.42);
        ctx.fillRect(ox, H, H, H);
        for (let i = 0; i < 2600; i++) leaf(ctx, ox + rand() * H, H + rand() * H, 5 + rand() * 4, rand() * 6.3, 0.42 + (i / 2600) * 0.35 + rand() * 0.23);
      } else if (ox) for (let i = 0; i < 34; i++) bough(ctx, rand, ox + rand() * H, H + rand() * H, rand() * 6.3, 44, 5);
      ctx.restore();
    }
  });
}

/** Leaves of a thing with a picture full of holes, lit like the round crown they belong to and not like single boards. `cards`: tufts seen from their edge would be long streaks, so they are left out. */
function leafy(map: THREE.Texture, color = 0xffffff, cards = false): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ map, color, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, LAND);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      .replace('#include <map_fragment>', '#include <map_fragment>\n\tdiffuseColor.rgb /= max( sampledDiffuseColor.a, 0.05 );'
        + (cards ? '\n\tif ( vMapUv.y > 0.5 && abs( dot( normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ), normalize( vViewPosition ) ) ) < 0.27 ) discard;' : ''));
  };
  m.customProgramCacheKey = () => `leafy${cards}`;
  return m;
}

const lumps = (x: number, y: number, z: number) => 1 + 0.17 * Math.sin(x * 1.9 + y * 1.3) * Math.cos(z * 1.7 - y * 0.8);

/** Brighter above and outside, darker below and within. */
function shade(geo: THREE.BufferGeometry, inside: number): THREE.BufferGeometry {
  const p = geo.attributes.position, colour = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) colour.fill(inside * (0.88 + 0.24 * THREE.MathUtils.clamp(p.getY(i) / CROWN, -1, 1)), i * 3, i * 3 + 3);
  geo.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  return geo;
}

/** A closed lumpy ball with the foliage from the square that begins at `u`. */
function ball(r: number, detail: number, u: number, light: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(r, detail), p = geo.attributes.position, uv = geo.attributes.uv, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = lumps(v.x, v.y, v.z), n = v.clone().normalize();
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
    geo.attributes.normal.setXYZ(i, n.x, n.y, n.z);
    // There and back again round the ball, so that no seam shows
    const round = Math.abs(((uv.getX(i) * 2) % 2) - 1);
    uv.setXY(i, u + 0.01 + 0.48 * round, 0.01 + 0.48 * uv.getY(i));
  }
  return shade(geo, light);
}

/** The crown from close by: the ball a little smaller, and tufts of leaves standing out of it on all sides. */
function tufts(): THREE.BufferGeometry {
  const rand = random(5), parts = [ball(CROWN * 0.8, 1, 0, 0.72)], COUNT = 46;
  const out = new THREE.Vector3(), look = new THREE.Vector3(), turn = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < COUNT; i++) {
    const y = 0.97 - (i / (COUNT - 1)) * 1.8, a = i * 2.39996, w = Math.sqrt(Math.max(0, 1 - y * y)), size = 1.9 + rand() * 0.8;
    out.set(Math.cos(a) * w, y, Math.sin(a) * w);
    look.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(0.9).addScaledVector(out, 0.75).normalize();
    const card = new THREE.PlaneGeometry(size, size), uv = card.attributes.uv, side = i % 2 ? 0.5 : 0;
    for (let k = 0; k < 4; k++) uv.setXY(k, side + uv.getX(k) * 0.5, 0.5 + uv.getY(k) * 0.5);
    turn.setFromUnitVectors(Z, look);
    const at = out.clone().multiplyScalar(CROWN * (0.78 + rand() * 0.16) * lumps(out.x * CROWN, out.y * CROWN, out.z * CROWN));
    card.rotateZ(rand() * 6.3).applyQuaternion(turn).translate(at.x, at.y, at.z);
    const flat = card.toNonIndexed(), p = flat.attributes.position, n = flat.attributes.normal, v = new THREE.Vector3();
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k).normalize();
      n.setXYZ(k, v.x, v.y, v.z);
    }
    parts.push(shade(flat, 0.92 + rand() * 0.16));
  }
  return mergeGeometries(parts, false);
}

/** A stem that widens at the root and goes on as boughs into the crown; its middle lies at 0, it is 3.2 m high. */
function stem(): THREE.BufferGeometry {
  const lathe = new THREE.LatheGeometry([[0.4, -1.75], [0.27, -1.35], [0.21, -0.4], [0.19, 0.7], [0.13, 1.7], [0.05, 3.6]].map(([r, y]) => new THREE.Vector2(r, y)), 7);
  const parts: THREE.BufferGeometry[] = [lathe];
  for (let i = 0; i < 6; i++) {
    const long = 2 + (i % 3) * 0.35, lean = 0.95 - i * 0.07;
    parts.push(new THREE.CylinderGeometry(0.025, 0.1, long, 4, 1, true).translate(0, long / 2, 0).rotateZ(lean).rotateY(i * 2.4).translate(0, 0.75 + i * 0.27, 0));
  }
  return mergeGeometries(parts, false);
}

const bark = () => picture(64, 128, (ctx) => {
  const rand = random(9);
  ctx.fillStyle = grey(0.62);
  ctx.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = grey(0.35 + rand() * 0.65);
    ctx.fillRect(rand() * 64, rand() * 128, 1 + rand() * 2, 5 + rand() * 20);
  }
});

/** Hanging twigs of a spruce: closed above, needles below. */
const needles = () => picture(256, 128, (ctx) => {
  const rand = random(23);
  for (let i = 0; i < 900; i++) {
    const y = rand() * 96;
    ctx.strokeStyle = grey(0.4 + (i / 900) * 0.4 + rand() * 0.2);
    ctx.lineWidth = 2 + rand() * 2;
    ctx.beginPath();
    const x = rand() * 256;
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x + (rand() - 0.5) * 14, y + 14 + rand() * 18);
    ctx.stroke();
  }
});

/** All trees of the village: where, how wide and which kind comes from the map; what one looks like is drawn, not measured. */
export class Trees {
  private readonly summer = crownPicture(false);
  private readonly winter = crownPicture(true);
  /** Of crowns and vines: it changes with the season. */
  public readonly leaves = leafy(this.summer, 0xffffff, true);
  private readonly extraTextures: THREE.CanvasTexture[] = [];

  /** Upload painted tree textures to the graphics card and release their backing canvases (~8 MB). */
  hangUp(renderer: THREE.WebGLRenderer): void {
    for (const tex of [this.summer, this.winter, ...this.extraTextures]) {
      const canvas = tex.image as unknown;
      if (canvas instanceof HTMLCanvasElement && canvas.width > 1) {
        renderer.initTexture(tex);
        canvas.width = canvas.height = 1;
      }
    }
  }

  /** Leaves turn in autumn and are gone in winter; the colour multiplies the green of each crown. */
  setSeason(season: Feast['season']): void {
    const [r, g, b] = ({ spring: [1, 1.08, 0.95], summer: [1, 1, 1], autumn: [2.3, 1.02, 0.45], winter: [1.5, 0.76, 1.1] } as const)[season];
    this.leaves.color.setRGB(r, g, b);
    this.leaves.map = season === 'winter' ? this.winter : this.summer;
  }

  plant(trees: Tree[], ground: (x: number, z: number) => number): THREE.Group {
    const group = new THREE.Group(), rand = random(484666);
    this.evergreens(group, trees.filter((t) => t[3] === 1), trees.filter((t) => t[3] === 2));
    // Grouped by cell so that only trees near the view are drawn
    const cells = new Map<string, Tree[]>();
    for (const t of trees) {
      if (t[3]) continue;
      const k = `${Math.floor(t[0] / CELL)},${Math.floor(t[1] / CELL)}`;
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k)!.push(t);
    }
    const barkTex = bark();
    this.extraTextures.push(barkTex);
    const trunk = stem(), wood = new THREE.MeshLambertMaterial({ map: barkTex, color: 0x8a7663 });
    const close = tufts(), near = ball(CROWN, 1, 0, 0.9), far = ball(CROWN * 1.04, 0, 0.5, 0.9);
    this.leaves.userData.bare = -0.8;
    const tint = new THREE.Color(), it = new THREE.Object3D();
    for (const spots of cells.values()) {
      const trunks = new THREE.InstancedMesh(trunk, wood, spots.length), crowns = new THREE.InstancedMesh(near, this.leaves, spots.length);
      spots.forEach(([x, z, r, , h], i) => {
        // With a height from a photo a tree also gets its real proportions, and is bare to a quarter of its height
        const s = (r / CROWN) * (0.85 + rand() * 0.3), wide = h ? r / CROWN : s, tall = h ? (h * 0.75) / 5 : s * (1.05 + rand() * 0.3), up = h ? (h * 0.4) / 3.2 : s, foot = ground(x, z);
        it.rotation.set(0, rand() * Math.PI * 2, 0);
        it.position.set(x, foot + 1.6 * up, z);
        it.scale.set(wide, up, wide);
        it.updateMatrix();
        trunks.setMatrixAt(i, it.matrix);
        it.position.y = foot + (h ? h * 0.625 : 4.4 * s);
        it.scale.set(wide, tall, wide);
        it.updateMatrix();
        crowns.setMatrixAt(i, it.matrix);
        crowns.setColorAt(i, tint.setHSL(0.235 + rand() * 0.08, 0.36 + rand() * 0.16, 0.27 + rand() * 0.11));
      });
      crowns.castShadow = true;
      trunks.userData.trees = crowns.userData.trees = true;
      trunks.userData.level = 1;
      Object.assign(crowns.userData, { far, close });
      group.add(trunks, crowns);
    }
    return group;
  }

  /** Conifers as tiers of hanging twigs, thujas as narrow columns: [x, z, radius, kind, height]. */
  private evergreens(group: THREE.Group, conifers: Tree[], thujas: Tree[]): void {
    const fringe = needles();
    this.extraTextures.push(fringe);
    fringe.wrapS = THREE.RepeatWrapping;
    // Radius 1, height 1
    const white = (g: THREE.BufferGeometry, light: number) => g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(light), 3));
    const tiers = Array.from({ length: 10 }, (_, i) => {
      const y = 0.1 + i * 0.088, r = 1.02 * (1 - i / 10.6), cone = new THREE.CylinderGeometry(r * 0.12, r, 0.17, 12, 1, true), uv = cone.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * 2 + i * 0.37);
      return white(cone.rotateY(i * 0.7).translate(0, y + 0.085, 0), 0.72 + i * 0.035);
    });
    const column = new THREE.LatheGeometry([[0, 0], [0.75, 0.02], [1, 0.18], [0.95, 0.5], [0.7, 0.8], [0.3, 0.96], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 9);
    const uv = column.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, 0.02 + 0.46 * Math.abs(uv.getX(k) * 2 - 1), 0.02 + 0.46 * uv.getY(k));
    const it = new THREE.Object3D();
    for (const [trees, geo, mat] of [[conifers, mergeGeometries(tiers, false), leafy(fringe, 0x55805a)], [thujas, white(column, 1), leafy(this.summer, 0x5f8f52)]] as const) {
      if (!trees.length) continue;
      const crowns = new THREE.InstancedMesh(geo, mat, trees.length);
      trees.forEach(([x, z, r, , h = 6], i) => {
        it.position.set(x, 0, z);
        it.rotation.y = x * 7 + z;
        it.scale.set(r, h, r);
        it.updateMatrix();
        crowns.setMatrixAt(i, it.matrix);
      });
      crowns.castShadow = true;
      crowns.userData.trees = true;
      group.add(crowns);
    }
    if (!conifers.length) return;
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 1.6, 6).translate(0, 0.8, 0), new THREE.MeshLambertMaterial({ color: 0x5c4a3b }), conifers.length);
    conifers.forEach(([x, z], i) => trunks.setMatrixAt(i, it.matrix.makeTranslation(x, 0, z)));
    trunks.userData.trees = true;
    trunks.userData.level = 1;
    group.add(trunks);
  }
}
