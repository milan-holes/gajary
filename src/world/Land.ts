import * as THREE from 'three';
import type { Town } from '../towns/Town';
import type { BuildingData, GajaryMapData, TerrainData } from '../types';
import { closestOnSegment, type MapIndex } from './Footprint';
import type { Lakes } from './Lakes';
import type { Slope } from './RegionStreamer';

type Pt = [number, number];
/** A bridge over the river: its middle line, beginning on land, and half its width. */
export interface Deck { pts: Pt[]; half: number }
/** A circle of ground that is made level, as builders do: rooms, pitches and platforms stand on it. */
export interface Level { x: number; z: number; r: number; soft?: number; y?: number }

/**
 * Hills of a place. Everything that is reckoned (walking, driving, walls, rooms) happens on a plain, as in Gajary; only the picture is lifted: each corner of each
 * thing is raised by the height of the land under it on its way to the screen. So nothing in the game has to know about hills, and a place without any pays nothing.
 *
 * Between its points the land consists of two triangles to a square, the same ones the mesh of the ground is made of, so that ground and things agree exactly.
 */
export class Land {
  public readonly heights: Float32Array;
  /** The same without the bridges over the river: what the photograph lies on. */
  private readonly ground: Float32Array;
  private readonly uniforms: { uLand: { value: THREE.DataTexture }; uLandAt: { value: THREE.Vector4 } };
  private readonly size: [number, number];

  constructor(private readonly data: TerrainData, levels: Level[] = [], decks: Deck[] = [], private readonly beds: number[] = []) {
    const { nx, nz, h } = data;
    this.size = [nx, nz];
    this.heights = Float32Array.from(h, (v) => v / 100);
    for (const l of levels) this.flatten(l);
    this.ground = this.heights.slice();
    for (const d of decks) this.span(d);
    const both = new Float32Array(nx * nz * 2);
    this.heights.forEach((v, i) => { both[i * 2] = v; both[i * 2 + 1] = this.ground[i]; });
    const tex = new THREE.DataTexture(both, nx, nz, THREE.RGFormat, THREE.FloatType);
    tex.needsUpdate = true;
    this.uniforms = { uLand: { value: tex }, uLandAt: { value: new THREE.Vector4(data.x0, data.z0, 1 / data.step, 0) } };
  }

  /** Level inside the circle, running out softly around it. The bed of a water with a level of its own (`beds`) stays where it is: a gallery on a tongue of land does not fill the water around it. */
  private flatten({ x, z, r, soft = 30, y }: Level): void {
    const { x0, z0, step } = this.data, [nx, nz] = this.size, flat = r + step * 1.5, all = flat + soft, to = y ?? this.at(x, z);
    for (let i = Math.max(0, Math.floor((x - all - x0) / step)); i <= Math.min(nx - 1, Math.ceil((x + all - x0) / step)); i++) {
      for (let j = Math.max(0, Math.floor((z - all - z0) / step)); j <= Math.min(nz - 1, Math.ceil((z + all - z0) / step)); j++) {
        const d = Math.hypot(x0 + i * step - x, z0 + j * step - z), k = d <= flat ? 1 : d >= all ? 0 : 1 - THREE.MathUtils.smoothstep(d, flat, all), n = j * nx + i;
        if (this.beds.some((bed) => Math.abs(this.data.h[n] / 100 - bed) < 0.02)) continue;
        this.heights[n] += (to - this.heights[n]) * k;
      }
    }
  }

