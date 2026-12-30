import * as THREE from 'three';
import { gendered } from '../../entities/Characters';
import { blob, join, leaf, paint, stick, type P3 } from '../../entities/Shapes';
import { tr } from '../../i18n';
import { setSettings, settings, touchOn } from '../../settings';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import type { GajaryWorld } from '../../world/GajaryWorld';
import { feastOn } from '../Calendar';
import type { JobHost } from './Job';
import { DONE, FINDS, HEAD, PER_CLUMP, PLACE_BONUS, POWER, STUBBLE, TALL, cuts, height, readMown, writeMown } from './WeedRules';

interface Clump { x: number; z: number; y: number; yaw: number; size: number; kind: 0 | 1 }
export interface Patch { x: number; z: number; label: string; street: string; clumps: Clump[]; cut: Set<Clump> }

/** Places in the village, metres between two of them, and clumps a place needs to be worth it. */
const PLACES = 16, APART = 105, LEAST = 34;
/** Drawn within this distance, m, and how many clumps at most. */
const SEEN = 120, MOST = 420;
/** Radians a second of the swing from side to side. */
const SWEEP = 7.5;
const CLOTH = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();

const roll = (a: number, b: number): number => Math.abs(Math.sin(a * 127.1 + b * 311.7) * 43758.5453) % 1;

/**
 * Where the weeds stand: on the verges between road and fences, never on anything paved, in a yard, or in front of a gate. That these very places are overgrown is
 * invented; the verges themselves are those of the map.
 */
export function overgrown(world: GajaryWorld): Patch[] {
  const out: Patch[] = [], gates = world.gates.list.map(({ a, b }) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1]) / 2 + 2.6] as const);
  const free = (x: number, z: number, from: { x: number; z: number }): boolean => {
    if (world.pavingHeight(x, z) > 0.06 || world.hill(x, z) > 0.05 || world.index.buildingAt(x, z, 1) || world.lakes.under(x, z) || world.resolveCircleCollision(x, z, 0.45).hit) return false;
    if (world.index.nearestRoad(x, z, 7, () => true, 0.5)) return false;
    // The way in at a gate stays clear
    if (gates.some(([gx, gz, r]) => Math.hypot(gx - x, gz - z) < r)) return false;
    // On this side of the fence
    for (let k = 0.2; k < 1; k += 0.2) if (world.index.fenceNear(from.x + (x - from.x) * k, from.z + (z - from.z) * k, 0.25)) return false;
    return true;
  };
  // In a fixed order that jumps about the village, so that no street gets them all
  const roads = world.mapData.roads.filter((r) => r.drivable && r.name).map((r, i) => ({ r, n: roll(r.id % 9973, i) })).sort((a, b) => a.n - b.n);
  for (const { r, n } of roads) {
    if (out.length >= PLACES) break;
    let best: Patch | null = null;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
      for (let s = 8; s < len - 8; s += 9) for (const side of [1, -1]) {
        const cx = ax + ux * s, cz = az + uz * s;
        if (out.some((p) => Math.hypot(p.x - cx, p.z - cz) < APART)) continue;
        const clumps: Clump[] = [], nx = -uz * side, nz = ux * side;
        for (let u = -5; u <= 5; u += 0.72) for (let v = 1; v <= 5.2; v += 0.7) {
          const q = roll(u * 7 + s, v * 3 + i + side), w = roll(v + s, u * 5 - i), off = r.width / 2 + v + (w - 0.5) * 0.4;
          // Ragged at the edges
          if ((u / 5.4) ** 2 + ((v - 3) / 2.7) ** 2 > 0.75 + q * 0.4) continue;
          const on = u + (q - 0.5) * 0.45, x = cx + ux * on + nx * off, z = cz + uz * on + nz * off;
          if (free(x, z, { x: cx + ux * on, z: cz + uz * on })) clumps.push({ x, z, y: 0, yaw: q * 6.28, size: 0.78 + w * 0.5, kind: q > 0.68 ? 1 : 0 });
        }
        if (clumps.length < LEAST || clumps.length <= (best?.clumps.length ?? 0)) continue;
        const x = clumps.reduce((t, c) => t + c.x, 0) / clumps.length, z = clumps.reduce((t, c) => t + c.z, 0) / clumps.length;
        best = { x, z, street: r.name, label: r.name, clumps, cut: new Set() };
      }
      if (best && n < 0.5) break;
    }
    if (best) out.push(best);
  }
  return out;
}

