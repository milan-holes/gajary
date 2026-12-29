import * as THREE from 'three';

/** What the weather asks of whoever is outside. The main loop fills it; people look at it themselves. */
export const climate = {
  /** 0 … 1 how hard it rains. */
  rain: 0,
  /** It snows, or snow lies. */
  winter: false,
};

/** From this rain on umbrellas open. */
export const WET = 0.2;

const CLOTH = [0x1d2026, 0x8e1f2b, 0x23406e, 0x2f5a3a, 0xc9a23a, 0x5b2f5e, 0x3a3f46, 0xb4552d];
const RIBS = 8, WIDTH = 0.56, TOP = 0.86;
const shapes = new Map<number, THREE.BufferGeometry>();
const cloth = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true });

/** An open umbrella with the hand at the origin, the shaft along +Y. `n` chooses the colour. */
export function umbrella(n: number): THREE.Mesh {
  const c = CLOTH[n % CLOTH.length];
  let geo = shapes.get(c);
  if (!geo) {
    const pos: number[] = [], col: number[] = [];
    const put = (tone: THREE.Color, ...p: number[]) => { pos.push(...p); for (let i = 0; i < p.length; i += 3) col.push(tone.r, tone.g, tone.b); };
    const at = (i: number, k: number): [number, number, number] => {
      const a = (i / RIBS) * Math.PI * 2;
      return [Math.cos(a) * WIDTH * k, TOP - 0.24 * k * k, Math.sin(a) * WIDTH * k];
    };
    const paint = new THREE.Color(c), dark = paint.clone().multiplyScalar(0.82), steel = new THREE.Color(0x4a4d52);
    for (let i = 0; i < RIBS; i++) {
      const tone = i % 2 ? paint : dark;
      put(tone, ...at(0, 0), ...at(i + 1, 0.55), ...at(i, 0.55));
      put(tone, ...at(i, 0.55), ...at(i + 1, 0.55), ...at(i + 1, 1));
      put(tone, ...at(i, 0.55), ...at(i + 1, 1), ...at(i, 1));
    }
    for (const [x, z] of [[0.007, 0], [0, 0.007]]) put(steel, -x, -0.08, -z, x, -0.08, z, x, TOP + 0.05, z, -x, -0.08, -z, x, TOP + 0.05, z, -x, TOP + 0.05, -z);
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    shapes.set(c, geo);
  }
  const m = new THREE.Mesh(geo, cloth);
  m.castShadow = true;
  return m;
}