  /** A bridge is as high as the bank it starts from, over its whole length. */
  private span({ pts, half }: Deck): void {
    const { x0, z0, step } = this.data, [nx, nz] = this.size, reach = half + step * 1.45;
    const high = Math.max(...pts.map(([x, z]) => this.at(x, z)));
    for (let k = 1; k < pts.length; k++) {
      const [a, b] = [pts[k - 1], pts[k]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8));
      for (let q = 0; q <= n; q++) {
        const x = a[0] + ((b[0] - a[0]) * q) / n, z = a[1] + ((b[1] - a[1]) * q) / n;
        for (let i = Math.max(0, Math.ceil((x - reach - x0) / step)); i <= Math.min(nx - 1, (x + reach - x0) / step); i++) {
          for (let j = Math.max(0, Math.ceil((z - reach - z0) / step)); j <= Math.min(nz - 1, (z + reach - z0) / step); j++) {
            if (Math.hypot(x0 + i * step - x, z0 + j * step - z) <= reach) this.heights[j * nx + i] = Math.max(high, this.heights[j * nx + i]);
          }
        }
      }
    }
  }

  /** Level of the river, where the place has one. */
  public get river(): number | null {
    return this.data.river ?? null;
  }

  /** Metres above the lowest point of the place. Has to do the same as `landAt` in the shader. */
  public at(x: number, z: number): number {
    const { x0, z0, step } = this.data, [nx, nz] = this.size, h = this.heights;
    const u = Math.max(0, Math.min(nx - 1.001, (x - x0) / step)), v = Math.max(0, Math.min(nz - 1.001, (z - z0) / step));
    const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, n = j * nx + i, b = h[n + 1], c = h[n + nx];
    return f + g < 1 ? h[n] + f * (b - h[n]) + g * (c - h[n]) : h[n + nx + 1] + (1 - f) * (c - h[n + nx + 1]) + (1 - g) * (b - h[n + nx + 1]);
  }

  /** The highest point, metres above the lowest. */
  public get top(): number {
    return this.heights.reduce((most, h) => Math.max(most, h), 0);
  }

  /** Where the mesh of the ground needs its corners between two values along x or z, both included. */
  private cuts(from: number, to: number, first: number): number[] {
    const { step } = this.data, out = [from];
    for (let v = first + Math.ceil((from - first) / step + 0.01) * step; v < to - 0.05; v += step) out.push(v);
    return [...out, to];
  }

  /** Ground over a rectangle, in the coordinates of the world at height 0, its picture stretched over it once. */
  public sheet(x0: number, x1: number, z0: number, z1: number): THREE.BufferGeometry {
    const xs = this.cuts(x0, x1, this.data.x0), zs = this.cuts(z0, z1, this.data.z0), n = xs.length, pos: number[] = [], uv: number[] = [], index: number[] = [];
    for (const z of zs) for (const x of xs) {
      pos.push(x, 0, z);
      uv.push((x - x0) / (x1 - x0), 1 - (z - z0) / (z1 - z0));
    }
    // Cut each square from its north-eastern to its south-western corner, as `at` does
    for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < n; i++) {
      const a = j * n + i;
      index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geo.setIndex(index);
    return geo;
  }

  /** See `cutUp`. */
  public cut(geo: THREE.BufferGeometry, world: THREE.Matrix4): THREE.BufferGeometry {
    return cutUp(geo, world, this.data);
  }

  /** How high a building stands: in the middle between its lowest and its highest corner. */
  public under(pts: Pt[]): number {
    let low = Infinity, high = -Infinity;
    for (const [x, z] of pts) {
      const y = this.at(x, z);
      low = Math.min(low, y);
      high = Math.max(high, y);
    }
    return (low + high) / 2;
  }

  /**
   * The matrices of the camera as the picture needs them. The eye is lifted by the land under it and still looks at the same things: what it has in front of it in
   * the middle of the picture, `ahead` metres away, is lifted by the land there. Changes only what is thrown away with the next `updateMatrixWorld`.
   */
  public raise(camera: THREE.Camera, ahead: number): void {
    camera.updateMatrixWorld();
    const m = camera.matrixWorld, e = m.elements, up = this.at(e[12], e[14]);
    way.set(-e[8], -e[9], -e[10]);
    const wide = Math.hypot(way.x, way.z);
    if (wide > 0.05) {
      const rise = this.at(e[12] + way.x * ahead, e[14] + way.z * ahead) - up;
      const from = Math.atan2(way.y, wide), to = Math.atan2(way.y * ahead + rise, wide * ahead);
      turn.makeRotationAxis(axis.set(-way.z / wide, 0, way.x / wide), to - from);
      const [x, y, z] = [e[12], e[13], e[14]];
      e[12] = e[13] = e[14] = 0;
      m.premultiply(turn);
      e[12] = x;
      e[13] = y;
      e[14] = z;
    }
    e[13] += up;
    camera.matrixWorldInverse.copy(m).invert();
  }

  /** Put the hills into every shader of three.js, and into what it asks before drawing. Has to run before the first picture, once. */
  public intoShaders(scene: THREE.Scene, ahead: () => number): void {
    const { ShaderChunk: c, ShaderLib: lib } = THREE;
    Object.assign(LAND, this.uniforms);
    const add = (from: string, piece: string, into: string): string => {
      if (!from.includes(piece)) throw new Error('three.js has changed: hills');
      return from.replace(piece, into);
    };
    (c as Record<string, string>).land = SHADER;
    c.logdepthbuf_pars_vertex += SHADER;
    const lift = (own: string) => `vec4 onLand = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	onLand = batchingMatrix * onLand;
#endif
#ifdef USE_INSTANCING
	onLand = instanceMatrix * onLand;
#endif
	onLand = modelMatrix * onLand;
	${own} += viewMatrix[ 1 ] * landAt( onLand.xz );
`;
    c.project_vertex = add(c.project_vertex, 'gl_Position = projectionMatrix * mvPosition;', `${lift('mvPosition')}gl_Position = projectionMatrix * mvPosition;`);
    c.worldpos_vertex = add(c.worldpos_vertex, 'worldPosition = modelMatrix * worldPosition;', 'worldPosition = modelMatrix * worldPosition;\n	worldPosition.y += landAt( worldPosition.xz );');
    lib.sprite.vertexShader = add(lib.sprite.vertexShader, 'vec4 mvPosition = modelViewMatrix[ 3 ];', 'vec4 mvPosition = modelViewMatrix[ 3 ];\n	mvPosition += viewMatrix[ 1 ] * landAt( modelMatrix[ 3 ].xz );');
    // What stands on a hill is looked for up there
    const sees = Reflect.get<THREE.Frustum, 'intersectsSphere'>(THREE.Frustum.prototype, 'intersectsSphere'), moved = new THREE.Sphere(), at = this.at.bind(this);
    THREE.Frustum.prototype.intersectsSphere = function (this: THREE.Frustum, s: THREE.Sphere) {
      moved.copy(s);
      moved.center.y += at(s.center.x, s.center.z);
      // A wide thing bends with the land
      moved.radius += Math.min(40, s.radius * 0.3);
      return sees.call(this, moved);
    };
    // Lamps and the eye shine and look from where the picture has them
    scene.onBeforeRender = (_r, _s, camera) => {
      this.raise(camera, ahead());
      for (const o of scene.children) {
        const sun = o as THREE.DirectionalLight;
        if (sun.isDirectionalLight) {
          const y = this.at(sun.target.position.x, sun.target.position.z);
          sun.updateMatrixWorld();
          sun.target.updateMatrixWorld();
          sun.matrixWorld.elements[13] += y;
          sun.target.matrixWorld.elements[13] += y;
        } else if ((o as THREE.PointLight).isPointLight || (o as THREE.SpotLight).isSpotLight) {
          o.updateMatrixWorld();
          o.matrixWorld.elements[13] += this.at(o.position.x, o.position.z);
          const t = (o as THREE.SpotLight).target as THREE.Object3D | undefined;
          if (!t) continue;
          t.updateMatrixWorld();
          t.matrixWorld.elements[13] += this.at(t.position.x, t.position.z);
        }
      }
    };
  }
}

