import * as THREE from 'three';

/** Exchange a piece of a shader; a new version of three.js in which it reads differently must not pass unnoticed. */
function swap(chunk: 'lights_pars_begin' | 'lights_fragment_begin', from: string, to: string): void {
  const { ShaderChunk: c } = THREE;
  if (!c[chunk].includes(from)) throw new Error(`three.js has changed: ${chunk}`);
  c[chunk] = c[chunk].replace(from, to);
}

let done = false;
/**
 * three.js reckons every lamp and the shadow of the sun for every pixel, also lamps that are off or too far away and walls the sun does not
 * reach. The number of lamps is built into the shaders, so taking them away by day would mean building 150 shaders anew at dusk.
 * Instead each pixel leaves early. The picture stays the same. Has to run before the first picture.
 */
export function thriftyLights(): void {
  if (done) return;
  done = true;
  const nothing = 'light.color = vec3( 0.0 ); light.direction = vec3( 0.0, 1.0, 0.0 ); light.visible = false; return;';
  swap('lights_pars_begin', 'vec3 lVector = pointLight.position - geometryPosition;',
    `vec3 lVector = pointLight.position - geometryPosition;
    if ( pointLight.color.r <= 0.0 || ( pointLight.distance > 0.0 && dot( lVector, lVector ) > pointLight.distance * pointLight.distance ) ) { ${nothing} }`);
  swap('lights_pars_begin', 'vec3 lVector = spotLight.position - geometryPosition;', `if ( spotLight.color.r <= 0.0 ) { ${nothing} }\n    vec3 lVector = spotLight.position - geometryPosition;`);
  for (const [loop, own] of [['getPointLightInfo( pointLight, geometryPosition, directLight );', 'point'], ['getSpotLightInfo( spotLight, geometryPosition, directLight );', 'spot']]) {
    const c = THREE.ShaderChunk, at = c.lights_fragment_begin.indexOf(loop), call = 'RE_Direct( directLight', next = c.lights_fragment_begin.indexOf(call, at);
    if (at < 0 || next < 0) throw new Error(`three.js has changed: ${own}`);
    c.lights_fragment_begin = `${c.lights_fragment_begin.slice(0, next)}if ( directLight.visible ) ${c.lights_fragment_begin.slice(next)}`;
  }
  swap('lights_fragment_begin', '( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap', '( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow( directionalShadowMap');
}
