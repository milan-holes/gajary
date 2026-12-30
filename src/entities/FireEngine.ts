import * as THREE from 'three';
import { join, paint, stick } from './Shapes';

/** Fire engine on a lorry chassis with three axles, in the manner of a Tatra. Which one the volunteers of Gajary drive is not known: a guess. Origin on the ground in the middle. */
export const FIRE = { width: 2.45, length: 7.4, height: 3.1, wheelR: 0.52, wheels: [[1, 2.35], [-1, 2.35], [1, -1.3], [-1, -1.3], [1, -2.45], [-1, -2.45]] as [number, number][] };

const RED = 0xc81e1e, WHITE = 0xf2f1ec, DARK = 0x1b1d20, GLASS = 0x27343e, ALU = 0xb9bfc4, GREY = 0x5f666c;
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, rx = 0): THREE.BufferGeometry => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y + h / 2, z), c);

export function fireBody(): THREE.BufferGeometry {
  const parts = [
    box(0.9, 0.26, 6.9, 0, 0.62, 0, DARK),
    // Cab for the crew: lower half, windows, roof; bumper with step, grille
    box(2.36, 1.02, 2.25, 0, 0.78, 2.5, RED), box(2.26, 0.84, 2.12, 0, 1.78, 2.46, GLASS), box(2.36, 0.2, 2.25, 0, 2.6, 2.48, RED), box(2.42, 0.36, 0.16, 0, 0.44, 3.66, WHITE), box(1.35, 0.34, 0.04, 0, 1.08, 3.64, DARK),
    box(0.07, 0.86, 0.06, 0, 1.78, 3.5, RED),
    // Body: tank above, shutters below, white band all round
    box(2.4, 1.95, 4.6, 0, 0.92, -1.12, RED), box(2.44, 0.16, 4.62, 0, 1.0, -1.12, WHITE), box(2.38, 0.16, 2.27, 0, 1.0, 2.5, WHITE), box(2.44, 0.06, 4.64, 0, 2.84, -1.12, ALU),
    // Pump behind a shutter at the back, step and drawbar
    box(1.5, 1.25, 0.05, 0, 1.22, -3.43, ALU), box(2.3, 0.09, 0.42, 0, 0.5, -3.55, GREY),
    // On the roof: water cannon and a chest
    box(0.9, 0.24, 1.1, -0.6, 2.9, 0.4, ALU), stick([0.1, 2.9, 0.75], [0.1, 3.02, 0.75], 0.09, 0.07, DARK), stick([0.1, 3.03, 0.6], [0.1, 3.1, 1.15], 0.05, 0.035, RED),
    // Reel in front of the cab body
    paint(new THREE.CylinderGeometry(0.24, 0.24, 0.34, 18).rotateZ(Math.PI / 2).translate(0, 3.08, -2.9), 0xc9c2a8),
  ];
  for (let i = 0; i < 6; i++) parts.push(box(1.46, 0.015, 0.02, 0, 1.36 + i * 0.18, -3.46, 0x8f969b));
  for (let i = 0; i < 4; i++) parts.push(box(1.28, 0.02, 0.02, 0, 1.12 + i * 0.08, 3.665, ALU));
  // Ladder in two parts on the right of the roof
  for (const x of [0.52, 0.94]) parts.push(stick([x, 3.05, 0.9], [x, 3.05, -3.3], 0.03, 0.03, ALU));
  for (let i = 0; i < 14; i++) parts.push(stick([0.52, 3.05, 0.75 - i * 0.3], [0.94, 3.05, 0.75 - i * 0.3], 0.017, 0.017, ALU));
  for (const s of [-1, 1]) {
    // Pillars, doors with handles, mirrors
    parts.push(box(0.08, 0.86, 0.12, s * 1.13, 1.78, 3.5, RED), box(0.07, 0.86, 0.16, s * 1.13, 1.78, 2.5, RED), box(0.07, 0.86, 0.16, s * 1.13, 1.78, 1.46, RED), box(0.015, 0.9, 0.02, s * 1.185, 0.86, 2.5, DARK), box(0.03, 0.04, 0.18, s * 1.19, 1.5, 2.72, DARK), box(0.03, 0.04, 0.18, s * 1.19, 1.5, 1.66, DARK),
      stick([s * 1.16, 2.4, 3.5], [s * 1.42, 2.3, 3.62], 0.02, 0.02, DARK), box(0.05, 0.46, 0.22, s * 1.42, 1.86, 3.62, DARK));
    // Three shutters a side with their ribs
    for (const z of [0.42, -1.05, -2.55]) {
      parts.push(box(0.03, 1.28, 1.26, s * 1.205, 1.3, z, ALU));
      for (let i = 0; i < 7; i++) parts.push(box(0.036, 0.014, 1.26, s * 1.206, 1.42 + i * 0.16, z, 0x8f969b));
      parts.push(box(0.045, 0.05, 0.3, s * 1.21, 1.33, z, DARK));
    }
    // Mudguards, steps, lamps in the corner, reflecting marks at the back
    parts.push(box(0.4, 0.07, 1.2, s * 1.04, 1.1, 2.35, DARK), box(0.4, 0.07, 2.4, s * 1.04, 1.12, -1.88, DARK), box(0.3, 0.06, 0.5, s * 1.08, 0.5, 1.4, GREY), box(0.36, 0.2, 0.04, s * 0.88, 0.86, 3.64, 0xfff6d8));
    for (let i = 0; i < 6; i++) parts.push(box(0.2, 0.17, 0.02, s * 1.0, 0.86 + i * 0.3, -3.435, i % 2 ? 0xf2d34a : 0xd8232a));
    // Handrail along the roof
    parts.push(stick([s * 1.16, 3.02, 1.1], [s * 1.16, 3.02, -3.3], 0.018, 0.018, ALU));
    for (let i = 0; i < 5; i++) parts.push(stick([s * 1.16, 2.88, 1.05 - i * 1.08], [s * 1.16, 3.02, 1.05 - i * 1.08], 0.014, 0.014, ALU));
  }
  return join(parts);
}

/** HASIČI on the doors and 150 on the back; lettering of our own. */
export function fireText(): THREE.Mesh[] {
  const write = (text: string, w: number, h: number, ink: string): THREE.MeshStandardMaterial => {
    const c = document.createElement('canvas');
    [c.width, c.height] = [w, h];
    const g = c.getContext('2d')!;
    g.fillStyle = ink;
    g.font = `900 ${h * 0.86}px Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h * 0.54, w - 6);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.5 });
  };
  const sides = write('HASIČI', 384, 96, '#ffffff'), number = write('150', 192, 96, '#ffffff'), front = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.2), sides);
  front.position.set(0, 1.56, 3.632);
  return [front, ...[1, -1].flatMap((s) => [[sides, 1.5, 0.3, 1.31, 2.5], [sides, 2.6, 0.28, 2.71, -1.1], [number, 0.5, 0.24, 2.71, 0.85]].map(([mat, w, h, y, z]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w as number, (h as number) * 0.95), mat as THREE.Material);
    m.position.set(s * (z === 2.5 ? 1.188 : 1.206), (y as number) + 0, z as number);
    m.rotation.y = (s * Math.PI) / 2;
    return m;
  }))];
}