/** Also for shaders of our own: `#include <land>` brings `landAt`, which is 0 where there are no hills. With `BARE_GROUND` bridges do not count. */
const SHADER = `
#ifndef LAND
#define LAND
uniform highp sampler2D uLand;
uniform vec4 uLandAt;
#ifdef BARE_GROUND
#define LAND_OF g
#else
#define LAND_OF r
#endif
float landAt( vec2 p ) {
	ivec2 n = textureSize( uLand, 0 );
	vec2 q = clamp( ( p - uLandAt.xy ) * uLandAt.z, vec2( 0.0 ), vec2( n ) - 1.001 );
	ivec2 i = ivec2( floor( q ) );
	vec2 f = q - vec2( i );
	float b = texelFetch( uLand, i + ivec2( 1, 0 ), 0 ).LAND_OF, c = texelFetch( uLand, i + ivec2( 0, 1 ), 0 ).LAND_OF;
	if ( f.x + f.y < 1.0 ) {
		float a = texelFetch( uLand, i, 0 ).LAND_OF;
		return a + f.x * ( b - a ) + f.y * ( c - a );
	}
	float d = texelFetch( uLand, i + ivec2( 1, 1 ), 0 ).LAND_OF;
	return d + ( 1.0 - f.x ) * ( c - d ) + ( 1.0 - f.y ) * ( b - d );
}
#endif
`;

