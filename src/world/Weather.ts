import * as THREE from 'three';
import { LAND } from './Land';
import { coverAt, gripOf, skyAt, type Sky, type WeatherChoice } from '../gameplay/WeatherRules';
import { settings } from '../settings';

/** Shared by every lit material of the game: how white and how wet whatever faces the sky is. */
const LYING = { uSnow: { value: 0 }, uWet: { value: 0 } };

/** For materials that change their own shader as well. */
export function weathered(shader: { uniforms: Record<string, THREE.IUniform> }, material: THREE.Material): void {
  // 0 a roof or a meadow, 1 stays free of snow, between them trodden and driven on; below 0 twigs with hoarfrost all round
  Object.assign(shader.uniforms, LYING, LAND, { uBare: { value: (material.userData.bare as number | undefined) ?? 0 } });
}

/**
 * Snow and wetness are laid over all lit surfaces that look up, in the shader pieces all of them share. A material without the uniforms gets zeros and stays as it is.
 * Has to run before the first picture.
 */
export function letItSnow(): void {
  const { ShaderChunk: c } = THREE;
  if (c.normal_pars_fragment.includes('uSnow')) return;
  c.normal_pars_fragment += '\nuniform float uSnow, uWet, uBare;\n';
  c.normal_fragment_maps += `
    if (uSnow + uWet > 0.001 && uBare < 0.99) {
      float skyward = dot(normal, viewMatrix[1].xyz);
      vec2 on = (cameraPosition + (-vViewPosition) * mat3(viewMatrix)).xz;
      float patchy = sin(on.x * 1.7 + 2.0 * sin(on.y * 0.63)) * sin(on.y * 1.9 + 2.0 * sin(on.x * 0.47)) + 0.5 * sin(on.x * 5.3 + on.y * 1.1) * sin(on.y * 4.7 - on.x * 2.1);
      diffuseColor.rgb *= 1.0 - 0.36 * uWet * (1.0 - uSnow) * smoothstep(0.2, 0.8, skyward);
      // Hedges are boxes whose sides are drawn from behind as well: only up or down counts
      if (uBare < 0.0 && uBare > -0.5) skyward = abs(skyward);
      float frost = min(0.0, uBare);
      float lies = smoothstep(0.42 + frost * 1.2, 0.8 + frost * 0.5, skyward + patchy * 0.05) * smoothstep(0.0, 1.0, uSnow * 1.7 - 0.35 + patchy * 0.3);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.84, 0.9) + patchy * 0.012, lies * (0.94 - abs(uBare) * (frost < 0.0 ? 0.2 : 1.0)));
    }`;
  THREE.Material.prototype.onBeforeCompile = function (this: THREE.Material, shader) {
    weathered(shader, this);
  };
}

/** Metres around the camera in which drops and flakes are drawn, and how high. */
const BOX = new THREE.Vector3(34, 20, 34);
const DROPS = { low: 2600, high: 6000 }, FLAKES = { low: 5000, high: 12000 };

const WRAP = `
  #include <land>
  uniform float time, share, clear;
  uniform vec3 box, eye;
  vec3 around(vec3 p) { return eye + mod(p - eye, box) - box * 0.5; }
  vec4 seen(vec3 p) { return viewMatrix * vec4(p.x, p.y + landAt(p.xz), p.z, 1.0); }`;

/** Rain and snow around the camera. They fall in the shader, so the processor has nothing to do for them. */
export class Weather {
  public readonly group = new THREE.Group();
  public sky: Sky = 'clear';
  /** 0 … 1, following the sky softly: clouds, falling rain, falling snow, puddles, lying snow. */
  public cloud = 0;
  public rain = 0;
  public snow = 0;
  public wet = 0;
  public cover = 0;
  private readonly drops: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly flakes: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly rings: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private last = { day: -1, hour: 0, choice: '' as WeatherChoice | '' };

