import * as THREE from 'three';

/** Sparks of a burst, and how many dots each of them draws behind itself. */
const STARS = 170, TAIL = 4, SPARKS = STARS * TAIL, POOL = 26;
export type Shell = 'peony' | 'willow' | 'ring' | 'palm' | 'crackle';
const SHELLS: Shell[] = ['peony', 'willow', 'ring', 'peony', 'palm', 'crackle'];
const COLOURS = [0xff4a3a, 0x4ad8ff, 0xffd24a, 0x6aff6a, 0xd06aff, 0xff8ad0, 0xfff4d8, 0x5a7cff];

interface Rocket { x: number; z: number; from: number; high: number; lean: [number, number]; rise: number; t: number; size: number; burst: boolean; life: number; mesh: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> }

/** Rockets, bursts and their light. Sparks fly in the shader: one draw call for each rocket that is up. */
export class Fireworks {
  public readonly group = new THREE.Group();
  /** Light they throw on the village, 0 … 1. */
  public flash = 0;
  private readonly up: Rocket[] = [];
  private readonly idle: Rocket['mesh'][] = [];
  private readonly shapes = new Map<Shell, THREE.BufferGeometry>();
  private n = 0;

  constructor(private readonly heard: (what: 'whizz' | 'bang', x: number, z: number, size: number) => void) {}

  public get flying(): number {
    return this.up.length;
  }