/** Tall grass with ears, or nettles and a thistle; the foot at 0, about 1.2 m high. */
function tuft(kind: 0 | 1): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < (kind ? 5 : 13); i++) {
    const a = i * 2.4, r = 0.05 + roll(i, 3) * 0.24, h = (kind ? 0.85 : 0.72) + roll(i, 5) * 0.5, lean = 0.1 + roll(i, 7) * 0.24;
    const foot: P3 = [Math.cos(a) * r, 0, Math.sin(a) * r], tip: P3 = [foot[0] + Math.cos(a) * lean, h, foot[2] + Math.sin(a) * lean], w = 0.022;
    if (!kind) {
      const mid: P3 = [(foot[0] * 2 + tip[0]) / 3, h * 0.55, (foot[2] * 2 + tip[2]) / 3];
      parts.push(leaf([[foot[0] - w * Math.sin(a), 0, foot[2] + w * Math.cos(a)], [mid[0] - w * Math.sin(a), mid[1], mid[2] + w * Math.cos(a)], tip, [mid[0] + w * Math.sin(a), mid[1], mid[2] - w * Math.cos(a)], [foot[0] + w * Math.sin(a), 0, foot[2] - w * Math.cos(a)]], [0x6f9a3c, 0x86a845, 0x5c8534, 0xa8a558][i % 4]));
      if (i % 3 === 0) parts.push(blob(0.018, 0.075, 0.018, [tip[0], h, tip[2]], 0xb7a565, 5));
      continue;
    }
    parts.push(stick(foot, tip, 0.011, 0.007, 0x4f7a34, 4));
    for (let k = 1; k < 5; k++) for (const s of [1, -1]) {
      const at = k / 5, b = a + k * 1.57 + (s > 0 ? 0 : Math.PI), l = 0.17 * (1.15 - at * 0.7), x = foot[0] + (tip[0] - foot[0]) * at, z = foot[2] + (tip[2] - foot[2]) * at, y = h * at + 0.05;
      parts.push(leaf([[x, y, z], [x + Math.cos(b + 0.45) * l * 0.55, y + 0.02, z + Math.sin(b + 0.45) * l * 0.55], [x + Math.cos(b) * l, y - 0.05, z + Math.sin(b) * l], [x + Math.cos(b - 0.45) * l * 0.55, y + 0.02, z + Math.sin(b - 0.45) * l * 0.55]], i === 2 ? 0x7d9a6a : 0x3f7030));
    }
    if (i === 2) parts.push(blob(0.045, 0.05, 0.045, [tip[0], h + 0.03, tip[2]], 0x5b7a45, 7), blob(0.04, 0.035, 0.04, [tip[0], h + 0.08, tip[2]], 0xa34f9e, 7));
  }
  return join(parts);
}

/** Motor behind the hip, long tube, guard and head. The origin is the hip; +Z ahead. Tilted so that the head is just above the ground. */
function cutter(): { root: THREE.Group; head: THREE.Mesh } {
  const root = new THREE.Group(), end: P3 = [0, -0.86, HEAD.ahead - 0.1], tube = 0xd9dcdf, orange = 0xe8641b;
  root.add(new THREE.Mesh(join([
    stick([0, 0.2, -0.32], end, 0.014, 0.014, tube, 8),
    paint(new THREE.BoxGeometry(0.17, 0.2, 0.24).translate(0, 0.26, -0.42), orange), paint(new THREE.BoxGeometry(0.19, 0.09, 0.16).translate(0, 0.13, -0.42), 0x2a2c2f),
    blob(0.055, 0.055, 0.055, [0.09, 0.3, -0.42], 0x2a2c2f), stick([-0.24, 0.14, 0.4], [0.24, 0.14, 0.4], 0.012, 0.012, 0x2a2c2f, 6), stick([0, -0.2, 0.4], [0, 0.14, 0.4], 0.012, 0.012, 0x2a2c2f, 6),
    stick([-0.24, 0.14, 0.4], [-0.24, 0.2, 0.3], 0.018, 0.018, 0x16181a, 6), stick([0.24, 0.14, 0.4], [0.24, 0.2, 0.3], 0.018, 0.018, 0x16181a, 6),
    paint(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 10, 1, false, Math.PI * 0.6, Math.PI * 0.8).translate(0, end[1] + 0.03, end[2]), 0x1d1f21),
  ]), CLOTH));
  const head = new THREE.Mesh(join([paint(new THREE.CylinderGeometry(0.05, 0.055, 0.05, 10), orange), paint(new THREE.BoxGeometry(0.62, 0.006, 0.006), 0xe9f04a), paint(new THREE.BoxGeometry(0.006, 0.006, 0.62), 0xe9f04a)]), CLOTH);
  head.position.set(end[0], end[1] - 0.03, end[2]);
  root.add(head);
  return { root, head };
}

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; spin: number }

