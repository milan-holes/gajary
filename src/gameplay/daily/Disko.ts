import * as THREE from 'three';
import { gendered } from '../../entities/Characters';
import { Humanoid, villagerLook, type Look } from '../../entities/Humanoid';
import { BEAT, stance } from '../../entities/Moves';
import { blob, join, paint, stick } from '../../entities/Shapes';
import { tr } from '../../i18n';
import { touchOn } from '../../settings';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import { Kit } from '../../world/Kit';
import { lettering } from '../../world/Lettering';
import { discoOn } from '../Calendar';
import { hallOf } from '../feasts/Hall';
import { playStep, type Band } from '../feasts/Podium';
import type { Actor } from '../feasts/Scene';
import { Dance } from '../Knacks';
import { DailyScene, type DailyHost } from './DailyScene';

const _ = null;
/** What the DJ plays: tunes of our own, none of a real song. */
export const TRACKS: Omit<Band, 'roles'>[] = [
  {
    name: 'EURODANCE 96', bpm: 134, chords: [[9, true], [5], [0], [7]], sings: 'lead',
    tune: [9, _, 9, 12, _, 9, _, 16, _, 14, _, 12, 9, _, _, _, 12, _, 12, 7, _, 12, _, 16, 14, _, 11, _, 7, _, 11, _],
    beat: { kick: [0, 2, 4, 6], snare: [2, 6], hat: [1, 3, 5, 7], bass: [1, 3, 5, 7], keys: [0, 3, 6] },
  },
  {
    name: 'TECHNO TRAKTOR', bpm: 142, chords: [[4, true], [4, true], [7], [2]], sings: 'lead',
    tune: [_, _, 4, _, _, 4, _, 7, _, _, 4, _, _, 4, 2, _, _, _, 7, _, _, 7, _, 11, _, 9, _, 6, _, 2, _, _],
    beat: { kick: [0, 2, 4, 6], hat: [1, 3, 5, 7], bass: [0, 1, 3, 4, 5, 7], keys: [3, 7] },
  },
  {
    name: 'ČARDÁŠ REMIX', bpm: 126, chords: [[2, true], [7, true], [9], [2, true]], sings: 'lead',
    tune: [2, _, 5, 9, _, 9, 10, 9, 7, _, 10, 14, _, 14, 12, 10, 9, 13, 9, 7, 9, 7, 4, 1, 2, _, 5, 9, 2, _, 2, _],
    beat: { kick: [0, 2, 4, 6], snare: [2, 6], hat: [1, 3, 5, 7], bass: [0, 4], keys: [1, 3, 5, 7] },
  },
];

/** What a song costs, and what the king of the floor gets: once a night. */
export const WISH = 2, CROWN = 20;
/** The floor of the hall inside its walls, in metres from its north-west corner; the ball hangs over the middle of it. */
const ROOM = { x0: 9.5, x1: 32.75, z0: 0.32, z1: 19.85, top: 6.12 }, BALL = { x: 18.6, y: 4.7, z: 10 };
const HUES = [0xff2e63, 0x2e8bff, 0xffc02e, 0x2eff8b, 0xb44cff, 0xff7a2e];
const glow = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

/** On the evening of the parish feast the community hall turns into a disco. The user's idea; DJ, songs and lights are invented. */
export class Disko extends DailyScene {
  public override readonly sudden: boolean = true;
  private readonly hall: ReturnType<typeof hallOf>;
  private readonly ball = new THREE.Group();
  private readonly dots = new THREE.Group();
  private readonly lamps: { swing: THREE.Group; beam: THREE.MeshBasicMaterial; pool: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>; x: number; z: number }[] = [];
  private dj: Actor | null = null;
  private track = 0;
  /** Eighth notes so far, and seconds until the next one. */
  private note = 0;
  private wait = 0;
  private dance: { steps: Dance; from: number } | null = null;
  private crowned = -1;

