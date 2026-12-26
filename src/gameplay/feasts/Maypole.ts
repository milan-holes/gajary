import * as THREE from 'three';
import { accordion, bass, inKroj } from '../../entities/Kroj';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { blob, join, paint, stick } from '../../entities/Shapes';
import { tr } from '../../i18n';
import type { Hint } from '../../ui/Icons';
import { Kit } from '../../world/Kit';
import { FEASTS } from '../Calendar';
import { Scene, type Actor, type FeastHost } from './Scene';
import { beerTable, grill } from './Props';

/** The hole in the lawn between the church and the community hall. The lawn is measured, the spot on it is a guess. */
export const HOLE = { x: 52.2, z: -1.4 };
/** Metres of the pole above the ground (estimated in the pictures of Gajarské noviny), and the way it lies before it is raised. */
const TALL = 15, LIES = 0.1;
export const START = 17;
/** Hours it takes when nobody helps, and what one heave of the player adds. */
const ALONE = 1.4, HEAVE = 0.07;

/** How far up, 0 … 1, at that hour with that many heaves. */
export const raised = (hour: number, heaves: number): number => (hour < START ? 0 : Math.min(1, (hour - START) / ALONE + heaves * HEAVE));

export class Maypole extends Scene {
  public heaves = 0;
  private readonly pole = new THREE.Group();
  private readonly ribbons: THREE.Mesh[] = [];
  private readonly props: THREE.Mesh[] = [];
  private men: Actor[] = [];
  private ring: Actor[] = [];
  private up = 0;
  private cheered = false;

  constructor(host: FeastHost) {
    super(host, FEASTS.find((f) => f.id === 'maj')!, HOLE);
    const paintwork = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const parts = [stick([0, -1.2, 0], [0, TALL, 0], 0.15, 0.07, 0xd9b77c, 10)];
    for (let i = 0; i < 6; i++) parts.push(paint(new THREE.CylinderGeometry(0.02, 0.85 - i * 0.12, 0.75, 9, 1, true).translate(0, TALL - 1.4 + i * 0.42, 0), i % 2 ? 0x2f5b2c : 0x3a6d35));
    // Wreath below the green top
    parts.push(paint(new THREE.TorusGeometry(0.55, 0.09, 7, 18).rotateX(Math.PI / 2).translate(0, TALL - 2.1, 0), 0x3f7a39));
    for (let i = 0; i < 8; i++) parts.push(blob(0.07, 0.07, 0.07, [Math.cos(i * 0.785) * 0.6, TALL - 2.05, Math.sin(i * 0.785) * 0.6], [0xc9302c, 0xf5f3ec, 0xf0c23a, 0x2f62ad][i % 4], 6));
    const trunk = new THREE.Mesh(join(parts), paintwork);
    trunk.castShadow = true;
    this.pole.add(trunk);
    [0xc9302c, 0xf5f3ec, 0x2f62ad, 0xf0c23a, 0xc9302c, 0x3c9a55, 0xf5f3ec, 0xc83a78].forEach((c, i) => {
      const long = 3.2 + (i % 3) * 0.6, m = new THREE.Mesh(new THREE.PlaneGeometry(0.09, long, 1, 6).translate(0, -long / 2, 0), new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
      m.position.set(Math.cos(i * 0.785) * 0.56, TALL - 2.1, Math.sin(i * 0.785) * 0.56);
      this.ribbons.push(m);
      this.pole.add(m);
    });
    this.pole.position.set(HOLE.x, 0, HOLE.z);
    this.pole.rotation.y = LIES;
    this.group.add(this.pole);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(paint(new THREE.CylinderGeometry(0.03, 0.036, 1, 6).translate(0, 0.5, 0), 0xb08a55), paintwork);
      this.props.push(m);
      this.group.add(m);
    }

    const kit = new Kit();
    kit.at(HOLE.x, HOLE.z, 0).cyl(0.6, 0.5, 0.12, 0, 0, 0, 0x6d5840, 12);
    const trestle = kit.at(HOLE.x + Math.sin(LIES) * 9, HOLE.z + Math.cos(LIES) * 9, LIES);
    for (const s of [-1, 1]) trestle.bar([-s * 0.45, 0, 0], [s * 0.2, 1.05, 0], 0.045, 0x8a6a42);
    beerTable(kit, 59.5, 8.5, 0.24);
    beerTable(kit, 58.6, 12.2, 0.24);
    grill(kit, 57.3, -17.5, 1.35);
    this.group.add(kit.build(1, true));
    this.wall(56.6, -18.6, 58.4, -16.6, 0.8, 1.1);
    for (const [x, z] of [[59.5, 8.5], [58.6, 12.2]]) this.wall(x - 0.8, z, x + 0.8, z, 0.8, 0.8);
  }