/** The brush cutter: tall weeds at the edge of the streets, paid for by the municipality. They grow again within a few days. */
export class Weeds {
  public readonly group = new THREE.Group();
  public running = false;
  public readonly patches: Patch[];
  /** 0 … 1 how hard the motor works at the moment; null while it is off. */
  public load: number | null = null;
  private readonly mown: Map<number, number>;
  private readonly crowds: THREE.InstancedMesh[];
  private readonly chips: THREE.InstancedMesh;
  private readonly bits: Bit[] = [];
  private readonly tool = cutter();
  private swing = 0;
  private time = 0;
  private wait = 0;
  private earned = 0;
  private clumps = 0;
  private places = 0;
  private power = 0;
  private quiet = 4;
  /** Led there by the map. */
  private led: Patch | null = null;

  constructor(private readonly host: JobHost) {
    this.patches = overgrown(host.world);
    for (const p of this.patches) for (const c of p.clumps) c.y = host.world.floorHeight(c.x, c.z);
    this.mown = readMown(settings.mown, this.patches.length);
    this.crowds = ([0, 1] as const).map((k) => {
      const m = new THREE.InstancedMesh(tuft(k), CLOTH, MOST);
      m.setColorAt(0, C.setHex(0xffffff));
      m.count = 0;
      m.frustumCulled = false;
      m.receiveShadow = true;
      return m;
    });
    this.chips = new THREE.InstancedMesh(leaf([[-0.03, 0, 0], [0, 0.012, 0.03], [0.03, 0, 0], [0, -0.012, -0.03]], 0x7ea043), CLOTH, 70);
    this.chips.count = 0;
    this.chips.frustumCulled = false;
    this.tool.root.visible = false;
    this.group.add(...this.crowds, this.chips, this.tool.root);
  }

  private get winter(): boolean {
    return feastOn(this.host.day).season === 'winter';
  }

  /** 0 … 1 */
  public tallness(p: Patch): number {
    return height(this.host.day, this.mown.get(this.patches.indexOf(p)));
  }

  public ripe(p: Patch): boolean {
    return !this.winter && this.tallness(p) >= TALL;
  }

  /** For the map. */
  public get marks(): { x: number; z: number }[] {
    return this.patches.filter((p) => this.ripe(p));
  }

  private at(x: number, z: number, r = 7): Patch | null {
    return this.patches.find((p) => Math.hypot(p.x - x, p.z - z) < r && this.ripe(p)) ?? null;
  }

  public prompt(x: number, z: number): Hint | null {
    if (this.running) return { use: 'weeds', text: tr('Odložiť krovinorez', 'Put the brush cutter away') };
    const p = this.at(x, z);
    return p ? { use: 'weeds', text: `${tr('Pokosiť burinu krovinorezom', 'Clear the weeds with the brush cutter')} (≈ €${p.clumps.length * PER_CLUMP + PLACE_BONUS})` } : null;
  }

  public use(x: number, z: number): boolean {
    if (!this.prompt(x, z)) return false;
    if (this.running) {
      this.stop();
      return true;
    }
    const { host } = this;
    if (host.occupied) {
      host.banner(tr('NAJPRV DOKONČI, ČO ROBÍŠ', 'FINISH WHAT YOU ARE DOING FIRST'), tr('Burina počká. Tá čaká od jari.', 'The weeds will wait. They have been waiting since spring.'), 1800);
      return true;
    }
    this.running = true;
    this.earned = this.clumps = this.places = 0;
    this.led = this.at(x, z);
    host.sound('heave');
    host.track('weeds_start');
    host.banner(tr('KROVINOREZ V RUKÁCH', 'BRUSH CUTTER IN HAND'), touchOn() ? tr('Choď do buriny, struna kosí sama', 'Walk into the weeds, the line cuts by itself') : tr('Choď do buriny, struna kosí sama. [X] = koniec', 'Walk into the weeds, the line cuts by itself. [X] = stop'), 4200);
    return true;
  }