/** Shared by every material: the picture of the land, if the place has hills. */
export const LAND: Record<string, THREE.IUniform> = {};
(THREE.ShaderChunk as Record<string, string>).land = 'float landAt( vec2 p ) { return 0.0; }';

const way = new THREE.Vector3(), axis = new THREE.Vector3(), turn = new THREE.Matrix4();

type Corner = number[];

/** What lies on one side of a line and what on the other. */
function halves(poly: Corner[], far: number[]): [Corner[], Corner[]] {
  const low: Corner[] = [], high: Corner[] = [];
  poly.forEach((p, i) => {
    const j = (i + 1) % poly.length, q = poly[j], a = far[i], b = far[j];
    if (a <= 0) low.push(p);
    if (a >= 0) high.push(p);
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) {
      const t = a / (a - b), m = p.map((v, k) => v + (q[k] - v) * t);
      low.push(m);
      high.push(m);
    }
  });
  return [low, high];
}

/**
 * Cut what lies on the ground along the edges of the land, so that it follows them exactly: a street of one piece would run through the hill instead of over it.
 * Answers the mesh itself where there is nothing to cut.
 */
export function cutUp(geo: THREE.BufferGeometry, world: THREE.Matrix4, { x0, z0, step }: Pick<TerrainData, 'x0' | 'z0' | 'step'>): THREE.BufferGeometry {
  const p = geo.attributes.position, e = world.elements, ix = geo.index, total = ix ? ix.count : p.count, n = p.count;
  // Thousands of small things pass here while a place is built: where each corner lies is reckoned once, without making anything new
  if (corners.length < n * 3) corners = new Float64Array(n * 4);
  const c = corners;
  let low = false;
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    c[i * 3] = (e[0] * x + e[4] * y + e[8] * z + e[12] - x0) / step;
    c[i * 3 + 1] = (e[2] * x + e[6] * y + e[10] * z + e[14] - z0) / step;
    c[i * 3 + 2] = e[1] * x + e[5] * y + e[9] * z + e[13];
    low ||= c[i * 3 + 2] <= 0.5;
  }
  if (!low) return geo;
  const apart = (a: number, b: number, d: number) => Math.floor(Math.max(a, b, d) - 0.01) > Math.floor(Math.min(a, b, d) + 0.01);
  const split = (t: number): boolean => {
    const i = (ix ? ix.getX(t) : t) * 3, j = (ix ? ix.getX(t + 1) : t + 1) * 3, k = (ix ? ix.getX(t + 2) : t + 2) * 3;
    if (c[i + 2] > 0.5 || c[j + 2] > 0.5 || c[k + 2] > 0.5) return false;
    return apart(c[i], c[j], c[k]) || apart(c[i + 1], c[j + 1], c[k + 1]) || apart(c[i] + c[i + 1], c[j] + c[j + 1], c[k] + c[k + 1]);
  };
  let first = 0;
  while (first + 2 < total && !split(first)) first += 3;
  if (first + 2 >= total) return geo;
  const all = Object.values(geo.attributes), names = Object.keys(geo.attributes), out: number[][] = names.map(() => []);
  // Place on the land first, then everything the corner has
  const read = (i: number): Corner => { const v = [c[i * 3], c[i * 3 + 1]]; for (const a of all) for (let d = 0; d < a.itemSize; d++) v.push(a.getComponent(i, d)); return v; };
  const write = (v: Corner) => { let from = 2; all.forEach((a, k) => { for (let d = 0; d < a.itemSize; d++) out[k].push(v[from++]); }); };
  for (let t = 0; t + 2 < total; t += 3) {
    const three = [0, 1, 2].map((k) => (ix ? ix.getX(t + k) : t + k));
    if (t < first || !split(t)) {
      for (const i of three) all.forEach((a, k) => { for (let d = 0; d < a.itemSize; d++) out[k].push(a.getComponent(i, d)); });
      continue;
    }
    let pieces = [three.map(read)];
    for (const key of KEYS) {
      const next: Corner[][] = [];
      for (let poly of pieces) {
        const far = poly.map((v) => key(v[0], v[1])), last = Math.max(...far);
        for (let line = Math.floor(Math.min(...far) + 0.001) + 1; line < last - 0.001; line++) {
          const [near, rest] = halves(poly, poly.map((v) => key(v[0], v[1]) - line));
          if (near.length > 2) next.push(near);
          poly = rest;
          if (poly.length < 3) break;
        }
        if (poly.length > 2) next.push(poly);
      }
      pieces = next;
    }
    for (const poly of pieces) for (let k = 2; k < poly.length; k++) [poly[0], poly[k - 1], poly[k]].forEach(write);
  }
  const made = new THREE.BufferGeometry();
  names.forEach((name, k) => made.setAttribute(name, new THREE.Float32BufferAttribute(out[k], all[k].itemSize)));
  return made;
}