  constructor() {
    const uniforms = () => ({ time: { value: 0 }, share: { value: 0 }, clear: { value: 0 }, box: { value: BOX }, eye: { value: new THREE.Vector3() }, tint: { value: new THREE.Color() }, size: { value: 1 } });
    const spread = (n: number, each: number): THREE.BufferGeometry => {
      const pos = new Float32Array(n * each * 3), own = new Float32Array(n * each * 2);
      for (let i = 0; i < n; i++) {
        const p = [Math.random() * BOX.x, Math.random() * BOX.y, Math.random() * BOX.z], r = Math.random();
        for (let k = 0; k < each; k++) {
          pos.set(p, (i * each + k) * 3);
          own.set([r, k], (i * each + k) * 2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('own', new THREE.BufferAttribute(own, 2));
      return g;
    };
    const look = (vertexShader: string, fragmentShader: string) => new THREE.ShaderMaterial({ uniforms: uniforms(), vertexShader: `attribute vec2 own;\nvarying float vSeen;\n${WRAP}\n${vertexShader}`, fragmentShader: `uniform vec3 tint;\nvarying float vSeen;\n${fragmentShader}`, transparent: true, depthWrite: false });
    this.drops = new THREE.LineSegments(spread(DROPS.high, 2), look(`
      void main() {
        vec3 p = around(position + vec3(1.6, -13.0 - own.x * 4.0, 0.7) * time);
        vec4 far = seen(p);
        p -= vec3(1.6, -13.0, 0.7) * 0.06 * own.y;
        vSeen = step(fract(own.x * 91.7), share) * step(clear, -far.z) * step(0.0, p.y) * (1.0 - own.y * 0.8) * smoothstep(box.x * 0.5, box.x * 0.2, length(far.xz));
        gl_Position = projectionMatrix * seen(p);
      }`, 'void main() { if (vSeen < 0.01) discard; gl_FragColor = vec4(tint, vSeen * 0.62); }'));
    this.flakes = new THREE.Points(spread(FLAKES.high, 1), look(`
      uniform float size;
      void main() {
        float t = time * (0.8 + own.x * 0.5);
        vec3 p = around(position + vec3(0.5 * time + sin(t * 1.3 + own.x * 40.0) * 0.5, -1.25 * t, 0.25 * time + cos(t + own.x * 70.0) * 0.5));
        vec4 far = seen(p);
        vSeen = step(fract(own.x * 91.7), share) * step(clear, -far.z) * step(0.0, p.y) * smoothstep(box.x * 0.5, box.x * 0.3, length(far.xz));
        gl_Position = projectionMatrix * far;
        gl_PointSize = clamp(size * (0.028 + own.x * 0.03) / max(0.4, -far.z), 1.5, size * 0.02);
      }`, 'void main() { float d = length(gl_PointCoord - 0.5); if (vSeen < 0.01 || d > 0.5) discard; gl_FragColor = vec4(tint, vSeen * smoothstep(0.5, 0.2, d) * 0.92); }'));
    // Drops that hit the ground
    this.rings = new THREE.Points(spread(700, 1), look(`
      uniform float size;
      varying float vAge;
      void main() {
        float t = time * 2.6 + own.x * 50.0;
        vAge = fract(t);
        vec3 p = around(position + vec3(floor(t) * 7.31, 0.0, floor(t) * 3.17));
        p.y = 0.17;
        vec4 far = seen(p);
        vSeen = step(fract(own.x * 91.7), share) * step(clear, -far.z) * smoothstep(box.x * 0.45, 4.0, -far.z);
        gl_Position = projectionMatrix * far;
        gl_PointSize = size * (0.03 + 0.13 * vAge) / max(1.0, -far.z);
      }`, `varying float vAge;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(vec2(q.x, q.y * 2.6));
        float a = smoothstep(0.32, 0.42, d) * smoothstep(0.5, 0.44, d) * (1.0 - vAge) * vSeen;
        if (a < 0.02) discard;
        gl_FragColor = vec4(tint, a * 0.6);
      }`));
    for (const o of [this.drops, this.flakes, this.rings]) {
      o.frustumCulled = false;
      o.visible = false;
      o.renderOrder = 4;
      this.group.add(o);
    }
  }

  /** Tyres and brakes on this ground, 1 when dry. */
  public get grip(): number {
    return gripOf(this.wet, this.cover);
  }

  /** `light`: how bright it is outside, 0 … 1. `sheltered`: in a room; `inside`: at the wheel. */
  public update(dt: number, elapsed: number, day: number, hour: number, eye: THREE.Vector3, light: number, sheltered: boolean, inside: boolean): void {
    const choice = settings.weather, sky = (this.sky = choice === 'auto' ? skyAt(day, hour) : choice);
    const want = { cloud: sky === 'clear' ? 0 : sky === 'clouds' ? 0.75 : 1, rain: sky === 'rain' ? 1 : 0, snow: sky === 'snow' ? 1 : 0, wet: sky === 'rain' ? 1 : 0, cover: coverAt(day, sky, choice) };
    // After a jump in time nobody has seen the change, so it is simply there
    const jumped = this.last.day < 0 || Math.abs(hour + day * 24 - this.last.hour - this.last.day * 24) > 0.8, ease = (now: number, to: number, seconds: number) => (jumped ? to : now + THREE.MathUtils.clamp(to - now, -dt / seconds, dt / seconds));
    this.last = { day, hour, choice };
    this.cloud = ease(this.cloud, want.cloud, 7);
    this.rain = ease(this.rain, want.rain, 6);
    this.snow = ease(this.snow, want.snow, 6);
    this.wet = ease(this.wet, want.wet, want.wet ? 10 : 45);
    this.cover = ease(this.cover, want.cover, want.cover > this.cover ? 28 : 40);
    LYING.uSnow.value = this.cover;
    LYING.uWet.value = this.wet;
    const few = settings.view < 500, grey = 0.16 + 0.62 * light;
    for (const [o, share, most, low] of [[this.drops, this.rain, 1, DROPS.low / DROPS.high], [this.flakes, this.snow, 1, FLAKES.low / FLAKES.high], [this.rings, this.rain, 1, 0.4]] as const) {
      o.visible = share > 0.01 && !sheltered;
      if (!o.visible) continue;
      const u = o.material.uniforms as { time: { value: number }; share: { value: number }; clear: { value: number }; eye: { value: THREE.Vector3 }; tint: { value: THREE.Color }; size: { value: number } };
      u.time.value = elapsed % 3600;
      u.share.value = share * (few ? low : most);
      u.clear.value = inside ? 2.4 : 0.5;
      u.eye.value.copy(eye);
      u.size.value = innerHeight * Math.min(settings.pixels, devicePixelRatio) * 0.9;
      u.tint.value.setRGB(grey, grey * 1.03, grey * 1.08);
      if (o === this.flakes) u.tint.value.multiplyScalar(1.2);
    }
  }
}