  public stop(quiet = false): void {
    if (!this.running) return;
    this.running = this.tool.root.visible = false;
    this.load = null;
    this.host.peds.carrying = null;
    if (this.led) this.host.lead(null);
    this.led = null;
    this.host.track('weeds_end', { clumps: this.clumps });
    if (!quiet) this.host.banner(tr('KROVINOREZ JE VYPNUTÝ', 'THE BRUSH CUTTER IS OFF'), this.clumps ? tr(`Zarobené €${this.earned}. V ušiach ti bude hučať do večera.`, `Earned €${this.earned}. Your ears will hum until the evening.`) : tr('Ani steblo? To sme už zažili aj na VPP.', 'Not a single blade? Public works have seen that before.'), 3200);
  }

  public update(dt: number, me: { x: number; z: number }): void {
    this.time += dt;
    if (this.running) this.work(dt);
    this.fall(dt);
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.4;
    this.draw(me);
  }

  private work(dt: number): void {
    const { host, tool } = this, s = host.peds.state, on = host.free && host.peds.depth < 0.3 && host.world.roomAt(s.x, s.z) === null;
    tool.root.visible = on;
    host.peds.carrying = on ? 'cutter' : null;
    if (!on) {
      this.load = null;
      return;
    }
    this.swing = Math.sin(this.time * SWEEP);
    host.peds.sweep = this.swing;
    const yaw = s.yaw + this.swing * HEAD.sweep, y = host.world.floorHeight(s.x, s.z), side = -0.2;
    tool.root.position.set(s.x + Math.cos(s.yaw) * side, Math.max(y, s.y) + 0.98, s.z - Math.sin(s.yaw) * side);
    tool.root.rotation.set(0, yaw, 0);
    tool.head.rotation.y += dt * 46;
    let hit = 0;
    this.power = Math.min(POWER.most, this.power + dt * POWER.rate);
    for (const p of this.patches) {
      if (Math.hypot(p.x - s.x, p.z - s.z) > 9 || !this.ripe(p)) continue;
      for (const c of p.clumps) {
        if (this.power < 1) break;
        if (p.cut.has(c) || !cuts(s, s.yaw, this.swing, c)) continue;
        p.cut.add(c);
        this.power--;
        hit++;
        this.spray(c);
      }
      if (hit) this.paid(p, hit);
    }
    this.load = Math.max(hit ? 1 : 0, (this.load ?? 0) - dt * 1.6);
    if (hit) this.wait = 0;
    this.quiet -= dt;
    if (this.quiet > 0 || (this.load ?? 0) < 0.2) return;
    this.quiet = 11 + Math.random() * 10;
    const who = [...host.peds.everybody()].find((q) => q.role === 'villager' && q.mood === 'calm' && q.saying <= 0 && q.knockedDown <= 0 && Math.hypot(q.x - s.x, q.z - s.z) < 11);
    if (who) host.peds.speak(who, REMARKS()[Math.floor(Math.random() * 6)]);
  }

  private paid(p: Patch, hit: number): void {
    const { host } = this;
    host.earn(hit * PER_CLUMP);
    this.earned += hit * PER_CLUMP;
    this.clumps += hit;
    if (p.cut.size < p.clumps.length * DONE) {
      if (Math.random() > 0.012 * hit) return;
      const f = FINDS[Math.floor(Math.random() * FINDS.length)];
      host.earn(f.euros);
      this.earned += f.euros;
      host.sound(f.euros < 0 ? 'thud' : 'pickup');
      return host.banner(f.euros ? `${f.euros > 0 ? '+' : '-'} €${Math.abs(f.euros)}` : tr('V BURINE NIEČO BOLO', 'THERE WAS SOMETHING IN THE WEEDS'), tr(f.sk, f.en), 2800);
    }
    this.mown.set(this.patches.indexOf(p), host.day);
    setSettings({ mown: writeMown(this.mown) });
    p.cut.clear();
    host.earn(PLACE_BONUS);
    this.earned += PLACE_BONUS;
    this.places++;
    host.sound('done');
    host.track('weeds_place');
    const next = this.patches.filter((q) => this.ripe(q)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] ?? null;
    this.led = next;
    host.lead(next && { x: next.x, z: next.z, label: next.label, street: next.street });
    host.banner(tr('POKOSENÉ AKO PRED VOĽBAMI!', 'MOWN AS IF BEFORE AN ELECTION!'), `+ €${PLACE_BONUS} ${tr('prémia', 'bonus')} • ${next ? `${tr('ďalšia burina', 'more weeds')}: ${next.label}` : tr('viac jej dnes nie je. O pár dní narastie.', 'that is all for today. It will be back in a few days.')}`, 4600);
    // Nothing left to do: no need to carry it about
    if (!next) this.stop(true);
  }

