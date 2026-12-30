import * as THREE from 'three';
import { BEAT } from '../../entities/Moves';
import { Humanoid, villagerLook, type Look } from '../../entities/Humanoid';
import { blob, join, paint, stick } from '../../entities/Shapes';
import { heroName } from '../../entities/Characters';
import { tr } from '../../i18n';
import type { Hint } from '../../ui/Icons';
import { Kit } from '../../world/Kit';
import type { FeastId } from '../Calendar';
import type { Act, Actor, FeastHost } from './Scene';

export type BandId = 'yamaha' | 'tiptop' | 'csakova';
export type Part = 'kick' | 'snare' | 'hat' | 'bass' | 'keys' | 'guitar' | 'lead' | 'voice';

/** In the park across the lane from the community hall, where the pictures of the Fičák show the stage; its front looks at the lane. The size is a guess. */
export const PODIUM = { x: 51.2, z: 5.5, yaw: 1.4, w: 8.6, d: 5, h: 0.95 };
/** From the middle of the podium, `a` metres to its left and `b` ahead, to a place in the village. */
export const fromStage = (a: number, b: number): { x: number; z: number } => ({ x: PODIUM.x + Math.cos(PODIUM.yaw) * a + Math.sin(PODIUM.yaw) * b, z: PODIUM.z - Math.sin(PODIUM.yaw) * a + Math.cos(PODIUM.yaw) * b });

type Role = { act: Act; x: number; z: number; look: Partial<Look>; thing?: 'mic' | 'guitar' | 'bass' };
export interface Band {
  name: string;
  bpm: number;
  /** Semitones above C3, one for every bar of eight steps; and whether the chord is minor. */
  chords: [root: number, minor?: boolean][];
  /** Eight steps a bar over all chords: semitones above C4, `null` a rest. Tunes of our own, none of a real song. */
  tune: (number | null)[];
  sings: Part;
  /** Which steps of the bar each part plays. */
  beat: Partial<Record<Part, number[]>>;
  roles: Role[];
}

