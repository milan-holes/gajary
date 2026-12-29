import type { Icon } from '../ui/Icons';
import * as THREE from 'three';
import { feastOn } from '../gameplay/Calendar';
import { SIGN, type Sky } from '../gameplay/WeatherRules';
import { settings } from '../settings';

/** One game day lasts this many real seconds. */
const DAY_SECONDS = 24 * 60;

interface Key {
  h: number;
  top: number;
  horizon: number;
  sun: number;
  sunI: number;
  hemi: number;
  ground: number;
  hemiI: number;
  amb: number;
  fog: number;
  /** 0 = lamps off, 1 = full night lighting. */
  night: number;
}

const KEYS: Key[] = [
  { h: 0, top: 0x050914, horizon: 0x101a2e, sun: 0x8fa9dc, sunI: 0.32, hemi: 0x33456e, ground: 0x12151d, hemiI: 0.5, amb: 0.12, fog: 0.0017, night: 1 },
  { h: 4.6, top: 0x0a1226, horizon: 0x1d2a44, sun: 0x8fa9dc, sunI: 0.28, hemi: 0x3a4d78, ground: 0x15181f, hemiI: 0.5, amb: 0.12, fog: 0.0018, night: 1 },
  { h: 5.7, top: 0x35507f, horizon: 0xd99a78, sun: 0xffa56b, sunI: 0.35, hemi: 0x8c93b4, ground: 0x4a4440, hemiI: 0.7, amb: 0.17, fog: 0.0018, night: 0.7 },
  { h: 6.8, top: 0x4f86c6, horizon: 0xf0cda4, sun: 0xffcf98, sunI: 1.25, hemi: 0xc6d4ea, ground: 0x857b68, hemiI: 1.05, amb: 0.22, fog: 0.0015, night: 0 },
  { h: 9, top: 0x3d86d6, horizon: 0xb4d7f2, sun: 0xfff0d8, sunI: 1.75, hemi: 0xdff0ff, ground: 0x9a937c, hemiI: 1.3, amb: 0.25, fog: 0.0012, night: 0 },
  { h: 13, top: 0x3a84d8, horizon: 0xaed6f4, sun: 0xfff6e5, sunI: 1.85, hemi: 0xdff0ff, ground: 0x9a937c, hemiI: 1.35, amb: 0.25, fog: 0.0011, night: 0 },
  { h: 17, top: 0x4583ca, horizon: 0xc5d8e6, sun: 0xffe6bf, sunI: 1.65, hemi: 0xdfe8f4, ground: 0x978c74, hemiI: 1.2, amb: 0.24, fog: 0.0012, night: 0 },
  { h: 19.2, top: 0x43629f, horizon: 0xf3a765, sun: 0xffa95f, sunI: 1.3, hemi: 0xe2bfae, ground: 0x6d5a50, hemiI: 0.85, amb: 0.2, fog: 0.0014, night: 0.15 },
  { h: 20.2, top: 0x232f5a, horizon: 0xc76a52, sun: 0xff8350, sunI: 0.4, hemi: 0x8a7d9e, ground: 0x3a333a, hemiI: 0.62, amb: 0.16, fog: 0.0016, night: 0.85 },
  { h: 21.3, top: 0x0a1226, horizon: 0x26304e, sun: 0x8fa9dc, sunI: 0.26, hemi: 0x3c4c78, ground: 0x15181f, hemiI: 0.5, amb: 0.12, fog: 0.0017, night: 1 },
  { h: 24, top: 0x050914, horizon: 0x101a2e, sun: 0x8fa9dc, sunI: 0.32, hemi: 0x33456e, ground: 0x12151d, hemiI: 0.5, amb: 0.12, fog: 0.0017, night: 1 },
];

/** Hours the time button jumps between. */
const STOPS = [6.8, 12, 19.4, 23];

const SUNRISE = 5.6;
const SUNSET = 20.3;

/**
 * The hours above are those of a summer day. On days of other seasons the sun rises and sets when it does in Gajary (48.5° N) then: the hour is stretched to the one of
 * the summer day with the same light.
 */
const stretch = (h: number, from: number[], to: number[]): number => {
  let i = 1;
  while (i < from.length - 1 && h > from[i]) i++;
  return to[i - 1] + ((h - from[i - 1]) / (from[i] - from[i - 1])) * (to[i] - to[i - 1]);
};
const SUMMER = [0, SUNRISE, 13, SUNSET, 24];
const daylight = (day: number): number[] => {
  const { sun } = feastOn(day);
  return sun ? [0, sun[0], (sun[0] + sun[1]) / 2, sun[1], 24] : SUMMER;
};

export interface DayNightTargets {
  scene: THREE.Scene;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  ambient: THREE.AmbientLight;
  lampGlow: THREE.MeshBasicMaterial;
  lamps: { x: number; y: number; z: number }[];
  windowGlow: { value: number };
}