  private shape(kind: Shell): THREE.BufferGeometry {
    let g = this.shapes.get(kind);
    if (g) return g;
    const way = new Float32Array(SPARKS * 3), own = new Float32Array(SPARKS * 2);
    for (let i = 0; i < STARS; i++) {
      // Evenly over a ball
      const y = 1 - (2 * (i + 0.5)) / STARS, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      let v = [Math.cos(a) * r, y, Math.sin(a) * r], k = 0.86 + Math.random() * 0.2;
      if (kind === 'ring') v = i % 3 ? [Math.cos(i * 0.063) * 0.95, Math.sin(i * 0.063) * 0.4, Math.sin(i * 0.063) * 0.9] : v.map((q) => q * 0.35);
      else if (kind === 'palm') {
        const arm = i % 9;
        v = [Math.cos(arm * 0.698) * 0.8, 0.62, Math.sin(arm * 0.698) * 0.8];
        k = 0.35 + ((i / 9) | 0) / (STARS / 9) * 0.75;
      } else if (kind === 'crackle') k = 0.3 + Math.random() * 0.8;
      const r1 = Math.random();
      for (let n = 0; n < TAIL; n++) {
        way.set(v.map((q) => q * k), (i * TAIL + n) * 3);
        own.set([r1, n / TAIL], (i * TAIL + n) * 2);
      }
    }
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(way, 3));
    g.setAttribute('own', new THREE.BufferAttribute(own, 2));
    this.shapes.set(kind, g);
    return g;
  }

  private make(): Rocket['mesh'] {
    const mesh = new THREE.Points(this.shape('peony'), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { at: { value: new THREE.Vector3() }, t: { value: 0 }, life: { value: 1 }, reach: { value: 1 }, fall: { value: 1 }, glitter: { value: 0 }, one: { value: new THREE.Color() }, two: { value: new THREE.Color() }, size: { value: 1 }, burst: { value: 0 }, down: { value: new THREE.Vector3() } },
      vertexShader: `
        attribute vec2 own;
        #include <land>
        uniform vec3 at, one, two, down;
        uniform float t, life, reach, fall, glitter, size, burst;
        varying vec4 vCol;
        void main() {
          vec3 p;
          float bright;
          if (burst > 0.5) {
            // Air stops the sparks, then they sink
            float k = t / life, s = max(0.0, t - own.y * (0.1 + 0.16 * k));
            p = at + position * reach * (1.0 - exp(-s * 2.6)) - vec3(0.0, fall * s * s * (0.5 + 0.5 * k), 0.0);
            bright = smoothstep(1.0, 0.45 + own.x * 0.3, k) * (1.0 + 2.0 * exp(-t * 7.0));
            bright *= (1.0 - own.y) * (1.0 - 0.4 * own.y);
            bright *= mix(1.0, step(0.45, fract(sin(floor(t * 22.0) * 3.1 + own.x * 91.0) * 437.5)), glitter * smoothstep(0.2, 0.5, k));
          } else {
            // A thin golden tail
            p = at - down * own.x * 0.11 + position * 0.25 * own.x;
            bright = own.y < 0.1 && own.x < 0.6 ? 0.5 * (1.0 - own.x * 1.6) : 0.0;
          }
          vCol = vec4(burst > 0.5 ? mix(one, two, smoothstep(0.1, 0.7, t / life)) : vec3(1.0, 0.7, 0.35), bright);
          vec4 far = viewMatrix * vec4(p.x, p.y + landAt(at.xz), p.z, 1.0);
          gl_Position = projectionMatrix * far;
          gl_PointSize = bright < 0.01 ? 0.0 : clamp(size * (burst > 0.5 ? 0.42 - 0.18 * own.y : 0.16) / max(1.0, -far.z), 1.6, burst > 0.5 ? 20.0 : 7.0);
        }`,
      fragmentShader: `
        varying vec4 vCol;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5 || vCol.a < 0.01) discard;
          float core = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(mix(vCol.rgb, vec3(1.0), core * core * 0.6) * vCol.a * (0.35 + core), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    this.group.add(mesh);
    return mesh;
  }

  /** One rocket from here; `size` 1 is the usual one from the garden, 2 fills the sky. False when the sky is full. */
  public launch(x: number, y: number, z: number, size = 1): boolean {
    const mesh = this.idle.pop() ?? (this.up.length < POOL ? this.make() : null);
    if (!mesh) return false;
    const kind = SHELLS[this.n++ % SHELLS.length], u = mesh.material.uniforms as Record<string, THREE.IUniform>, c = COLOURS[Math.floor(Math.random() * COLOURS.length)];
    mesh.geometry = this.shape(kind);
    mesh.visible = true;
    const life = kind === 'willow' ? 3.6 : 2.3 + size * 0.3;
    u.life.value = life;
    u.reach.value = (kind === 'willow' ? 15 : 12) * size * (0.85 + Math.random() * 0.3);
    u.fall.value = kind === 'willow' ? 2.2 : kind === 'palm' ? 2 : 1.1;
    u.glitter.value = kind === 'crackle' || kind === 'willow' ? 1 : 0;
    (u.one.value as THREE.Color).setHex(kind === 'willow' ? 0xffc860 : c);
    (u.two.value as THREE.Color).setHex(kind === 'willow' ? 0xff8a2a : COLOURS[(COLOURS.indexOf(c) + 1 + (this.n % 4)) % COLOURS.length]);
    this.up.push({ x, z, from: y, high: 24 + size * 20 + Math.random() * 12, lean: [(Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9], rise: 1.1 + size * 0.35, t: 0, size, burst: false, life, mesh });
    this.heard('whizz', x, z, size);
    return true;
  }

  /** `pixels`: height of the picture in real pixels. */
  public update(dt: number, pixels: number): void {
    this.flash = Math.max(0, this.flash - dt * 2.4);
    for (let i = this.up.length - 1; i >= 0; i--) {
      const r = this.up[i], u = r.mesh.material.uniforms as Record<string, THREE.IUniform>;
      r.t += dt;
      u.size.value = pixels * (0.8 + r.size * 0.35);
      if (!r.burst) {
        const k = Math.min(1, r.t / r.rise), h = k * (2 - k);
        (u.at.value as THREE.Vector3).set(r.x + r.lean[0] * k, r.from + r.high * h, r.z + r.lean[1] * k);
        (u.down.value as THREE.Vector3).set(r.lean[0], r.high * (2 - 2 * k) + 8, r.lean[1]);
        u.t.value = 0;
        u.burst.value = 0;
        if (k < 1) continue;
        r.burst = true;
        r.t = 0;
        this.flash = Math.min(1, this.flash + 0.28 * r.size);
        this.heard('bang', r.x, r.z, r.size);
      }
      u.burst.value = 1;
      u.t.value = r.t;
      if (r.t < r.life) continue;
      r.mesh.visible = false;
      this.idle.push(r.mesh);
      this.up.splice(i, 1);
    }
  }

  public clear(): void {
    for (const r of this.up.splice(0)) {
      r.mesh.visible = false;
      this.idle.push(r.mesh);
    }
    this.flash = 0;
  }
}
