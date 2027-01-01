import * as THREE from 'three';
import type { AreaData } from '../types';

/**
 * Water of ponds and canals: dark when looked into from above, mirroring the sky towards the far shore, with a slow ripple.
 * `river`: height of a surface that is level while the land beside it is not.
 * The colour of the sky is taken from the fog, so it follows the time of day.
 */
export function waterMaterial(river: number | null = null): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    fog: true,
    side: THREE.DoubleSide,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 }, deep: { value: new THREE.Color(0x1c2a2c) } }]),
    vertexShader: `
      varying vec3 vWorld;
      #include <land>
      #include <fog_pars_vertex>
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        world.y += ${river === null ? 'landAt(world.xz)' : river.toFixed(3)};
        vWorld = world.xyz;
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float time;
      uniform vec3 deep;
      varying vec3 vWorld;
      #include <fog_pars_fragment>
      vec2 slope(vec2 p, float t) {
        return vec2(cos(p.x * 1.7 + p.y * 0.6 + t) + 0.6 * cos(p.x * 3.9 - p.y * 2.3 - t * 1.4),
                    cos(p.y * 1.5 - p.x * 0.8 + t * 0.8) + 0.6 * cos(p.y * 4.3 + p.x * 1.9 + t * 1.7));
      }
      void main() {
        vec3 eye = cameraPosition - vWorld;
        float far = length(eye);
        vec3 look = eye / far;
        float calm = 0.055 / (1.0 + far * 0.03);
        vec3 n = normalize(vec3(slope(vWorld.xz, time) * calm, 1.0)).xzy;
        float mirror = 0.06 + 0.94 * pow(1.0 - clamp(dot(look, n), 0.0, 1.0), 4.0);
        float light = dot(fogColor, vec3(0.3, 0.5, 0.2));
        vec3 colour = mix(deep * (0.25 + light), fogColor * 0.86, clamp(mirror, 0.0, 0.82));
        gl_FragColor = vec4(colour, 1.0);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

type Sheet = Pick<AreaData, 'pts' | 'holes'>;

/** The corners of the triangles of a water, three by three, without its islands. */
export function triangles({ pts, holes = [] }: Sheet): [number, number][] {
  const all = [pts, ...holes].flat(), flat = (ring: [number, number][]) => ring.map(([x, z]) => new THREE.Vector2(x, -z));
  return THREE.ShapeUtils.triangulateShape(flat(pts), holes.map(flat)).flatMap((f) => f.map((i) => all[i]));
}

/** Flat sheet of water from outlines. */
export function waterSheet(waters: Sheet[], y: number): THREE.BufferGeometry {
  const pos: number[] = [];
  for (const w of waters) for (const [x, z] of triangles(w)) pos.push(x, y, z);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

/** Rings that spread on the water: around swimmers, floats and jumping fish. */
export class Ripples {
  public readonly group = new THREE.Group();
  private readonly rings: { mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; age: number; size: number; life: number }[] = [];
  private next = 0;

  constructor(level: number, count = 14) {
    const geo = new THREE.RingGeometry(0.93, 1, 40).rotateX(-Math.PI / 2);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xdfe9ee, transparent: true, depthWrite: false }));
      mesh.visible = false;
      mesh.position.y = level + 0.02;
      this.group.add(mesh);
      this.rings.push({ mesh, age: 0, size: 1, life: 1 });
    }
  }

  public add(x: number, z: number, size: number, life = 1.4): void {
    const r = this.rings[this.next++ % this.rings.length];
    Object.assign(r, { age: 0, size, life });
    r.mesh.position.x = x;
    r.mesh.position.z = z;
    r.mesh.visible = true;
  }

  /** `light` 0 … 1: rings do not glow at night. */
  public update(dt: number, light: number): void {
    for (const r of this.rings) {
      if (!r.mesh.visible) continue;
      r.age += dt;
      const t = r.age / r.life;
      r.mesh.visible = t < 1;
      r.mesh.scale.setScalar(0.12 + r.size * Math.sqrt(t));
      r.mesh.material.opacity = 0.36 * (1 - t) * (0.25 + 0.75 * light);
    }
  }
}