/** Continuous clock: sky dome, sun and moon, stars, street lamps, lit windows, headlight beam. */
export class DayNight {
  public hour = 10;
  /** Game days since the first visit: the village celebrates something else on each, see gameplay/Calendar.ts. */
  public day = 0;
  public night = 0;
  private readonly dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private readonly pool: THREE.PointLight[] = [];
  private readonly beam: THREE.SpotLight;
  private readonly t: DayNightTargets;
  private readonly fog: THREE.FogExp2;
  private readonly lightDir = new THREE.Vector3(0.4, 0.8, 0.4);
  private target: number | null = null;
  private lampTimer = 0;
  /** What the weather adds: clouds 0 … 1, falling rain or snow 0 … 1, white ground 0 … 1. */
  public readonly weather = { sky: 'clear' as Sky, cloud: 0, falling: 0, cover: 0 };
  /** Lights that move about, such as children with lanterns: they take their turn among the lamps. */
  public lanterns: { x: number; y: number; z: number }[] = [];
  /** Light of fireworks on the village, 0 … 1. */
  public flash = 0;
  /** The floodlights of the football ground, 0 … 1: they borrow the one beam that otherwise belongs to the headlights, because every lamp more costs everywhere. */
  public flood = 0;
  /** A torch in the hand of somebody on foot; it borrows the same beam. */
  public torch: { from: THREE.Vector3; to: THREE.Vector3 } | null = null;
  /** Where that beam stands and points then. */
  public readonly mast = { from: new THREE.Vector3(), to: new THREE.Vector3() };
  /** The player stands in a lit room. */
  public indoors = false;

