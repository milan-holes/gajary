import * as THREE from 'three';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { tr } from '../../i18n';
import { touchOn } from '../../settings';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import { Kit } from '../../world/Kit';
import { FEASTS } from '../Calendar';
import { Fill, Swing } from '../Knacks';
import { Pig } from './Pig';
import { beerTable, tent } from './Props';
import { Scene, type Actor, type FeastHost } from './Scene';

/** Middle of the yard, on the free lawn of the park. */
const YARD = { x: 45, z: 25 };
const POT = { x: YARD.x - 3.4, z: YARD.z + 1.4 }, BENCH = { x: YARD.x + 3.6, z: YARD.z + 1.2 }, PEN = { x: YARD.x + 1.2, z: YARD.z - 6.4 }, BAR = { x: YARD.x - 2.2, z: YARD.z - 4.2 };
/** Times she slips away before she lets herself be caught, strokes in the cauldron, sausages, and guests who only dropped in. */
export const PIG = { slips: 2, strokes: 8, sausages: 5, guests: 5, roam: 42 };

/** Legs of somebody chased: a dash, then out of breath. Speeds in metres a second. */
export function pigPace(sinceFright: number): number {
  const t = sinceFright % 6;
  return t < 2.6 ? 7.4 : 3.1;
}

/** The Saturday before Christmas. The pig gets away with it: no animal is hurt in this village, the meat comes from the butcher. */
export class Zabijacka extends Scene {
  private readonly pig = new Pig();
  private run = { x: YARD.x + 9, z: YARD.z - 9, yaw: 0, fright: 0, scared: 0, slips: 0 };
  public caught = false;
  private job: { what: 'stir'; swing: Swing; done: number } | { what: 'stuff'; fill: Fill; good: number; burst: number } | null = null;
  public readonly finished = { stir: false, stuff: false, pour: false };
  private guestsIn: { a: Actor; seat: { x: number; z: number }; served: boolean }[] = [];
  private cooks: Actor[] = [];
  private readonly steam: THREE.Mesh[] = [];
  private poured = 0;
  private paid = false;

