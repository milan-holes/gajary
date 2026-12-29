import * as THREE from 'three';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { join, paint, stick } from '../../entities/Shapes';
import { tr } from '../../i18n';
import type { Hint } from '../../ui/Icons';
import { fanSeats, standSeats, type Seat } from '../../world/Stadium';
import type { Actor } from '../feasts/Scene';
import { DailyScene, type DailyHost } from './DailyScene';

const [BLUE, RED, GREY, ORANGE] = [0x1c45b4, 0xd0242b, 0x858a91, 0xe07a2c];
const CLOTH = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

/** Scarf in the colours of the team: round the neck, both ends down the chest. */
function scarf(a: number, b: number): THREE.Mesh {
  const parts = [paint(new THREE.TorusGeometry(0.105, 0.04, 6, 14).rotateX(Math.PI / 2 - 0.25).translate(0, 0.4, 0.015), a)];
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) parts.push(paint(new THREE.BoxGeometry(0.09, 0.09, 0.025).translate(s * 0.075, 0.33 - i * 0.09, 0.16), i % 2 ? a : b));
  return new THREE.Mesh(join(parts), CLOTH);
}

/** Flag on a pole, held in the right hand. */
function flag(): THREE.Mesh {
  const cloth = (y: number, c: number) => paint(new THREE.PlaneGeometry(1, 0.34).rotateY(Math.PI / 2).translate(0, y, 0.52), c);
  const thing = new THREE.Mesh(join([stick([0, -0.35, 0], [0, 1.5, 0], 0.014, 0.012, 0xcfd2d4), cloth(1.32, BLUE), cloth(0.98, RED)]), CLOTH);
  thing.position.set(0, -0.24, 0.03);
  thing.rotation.x = 0.4;
  return thing;
}

function drum(): THREE.Mesh {
  return new THREE.Mesh(join([paint(new THREE.CylinderGeometry(0.24, 0.24, 0.3, 14).rotateX(0.25).translate(0, 0.02, 0.36), RED), paint(new THREE.CylinderGeometry(0.245, 0.245, 0.02, 14).rotateX(0.25).translate(0, 0.17, 0.4), 0xf2efe6)]), CLOTH);
}

interface Fan { a: Actor; seat: Seat; guest: boolean; ultra: boolean; late: boolean }

/** Seconds a goal is celebrated or mourned. */
const JOY = 6;

/**
 * People on the stand and the fans across the pitch. By day a handful sits there; once a match begins the benches fill. They clap, chant, jump up
 * at a goal for Gajary, and a few have come with the guests. How many come is a guess.
 */
export class Supporters extends DailyScene {
  protected override readonly outdoor = true;
  /** The benches fill at the whistle, wherever the player is. */
  public readonly sudden = true;
  private fans: Fan[] = [];
  private full = false;
  private score: [number, number] = [0, 0];
  private mood: { side: 0 | 1; left: number } | null = null;
  private chant = 6;
  private clapping = 0;

  constructor(host: DailyHost) {
    super(host, { x: -108, z: -582 }, 120);
  }

  public due(hour: number): boolean {
    return this.host.match.running || (hour >= 10 && hour < 22);
  }

  protected people(): void {
    this.full = this.host.match.running;
    this.score = [...this.host.match.score];
    this.fans = [];
    this.mood = null;
    standSeats().forEach((seat, i) => { if (this.full || i % 5 === 0) this.come(seat, i, i % 9 === 8, false); });
    if (this.full) fanSeats().forEach((seat, i) => this.come(seat, 60 + i, false, true));
  }

  private come(seat: Seat, i: number, guest: boolean, ultra: boolean): void {
    const look = villagerLook(1500 + i * 3), shirt = ultra || i % 3 === 0;
    const body = new Humanoid({ ...look, ...(shirt ? { top: guest ? GREY : i % 2 ? BLUE : RED, accent: guest ? ORANGE : i % 2 ? RED : BLUE } : {}) });
    if (ultra || i % 2 === 0) body.attach('spine', guest ? scarf(ORANGE, GREY) : scarf(BLUE, RED));
    const a = this.actor(body, seat.x, seat.z, seat.yaw, 'stand', seat.y);
    // Under the roof of the stand
    body.handsFull = true;
    if (ultra && i % 4 === 1) body.hold(flag());
    if (ultra && i % 9 === 4) body.attach('spine', drum());
    this.fans.push({ a, seat, guest, ultra, late: this.full && i % 5 !== 0 });
  }