const _ = null;
/** Asked for by the user. All three really exist; how they look and sound here is made up, and nobody on the stage is anybody's portrait. */
export const BANDS: Record<BandId, Band> = {
  yamaha: {
    name: 'DUO YAMAHA', bpm: 132, chords: [[0], [0], [7], [0], [5], [0], [7], [0]], sings: 'lead',
    tune: [4, _, 7, 7, 9, _, 7, _, 4, _, 0, 2, 4, _, _, _, 2, _, 5, 5, 7, _, 5, _, 4, 5, 4, 2, 0, _, _, _, 9, _, 9, 12, 9, _, 5, _, 7, _, 7, 9, 7, _, 4, _, 5, 4, 2, _, 7, _, -1, _, 0, _, 4, _, 0, _, _, _],
    beat: { kick: [0, 4], snare: [2, 6], hat: [1, 3, 5, 7], bass: [0, 4], keys: [2, 6] },
    roles: [{ act: 'keys', x: -1.5, z: 0.4, look: { build: 'm', height: 1.78, hairStyle: 'short', hair: 0x4a3a2a, top: 0x7a1f3d, accent: 0xf4f1e8, bottoms: 0x15161a } }, { act: 'keys', x: 1.5, z: 0.4, look: { build: 'm', height: 1.72, hairStyle: 'short', hair: 0x8a8378, beard: true, top: 0x7a1f3d, accent: 0xf4f1e8, bottoms: 0x15161a } }],
  },
  tiptop: {
    name: 'TIP TOP BAND', bpm: 120, chords: [[9, true], [5], [0], [7]], sings: 'voice',
    tune: [9, _, 9, 12, _, 11, 9, _, 9, _, 5, _, 7, 9, _, _, 7, _, 4, 7, _, 9, 7, _, 7, 6, 7, _, 11, _, 7, _],
    beat: { kick: [0, 3, 4], snare: [2, 6], hat: [0, 1, 2, 3, 4, 5, 6, 7], bass: [0, 1, 3, 4, 5, 7], guitar: [0, 3, 6], keys: [0] },
    roles: [
      { act: 'sing', x: 0, z: 1.4, look: { build: 'm', height: 1.82, hairStyle: 'short', hair: 0x2a2320, top: 0x1c1d22, accent: 0xb3202c, bottoms: 0x26334a }, thing: 'mic' },
      { act: 'strum', x: -2.2, z: 0.7, look: { build: 'm', height: 1.76, hairStyle: 'long', hair: 0x6b4a2c, top: 0xb3202c, bottoms: 0x1b1c20 }, thing: 'guitar' },
      { act: 'strum', x: 2.2, z: 0.7, look: { build: 'f', height: 1.7, hairStyle: 'long', hair: 0xa3502a, top: 0x24262c, bottoms: 0x1b1c20, lower: 'trousers' }, thing: 'bass' },
      { act: 'drum', x: 0, z: -1.35, look: { build: 'm', height: 1.74, hairStyle: 'cap', top: 0xe5e2d8, accent: 0x15161a, bottoms: 0x26334a, sleeves: 'short', lap: true } },
    ],
  },
  csakova: {
    name: 'ILONA CSÁKOVÁ', bpm: 116, chords: [[2, true], [10], [5], [0]], sings: 'voice',
    tune: [_, 5, 9, _, 9, 10, 9, _, _, 5, 10, _, 9, 7, 5, _, _, 5, 9, _, 12, _, 9, 7, 7, _, _, 4, 5, 7, _, _],
    beat: { kick: [0, 2, 4, 6], snare: [2, 6], hat: [1, 3, 5, 7], bass: [1, 3, 5, 7], keys: [0, 3, 6], guitar: [7] },
    roles: [
      { act: 'sing', x: 0, z: 1.3, look: { build: 'f', height: 1.7, girth: 1, hairStyle: 'long', hair: 0x2b1d18, top: 0xa3123a, accent: 0xe9c46a, bottoms: 0x7d0f2d, lower: 'skirt', sleeves: 'long' }, thing: 'mic' },
      { act: 'keys', x: -2.4, z: -0.3, look: { build: 'm', height: 1.8, hairStyle: 'short', hair: 0x2a2320, top: 0x15161a, accent: 0x15161a, bottoms: 0x15161a } },
      { act: 'strum', x: 2.4, z: -0.1, look: { build: 'm', height: 1.77, hairStyle: 'short', hair: 0x55402c, top: 0x15161a, accent: 0x15161a, bottoms: 0x15161a }, thing: 'guitar' },
      { act: 'cheer', x: -1.5, z: 0.2, look: { build: 'f', height: 1.66, hairStyle: 'bun', hair: 0x3a2a20, top: 0xe9c46a, bottoms: 0x15161a, lower: 'shorts' } },
      { act: 'cheer', x: 1.5, z: 0.2, look: { build: 'f', height: 1.68, hairStyle: 'bun', hair: 0x8a5a30, top: 0xe9c46a, bottoms: 0x15161a, lower: 'shorts' } },
    ],
  },
};

/** Who plays when. The village holds the Fičák and New Year's Eve by the hall; the programme is invented. */
export const PROGRAMME: Partial<Record<FeastId, [band: BandId, from: number, to: number][]>> = {
  ficak: [['yamaha', 12, 14], ['tiptop', 14.4, 16.6], ['csakova', 17, 19]],
  silvester: [['yamaha', 20, 21.4], ['csakova', 21.6, 23.2], ['tiptop', 23.4, 23.95], ['tiptop', 24.1, 25.5]],
};
export const onStage = (feast: FeastId, hour: number): BandId | null => PROGRAMME[feast]?.find(([, from, to]) => hour >= from && hour < to)?.[0] ?? null;

