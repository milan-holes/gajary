import * as THREE from 'three';

interface Puff {
  star: THREE.Sprite;
  drops: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  speed: Float32Array;
  t: number;
  size: number;
}

const DROPS = 10;
const LIFE = 0.42;

function starTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.translate(64, 64);
  const glow = g.createRadialGradient(0, 0, 4, 0, 0, 60);
  glow.addColorStop(0, 'rgba(255,255,255,0.95)');
  glow.addColorStop(0.35, 'rgba(255,240,205,0.45)');
  glow.addColorStop(1, 'rgba(255,230,180,0)');
  g.fillStyle = glow;
  g.fillRect(-64, -64, 128, 128);
  g.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 7; i++) {
    const long = i % 2 ? 40 : 60;
    g.rotate((Math.PI * 2) / 7);
    g.beginPath();
    g.moveTo(-3.5, 0);
    g.lineTo(0, -long);
    g.lineTo(3.5, 0);
    g.fill();
  }
  return new THREE.CanvasTexture(c);
}

/** What one sees where a fist or a foot lands: a flash as long as two frames of a film, and a few drops of sweat or dust that fly on. */
export class Impacts {
  public readonly group = new THREE.Group();
  private readonly pool: Puff[] = [];
  private next = 0;

  constructor() {
    const map = starTexture();
    for (let i = 0; i < 4; i++) {
      const star = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false }));
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3));
      const drops = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.045, transparent: true, depthWrite: false }));
      drops.frustumCulled = false;
      star.visible = drops.visible = false;
      this.group.add(star, drops);
      this.pool.push({ star, drops, speed: new Float32Array(DROPS * 3), t: 9, size: 1 });
    }
  }

  /** `yaw`: direction of the blow. `force` about 1. `dust`: from clothes instead of sweat from the face. */
  public add(x: number, y: number, z: number, yaw: number, force: number, dust = false): void {
    const p = this.pool[this.next++ % this.pool.length], at = p.drops.geometry.attributes.position as THREE.BufferAttribute;
    p.t = 0;
    p.size = 0.32 + force * 0.3;
    p.star.position.set(x, y, z);
    p.star.material.rotation = Math.random() * 6;
    for (let i = 0; i < DROPS; i++) {
      at.setXYZ(i, x, y, z);
      const a = yaw + (Math.random() - 0.5) * 1.7, v = (1 + Math.random() * 2.2) * force;
      p.speed.set([Math.sin(a) * v, 0.4 + Math.random() * 1.9, Math.cos(a) * v], i * 3);
    }
    at.needsUpdate = true;
    p.drops.material.color.setHex(dust ? 0xb9ab92 : 0xdfeaf0);
    p.star.visible = p.drops.visible = true;
  }

  public update(dt: number): void {
    for (const p of this.pool) {
      if (p.t >= LIFE) continue;
      p.t += dt;
      const k = p.t / 0.13;
      p.star.visible = k < 1;
      p.star.scale.setScalar(p.size * (0.55 + 0.75 * Math.sqrt(Math.min(1, k))));
      p.star.material.opacity = Math.max(0, 1 - k * k);
      const at = p.drops.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < DROPS; i++) {
        p.speed[i * 3 + 1] -= 9 * dt;
        at.setXYZ(i, at.getX(i) + p.speed[i * 3] * dt, Math.max(0.05, at.getY(i) + p.speed[i * 3 + 1] * dt), at.getZ(i) + p.speed[i * 3 + 2] * dt);
      }
      at.needsUpdate = true;
      p.drops.material.opacity = Math.max(0, 1 - p.t / LIFE);
      p.drops.visible = p.t < LIFE;
    }
  }
}