  protected step(dt: number, _hour: number, me: { x: number; z: number }): void {
    const { running, score } = this.host.match, away = this.away(me);
    if (this.cast.length && running !== this.full) {
      // The match begins or is over
      for (const f of this.fans) this.dismiss(f.a);
      this.people();
      if (!running) this.host.crowd('clap', away);
    }
    const goal = running && (score[0] > this.score[0] ? 0 : score[1] > this.score[1] ? 1 : null);
    this.score = [score[0], score[1]];
    if (goal === 0 || goal === 1) {
      this.mood = { side: goal, left: JOY };
      this.host.crowd(goal ? 'groan' : 'goal', away);
    }
    if (this.mood && (this.mood.left -= dt) <= 0) this.mood = null;
    if (running && !this.mood) this.sing(dt, away);
    for (const f of this.fans) this.pose(f, running);
  }

  /** Every now and then a chant: three claps and the name, four times. */
  private sing(dt: number, away: number): void {
    const before = this.chant;
    this.chant -= dt;
    if (this.chant < -8) this.chant = 9 + Math.random() * 10;
    this.clapping = this.chant < 0 ? 1 : 0;
    if (this.chant >= 0) return;
    const beat = (t: number) => Math.floor(-t / 0.36);
    if (beat(this.chant) !== beat(Math.min(0, before)) && beat(this.chant) % 5 < 3) this.host.crowd('clap', away);
  }

  private pose(f: Fan, running: boolean): void {
    const { a, seat } = f, joy = this.mood !== null && (this.mood.side === 1) === f.guest, sorrow = this.mood !== null && !joy;
    // Whoever sits has the feet on the step below: that pose counts from the ground 47 cm under the seat
    const up = joy || seat.stands || (f.ultra && running);
    a.y = up ? seat.y : seat.y + seat.bench - 0.47;
    if (a.away) return;
    a.act = joy ? 'up' : sorrow && !seat.stands ? 'groan' : f.ultra ? (this.clapping ? 'up' : a.phase % 3 < 1 ? 'clap' : 'stand') : seat.stands ? (this.clapping ? 'clap' : 'stand') : 'sit';
    if (sorrow) a.y = seat.y;
  }

  /** How loud the crowd is where the player stands. */
  public noise(me: { x: number; z: number }): number {
    return this.full && this.fans.length ? Math.max(0, 1 - this.away(me) / 110) * (this.mood ? 1 : this.clapping ? 0.8 : 0.5) : 0;
  }

  private talker(x: number, z: number): Fan | null {
    return this.fans.find((f) => !f.a.away && Math.hypot(f.a.x - x, f.a.z - z) < 1.3) ?? null;
  }

  public prompt(x: number, z: number): Hint | null {
    return this.host.match.running || !this.talker(x, z) ? null : { use: 'talk', text: tr('Spýtať sa na futbal', 'Ask about the football') };
  }

  public use(x: number, z: number): boolean {
    const f = this.host.match.running ? null : this.talker(x, z);
    if (!f) return false;
    const words = [
      tr('Dnes to musíme vyhrať!', 'We must win today!'), tr('Obrana je dobrá, ale kto dá gól?', 'The defence is fine, but who will score?'), tr('Zapíš sa pri ihrisku a ukáž, čo vieš!', 'Sign up by the pitch and show what you can do!'),
      tr('Za mojich čias sa behalo viac.', 'In my day they ran more.'),
    ];
    this.say(f.a, words[Math.floor(Math.random() * words.length)]);
    return true;
  }

  protected lines(): { who: Actor; text: string }[] {
    if (!this.fans.length) return [];
    const home = this.fans.filter((f) => !f.guest), pick = (n: number) => home[(n * 7 + Math.floor(this.time / 4)) % home.length].a;
    if (this.mood) return this.mood.side ? [{ who: pick(1), text: tr('Ále, kde bola obrana?!', 'Oh, where was the defence?!') }] : [{ who: pick(2), text: tr('GÓÓÓL! Gajary! Gajary!', 'GOAL! Gajary! Gajary!') }];
    if (!this.full) return [{ who: pick(0), text: tr('Kedy sa už bude hrať?', 'When is there going to be a match?') }];
    return [
      { who: pick(0), text: tr('Do toho, Gajary!', 'Come on, Gajary!') }, { who: pick(1), text: tr('Rozhodca, okuliare!', 'Ref, get some glasses!') },
      { who: pick(2), text: 'GA-JA-RY! GA-JA-RY!' }, { who: pick(3), text: tr('Strieľaj! Strieľaj!', 'Shoot! Shoot!') },
      ...this.fans.filter((f) => f.guest).slice(0, 1).map((f) => ({ who: f.a, text: tr('Hostia, bojujte!', 'Guests, fight!') })),
    ];
  }
}