  /** Free once it stands: nothing to trip over but the pole. */
  private get stands(): boolean {
    return this.up >= 1;
  }

  protected people(): void {
    this.men = [];
    this.ring = [];
    for (let i = 0; i < 6; i++) this.men.push(this.actor(inKroj(i + 20, false), HOLE.x, HOLE.z, 0));
    for (let i = 0; i < 6; i++) this.ring.push(this.actor(inKroj(i + 40, true), HOLE.x + 3, HOLE.z, 0));
    const box = inKroj(61, false), low = inKroj(62, false), fiddle = bass();
    box.attach('spine', accordion());
    this.actor(box, 58.4, -7.2, -1.3, 'play');
    const b = this.actor(low, 59.4, -8.9, -1.1, 'bass');
    fiddle.position.set(b.x - 0.42, 0, b.z + 0.24);
    fiddle.rotation.y = -1.1;
    this.group.add(fiddle);
    this.fiddle = fiddle;
    [[60.4, -2.4], [61, -0.8], [60.6, 3], [61.4, 4.2], [59.6, -4.6]].forEach(([x, z], i) => this.actor(new Humanoid(villagerLook(300 + i)), x, z, -1.6, i % 2 ? 'chat' : 'clap'));
    [[59.2, 9.35], [59.9, 7.65]].forEach(([x, z], i) => this.actor(new Humanoid({ ...villagerLook(320 + i * 2), lap: true }), x, z, i ? 0.2 : Math.PI + 0.2, 'sit'));
    this.actor(new Humanoid({ ...villagerLook(330), top: 0xf4f3ee, accent: 0xb23a3a }), 56.2, -17.2, 1.35, 'chat');
  }

  private fiddle: THREE.Object3D | null = null;