const clock = (h: number): string => `${Math.floor(h % 24)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
const HUES = [0xff3b5c, 0x3b8bff, 0xffc83b, 0x3bff8f, 0xc45cff, 0xff8a3b];
const solid = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number): THREE.BufferGeometry => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);

function thing(kind: NonNullable<Role['thing']>): THREE.Mesh {
  if (kind === 'mic') return new THREE.Mesh(join([stick([0, -0.27, 0.03], [0, -0.27, 0.18], 0.013, 0.017, 0x15161a, 7), blob(0.03, 0.03, 0.032, [0, -0.27, 0.2], 0x8d9398, 8)]), solid);
  const c = kind === 'bass' ? 0x20242c : 0xb3541e, long = kind === 'bass' ? 0.98 : 0.8;
  const m = new THREE.Mesh(join([
    blob(0.17, 0.17, 0.035, [-0.1, 0, 0], c, 12), blob(0.13, 0.14, 0.034, [0.1, 0, 0], c, 12), box(0.16, 0.05, 0.02, 0, 0, 0.032, 0xe9e6dd), box(long - 0.12, 0.045, 0.025, 0.1 + long / 2, 0, 0.012, 0x3a2a1c), box(0.13, 0.07, 0.02, 0.06 + long, 0, 0, c),
  ]), solid);
  m.position.set(0.02, 0.02, 0.2);
  m.rotation.z = 0.38;
  return m;
}

/** One eighth note of a whole band. */
export function playStep(band: Omit<Band, 'roles'>, step: number, play: (part: Part, semitone: number) => void): void {
  const n = step % 8, bar = Math.floor(step / 8), [root, minor] = band.chords[bar % band.chords.length];
  for (const part of ['kick', 'snare', 'hat'] as const) if (band.beat[part]?.includes(n)) play(part, 0);
  if (band.beat.bass?.includes(n)) play('bass', root - 12 + (n === 4 || n === 5 ? 7 : 0) - (root > 6 ? 12 : 0));
  for (const part of ['keys', 'guitar'] as const) if (band.beat[part]?.includes(n)) for (const k of [0, minor ? 3 : 4, 7]) play(part, root + k - (root > 6 ? 12 : 0));
  // Two rounds sung, one in which the singer rests
  const note = band.tune[step % band.tune.length];
  if (note !== null && Math.floor(step / band.tune.length) % 3 !== 2) play(band.sings, note);
  else if (note !== null) play('lead', note);
}

/** What the podium needs from the feast it belongs to. */
interface Ports {
  actor: (body: Humanoid, x: number, z: number, yaw: number, act: Act, y?: number) => Actor;
  dismiss: (a: Actor) => void;
  wall: (x1: number, z1: number, x2: number, z2: number, thick: number, top: number) => void;
}

/** Stage with lights, a programme board, bands that take turns, and a floor in front of it on which one can dance. */
export class Podium {
  public readonly group = new THREE.Group();
  private readonly gear: Record<BandId, THREE.Object3D>;
  private readonly name: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly lamps: { lens: THREE.MeshBasicMaterial; beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> }[] = [];
  private players: Actor[] = [];
  private stale: Actor[] = [];
  private crowd: Actor[] = [];
  public playing: BandId | null = null;
  private step = 0;
  private due = 0;
  /** The player dances: seconds so far, and whether this band has already praised them. */
  private danced = 0;
  private readonly spot = new THREE.Object3D();
  private praised: BandId | null = null;

  constructor(private readonly host: FeastHost, private readonly feast: FeastId, private readonly ports: Ports) {
    const { x, z, yaw, w, d, h } = PODIUM, kit = new Kit(), g = kit.at(x, z, yaw);
    // Boards on a skirt, steps at the side, truss
    g.box(w, h - 0.06, d, 0, 0, 0, 0x3a4048).box(w + 0.1, 0.06, d + 0.1, 0, h - 0.06, 0, 0x8a7a66);
    for (let i = 0; i < 3; i++) g.box(0.9, (h * (3 - i)) / 4, 0.32, -w / 2 - 0.3 - i * 0.3, 0, -1.4, 0x5b6066);
    const steel = 0xb4bac0, top = h + 3.9;
    for (const s of [-1, 1]) for (const e of [-1, 1]) for (const [a, b] of [[-0.1, -0.1], [0.1, -0.1], [0.1, 0.1], [-0.1, 0.1]]) g.bar([s * (w / 2 - 0.2) + a, h, e * (d / 2 - 0.25) + b], [s * (w / 2 - 0.2) + a, top, e * (d / 2 - 0.25) + b], 0.022, steel, 5);
    for (const e of [-1, 1]) for (const y of [top, top - 0.25]) g.bar([-w / 2, y, e * (d / 2 - 0.25)], [w / 2, y, e * (d / 2 - 0.25)], 0.03, steel, 5);
    for (let i = 0; i < 12; i++) g.bar([-w / 2 + (i * w) / 12, i % 2 ? top : top - 0.25, d / 2 - 0.25], [-w / 2 + ((i + 1) * w) / 12, i % 2 ? top - 0.25 : top, d / 2 - 0.25], 0.014, steel, 4);
    // Roof and backdrop
    g.box(w + 0.5, 0.06, d + 0.6, 0, top + 0.05, 0, 0x6a7078).box(w - 0.5, 3.4, 0.04, 0, h, -d / 2 + 0.12, 0x2c2f4a);
    // Loudspeakers, monitors on the edge
    for (const s of [-1, 1]) {
      g.box(0.8, 1.1, 0.7, s * (w / 2 + 0.7), 0, d / 2 - 0.5, 0x2c2e34).box(0.8, 1.2, 0.7, s * (w / 2 + 0.7), 1.12, d / 2 - 0.5, 0x34363d);
      for (const y of [0.55, 1.45, 1.95]) g.bar([s * (w / 2 + 0.7), y, d / 2 - 0.16], [s * (w / 2 + 0.7), y, d / 2 - 0.13], y > 1.6 ? 0.14 : 0.27, 0x7a7e86, 14);
      g.box(0.6, 0.28, 0.34, s * 1.4, h, d / 2 - 0.3, 0x1d1e23);
    }
    this.group.add(kit.build(1, true));

    const kits = { yamaha: new Kit(), tiptop: new Kit(), csakova: new Kit() }, keys = (k: Kit, kx: number, kz: number) => {
      const at = fromStage(kx, kz), b = k.at(at.x, at.z, yaw, h);
      b.box(1.25, 0.1, 0.36, 0, 0.92, 0, 0x17181c).box(1.16, 0.02, 0.15, 0, 1.02, -0.08, 0xf4f2ec);
      for (let i = 0; i < 20; i++) if (i % 7 !== 2 && i % 7 !== 6) b.box(0.025, 0.02, 0.09, -0.54 + i * 0.057, 1.035, -0.05, 0x101114);
      b.bar([-0.45, 0, 0.18], [0.45, 0.9, -0.1], 0.02, 0x2b2d31).bar([0.45, 0, 0.18], [-0.45, 0.9, -0.1], 0.02, 0x2b2d31);
    };
    keys(kits.yamaha, -1.5, 0.85);
    keys(kits.yamaha, 1.5, 0.85);
    keys(kits.csakova, -2.4, 0.15);
    // Drums
    const stool = fromStage(0, -0.85), dr = kits.tiptop.at(stool.x, stool.z, yaw, h);
    dr.bar([0, 0.32, 0], [0, 0.32, 0.38], 0.3, 0xb3202c, 18).bar([0, 0.32, 0.38], [0, 0.32, 0.39], 0.27, 0xf4f1e8, 18);
    for (const [a, y, b, r] of [[-0.5, 0.6, -0.15, 0.18], [0.5, 0.45, -0.2, 0.2], [-0.2, 0.75, 0.1, 0.14], [0.2, 0.75, 0.1, 0.14]]) dr.cyl(r, r, 0.17, a, y, b, 0xb3202c, 14).cyl(r - 0.01, r - 0.01, 0.01, a, y + 0.17, b, 0xf4f1e8, 14);
    for (const [a, y, b] of [[-0.75, 1.1, 0.1], [0.75, 1.15, 0.05]]) dr.cyl(0.22, 0.22, 0.012, a, y, b, 0xd9b04a, 16).bar([a, 0, b], [a, y, b], 0.012, steel, 5);
    const put = (k: Kit): THREE.Object3D => {
      const o = k.build(1, true);
      o.visible = false;
      this.group.add(o);
      return o;
    };
    this.gear = { yamaha: put(kits.yamaha), tiptop: put(kits.tiptop), csakova: put(kits.csakova) };

    // Name of the band at the back, programme on a board by the way in
    this.name = new THREE.Mesh(new THREE.PlaneGeometry(w - 1.4, 1.15), new THREE.MeshBasicMaterial({ transparent: true }));
    this.name.position.set(0, h + 2.5, -d / 2 + 0.17);
    const list = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.7), new THREE.MeshLambertMaterial({ map: this.programme(), side: THREE.DoubleSide }));
    list.position.set(-w / 2 - 2.2, 1.2, d / 2 + 0.4);
    list.rotation.y = 0.3;
    const front = new THREE.Group();
    front.position.set(x, 0, z);
    front.rotation.y = yaw;
    front.add(this.name, list);
    this.group.add(front);

    const cone = new THREE.CylinderGeometry(0.1, 1.05, 4.4, 14, 1, true).translate(0, -2.2, 0);
    HUES.forEach((hue, i) => {
      const lens = new THREE.MeshBasicMaterial({ color: hue }), beam = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: hue, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      const at = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lens);
      beam.position.set(-w / 2 + 0.9 + (i * (w - 1.8)) / 5, top - 0.3, d / 2 - 0.3);
      at.position.copy(beam.position);
      this.lamps.push({ lens, beam });
      front.add(at, beam);
    });
    // One can jump onto it, but not walk through it
    const across = (a: number, b: number, to: number, deep: number, tall: number) => {
      const p = fromStage(a, b), q = fromStage(to, b);
      ports.wall(p.x, p.z, q.x, q.z, deep, tall);
    };
    across(-w / 2, 0, w / 2, d, 6);
    for (const s of [-1, 1]) across(s * (w / 2 + 0.7) - 0.4, d / 2 - 0.5, s * (w / 2 + 0.7) + 0.4, 0.7, 3);
  }

  private picture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    [c.width, c.height] = [w, h];
    draw(c.getContext('2d')!);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }

  private programme(): THREE.CanvasTexture {
    return this.picture(384, 512, (g) => {
      g.fillStyle = '#f4f1e8';
      g.fillRect(0, 0, 384, 512);
      g.fillStyle = '#b3202c';
      g.fillRect(0, 0, 384, 96);
      g.textAlign = 'center';
      g.fillStyle = '#ffffff';
      g.font = '900 46px sans-serif';
      g.fillText('DNES HRAJÚ', 192, 64, 360);
      const seen = new Set<BandId>();
      (PROGRAMME[this.feast] ?? []).forEach(([id, from]) => {
        if (seen.has(id)) return;
        const y = 170 + seen.size * 118;
        seen.add(id);
        g.fillStyle = '#b3202c';
        g.font = '900 36px sans-serif';
        g.fillText(clock(from), 192, y);
        g.fillStyle = '#15161a';
        g.font = '900 40px sans-serif';
        g.fillText(BANDS[id].name, 192, y + 44, 360);
      });
    });
  }

  private announce(id: BandId | null): void {
    this.name.material.map?.dispose();
    this.name.material.map = this.picture(1024, 164, (g) => {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '900 130px sans-serif';
      g.shadowColor = '#ff4fa0';
      g.shadowBlur = id ? 22 : 0;
      g.fillStyle = id ? '#ffe9a8' : '#6b6f7a';
      g.fillText(id ? BANDS[id].name : 'PRESTÁVKA', 512, 88, 990);
    });
    this.name.material.needsUpdate = true;
  }

  /** A new band comes on. Whoever of the old one is in a fight leaves once that is over. */
  private change(id: BandId | null, peopled: boolean): void {
    this.playing = id;
    for (const k of Object.keys(this.gear) as BandId[]) this.gear[k].visible = k === id;
    this.announce(id);
    for (const a of this.players) {
      if (a.away) this.stale.push(a);
      else this.ports.dismiss(a);
    }
    this.players = [];
    if (id && peopled) this.enter(id);
    [this.step, this.due] = [0, 0];
  }

  private enter(id: BandId): void {
    const { yaw, h } = PODIUM;
    this.players = BANDS[id].roles.map((r, i) => {
      const body = new Humanoid({ ...villagerLook(950 + i), beard: false, glasses: false, sleeves: 'long', shoes: 0x15161a, lower: 'trousers', ...r.look });
      if (r.thing === 'mic') body.hold(thing('mic'));
      else if (r.thing) body.attach('spine', thing(r.thing));
      const p = fromStage(r.x, r.z), a = this.ports.actor(body, p.x, p.z, yaw, r.act, h);
      // On the podium everybody runs rather than fights
      a.brave = false;
      return a;
    });
  }

  /** The people of the feast have gone, and with them the bands. */
  public empty(): void {
    this.players = [];
    this.stale = [];
    this.crowd = [];
  }

  public close(): void {
    this.leave();
    this.empty();
    this.playing = null;
    this.praised = null;
    for (const g of Object.values(this.gear)) g.visible = false;
  }

  /** Listeners, once the feast has its people. */
  public gather(): void {
    for (let i = 0; i < 12; i++) {
      // Two rows between the boards and the lane, with a gap in the middle for the player
      const row = Math.floor(i / 6), a = -5.6 + (i % 6) * 2 + row * 0.9 + (i % 6 > 2 ? 1.2 : 0), p = fromStage(a, PODIUM.d / 2 + 2 + row * 1.35 + ((i * 7) % 5) * 0.08);
      if (this.host.world.resolveCircleCollision(p.x, p.z, 0.4).hit) continue;
      this.crowd.push(this.ports.actor(new Humanoid(villagerLook(970 + i)), p.x, p.z, PODIUM.yaw + Math.PI + a * 0.04, 'clap'));
    }
    if (this.playing && !this.players.length) this.enter(this.playing);
  }

  public update(dt: number, hour: number, me: { x: number; z: number }, peopled: boolean): void {
    const id = onStage(this.feast, hour), away = Math.hypot(PODIUM.x - me.x, PODIUM.z - me.z);
    if (id !== this.playing || !this.name.material.map) {
      const before = this.playing;
      this.change(id, peopled);
      if (id && id !== before && away < 90) this.host.banner(`${BANDS[id].name}`, tr('práve hrajú na pódiu pri spoločenskom dome', 'on the podium by the community hall right now'), 3600);
    }
    this.stale = this.stale.filter((a) => {
      if (a.away) return true;
      this.ports.dismiss(a);
      return false;
    });
    const band = id && BANDS[id], singer = this.players.length ? this.players[0] : null;
    // Whatever the feast has told everybody to do: these are at work
    band?.roles.forEach((r, i) => { if (this.players[i]) this.players[i].act = r.act; });
    this.crowd.forEach((a, i) => {
      const k = (i + Math.floor(this.step / 64)) % 5, dances = band !== null && k % 3 !== 0;
      a.act = !band ? (i % 2 ? 'chat' : 'stand') : dances ? 'stand' : 'clap';
      // Two rows that do the same, one figure apart
      a.pose = dances ? (b) => b.groove(this.beats * BEAT, i % 2) : undefined;
    });
    // Nobody plays on while half the band runs away
    const fight = !singer || singer.away !== null || this.players.filter((a) => a.away).length > 1;
    let beat = 0;
    if (band && (!fight || !peopled)) {
      this.due -= dt;
      const eighth = 30 / band.bpm;
      if (this.due <= 0) {
        this.due = Math.max(this.due + eighth, 0);
        if (away < 95) this.sound(band, away);
        this.step++;
      }
      beat = Math.max(0, this.due / eighth);
      this.beats = (this.step - beat) / 2;
    }
    const dark = hour > 18.6 || hour < 7 ? 1 : 0.35;
    this.lamps.forEach(({ lens, beam }, i) => {
      const on = band !== null && !fight && (i + Math.floor(this.step / 2)) % 3 !== 0;
      beam.material.opacity = on ? (0.06 + 0.07 * beat) * dark : 0;
      beam.visible = on;
      beam.rotation.set(0.5 + Math.sin(this.step * 0.12 + i) * 0.25, 0, Math.sin(this.step * 0.09 + i * 1.3) * 0.4);
      lens.color.setHex(on ? HUES[(i + Math.floor(this.step / 16)) % HUES.length] : 0x2a2b30);
      beam.material.color.copy(lens.color);
    });
    if (this.host.peds.perch === this.spot) this.dance(dt, id);
  }

  /** One eighth note of the whole band. */
  private sound(band: Band, away: number): void {
    playStep(band, this.step, (part, semitone) => this.host.music(part, semitone, away));
  }

  private inFront(x: number, z: number): boolean {
    const { d, w, yaw } = PODIUM, dx = x - PODIUM.x, dz = z - PODIUM.z, b = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    return Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < w / 2 + 2.5 && b > d / 2 + 0.3 && b < d / 2 + 7;
  }

  /** Two of the lamps over the stage really light it. */
  public readonly lights = [-2.2, 2.2].map((a) => ({ ...fromStage(a, 2.6), y: PODIUM.h + 3.1 }));

  /** Beats the band has played, with what has passed of this one; and how many figures the player has gone on by themselves. */
  private beats = 0;
  private figure = 0;

  /** Space or the jump button while dancing: the next figure. */
  public heave(): void {
    if (!this.dancing) return;
    this.figure++;
    this.danced += 1;
  }

  public get pressing(): Hint | null {
    return this.dancing ? { use: 'dance', text: tr('Iná figúra', 'Another move') } : null;
  }

  public get dancing(): boolean {
    return this.host.peds.perch === this.spot;
  }

  public prompt(x: number, z: number): Hint | null {
    return this.playing && !this.dancing && this.inFront(x, z) ? { use: 'dance', text: `${tr('Tancovať', 'Dance')} — ${BANDS[this.playing].name}` } : null;
  }

  public use(x: number, z: number): boolean {
    if (this.dancing) {
      this.leave();
      return true;
    }
    if (!this.prompt(x, z)) return false;
    this.danced = 0;
    this.spot.position.set(x, this.host.world.floorHeight(x, z), z);
    this.spot.rotation.y = Math.atan2(PODIUM.x - x, PODIUM.z - z);
    this.host.peds.perch = this.spot;
    this.host.peds.perched = (b) => {
      b.walk(0, 0, 0.03);
      b.groove(this.beats * BEAT, this.figure);
    };
    return true;
  }

  private dance(dt: number, id: BandId | null): void {
    if (!id) return this.leave();
    this.danced += dt;
    this.host.heal(dt * 2.5);
    if (this.danced < 14 || this.praised === id) return;
    this.praised = id;
    this.host.earn(25);
    this.host.sound('done');
    this.host.banner(tr('KRÁĽ PARKETU!', 'KING OF THE DANCE FLOOR!'), tr(`Celé Gajary tlieskajú: ${heroName()} • + €25`, `All of Gajary applauds: ${heroName()} • + €25`), 3200);
  }

  public leave(): void {
    if (!this.dancing) return;
    this.host.peds.perch = null;
    this.host.peds.perched = null;
    this.host.place(this.spot.position.x, this.spot.position.z, this.spot.rotation.y);
  }
}