  constructor(host: DailyHost) {
    super(host, hallOf(host.world).at(BALL.x, BALL.z), 75);
    this.hall = hallOf(host.world);
    const room = new THREE.Group(), corner = this.hall.at(0, 0), kit = new Kit(), g = kit.at(0, 0, 0);
    room.position.set(corner.x, 0, corner.z);
    // Its X runs along the hall towards the stage, its Z across
    room.rotation.y = this.hall.yaw - Math.PI / 2;
    // The desk with two decks and a mixer, loudspeakers, and the frame for the lamps
    g.box(0.75, 0.95, 2.3, 28.3, 1.07, 10, 0x16181d).box(0.8, 0.05, 2.4, 28.3, 2.02, 10, 0x2b2f38).box(0.02, 0.5, 2, 27.91, 1.3, 10, 0xff2e63);
    for (const z of [9.3, 10.7]) g.cyl(0.24, 0.24, 0.05, 28.3, 2.07, z, 0x0d0e11, 14).cyl(0.07, 0.07, 0.02, 28.3, 2.12, z, 0xffc02e, 8);
    g.box(0.45, 0.07, 0.4, 28.3, 2.07, 10, 0x3a3f4a);
    for (let k = 0; k < 4; k++) g.box(0.12, 0.05, 0.03, 28.25, 2.13, 9.88 + k * 0.08, HUES[k]);
    for (const z of [6.4, 13.6]) {
      g.box(0.8, 2, 0.95, 28.1, 1.07, z, 0x121316);
      for (const [y, r] of [[1.5, 0.32], [2.2, 0.32], [2.75, 0.16]]) g.bar([27.7, y, z], [27.66, y, z], r, 0x34373e, 14);
    }
    g.bar([14, 5.75, 6.4], [14, 5.75, 13.6], 0.05, 0x9aa0a8).bar([23, 5.75, 6.4], [23, 5.75, 13.6], 0.05, 0x9aa0a8);
    const name = new THREE.Group();
    lettering(name, new Kit().at(27.88, 10, -Math.PI / 2), ['DJ KOMBAJN'], 2, 0.42, 0, 1.33, 0, '#16181d', '#ffd23f');
    // Darkness lies on walls, floor and ceiling; the people stay bright
    const { x0, x1, z0, z1, top } = ROOM, dark = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, top - 0.135, z1 - z0), new THREE.MeshBasicMaterial({ color: 0x05040f, transparent: true, opacity: 0.8, side: THREE.BackSide, depthWrite: false }));
    dark.position.set((x0 + x1) / 2, (top + 0.135) / 2, (z0 + z1) / 2);
    dark.renderOrder = 1;
    this.mirror();
    for (const [i, x] of [14, 23].entries()) for (const [k, z] of [7, 10, 13].entries()) this.lamp(x, z, HUES[i * 3 + k]);
    room.add(kit.build(1), name, dark, this.ball, this.dots, ...this.lamps.flatMap((l) => [l.swing, l.pool]));
    this.group.add(room);
    const [a, b] = [this.hall.at(28.3, 8.8), this.hall.at(28.3, 11.2)];
    this.wall(a.x, a.z, b.x, b.z, 0.8, 2.1);
  }

  /** The ball of mirrors, and the spots of light it sends round the floor. */
  private mirror(): void {
    const geo = new THREE.SphereGeometry(0.42, 18, 12).toNonIndexed(), n = geo.attributes.position.count, colours = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colours.fill(0.45 + ((Math.floor(i / 6) * 53) % 17) / 30, i * 3, i * 3 + 3);
    geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    this.ball.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true })), new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 4).translate(0, 0.92, 0), new THREE.MeshBasicMaterial({ color: 0x30333a })));
    this.ball.position.set(BALL.x, BALL.y, BALL.z);
    const spots: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 70; i++) {
      const a = i * 2.4, r = 1.4 + Math.sqrt(i / 70) * 7;
      spots.push(paint(new THREE.PlaneGeometry(0.16, 0.26).rotateX(-Math.PI / 2).rotateY(a).translate(Math.cos(a) * r, 0, Math.sin(a) * r), [0xffffff, ...HUES][i % 7]));
    }
    const m = new THREE.Mesh(join(spots), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.renderOrder = 3;
    this.dots.add(m);
    this.dots.position.set(BALL.x, 0.16, BALL.z);
  }

  private lamp(x: number, z: number, colour: number): void {
    const swing = new THREE.Group(), beam = glow(colour, 0.12), H = 5.6;
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 1.15, H, 16, 1, true).translate(0, -H / 2, 0), beam);
    swing.add(cone, new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.26, 10), new THREE.MeshBasicMaterial({ color: 0x24272e })));
    swing.position.set(x, 5.68, z);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.15, 20).rotateX(-Math.PI / 2), glow(colour, 0.4));
    cone.renderOrder = pool.renderOrder = 2;
    this.lamps.push({ swing, beam, pool, x, z });
  }

  public due(hour: number): boolean {
    return discoOn(this.host.day, hour);
  }

  private get beats(): number {
    return this.note / 2;
  }

  protected people(): void {
    const { at, yaw } = this.hall, put = (look: Partial<Look>, n: number, x: number, z: number, turn: number, act: Actor['act'], y = 0.12) => this.actor(new Humanoid({ ...villagerLook(n), ...look }), at(x, z).x, at(x, z).z, yaw + turn, act, y);
    // The DJ, headphones on
    this.dj = put({ build: 'm', height: 1.83, hairStyle: 'cap', accent: 0xff2e63, hair: 0x2a2320, top: 0x15161a, bottoms: 0x26334a, lower: 'trousers', sleeves: 'short', beard: true, glasses: true }, 1701, 29.15, 10, Math.PI, 'stand', 1.07);
    const arc = Array.from({ length: 9 }, (_v, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * 0.108, 0.13 + Math.sin(a) * 0.15, 0] as [number, number, number]; });
    this.dj.body.attach('head', new THREE.Mesh(join([...arc.slice(1).map((p, i) => stick(arc[i], p, 0.012, 0.012, 0xf4f1e8, 6)), ...[-1, 1].map((s) => blob(0.03, 0.055, 0.05, [s * 0.1, 0.12, 0], 0xff2e63, 10))]), new THREE.MeshLambertMaterial({ vertexColors: true })));
    this.dj.pose = (b) => b.take(mixing(this.beats));
    // The floor: young ones in rows, an aunt who came straight from the feast, and one who believes it is still 1996
    const young: Partial<Look>[] = [0xff5da2, 0x3bd0ff, 0xf2f2f2, 0xffe14d, 0x7cff6b, 0xb06bff, 0x23252b, 0xff8a3b].map((top, i) => (i % 2
      ? { build: 'm', height: 1.76 + i * 0.01, top, bottoms: 0x26334a, lower: 'trousers', sleeves: 'short', beard: false, hairStyle: 'short' }
      : { build: 'f', height: 1.66 + i * 0.01, top, bottoms: 0x1b1c22, lower: i % 4 ? 'shorts' : 'skirt', sleeves: 'short', hairStyle: 'long', beard: false }));
    young.push({ build: 'f', height: 1.6, girth: 1.28, hairStyle: 'scarf', accent: 0xc9302c, top: 0x4b5a43, bottoms: 0x2f2f38, lower: 'skirt', beard: false }, { build: 'm', height: 1.8, hairStyle: 'long', beard: true, top: 0x2eff8b, accent: 0xb44cff, bottoms: 0xb44cff, lower: 'trousers' });
    young.forEach((look, i) => {
      const a = put(look, 1710 + i, 13.4 + (i % 5) * 2.45 + (i > 4 ? 0.9 : 0), i > 4 ? 12.7 : 7.2, (i % 3) * 0.5 - 0.5, 'stand');
      a.pose = (b) => b.groove(this.beats * BEAT, i * 3);
    });
    put({ build: 'm', height: 1.94, girth: 1.35, hairStyle: 'bald', beard: true, top: 0x111215, accent: 0x111215, bottoms: 0x111215, sleeves: 'long' }, 1731, 10.6, 2.4, Math.PI, 'stand');
    put({ girth: 1.2 }, 1732, 12, 17.4, Math.PI / 2, 'sip');
  }

  protected step(dt: number, _hour: number, me: { x: number; z: number }): void {
    const track = TRACKS[this.track], away = this.away(me);
    this.wait -= dt;
    while (this.wait <= 0) {
      this.wait += 30 / track.bpm;
      const n = Math.floor(this.note);
      // Whoever has chased the DJ away has to do without music
      if (away < 65 && !this.dj?.away) playStep(track, n, (part, semitone) => this.host.music(part, semitone, away));
      this.note = n + 1;
    }
    const beat = this.beats + (1 - this.wait / (30 / track.bpm)) / 2, flash = Math.floor(beat / 2);
    this.ball.rotation.y = this.time * 0.6;
    this.dots.rotation.y = -this.time * 0.22;
    this.lamps.forEach((l, i) => {
      const lean = Math.sin(this.time * 1.1 + i * 1.7) * 0.32, turn = Math.cos(this.time * 0.8 + i * 2.3) * 0.32, on = (i + flash) % 3 !== 0;
      l.swing.rotation.set(turn, 0, lean);
      l.beam.color.setHex(HUES[(i + flash) % HUES.length]);
      l.beam.opacity = on ? 0.13 : 0.03;
      l.pool.material.color.copy(l.beam.color);
      l.pool.material.opacity = on ? 0.4 : 0.08;
      l.pool.position.set(l.x + Math.tan(lean) * 5.5, 0.15, l.z - Math.tan(turn) * 5.5);
    });
    const d = this.dance;
    if (!d || !d.steps.update(dt)) return;
    this.finish(d.steps.grace);
  }

  private finish(grace: number): void {
    this.leave();
    const { host } = this, night = Math.floor(host.day - (host.hour < 12 ? 1 : 0)), who = this.cast[3];
    if (grace < 0.7) {
      this.say(who, tr('Toto bol tanec, alebo ťa niečo uštiplo?', 'Was that a dance, or did something sting you?'));
      host.banner(tr('EŠTE RAZ A LEPŠIE', 'ONCE MORE, WITH FEELING'), tr('Na parkete sa okolo teba spravilo miesto. Preventívne.', 'They have made room around you. Just in case.'), 2800);
      return;
    }
    this.say(who, tr('Kto ťa to učil?! Uč aj mňa!', 'Who taught you that?! Teach me too!'));
    if (this.crowned === night) return host.banner(tr('PARKET JE TVOJ', 'THE FLOOR IS YOURS'), tr('Korunu už máš, dnes už len pre radosť', 'You have got the crown already, now it is just for fun'), 2600);
    this.crowned = night;
    this.reward(gendered(tr('KRÁĽ PARKETU', 'KING OF THE FLOOR'), tr('KRÁĽOVNÁ PARKETU', 'QUEEN OF THE FLOOR')), tr('DJ zastavil hudbu a celá sála tlieska', 'The DJ stopped the music and the whole hall applauds'), CROWN, 25);
  }

  private place(x: number, z: number): 'dj' | 'floor' | null {
    const { at } = this.hall, desk = at(26.4, 10), o = at(0, 0), far = at(1, 0), side = at(0, 1);
    if (this.dj && !this.dj.away && Math.hypot(desk.x - x, desk.z - z) < 1.9) return 'dj';
    const u = (x - o.x) * (far.x - o.x) + (z - o.z) * (far.z - o.z), v = (x - o.x) * (side.x - o.x) + (z - o.z) * (side.z - o.z);
    return u > 11 && u < 26 && v > 4 && v < 16 ? 'floor' : null;
  }

  public prompt(x: number, z: number): Hint | null {
    if (this.dance) return null;
    const at = this.place(x, z);
    if (at === 'dj') return { use: 'radio', text: `${tr('DJ, zahraj', 'DJ, play')} ${TRACKS[(this.track + 1) % TRACKS.length].name}! (€${WISH})` };
    return at ? { use: 'dance', text: tr('Ísť na parket', 'Hit the dance floor') } : null;
  }

  public use(x: number, z: number): boolean {
    if (this.dance) {
      this.leave();
      return true;
    }
    const at = this.place(x, z), { host } = this;
    if (!at) return false;
    if (at === 'dj') {
      if (!host.pay(WISH)) {
        this.say(this.dj!, tr('Bez dvojky nehrám. Kombajn tiež nejde na vzduch.', 'No two euros, no song. A combine does not run on air either.'));
        return true;
      }
      this.track = (this.track + 1) % TRACKS.length;
      [this.note, this.wait] = [0, 0];
      host.sound('horn');
      this.say(this.dj!, [tr('Ruky hore, Gajary! A kto má traktor pred vchodom, preparkuj!', 'Hands up, Gajary! And whoever parked a tractor by the door, move it!'), tr('Toto je pre všetkých z Pivovaru!', 'This one is for everybody from Pivovar!'), tr('Pustím to, ale mame to nehovor!', 'I will play it, but do not tell my mum!')][this.track], 4.5);
      return true;
    }
    this.dance = { steps: new Dance((Math.PI * TRACKS[this.track].bpm) / 120, 0.36, 16), from: Math.floor(this.time) % 7 };
    this.hold(x, z, this.hall.yaw, (b) => b.groove(this.beats * BEAT, this.dance?.from ?? 0));
    host.banner(tr('NA PARKET!', 'TO THE FLOOR!'), touchOn() ? tr('Skok do rytmu, keď je ručička v zelenom', 'Jump to the beat while the hand is in the green') : tr('[Space] do rytmu, keď je ručička v zelenom', '[Space] to the beat while the hand is in the green'), 2600);
    return true;
  }

  public override heave(): void {
    const good = this.dance?.steps.press();
    if (good !== undefined && good !== null) this.host.sound(good ? 'chime' : 'beep');
  }

  public override get busy(): boolean {
    return this.dance !== null;
  }

  public override leave(): void {
    if (!this.dance) return;
    this.dance = null;
    this.free();
  }

  public override get pressing(): Hint | null {
    return this.dance && { use: 'dance', text: tr('Krok', 'Step') };
  }

  public override panel(): PanelState | null {
    const d = this.dance;
    return d && { title: TRACKS[this.track].name, line: `${d.steps.hits} / ${d.steps.beats}`, note: tr('Do rytmu!', 'To the beat!'), gauge: d.steps.swing.gauge };
  }

  protected lines(): { who: Actor; text: string }[] {
    if (!this.dj) return [];
    const { cast } = this;
    return [
      { who: this.dj, text: tr('Dobrý večer, Gajary! Ste tam?!', 'Good evening, Gajary! Are you there?!') },
      { who: cast[11], text: tr('Dvere držíme zavreté. Pre muchy. A pre Malačanov.', 'We keep the door shut. Because of the flies. And the lads from Malacky.') },
      { who: cast[9], text: tr('To za nás hrala dychovka a tiež sa dalo!', 'In our day it was a brass band, and that worked too!') },
      { who: cast[1], text: tr('Nepočujem ťa! ČO? …Áno, aj ja pivo!', 'I cannot hear you! WHAT? …Yes, a beer for me too!') },
      { who: cast[12], text: tr('Ja len strážim bundy.', 'I am only minding the jackets.') },
      { who: this.dj, text: tr('Biela Felicia, svietiš! Opakujem, svietiš!', 'White Felicia, your lights are on! I repeat, your lights are on!') },
    ].filter((l) => l.who && !l.who.away);
  }
}

/** One hand on the headphones, one on the deck, the head nods; every other phrase the arm goes up. */
function mixing(beat: number): ReturnType<typeof stance> {
  const k = 0.5 + Math.cos(beat * Math.PI * 2) / 2, p = stance(0.1 + k * 0.08, 0.14), t = p.turn, up = Math.floor(beat / 16) % 2 === 1;
  t.head = [0.18 + k * 0.16, 0, 0.12];
  t.spine = [0.12, 0, 0];
  t.armR = [-0.75, 0, -0.1];
  t.foreR = [-0.85 + Math.sin(beat * Math.PI) * 0.12, 0, 0.15];
  t.armL = up ? [-2.7 + k * 0.25, 0, 0.25] : [-1.15, 0, 0.75];
  t.foreL = up ? [-0.35, 0, 0] : [-2.15, 0, 0];
  return p;
}