  protected step(dt: number, hour: number, me: { x: number; z: number }): void {
    // Nobody holds it, nobody lifts it: after a brawl it stays as it is until the men are back
    const goal = this.men.length && this.men.every((m) => m.away) ? this.up : raised(hour, this.heaves);
    // Not in one jump after the clock was moved on, but only if somebody watches
    this.up = Math.hypot(me.x - HOLE.x, me.z - HOLE.z) > 150 ? goal : this.up + Math.min(goal - this.up, dt * 0.045 * (goal - this.up > 0.3 ? 4 : 1));
    if (this.fiddle) this.fiddle.visible = this.cast.length > 0;
    const angle = 0.062 + THREE.MathUtils.smoothstep(this.up, 0, 1) * (Math.PI / 2 - 0.062) + (this.stands ? 0 : Math.sin(this.time * 3.2) * 0.004 * Number(this.up > 0));
    this.pole.rotation.set(0, LIES, 0);
    this.pole.rotateX(Math.PI / 2 - angle);
    // Ribbons hang down whichever way the pole leans, and blow a little
    this.ribbons.forEach((r, i) => r.rotation.set(-(Math.PI / 2 - angle) + Math.sin(this.time * 1.6 + i) * 0.1, 0, Math.cos(this.time * 1.3 + i * 2) * 0.12 + 0.1));
    if (this.stands && !this.cheered) {
      this.cheered = true;
      if (Math.hypot(me.x - HOLE.x, me.z - HOLE.z) < 60) {
        this.host.sound('done');
        if (this.heaves) this.host.earn(30);
        this.host.banner(tr('MÁJ STOJÍ! 🌲', 'THE MAYPOLE IS UP! 🌲'), this.heaves ? tr('Bez teba by to nešlo • + €30', 'They could not have done it without you • + €30') : tr('Teraz sa tancuje', 'Now everybody dances'), 3600);
      }
    }
    const s = Math.sin(LIES), c = Math.cos(LIES), at = (left: number, on: number) => ({ x: HOLE.x + c * left + s * on, z: HOLE.z - s * left + c * on });
    this.men.forEach((m, i) => {
      const prop = this.props[i];
      prop.visible = this.up > 0.02 && !this.stands && !m.away;
      if (this.stands) return this.circle(m, i * 2 + 1, dt);
      const d = 4.5 + Math.floor(i / 2) * 2.6, touch = Math.min(d, 4.7 / Math.max(0.05, Math.sin(angle)));
      const high = Math.max(1.15, touch * Math.sin(angle)), ground = touch * Math.cos(angle) + (high > 2 ? (high - 1.4) * 0.45 : 0), side = (i % 2 ? 1 : -1) * (0.45 + Math.max(0, high - 1.9) * 0.1);
      const p = at(side, ground);
      Object.assign(m, { ...p, yaw: LIES + Math.PI, act: this.up > 0 ? 'lift' : i % 2 ? 'chat' : 'stand' });
      const hand = new THREE.Vector3(p.x - s * 0.4, high > 2 ? 1.25 : 0.3, p.z - c * 0.4), end = new THREE.Vector3(at(0, touch * Math.cos(angle)).x, high, at(0, touch * Math.cos(angle)).z), long = hand.distanceTo(end);
      prop.position.copy(hand);
      prop.scale.set(1, long, 1);
      prop.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, end.sub(hand).normalize());
    });
    this.ring.forEach((g, i) => {
      if (this.stands) return this.circle(g, i * 2, dt);
      // The girls dress the top until it goes up
      const p = this.up > 0 ? { x: 57.2 + (i % 2) * 0.8, z: 0.5 + i * 0.95 } : at((i % 2 ? 1 : -1) * 0.85, TALL - 3.4 + Math.floor(i / 2) * 1.1);
      Object.assign(g, { ...p, act: this.up > 0 ? 'clap' : 'chat' });
      if (this.up > 0) this.face(g, HOLE.x, HOLE.z, dt);
      else g.yaw = LIES + (i % 2 ? -Math.PI / 2 : Math.PI / 2);
    });
  }

  /** Round the pole, now one way and now the other. */
  private circle(a: Actor, i: number, dt: number): void {
    const n = this.men.length + this.ring.length, turn = Math.sin(this.time * 0.18) * 5 + (i / n) * Math.PI * 2, r = 3.3;
    Object.assign(a, { x: HOLE.x + Math.cos(turn) * r, z: HOLE.z + Math.sin(turn) * r, act: Math.floor(this.time / 6) % 3 === 2 ? 'cheer' : 'dance' });
    this.face(a, HOLE.x, HOLE.z, dt * 3);
  }

  private get within(): boolean {
    return this.host.hour >= this.feast.from && this.host.hour < this.feast.to;
  }

  private reachable(x: number, z: number): boolean {
    const on = (x - HOLE.x) * Math.sin(LIES) + (z - HOLE.z) * Math.cos(LIES), off = Math.abs((x - HOLE.x) * Math.cos(LIES) - (z - HOLE.z) * Math.sin(LIES));
    return this.within && (this.stands ? Math.hypot(x - HOLE.x, z - HOLE.z) < 6 : off < 3 && on > -2 && on < TALL + 1);
  }

  public prompt(x: number, z: number): Hint | null {
    if (!this.reachable(x, z)) return null;
    if (this.stands) return { use: 'maypole', text: tr('Zatancovať si pod májom', 'Dance under the maypole') };
    return this.host.hour < START ? { use: 'maypole', text: tr('Priviazať stuhu (máj sa dvíha o 17:00)', 'Tie a ribbon (it goes up at 17:00)') } : { use: 'muscle', text: tr('Hej-rup! Podoprieť máj', 'Heave-ho! Push the maypole') };
  }

  public use(x: number, z: number): boolean {
    if (!this.reachable(x, z)) return false;
    const { host } = this;
    if (this.stands) host.peds.act = { pose: (b, t) => b.dance(t, Math.floor(t / 3) % 2 === 1), left: 9 };
    else if (host.hour < START) {
      host.sound('chime');
      host.setHour(START);
      host.banner(tr('STUHY SÚ UVIAZANÉ', 'THE RIBBONS ARE TIED'), tr('Chlapi, ide sa na to!', 'Men, here we go!'), 2200);
    } else {
      this.heaves++;
      host.sound('heave');
      host.peds.act = { pose: (b, t) => b.lift(1, t), left: 1.1 };
    }
    return true;
  }

  protected lines(hour: number): { who: Actor; text: string }[] {
    if (!this.men.length) return [];
    if (this.stands) return [{ who: this.ring[0], text: tr('Tancuj, tancuj, vykrúcaj!', 'Dance, dance, spin around!') }, { who: this.men[2], text: tr('Tento rok je vyšší ako u susedov!', 'This year it is taller than the neighbours’!') }];
    if (hour < START) return [{ who: this.ring[1], text: tr('Ešte červenú stuhu, tá tu chýba!', 'One more red ribbon, that one is missing!') }, { who: this.men[1], text: tr('O piatej ho dvíhame.', 'We raise it at five.') }];
    return [{ who: this.men[0], text: tr('Hej – rup!', 'Heave – ho!') }, { who: this.men[3], text: tr('Drž, drž! A ešte raz!', 'Hold it, hold it! Once more!') }, { who: this.men[5], text: tr('Pomaly, nech nám nespadne!', 'Slowly, or it will come down!') }];
  }

  public close(): void {
    super.close();
    this.men = [];
    this.ring = [];
    if (this.fiddle) this.group.remove(this.fiddle);
    this.fiddle = null;
    Object.assign(this, { heaves: 0, up: 0, cheered: false });
  }
}