  /** Green bits fly to the side the head is moving to. */
  private spray(c: Clump): void {
    const s = this.host.peds.state, way = s.yaw + (Math.cos(this.time * SWEEP) > 0 ? 1.3 : -1.3);
    for (let i = 0; i < 5; i++) {
      if (this.bits.length >= 70) this.bits.shift();
      const a = way + (Math.random() - 0.5) * 1.6, v = 1.5 + Math.random() * 3.2;
      this.bits.push({ x: c.x, y: c.y + 0.1 + Math.random() * 0.5, z: c.z, vx: Math.sin(a) * v, vy: 1.6 + Math.random() * 2.6, vz: Math.cos(a) * v, t: 0, spin: Math.random() * 9 });
    }
  }

  private fall(dt: number): void {
    if (!this.bits.length && !this.chips.count) return;
    let n = 0;
    for (const b of [...this.bits]) {
      b.t += dt;
      if (b.t > 1.4) {
        this.bits.splice(this.bits.indexOf(b), 1);
        continue;
      }
      b.vy -= 9 * dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.y = Math.max(0.03, b.y + b.vy * dt);
      this.chips.setMatrixAt(n++, M.makeRotationFromEuler(new THREE.Euler(b.spin + b.t * 9, b.spin * 2, b.t * 7)).setPosition(b.x, b.y, b.z));
    }
    this.chips.count = n;
    this.chips.instanceMatrix.needsUpdate = true;
  }

  private draw(me: { x: number; z: number }): void {
    const n = [0, 0], { winter } = this;
    for (const p of this.patches) {
      if (Math.hypot(p.x - me.x, p.z - me.z) > SEEN) continue;
      const tall = this.tallness(p) * (winter ? 0.45 : 1);
      for (const c of p.clumps) {
        if (n[c.kind] >= MOST) break;
        const h = p.cut.has(c) ? STUBBLE : tall;
        M.compose(P.set(c.x, c.y, c.z), Q.setFromAxisAngle(UP, c.yaw), S.set(c.size, c.size * h, c.size));
        this.crowds[c.kind].setMatrixAt(n[c.kind], M);
        // Dry in winter, pale where it was cut
        this.crowds[c.kind].setColorAt(n[c.kind]++, C.setHex(winter ? 0xc9a878 : h < 0.3 ? 0xf0e6b0 : 0xffffff));
      }
    }
    this.crowds.forEach((m, k) => {
      m.count = n[k];
      m.visible = n[k] > 0;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor!.needsUpdate = true;
    });
  }

  public get goal(): { x: number; z: number } | null {
    return this.running ? this.led : null;
  }

  public panel(): PanelState | null {
    if (!this.running) return null;
    const me = this.host.peds.state, p = this.at(me.x, me.z, 12);
    return {
      title: tr('Krovinorez', 'Brush cutter'), line: `${p ? `${Math.round((p.cut.size / p.clumps.length) * 100)} % • ` : ''}€${this.earned}`,
      note: p ? tr('Choď burinou, struna máva sama', 'Walk through the weeds, the line swings by itself') : this.led ? `${tr('Ďalšia burina', 'More weeds')}: ${this.led.label}` : tr(`${gendered('Pokosil', 'Pokosila')} si všetko`, 'You have cut it all'),
    };
  }
}

/** Invented, like everything the villagers say. */
const REMARKS = (): string[] => [
  tr('Konečne niekto! Ja tu už hľadám sliepku od mája.', 'At last! I have been looking for a hen in there since May.'), tr('A pred mojím domom kedy?', 'And when is it the turn of my house?'),
  tr('V nedeľu sa nekosí! …Aha, nie je nedeľa.', 'No mowing on Sundays! …Oh, it is not Sunday.'), tr('Pozor na tulipány! To je jedno, že tam nie sú.', 'Mind the tulips! Never mind that there are none.'),
  tr('Za nás sa to spásalo kozou.', 'In our day a goat did that.'), tr('Čo?! Nepočujem ťa, kosíš!', 'What?! I cannot hear you, you are mowing!'),
];
