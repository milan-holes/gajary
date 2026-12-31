import type { BuildingData } from '../../types';
import type { Place } from '../Kit';
import type * as THREE from 'three';
import { lettering } from '../Lettering';
import { doorOf, glassDoors, type PlaceSite, type Pt } from './Rooms';

/** Both ends of a thing `half` metres to each side of its frame, for a wall one bumps into. */
export function ends(g: Place, half: number): [number, number, number, number] {
  const [a, b] = [g.p(-half, 0, 0), g.p(half, 0, 0)];
  return [a[0], a[2], b[0], b[2]];
}

export function shopText(signs: THREE.Group, g: Place, text: string): void {
  lettering(signs, g, [text], 1.9, 0.34, 0, 1.75, 0.06, '#e9e4da', '#2f4a3c', 0, false, 320);
}

/** Shop window with closed doors, a grey canopy and the sign over it. */
export function shopFront(site: PlaceSite, b: BuildingData, door: Pt, name: string, paper: string, ink: string): void {
  const o = doorOf(b, door, 0), g = site.out.at(o.x, o.z, o.yaw);
  g.box(6, 2.9, 0.1, 0, 0, 0.05, 0x3a4a54).box(6.6, 0.12, 2.2, 0, 3.05, 1.1, 0x9aa0a4);
  for (const x of [-3, -1.4, 1.4, 3]) g.box(0.08, 2.9, 0.12, x, 0, 0.07, 0xb4b9bd);
  glassDoors(g, 0, 0.14, 2.2, 2.4, 0x5b6166, 0x4f6a78);
  g.box(4.3, 0.96, 0.1, 0, 3.9, 0.06, 0x3a3f44);
  lettering(site.signs, g, [name], 4.2, 0.86, 0, 3.95, 0.13, paper, ink, 0, false, 384);
}