  constructor(host: FeastHost) {
    super(host, FEASTS.find((f) => f.id === 'zabijacka')!, YARD, 110);
    const kit = new Kit();
    // Cauldron in its stove, with a paddle; the bench where sausages are filled; two tables; the pen
    const pot = kit.at(POT.x, POT.z, 0.3);
    pot.cyl(0.62, 0.68, 0.75, 0, 0, 0, 0x4a4f54, 14).cyl(0.56, 0.4, 0.18, 0, 0.75, 0, 0x23262a, 14).cyl(0.5, 0.5, 0.02, 0, 0.88, 0, 0x7a3b22, 14).box(0.3, 0.25, 0.06, 0, 0.12, 0.66, 0xe2622a).cyl(0.08, 0.08, 1.9, 0, 0.2, -0.75, 0x33373b, 8);
    tent(kit, BENCH.x, BENCH.z, -1.57, 0x2c5f8a, [0x8a3f2a, 0x9c4a30, 0x5b2a22, 0x9c4a30, 0x8a3f2a, 0xd8c3a8]);
    beerTable(kit, BAR.x, BAR.z, 0.25);
    beerTable(kit, YARD.x + 6.4, YARD.z - 3.4, 1.2);
    const pen = kit.at(PEN.x, PEN.z, 0);
    for (const s of [-1, 1]) for (const h of [0.3, 0.62]) pen.box(2.6, 0.1, 0.05, 0, h, s * 1.1, 0x8a6a45).box(0.05, 0.1, 2.2, s * 1.3, h, 0, 0x8a6a45);
    for (const a of [-1.3, 0, 1.3]) for (const b of [-1.1, 1.1]) pen.box(0.08, 0.85, 0.08, a, 0, b, 0x6b4f33);
    pen.box(2.4, 0.06, 2, 0, 0, 0, 0xd9b75a);
    this.group.add(kit.build(1, true), this.pig.root);
    this.wall(POT.x - 0.4, POT.z, POT.x + 0.4, POT.z, 1.1, 1);
    this.wall(BENCH.x - 0.95, BENCH.z - 1.2, BENCH.x - 0.95, BENCH.z + 1.2, 0.8, 1);
    this.wall(PEN.x - 1.2, PEN.z, PEN.x + 1.2, PEN.z, 2.2, 1);
    const puff = new THREE.SphereGeometry(0.22, 7, 5);
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(puff, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false }));
      this.steam.push(m);
      this.group.add(m);
    }
  }

  protected people(): void {
    const put = (n: number, x: number, z: number, yaw: number, act: Actor['act'], more = {}) => this.actor(new Humanoid({ ...villagerLook(n), sleeves: 'long', ...more }), x, z, yaw, act);
    const master = put(840, POT.x - 1.3, POT.z - 0.5, 1.2, 'chat', { girth: 1.4, height: 1.8, top: 0xf2efe6, accent: 0x8a2f2f, hairStyle: 'cap', beard: true });
    const granny = put(841, BENCH.x + 0.6, BENCH.z + 0.6, -1.57, 'chat', { build: 'f', hairStyle: 'scarf', girth: 1.25, height: 1.58, lower: 'skirt', top: 0x5a4a6e, accent: 0xc9302c });
    this.cooks = [master, granny, put(843, BENCH.x + 0.6, BENCH.z - 0.7, -1.57, 'stand', { lower: 'skirt' }), put(846, YARD.x + 5.2, YARD.z - 4.2, 0.9, 'sip', { hairStyle: 'cap' }), put(848, YARD.x + 7.6, YARD.z - 2.2, -2.4, 'sip')];
    this.guestsIn = Array.from({ length: PIG.guests }, (_, i) => {
      const a = put(851 + i, YARD.x - 16 - i * 7, YARD.z - 14 + (i % 2) * 2, 1, 'walk');
      return { a, seat: { x: BAR.x - 1.8 + i * 0.85, z: BAR.z - 1.7 + (i % 2) * 0.35 }, served: this.finished.pour };
    });
  }

  /** Away from whoever comes too near, round trees and houses, and back towards the yard when she has gone too far. */
  private flee(dt: number, me: { x: number; z: number }): void {
    const r = this.run, d = Math.hypot(r.x - me.x, r.z - me.z);
    if (d < 7.5) r.scared = 1.6;
    r.scared = Math.max(0, r.scared - dt);
    r.fright = r.scared > 0 ? r.fright + dt : 0;
    const speed = r.scared > 0 ? pigPace(r.fright) : 0.5, home = Math.hypot(r.x - YARD.x, r.z - YARD.z);
    let want = r.scared > 0 ? Math.atan2(r.x - me.x, r.z - me.z) + Math.sin(this.time * 1.9) * 0.7 : r.yaw + Math.sin(this.time * 0.4) * dt * 3;
    if (home > PIG.roam) want = Math.atan2(YARD.x - r.x, YARD.z - r.z) + (r.scared > 0 ? 0.8 : 0);
    r.yaw += Math.atan2(Math.sin(want - r.yaw), Math.cos(want - r.yaw)) * Math.min(1, dt * 6);
    const to = { x: r.x + Math.sin(r.yaw) * speed * dt, z: r.z + Math.cos(r.yaw) * speed * dt }, free = this.host.world.resolveCircleCollision(to.x, to.z, 0.4);
    if (free.hit) r.yaw += dt * 9;
    r.x = free.x;
    r.z = free.z;
    this.pig.update(dt, speed);
    this.pig.root.position.x = r.x;
    this.pig.root.position.z = r.z;
    this.pig.root.position.y += this.host.world.floorHeight(r.x, r.z);
    this.pig.root.rotation.y = r.yaw;
  }

  private grab(): void {
    const r = this.run;
    this.host.sound('squeal');
    if (r.slips++ < PIG.slips) {
      // Two metres on, and off she goes
      r.fright = 0;
      r.scared = 3;
      this.host.peds.act = { pose: (b) => b.crouch(0.9), left: 0.7 };
      this.host.banner(tr('VYŠMYKLA SA!', 'SHE SLIPPED AWAY!'), [tr('Hladká je, potvora. Skús to znova!', 'Slippery beast. Try again!'), tr('Už je unavená, ešte raz!', 'She is getting tired, once more!')][r.slips - 1] ?? '', 1800);
      return;
    }
    this.caught = true;
    this.pig.ribbon(true);
    this.reward(tr('KAROLÍNA MÁ MILOSŤ!', 'KAROLÍNA IS PARDONED!'), tr('Kto takto beží, toho nejeme. Mäso doviezol mäsiar', 'Whoever runs like that is not eaten. The butcher has brought the meat'), 40, 0, 'pig', 4600);
  }

  protected step(dt: number, _hour: number, me: { x: number; z: number }): void {
    if (!this.caught) this.flee(dt, me);
    else {
      this.pig.update(dt, 0);
      this.pig.root.position.x = PEN.x + Math.sin(this.time * 0.3) * 0.4;
      this.pig.root.position.z = PEN.z;
      this.pig.root.position.y += 0.06;
      this.pig.root.rotation.y = Math.PI / 2 + Math.sin(this.time * 0.3) * 0.6;
    }
    this.steam.forEach((m, i) => {
      const t = (this.time * 0.35 + i / 5) % 1;
      m.position.set(POT.x + Math.sin(i * 2 + this.time * 0.5) * 0.2, 1 + t * 1.8, POT.z);
      m.scale.setScalar(0.6 + t * 1.6);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.22 * (1 - t);
    });
    if (!this.cast.length) this.guestsIn = this.cooks = [];
    // They drop in one after the other, once there is something to eat
    if (this.caught) for (const g of this.guestsIn) if (!g.a.away && this.go(g.a, g.seat.x, g.seat.z, 1.5, dt)) {
      this.face(g.a, BAR.x, BAR.z + 2, dt);
      g.a.act = g.served ? 'sip' : 'stand';
    }
    if (this.job && !this.held) this.job = null;
    if (this.job?.what === 'stir') this.job.swing.update(dt);
    if (this.job?.what === 'stuff') {
      const how = this.job.fill.update(dt, this.host.keys.space);
      if (how) this.stuffed(how);
    }
  }

  private stuffed(how: 'thin' | 'good' | 'burst'): void {
    const j = this.job;
    if (j?.what !== 'stuff') return;
    if (how === 'good') {
      j.good++;
      this.host.sound('chime');
      if (j.good < PIG.sausages) return;
      this.job = null;
      this.free();
      this.finished.stuff = true;
      this.reward(tr('JATERNICE AKO Z OBRÁZKA', 'SAUSAGES LIKE IN A PICTURE'), j.burst ? tr(`Prasklo ich len ${j.burst}`, `Only ${j.burst} burst`) : tr('A ani jedna nepraskla!', 'And not one of them burst!'), 30, 20);
      return this.settle();
    }
    if (how === 'burst') {
      j.burst++;
      this.host.sound('splash');
      if (this.cooks[1]) this.say(this.cooks[1], [tr('Na mňa nie, mám novú zásteru!', 'Not on me, my apron is new!'), tr('To bola posledná dobrá črevá!', 'That was my last good casing!'), tr('Nejdeš na ňu ako na traktor!', 'It is not a tractor!')][j.burst % 3]);
    } else this.host.sound('beep');
  }

  public override heave(): void {
    const j = this.job;
    if (j?.what !== 'stir') return;
    const how = j.swing.press();
    if (how < 0) {
      j.done = Math.max(0, j.done - 1);
      this.host.sound('thud');
      if (this.cooks[0]) this.say(this.cooks[0], tr('Prihára! Miešaj, nespi!', 'It is burning! Stir, do not sleep!'));
      return;
    }
    j.done++;
    j.swing.speed += 0.22;
    this.host.sound('swish');
    if (j.done < PIG.strokes) return;
    this.job = null;
    this.free();
    this.finished.stir = true;
    this.reward(tr('OVAR JE HOTOVÝ!', 'THE BROTH IS READY!'), tr('Neprihorel, a to je umenie', 'It did not burn, and that is an art'), 30, 40);
    this.settle();
  }

  /** Everything done: nobody leaves such a yard with empty hands. */
  private settle(): void {
    const f = this.finished;
    if (this.paid || !(f.stir && f.stuff && f.pour)) return;
    this.paid = true;
    this.reward(tr('VÝSLUŽKA!', 'A PARCEL TO TAKE HOME!'), tr('Jaternice, tlačenka, škvarky — a nezabudni vrátiť hrniec', 'Sausages, brawn, crackling — and do not forget to bring back the pot'), 80, 100, 'custom', 5200);
  }

  private near(p: { x: number; z: number }, x: number, z: number, r = 2.1): boolean {
    return Math.hypot(p.x - x, p.z - z) < r;
  }

  private thirsty(x: number, z: number) {
    return this.caught ? this.guestsIn.find((g) => !g.served && !g.a.away && this.near(g.seat, g.a.x, g.a.z, 0.5) && this.near(g.a, x, z, 1.7)) : undefined;
  }

  public prompt(x: number, z: number): Hint | null {
    if (!this.caught) return this.near(this.run, x, z, 1.7) ? { use: 'pig', text: tr('Chytiť Karolínu!', 'Catch Karolína!') } : null;
    if (this.thirsty(x, z)) return { use: 'beer', text: tr('Naliať slivovicu — „ja len na skok!“', 'Pour a slivovica — “I have just dropped in!”') };
    if (!this.finished.stir && this.near(POT, x, z)) return { use: 'pot', text: tr('Miešať v kotle', 'Stir the cauldron') };
    return !this.finished.stuff && this.near(BENCH, x, z, 2.6) ? { use: 'pot', text: tr('Plniť jaternice', 'Fill the sausages') } : null;
  }

  public use(x: number, z: number): boolean {
    if (this.job) {
      this.leave();
      return true;
    }
    const hint = this.prompt(x, z);
    if (!hint) return false;
    if (!this.caught) this.grab();
    else if (hint.use === 'beer') this.pour(this.thirsty(x, z)!);
    else if (this.near(POT, x, z) && !this.finished.stir) {
      this.job = { what: 'stir', swing: new Swing(2.1, 0.32), done: 0 };
      this.hold(POT.x + 0.2, POT.z - 1.25, Math.atan2(-0.2, 1.25), (b, t) => b.dig(t));
      this.host.banner(tr('MIEŠAJ!', 'STIR!'), touchOn() ? tr('Skok, keď je ručička v zelenom', 'Jump while the hand is in the green') : tr('[Space], keď je ručička v zelenom. [X] stačilo.', '[Space] while the hand is in the green. [X] enough.'), 3000);
    } else {
      this.job = { what: 'stuff', fill: new Fill(0.62, 0.13), good: 0, burst: 0 };
      this.hold(BENCH.x - 1.75, BENCH.z, 1.57, (b, t) => {
        b.walk(0, 0, 0.03);
        b.lift(0.25 + (this.host.keys.space ? 0.05 * Math.sin(t * 20) : 0), t);
      });
      this.host.banner(tr('PLŇ JATERNICE!', 'FILL THE SAUSAGES!'), touchOn() ? tr('Drž skok a pusti v zelenom', 'Hold jump and let go in the green') : tr('Drž [Space] a pusti v zelenom', 'Hold [Space] and let go in the green'), 3000);
    }
    return true;
  }

  private pour(g: { a: Actor; served: boolean }): void {
    g.served = true;
    this.poured++;
    this.host.sound('clink');
    // One pours, one has to drink along: at least every other time
    if (this.poured % 2 === 1) this.host.drink(0.45);
    this.say(g.a, [tr('No dobre, ale len jeden!', 'All right, but only one!'), tr('Na druhú nohu!', 'One for the other leg!'), tr('Ja šoférujem… tak len do polky.', 'I am driving… just half of it then.'), tr('To je domáca? To je liek!', 'Is it home-made? That is medicine!'), tr('Len na skok som… a kde sa sedí?', 'I have just dropped in… and where does one sit?')][this.poured % 5]);
    if (this.poured < PIG.guests) return;
    this.finished.pour = true;
    this.reward(tr('NIKTO NEODIŠIEL SMÄDNÝ', 'NOBODY WENT AWAY THIRSTY'), tr('„Len na skok“ znamená do večera', '“Just dropped in” means until the evening'), 20);
    this.settle();
  }

  public override get busy(): boolean {
    return this.job !== null;
  }

  public override leave(): void {
    if (this.job) this.free();
    this.job = null;
  }

  public override get pressing(): Hint | null {
    return this.job && { use: 'pot', text: this.job.what === 'stir' ? tr('Miešať', 'Stir') : tr('Drž a pusti', 'Hold, let go') };
  }

  public override panel(): PanelState | null {
    const j = this.job, f = this.finished;
    if (j?.what === 'stir') return { title: `${tr('V kotle', 'In the cauldron')}`, line: `${j.done} / ${PIG.strokes}`, note: tr('Do zeleného, inak prihorí', 'Into the green, or it burns'), gauge: j.swing.gauge };
    if (j?.what === 'stuff') return { title: `${tr('Jaternice', 'Sausages')}`, line: `${j.good} / ${PIG.sausages}${j.burst ? ` · ${j.burst}` : ''}`, note: tr('Drž, plň, pusti v zelenom', 'Hold, fill, let go in the green'), gauge: j.fill.gauge };
    const me = this.host.peds.state;
    if (this.paid || Math.hypot(me.x - YARD.x, me.z - YARD.z) > (this.caught ? 22 : 60)) return null;
    if (!this.caught) return { title: `${tr('Chyť Karolínu', 'Catch Karolína')}`, line: `${Math.round(Math.hypot(me.x - this.run.x, me.z - this.run.z))} m`, note: tr('Keď sa zadýcha, dobehneš ju', 'You will catch up once she is out of breath') };
    const tick = (on: boolean) => (on ? '{done}' : '{todo}');
    return { title: `${tr('Zabíjačka', 'Pig feast')}`, line: `{pot} ${tick(f.stir)}  {pig} ${tick(f.stuff)}  ${f.pour ? '{beer} {done}' : `{beer} ${this.poured}/${PIG.guests}`}`, note: tr('Kotol, jaternice, a naliať každému', 'Cauldron, sausages, and a glass for everybody') };
  }

  /** Where she is, for the radar. */
  public override get goal(): { x: number; z: number } | null {
    return this.caught ? null : this.run;
  }

  protected lines(): { who: Actor; text: string }[] {
    if (!this.cooks.length) return [];
    const [master, granny, aunt, one, two] = this.cooks;
    if (!this.caught) return [
      { who: master, text: tr('Ušla! Karolína ušla! Kde je ten, čo mal zatvoriť?', 'She has gone! Karolína has gone! Who was to close the gate?') }, { who: one, text: tr('Ja som zatváral… myslím.', 'I closed it… I think.') },
      { who: granny, text: tr('Utekaj za ňou, ty máš mladé nohy!', 'Run after her, you have got young legs!') },
    ];
    return [
      { who: master, text: tr('Trochu majoránky… a ešte trochu… a teraz je tam všetka.', 'A little marjoram… a little more… and now it is all in there.') }, { who: granny, text: tr('Za mňa sa cesnak nemeral. Cesnak sa cítil!', 'I never measured garlic. Garlic is a feeling!') },
      { who: two, text: tr('Ja by som už aj šiel, ale nechcem uraziť.', 'I would be going, but I do not want to offend.') }, { who: aunt, text: tr('A kto zas zjedol všetky škvarky?', 'And who has eaten all the crackling again?') },
      { who: one, text: tr('Karolína sa na nás pozerá. Dajte jej jablko.', 'Karolína is watching us. Give her an apple.') }, { who: master, text: tr('Doktor mi zakázal mastné. Doktor tu nie je.', 'The doctor has forbidden me fat. The doctor is not here.') },
    ];
  }

  public override close(): void {
    super.close();
    this.pig.ribbon(false);
    Object.assign(this.run, { x: YARD.x + 9, z: YARD.z - 9, slips: 0, scared: 0 });
    Object.assign(this.finished, { stir: false, stuff: false, pour: false });
    this.caught = this.paid = false;
    this.poured = 0;
  }
}
