import * as THREE from 'three';
import { Humanoid, villagerLook, type Look } from './Humanoid';
import { blob, join, paint, stick } from './Shapes';

/** Gear for the ice. All of it is invented; the colours of the home team are those of the club, blue and red. */
const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
mat.userData.bare = 1;
const made = new Map<string, THREE.BufferGeometry>();
const piece = (key: string, make: () => THREE.BufferGeometry[]): THREE.Mesh => {
  let g = made.get(key);
  if (!g) made.set(key, (g = join(make())));
  return new THREE.Mesh(g, mat);
};
/** How much taller the blades make somebody, m. */
export const BLADE = 0.05;

/** Skates over the shoes. Returns what has to be taken off again. */
export function lace(body: Humanoid, colour = 0x1d1f24): THREE.Object3D[] {
  return (['shinL', 'shinR'] as const).map((bone) => {
    const m = piece(`skate${colour}`, () => [
      blob(0.056, 0.05, 0.125, [0, -0.435, 0.045], colour, 9), stick([0, -0.46, -0.01], [0, -0.29, -0.012], 0.058, 0.062, colour, 9), stick([0, -0.295, -0.012], [0, -0.275, -0.012], 0.066, 0.066, 0xd9dde0, 9),
      paint(new THREE.BoxGeometry(0.012, 0.035, 0.03).translate(0, -0.488, 0.12), 0xe8ebee), paint(new THREE.BoxGeometry(0.012, 0.035, 0.03).translate(0, -0.488, -0.03), 0xe8ebee),
      paint(new THREE.BoxGeometry(0.006, 0.028, 0.31).translate(0, -0.514, 0.045), 0xb9c2c9),
    ]);
    body.attach(bone, m);
    return m;
  });
}

/** Stick from the hands to the ice in front on the right; it hangs on the body as a whole and turns about the hands. */
export function hockeyStick(): THREE.Object3D {
  const g = new THREE.Group();
  g.position.set(-0.12, 1.02, 0.26);
  g.add(piece('stick', () => [stick([0.13, 0.1, -0.06], [-0.22, -0.97, 0.62], 0.014, 0.014, 0xc9a66b, 5), stick([0.13, 0.1, -0.06], [0.07, -0.08, 0.055], 0.017, 0.017, 0x1b1c20, 5), paint(new THREE.BoxGeometry(0.02, 0.07, 0.27).rotateY(-0.35).translate(-0.26, -0.98, 0.72), 0x1b1c20)]));
  return g;
}

/** Blade of the stick, seen from the feet. */
export const BLADE_AT = { ahead: 0.98, side: -0.4 };

const helmet = (c: number, keeper: boolean): THREE.Mesh => piece(`helmet${c}${keeper}`, () => [
  blob(0.112, 0.095, 0.128, [0, 0.238, -0.012], c, 12), stick([-0.105, 0.15, 0], [-0.1, 0.09, 0.02], 0.018, 0.012, c, 5), stick([0.105, 0.15, 0], [0.1, 0.09, 0.02], 0.018, 0.012, c, 5),
  ...(keeper ? [-2, -1, 0, 1, 2].map((k) => stick([k * 0.035, 0.2, 0.125 - Math.abs(k) * 0.012], [k * 0.032, 0.05, 0.125 - Math.abs(k) * 0.012], 0.004, 0.004, 0xdfe4e8, 4)) : []),
]);
const pads = (): THREE.Mesh => piece('pads', () => [paint(new THREE.BoxGeometry(0.2, 0.62, 0.09).translate(0, -0.17, 0.085), 0xe9e6dc), paint(new THREE.BoxGeometry(0.205, 0.05, 0.095).translate(0, -0.05, 0.086), 0x1c45b4)]);

export const JERSEYS: readonly Partial<Look>[] = [
  { top: 0x1c45b4, accent: 0xd0242b, trim: 0xd0242b, bottoms: 0x16245c, socks: 0xd0242b },
  { top: 0xe9e7df, accent: 0x2f7a46, trim: 0x2f7a46, bottoms: 0x24262b, socks: 0x2f7a46 },
];

export interface Skater { body: Humanoid; stick: THREE.Object3D }

/** A player of one of the teams, dressed for the ice. */
export function skater(team: 0 | 1, i: number): Skater {
  const v = villagerLook(900 + team * 20 + i * 2);
  const body = new Humanoid({ ...v, height: 1.7 + ((i * 3 + team) % 4) * 0.04, girth: 1.16, sleeves: 'long', lower: 'trousers', hairStyle: 'short', shoes: 0x1d1f24, ...JERSEYS[team] });
  body.attach('head', helmet(team === 0 ? 0x1b2a66 : 0x24262b, i === 0));
  if (i === 0) for (const b of ['shinL', 'shinR'] as const) body.attach(b, pads());
  lace(body);
  const s = hockeyStick();
  body.root.add(s);
  return { body, stick: s };
}