/** The three families of lines along which the land bends. */
const KEYS: ((u: number, v: number) => number)[] = [(u) => u, (_, v) => v, (u, v) => u + v];
let corners = new Float64Array(3000);

/** What has to be level: rooms one can walk into, ponds, pitches and rinks. */
export function levelsOf(map: GajaryMapData, town: Town, rooms: ReadonlySet<number>, lakes: Lakes): Level[] {
  const round = (pts: Pt[]): Level => {
    const x = pts.reduce((n, p) => n + p[0], 0) / pts.length, z = pts.reduce((n, p) => n + p[1], 0) / pts.length;
    return { x, z, r: Math.max(...pts.map((p) => Math.hypot(p[0] - x, p[1] - z))) };
  };
  return [
    ...lakes.waters.filter((w) => lakes.still(w)).map((w) => round(w.pts)).filter((l) => l.r < 160),
    ...map.buildings.filter((b) => rooms.has(b.id)).map((b) => round(b.pts)),
    ...(town.pitch ? [{ x: town.pitch.x, z: town.pitch.z, r: town.pitch.halfLength + 6 }] : []),
    ...(town.levels ?? []),
  ];
}

/** Houses on this land: each has its floor where the ground is on the side of its street. */
export function slopeOf(land: Land, index: MapIndex): Slope {
  const floors = new WeakMap<BuildingData, number>(), near = new Map<number, BuildingData | null>();
  const floor = (b: BuildingData): number => {
    let y = floors.get(b);
    if (y === undefined) {
      const road = b.area < 1500 ? index.nearestRoad(b.cx, b.cz, 60, (r) => r.name !== '') : null;
      const wall = road && b.pts.map((p, i) => closestOnSegment(road.x, road.z, p, b.pts[(i + 1) % b.pts.length])).sort((p, q) => p.d - q.d)[0];
      floors.set(b, (y = wall ? land.at(wall.x, wall.z) : land.under(b.pts)));
    }
    return y;
  };
  return {
    land,
    floor,
    seat: (x, z) => {
      // Whoever builds a lamp or a balcony asks for the same spot many times
      const key = Math.round(x * 2) * 262144 + Math.round(z * 2);
      let b = near.get(key);
      if (b === undefined) {
        if (near.size > 20000) near.clear();
        near.set(key, (b = index.buildingAt(x, z, 1)));
      }
      return b ? floor(b) - land.at(x, z) : 0;
    },
  };
}