  constructor(t: DayNightTargets) {
    this.t = t;
    this.fog = new THREE.FogExp2(0xffffff, 0.0012);
    t.scene.fog = this.fog;
    t.scene.background = null;

    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color() },
        horizon: { value: new THREE.Color() },
        sunCol: { value: new THREE.Color() },
        sunDir: { value: new THREE.Vector3() },
        moonDir: { value: new THREE.Vector3() },
        night: { value: 0 },
        time: { value: 0 },
        cloud: { value: 0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vDir;
        uniform vec3 top, horizon, sunCol, sunDir, moonDir;
        uniform float night, time, cloud;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        float fbm(vec2 p) { return noise(p) * 0.52 + noise(p * 2.1 + 7.0) * 0.27 + noise(p * 4.3 + 3.0) * 0.14 + noise(p * 8.9) * 0.07; }
        void main() {
          vec3 d = normalize(vDir);
          float h = max(d.y, 0.0);
          vec3 c = mix(horizon, top, pow(smoothstep(0.0, 0.62, h), 0.62));
          float s = max(dot(d, sunDir), 0.0);
          float up = smoothstep(-0.12, 0.03, sunDir.y) * (1.0 - cloud) * (1.0 - cloud);
          c += sunCol * (pow(s, 7.0) * 0.16 + pow(s, 90.0) * 0.35) * up;
          c += vec3(1.0, 0.95, 0.85) * smoothstep(0.99965, 0.9998, s) * 5.0 * up;
          float m = dot(d, moonDir);
          float disc = smoothstep(0.99972, 0.99982, m) * (1.0 - cloud);
          c = mix(c, vec3(0.86, 0.88, 0.92), disc * night);
          c += vec3(0.35, 0.42, 0.6) * pow(max(m, 0.0), 240.0) * 0.35 * night * (1.0 - 0.7 * cloud);
          if (d.y > 0.02) {
            vec2 g = d.xz / (d.y + 0.35) * 110.0;
            vec2 cell = floor(g);
            float r = hash(cell);
            vec2 o = fract(g) - 0.5 - (vec2(hash(cell + 3.0), hash(cell + 9.0)) - 0.5) * 0.7;
            float star = step(0.93, r) * smoothstep(0.13, 0.0, length(o)) * (0.4 + 0.6 * hash(cell + 5.0));
            c += vec3(star) * night * (1.0 - cloud) * smoothstep(0.02, 0.25, d.y) * (0.8 + 0.2 * sin(time * 2.0 + r * 90.0)) * (1.0 - disc);
            vec2 q = d.xz / (d.y + 0.16) * 0.9 + time * 0.0022;
            float cl = smoothstep(0.52 - 0.5 * cloud, 0.8 - 0.2 * cloud, fbm(q * 1.7)) * smoothstep(0.03, 0.22, d.y);
            vec3 lit = mix(mix(horizon, vec3(1.0), 0.75), horizon * 1.25 + 0.02, max(night, 1.0 - smoothstep(-0.02, 0.28, sunDir.y)));
            lit = mix(lit, horizon * (0.72 + 0.4 * fbm(q * 3.1 + 5.0)), cloud);
            c = mix(c, lit, cl * (0.62 + 0.3 * cloud) * (1.0 - night * 0.6));
          }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -1000;
    t.scene.add(this.dome);

    // A handful of real lights that hop between the lamps nearest to the player
    this.beam = new THREE.SpotLight(0xfff1d0, 0, 60, 0.52, 0.55, 1.1);
    t.scene.add(this.beam, this.beam.target);
    this.configure();
    this.apply();
  }

  /** Take over the number of lamps and the kind of shadows from the settings. */
  public configure(): void {
    while (this.pool.length > settings.lights) {
      const l = this.pool.pop()!;
      this.t.scene.remove(l);
      l.dispose();
    }
    while (this.pool.length < settings.lights) {
      const l = new THREE.PointLight(0xffc37a, 0, 30, 1.5);
      this.pool.push(l);
      this.t.scene.add(l);
    }
    const { sun } = this.t;
    sun.castShadow = settings.shadows > 0;
    const size = settings.shadows === 2 ? 2048 : 1024, reach = settings.shadows === 2 ? 140 : 62;
    const cam = sun.shadow.camera;
    if (sun.shadow.mapSize.x !== size || cam.right !== reach) {
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      cam.left = cam.bottom = -reach;
      cam.right = cam.top = reach;
      cam.updateProjectionMatrix();
    }
    this.lampTimer = 0;
  }

  /** Jump forward to the next of morning, noon, sunset, night, and past midnight. */
  public skip(): void {
    const next = [...STOPS, 24.2].map((s) => (s > 24 ? s : stretch(s, SUMMER, daylight(this.day)))).find((s) => s > this.hour + 0.4) ?? stretch(STOPS[0], SUMMER, daylight(this.day + 1)) + 24;
    this.target = next;
  }

  /** An hour past midnight, such as 26, is that of the next day. */
  public set(hour: number): void {
    this.day += Math.max(0, Math.floor(hour / 24));
    this.hour = ((hour % 24) + 24) % 24;
    this.target = null;
    this.apply();
  }

  /** Go straight to a moment of a later day. */
  public jump(days: number, hour: number): void {
    this.day += Math.max(0, days);
    this.set(hour);
  }

  public clock(): string {
    const m = Math.floor(this.hour * 60);
    return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }

  public icon(): Icon {
    const h = this.sunHour, { sky } = this.weather;
    if (sky === 'rain' || sky === 'snow') return SIGN[sky];
    if (h < SUNRISE || h > SUNSET + 0.6) return 'moon';
    return h < 7.5 || h > 18.6 ? 'dusk' : SIGN[sky];
  }

  /** The hour of a summer day with the light of now. */
  private get sunHour(): number {
    return stretch(this.hour, daylight(this.day), SUMMER);
  }

  public update(dt: number, elapsed: number, focus: { x: number; z: number }, car: { x: number; y: number; z: number; yaw: number; height: number } | null): void {
    if (this.target !== null) {
      // Time-lapse, so the light sweeps round instead of snapping
      this.hour += Math.min(this.target - this.hour, dt * Math.max(1.2, (this.target - this.hour) * 2.2));
      if (this.target - this.hour < 0.02) this.target = null;
    } else {
      this.hour += (dt / DAY_SECONDS) * 24;
    }
    if (this.hour >= 24) {
      this.hour -= 24;
      this.day++;
      if (this.target !== null) this.target -= 24;
    }
    this.apply();
    this.dome.material.uniforms.time.value = elapsed;

    // Snap the shadow camera to whole steps so shadow edges do not crawl
    const sx = Math.round(focus.x / 2) * 2, sz = Math.round(focus.z / 2) * 2;
    this.t.sun.target.position.set(sx, 0, sz);
    this.t.sun.position.set(sx, 0, sz).addScaledVector(this.lightDir, 260);

    this.lampTimer -= dt;
    if (this.lampTimer <= 0) {
      this.lampTimer = 0.4;
      const near = (this.lanterns.length ? [...this.lanterns, ...this.t.lamps] : this.t.lamps)
        .map((l) => ({ l, d: (l.x - focus.x) ** 2 + (l.z - focus.z) ** 2 }))
        .sort((a, b) => a.d - b.d)
        .slice(0, this.pool.length);
      this.pool.forEach((p, i) => {
        if (near[i]) p.position.set(near[i].l.x, near[i].l.y, near[i].l.z);
      });
    }
    for (const p of this.pool) p.intensity = this.night * 34;
    const { flood, beam } = this, torch = flood || car ? null : this.torch;
    beam.angle = flood ? 0.86 : torch ? 0.36 : 0.52;
    beam.decay = flood ? 0 : 1.1;
    beam.distance = flood ? 0 : 60;
    beam.intensity = flood ? flood * 2.6 : car ? this.night * 85 : torch ? 14 + this.night * 60 : 0;
    if (flood) {
      beam.position.copy(this.mast.from);
      beam.target.position.copy(this.mast.to);
    } else if (torch) {
      beam.position.copy(torch.from);
      beam.target.position.copy(torch.to);
    } else if (car) {
      const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
      this.beam.position.set(car.x + fx * 1.4, car.y + car.height, car.z + fz * 1.4);
      this.beam.target.position.set(car.x + fx * 20, car.y - 0.4, car.z + fz * 20);
    }
  }

  private apply(): void {
    const hour = this.sunHour, { cloud, falling, cover } = this.weather;
    let i = KEYS.findIndex((k) => k.h > hour);
    if (i < 1) i = KEYS.length - 1;
    const a = KEYS[i - 1], b = KEYS[i];
    const k = THREE.MathUtils.smoothstep(hour, a.h, b.h);
    const col = (p: 'top' | 'horizon' | 'sun' | 'hemi' | 'ground', out: THREE.Color) => out.setHex(a[p]).lerp(scratch.setHex(b[p]), k);
    const num = (p: 'sunI' | 'hemiI' | 'amb' | 'fog' | 'night') => a[p] + (b[p] - a[p]) * k;

    const u = this.dome.material.uniforms as Record<'top' | 'horizon' | 'sunCol', THREE.IUniform<THREE.Color>> & Record<'sunDir' | 'moonDir', THREE.IUniform<THREE.Vector3>> & Record<'night' | 'cloud', THREE.IUniform<number>>;
    col('top', u.top.value);
    col('horizon', u.horizon.value);
    col('sun', u.sunCol.value);
    u.cloud.value = cloud;
    // Under clouds the sky is one grey, as bright as the hour allows
    for (const c of [u.top.value, u.horizon.value]) {
      const l = (c.r + c.g + c.b) / 3;
      c.lerp(scratch.setRGB(l * 0.86, l * 0.9, l * 0.97), cloud * 0.85);
    }
    this.fog.color.copy(u.horizon.value);
    // Haze hides the edge of what is drawn
    this.fog.density = Math.max(num('fog') * (1 + cloud * 0.35 + falling * 1.9), 1.7 / settings.view);
    this.night = num('night');
    u.night.value = this.night * this.night;

    // Summer sun over 48.5°N: up in the east (+X), highest in the south (+Z), down in the west
    const day = (hour - SUNRISE) / (SUNSET - SUNRISE);
    const arc = day * Math.PI;
    const sunDir = u.sunDir.value;
    sunDir.set(Math.cos(arc) * 0.92, Math.sin(arc) * 0.86 - 0.02, 0.28 + Math.sin(arc) * 0.3).normalize();
    if (day < 0 || day > 1) sunDir.set(day < 0 ? 0.9 : -0.9, -0.4, 0.2).normalize();
    const nightArc = (((hour - SUNSET + 24) % 24) / (24 - SUNSET + SUNRISE)) * Math.PI;
    const moonDir = u.moonDir.value;
    moonDir.set(Math.cos(nightArc) * 0.8, 0.28 + Math.sin(nightArc) * 0.45, 0.5).normalize();

    const useSun = day > 0.005 && day < 0.995;
    this.lightDir.copy(useSun ? sunDir : moonDir);
    this.lightDir.y = Math.max(this.lightDir.y, 0.16);
    this.lightDir.normalize();
    col('sun', this.t.sun.color);
    // Fade across the hand-over so the light source never jumps visibly
    const edge = useSun ? Math.min(day, 1 - day) * 22 : Math.min(1, Math.min(nightArc, Math.PI - nightArc) * 6);
    this.t.sun.intensity = num('sunI') * THREE.MathUtils.clamp(edge, 0, 1) * (1 - cloud * 0.78);
    col('hemi', this.t.hemi.color);
    col('ground', this.t.hemi.groundColor);
    this.t.hemi.intensity = num('hemiI') * (1 - cloud * 0.08);
    // Snow throws the light back up
    this.t.hemi.groundColor.lerp(scratch.copy(this.t.hemi.color), cover * 0.35);
    if (this.indoors) {
      // The lamps of the room: warm and bright also when it is night outside
      this.t.hemi.color.lerp(scratch.setHex(0xfff1dc), this.night);
      this.t.hemi.groundColor.lerp(scratch.setHex(0x9a8468), this.night);
      this.t.hemi.intensity = Math.max(1.7, num('hemiI'));
    }
    this.t.ambient.intensity = num('amb') + this.flash * 0.9;

    this.t.lampGlow.color.setHex(0xb9c0c4).lerp(scratch.setHex(0xffd48a), this.night).multiplyScalar(1 + this.night * 1.4);
    this.t.windowGlow.value = THREE.MathUtils.smoothstep(this.night, 0.25, 1);
  }
}

const scratch = new THREE.Color();
