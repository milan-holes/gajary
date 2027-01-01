import * as THREE from 'three';

/** Metres a tile of the ground is wide, more or less. */
const WIDE = 420;

/**
 * Cuts a sheet of ground into square pieces that share its corners, so that what lies behind the player or beyond the view is not drawn: whole, a hilly place has 330,000 triangles.
 * `up` names the axis that points upwards before the mesh is turned, `high` is how far the land lifts the corners on their way to the screen.
 */
export function groundTiles(geo: THREE.BufferGeometry, up: 'y' | 'z', high: number): THREE.BufferGeometry[] {
  const { position: p } = geo.attributes, { index } = geo, across = (i: number) => (up === 'y' ? p.getZ(i) : p.getY(i)), tiles = new Map<string, number[]>();
  if (!index) return [geo];
  for (let t = 0; t < index.count; t += 3) {
    const [a, b, c] = [index.getX(t), index.getX(t + 1), index.getX(t + 2)], key = `${Math.floor((p.getX(a) + p.getX(b) + p.getX(c)) / 3 / WIDE)},${Math.floor((across(a) + across(b) + across(c)) / 3 / WIDE)}`, list = tiles.get(key);
    if (list) list.push(a, b, c);
    else tiles.set(key, [a, b, c]);
  }
  return [...tiles.values()].map((list) => {
    const tile = new THREE.BufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3();
    for (const [name, a] of Object.entries(geo.attributes)) tile.setAttribute(name, a);
    tile.setIndex(list);
    for (const i of list) box.expandByPoint(v.fromBufferAttribute(p, i));
    box.max[up] += high;
    tile.boundingBox = box;
    tile.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    return tile;
  });
}
