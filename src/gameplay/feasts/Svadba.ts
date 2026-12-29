import * as THREE from 'three';
import { gendered } from '../../entities/Characters';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { wreath } from '../../entities/Kroj';
import { blob, join, stick } from '../../entities/Shapes';
import { carWheel } from '../../entities/VehicleModels';
import { veteran } from '../../entities/Veterans';
import { tr } from '../../i18n';
import { touchOn } from '../../settings';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import { FEASTS } from '../Calendar';
import { Dance, Steady } from '../Knacks';
import { Course } from '../RaceRules';
import { HallBand, hallOf } from './Hall';
import { Scene, type Actor, type FeastHost } from './Scene';
import { after, KIDNAP, Ransom, UNCLE, type WeddingAct } from './WeddingRules';

/** From Hlavná along the lane to the door of the hall. */
const DRIVE = new Course([{ x: 50.6, z: 63 }, { x: 52, z: 57.3 }, { x: 66.4, z: -8.4 }, { x: 72.5, z: -36 }]);
/** Metres along it where the car waits, where the rope is, and where it parks. */
const WAITS = 42, ROPE = 47.5, PARKS = 80;
/** In front of the hall, where the two sides of the family get to know each other. */
const YARD = { x: 71, z: -13.6 };

/** A Saturday in October. Five things to do, one after the other; bride, groom and families are invented. */
export class Svadba extends Scene {
  public act: WeddingAct = 'rope';
  private readonly hall: ReturnType<typeof hallOf>;
  private readonly band: HallBand;
  private readonly car = new THREE.Group();
  private readonly wheels: THREE.Object3D[] = [];
  private readonly rope: THREE.Mesh;
  private s = 8;
  private driver: Humanoid | null = null;
  private bride: Actor | null = null;
  private groom: Actor | null = null;
  private uncle: Actor | null = null;
  private rival: Actor | null = null;
  private others: Actor[] = [];
  private ransom: Ransom | null = null;
  private guard: { time: number; sent: number; stopped: number; thieves: { a: Actor; caught: boolean; gone: boolean }[] } | null = null;
  private dance: Dance | null = null;
  private walk: { steady: Steady; far: number } | null = null;

  constructor(host: FeastHost) {
    super(host, FEASTS.find((f) => f.id === 'svadba')!, { x: 78, z: -8 }, 120);
    this.hall = hallOf(host.world);
    this.band = new HallBand(host, (...a) => this.actor(...a), (a, t) => this.instrument(a, t));
    const m = veteran('saloon', 0xf4f1ea), mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), body = new THREE.Mesh(m.body, mat);
    body.castShadow = true;
    const l = m.length / 2;
    // Flowers on the bonnet, ribbons, and tins on a string behind
    const trim = new THREE.Mesh(join([
      ...Array.from({ length: 12 }, (_, i) => blob(0.09, 0.08, 0.09, [Math.cos(i * 0.52) * 0.24, 1.0, l - 0.75 + Math.sin(i * 0.52) * 0.2], [0xc9302c, 0xf6e7ea, 0xe58aa5][i % 3], 6)),
      ...[-0.5, -0.1, 0.35].flatMap((x, i) => [stick([x * 0.5, 0.45, -l], [x, 0.09, -l - 0.9 - i * 0.2], 0.008, 0.008, 0xe8e2d0, 4), stick([x, 0.06, -l - 0.85 - i * 0.2], [x, 0.16, -l - 0.85 - i * 0.2], 0.05, 0.05, 0xb4bac0, 8)]),
    ]), mat);
    this.car.add(body, trim, ...m.wheels.map(([x, z]) => {
      const w = new THREE.Mesh(carWheel(m.wheelR), mat);
      w.position.set(x, m.wheelR, z);
      this.wheels.push(w);
      return w;
    }));
    this.seat = m.seat;
    this.group.add(this.car);
    const a = DRIVE.point(ROPE, 3.4), b = DRIVE.point(ROPE, -3.4);
    this.rope = new THREE.Mesh(join([
      stick([a.x, 0.95, a.z], [(a.x + b.x) / 2, 0.75, (a.z + b.z) / 2], 0.02, 0.02, 0xd8c79a), stick([(a.x + b.x) / 2, 0.75, (a.z + b.z) / 2], [b.x, 0.95, b.z], 0.02, 0.02, 0xd8c79a),
      ...Array.from({ length: 11 }, (_, i) => {
        const k = (i + 0.5) / 11, y = 0.95 - 0.2 * (1 - Math.abs(k * 2 - 1));
        return stick([a.x + (b.x - a.x) * k, y, a.z + (b.z - a.z) * k], [a.x + (b.x - a.x) * k, y - 0.32, a.z + (b.z - a.z) * k], 0.035, 0.015, [0xc9302c, 0xf4f1e8, 0x2f62ad][i % 3], 4);
      }),
    ]), mat);
    this.group.add(this.rope);
  }

  private readonly seat: [number, number, number];

  protected people(): void {
    const { at, yaw } = this.hall, floor = 0.12;
    const put = (n: number, x: number, z: number, turn: number, act: Actor['act'], more = {}) => {
      const p = at(x, z);
      return this.actor(new Humanoid({ ...villagerLook(n), ...more }), p.x, p.z, yaw + turn, act, floor);
    };
    this.bride = put(1001, 25.6, 9.4, Math.PI, 'stand', { height: 1.68, girth: 0.98, hair: 0x6b3f22, hairStyle: 'bun', top: 0xfaf8f4, accent: 0xfaf8f4, bottoms: 0xfaf8f4, lower: 'skirt', sleeves: 'long', shoes: 0xf4f1e8 });
    this.bride.body.attach('head', wreath());
    this.groom = put(1002, 25.6, 10.8, Math.PI, 'stand', { height: 1.82, girth: 1, hair: 0x3a2a1c, hairStyle: 'short', beard: false, top: 0x17181c, accent: 0xf4f1e8, bottoms: 0x17181c, lower: 'trousers', sleeves: 'long', shoes: 0x0f0f12 });
    this.uncle = put(1004, 22, 7.2, 0.6, 'sip', { girth: 1.35, height: 1.72, hairStyle: 'bald', top: 0x5a3f2f, accent: 0xc9302c, sleeves: 'long', lower: 'trousers' });
    this.others = [[14, 6.6, 1.5], [13.2, 7.4, 1.5], [15.4, 13.4, -1.5], [16.4, 13, -1.5], [20, 13.6, -1.5], [21.2, 13.2, -1.5], [12.4, 12.6, 0]].map(([x, z, t], i) => put(1010 + i, x, z, t, i % 3 === 2 ? 'chat' : i % 2 ? 'groove' : 'clap', i % 2 ? { lower: 'skirt', sleeves: 'long' } : { sleeves: 'long' }));
    this.band.gather();
    // Outside: two with the rope, and somebody from the other side of the family
    const a = DRIVE.point(ROPE, 3.7), b = DRIVE.point(ROPE, -3.7);
    this.others.push(this.actor(new Humanoid(villagerLook(1030)), a.x, a.z, a.yaw + Math.PI, 'stand'), this.actor(new Humanoid(villagerLook(1033)), b.x, b.z, b.yaw + Math.PI, 'chat'));
    this.rival = this.actor(new Humanoid(RIVAL.look), YARD.x, YARD.z, -1.4, 'chat');
    this.driver = new Humanoid({ ...villagerLook(1040), hairStyle: 'short', top: 0x17181c, accent: 0xf4f1e8, lap: true });
    this.driver.root.position.set(...this.seat);
    this.car.add(this.driver.root);
  }

  private to(next: WeddingAct): void {
    this.act = next;
  }

  protected step(dt: number, _hour: number, me: { x: number; z: number }): void {
    if (!this.cast.length) {
      this.bride = this.groom = this.uncle = this.rival = null;
      this.others = [];
      this.guard = null;
      if (this.driver) {
        this.car.remove(this.driver.root);
        this.driver.dispose();
        this.driver = null;
      }
    }
    if ((this.dance || this.walk || this.ransom) && !this.held) this.dance = this.walk = this.ransom = null;
    // The car: up to the rope, and on once it has been lowered
    const goal = this.act === 'rope' ? WAITS : PARKS, v = Math.min(5, Math.max(0, goal - this.s) * 0.8), p = DRIVE.point((this.s += v * dt));
    this.car.position.set(p.x, this.host.world.floorHeight(p.x, p.z), p.z);
    this.car.rotation.y = p.yaw;
    for (const w of this.wheels) w.rotation.x += v * dt * 2.8;
    this.driver?.sit(this.time, 0.47, v > 1 ? 0 : 1, 0);
    this.rope.visible = this.act === 'rope';
    if (this.act !== 'rope') this.band.update(dt, Math.hypot(this.hall.at(28, 10).x - me.x, this.hall.at(28, 10).z - me.z), 'yamaha');
    if (this.guard) this.watch(dt, me);
    if (this.dance) this.turn(dt);
    if (this.walk) this.support(dt);
    if (this.bride && !this.dance && this.act !== 'guard') this.bride.act = this.act === 'rope' ? 'stand' : 'dance';
  }

  /** Masked men come for the bride one after the other; whoever touches them has stopped them. */
  private watch(dt: number, me: { x: number; z: number }): void {
    const g = this.guard!, { at, yaw } = this.hall;
    g.time += dt;
    if (g.sent < KIDNAP.count && g.time > g.sent * KIDNAP.every) {
      const n = g.sent++, from = at(10.2, n % 2 ? 3.8 : 3.2), body = new Humanoid({ ...villagerLook(1060 + n * 2), top: 0x202226, accent: 0x202226, bottoms: 0x202226, lower: 'trousers', sleeves: 'long', hairStyle: 'cap' });
      body.attach('head', new THREE.Mesh(join([blob(0.125, 0.06, 0.05, [0, 0.06, 0.085], 0xf2c14a, 8)]), new THREE.MeshLambertMaterial({ vertexColors: true })));
      const a = this.actor(body, from.x, from.z, yaw, 'walk', 0.12);
      g.thieves.push({ a, caught: false, gone: false });
      this.say(a, [tr('Ja sa len spýtať, kde je záchod.', 'I am only asking where the toilet is.'), tr('Pst! Nevidel si ma.', 'Shh! You have not seen me.'), tr('Doniesol som pizzu… pre nevestu.', 'I have brought a pizza… for the bride.')][n % 3], 2.4);
    }
    for (const t of g.thieves) {
      if (t.gone || t.a.away) continue;
      const door = at(10.2, 3.4), lane = at(12, 9), goal = t.caught ? door : Math.hypot(t.a.x - door.x, t.a.z - door.z) < 5 ? lane : this.bride!;
      if (!t.caught && Math.hypot(t.a.x - me.x, t.a.z - me.z) < 1.25) {
        t.caught = true;
        g.stopped++;
        this.host.sound('chime');
        this.say(t.a, [tr('No dobre, dobre… aspoň polievku!', 'All right, all right… some soup at least!'), tr('Au! Veď je to len zvyk!', 'Ouch! It is only a custom!'), tr(gendered('Ty si nejaký silný!', 'Ty si nejaká silná!'), 'You are quite strong!')][g.stopped % 3], 2.2);
      }
      if (this.go(t.a, goal.x, goal.z, t.caught ? 2.2 : KIDNAP.pace, dt) || (!t.caught && Math.hypot(t.a.x - this.bride!.x, t.a.z - this.bride!.z) < 0.9)) {
        if (goal !== lane && t.caught) {
          t.gone = true;
          this.dismiss(t.a);
        } else if (goal === this.bride) return this.stolen();
      }
      t.a.y = 0.12;
    }
    if (this.act === 'guard' && g.sent === KIDNAP.count && g.thieves.every((t) => t.gone || t.caught)) {
      this.clear();
      this.reward(tr('NEVESTA ZOSTALA! 👰', 'THE BRIDE HAS STAYED! 👰'), tr('Ženích dýcha, svokra tiež', 'The groom can breathe again, and so can his mother-in-law'), 60, 0, 'wedding');
      this.to(after('guard'));
    }
  }

  private stolen(): void {
    this.clear();
    this.host.sound('lost');
    this.host.earn(-KIDNAP.ransom);
    this.host.banner(tr('UNIESLI NEVESTU!', 'THE BRIDE HAS BEEN KIDNAPPED!'), tr(`Našli ju v krčme, spievala. Výkupné: -€${KIDNAP.ransom}`, `She was found in the pub, singing. Ransom: -€${KIDNAP.ransom}`), 4600);
    this.to(after('guard'));
  }

  private clear(): void {
    for (const t of this.guard?.thieves ?? []) if (!t.gone) this.dismiss(t.a);
    this.guard = null;
  }

  /** The bride and the player go round each other. */
  private turn(dt: number): void {
    const d = this.dance!, c = this.hall.at(20, 9.8), a = this.time * 0.9;
    this.hold(c.x + Math.sin(a) * 0.42, c.z + Math.cos(a) * 0.42, a + Math.PI, (b, t) => b.dance(t));
    if (this.bride) Object.assign(this.bride, { x: c.x - Math.sin(a) * 0.42, z: c.z - Math.cos(a) * 0.42, yaw: a, act: 'dance' });
    if (!d.update(dt)) return;
    this.dance = null;
    this.free();
    this.home();
    const nice = d.grace >= 0.6;
    this.reward(nice ? tr('REDOVÝ AKO VYŠITÝ! 💃', 'A PERFECT DANCE! 💃') : tr(gendered('STÚPIL SI JEJ NA ŠATY', 'STÚPILA SI JEJ NA ŠATY'), 'YOU STEPPED ON HER DRESS'), nice ? tr('Nevesta je zlatá, peniažky sú v zástere', 'The bride is a treasure, the money is in the apron') : tr('Ale minca cinkla a to sa počíta', 'But the coin clinked, and that is what counts'), nice ? 30 : 0, 15, 'wedding');
    this.to(after('dance'));
  }

  private home(): void {
    const p = this.hall.at(25.6, 9.4);
    if (this.bride) Object.assign(this.bride, { ...p, yaw: this.hall.yaw + Math.PI });
  }

  /** Arm in arm with the uncle, who leans. */
  private support(dt: number): void {
    const w = this.walk!, u = this.uncle, s = w.steady;
    if (!u) return;
    // The key for left makes him lean to the left, which the gauge shows on its left
    const up = s.update(dt, -this.host.keys.x);
    w.far += dt * UNCLE.pace * (1 - Math.abs(s.mark) * 0.5);
    const p = this.hall.at(22 - w.far, 9.6 + Math.sin(w.far * 1.3) * 0.5), side = this.hall.at(22 - w.far, 10.35 + Math.sin(w.far * 1.3) * 0.5), yaw = this.hall.yaw + Math.PI;
    Object.assign(u, { ...p, yaw, act: 'walk', pace: 1, lean: -s.mark * 0.5 });
    this.hold(side.x, side.z, yaw, (b) => b.walk(w.far * 4, 1, 0.03));
    if (!up) {
      w.far = Math.max(0, w.far - 2.5);
      w.steady = new Steady(0.55);
      this.host.sound('thud');
      this.say(u, [tr('Ja nie som opitý! To podlaha je krivá!', 'I am not drunk! It is the floor that is crooked!'), tr('Nechajte ma, tu je mäkko…', 'Leave me, it is soft here…')][Math.floor(w.far) % 2]);
    } else if (w.far >= UNCLE.far) {
      this.walk = null;
      this.free();
      Object.assign(u, { act: 'groan', lean: 0, yaw: this.hall.yaw });
      this.reward(tr('STRÝKO SEDÍ! 🪑', 'THE UNCLE IS SEATED! 🪑'), tr('„Ty si dobrý človek! Kto si?“', '“You are a good person! Who are you?”'), 25, 0, 'wedding');
      this.to(after('uncle'));
      this.host.banner(tr('STRÝKO SEDÍ! 🪑 + €25', 'THE UNCLE IS SEATED! 🪑 + €25'), tr('Vonku pred sálou už niekto kričí „vaša strana!“', 'Outside in front of the hall somebody is already shouting “your side!”'), 4600);
    }
  }

  private near(a: { x: number; z: number } | null, x: number, z: number, r = 2.2): boolean {
    return a !== null && Math.hypot(a.x - x, a.z - z) < r;
  }

  public prompt(x: number, z: number): Hint | null {
    if (this.busy || this.guard || !this.bride) return null;
    switch (this.act) {
      case 'rope': return this.s > WAITS - 4 && this.near(DRIVE.point(ROPE - 1, 0), x, z, 5) ? { use: 'ring', text: tr('Pýtať výkupné od svadobčanov', 'Ask the wedding party for a ransom') } : null;
      case 'guard': return this.near(this.bride, x, z, 3) ? { use: 'ring', text: tr('Strážiť nevestu', 'Guard the bride') } : null;
      case 'dance': return this.near(this.bride, x, z, 3) ? { use: 'dance', text: tr('Redový tanec s nevestou (€10)', 'Dance with the bride (€10)') } : null;
      case 'uncle': return this.near(this.uncle, x, z) ? { use: 'hand', text: tr('Odprevadiť strýka na stoličku', 'Walk the uncle to his chair') } : null;
      case 'brawl': return this.near(this.rival, x, z) && !this.rival!.away ? { use: 'duel', text: tr(gendered('„Čo si povedal o našej strane?!“', '„Čo si povedala o našej strane?!“'), '“What did you say about our side?!”') } : null;
      default: return null;
    }
  }

  public use(x: number, z: number): boolean {
    if (this.ransom) {
      this.agree();
      return true;
    }
    if (this.dance || this.walk) {
      this.leave();
      return true;
    }
    if (!this.prompt(x, z)) return false;
    const say = (title: string, text: string) => this.host.banner(title, text, 3800);
    if (this.act === 'rope') {
      this.ransom = new Ransom();
      const p = DRIVE.point(ROPE + 1.4, 0);
      this.hold(p.x, p.z, p.yaw + Math.PI, (b, t) => b.chat(t, 1));
      say(tr('KAM SA PONÁHĽATE?', 'WHERE ARE YOU OFF TO?'), touchOn() ? tr('Skok = pýtaj viac, druhé tlačidlo = platí', 'Jump = ask for more, the other button = done') : tr('[Space] = pýtaj viac, [F] = platí', '[Space] = ask for more, [F] = done'));
    } else if (this.act === 'guard') {
      this.guard = { time: 0, sent: 0, stopped: 0, thieves: [] };
      say(tr('STRÁŽ NEVESTU!', 'GUARD THE BRIDE!'), tr('Maskovaní prídu od dverí. Stačí sa ich dotknúť.', 'Masked men will come from the door. Touching them is enough.'));
    } else if (this.act === 'dance') {
      this.host.earn(-10);
      this.host.sound('clink');
      this.dance = new Dance(2.6, 0.34, 12);
      this.turn(0);
      say(tr('REDOVÝ!', 'THE BRIDE\'S DANCE!'), touchOn() ? tr('Skok do rytmu, keď je ručička v zelenom', 'Jump to the beat while the hand is in the green') : tr('[Space] do rytmu, keď je ručička v zelenom', '[Space] to the beat while the hand is in the green'));
    } else if (this.act === 'uncle') {
      this.walk = { steady: new Steady(0.55), far: 0 };
      this.support(0);
      say(tr('DRŽ STRÝKA!', 'HOLD THE UNCLE!'), touchOn() ? tr('Páčkou ho vyrovnávaj doľava a doprava', 'Balance him to the left and right with the stick') : tr('[A] a [D]: vyrovnávaj ho', '[A] and [D]: balance him'));
    } else this.host.duel(RIVAL, (won) => {
      if (this.act !== 'brawl') return;
      this.to('over');
      if (won) this.reward(tr('BEZ BITKY NIE JE SVADBA! 🥊', 'NO WEDDING WITHOUT A FIGHT! 🥊'), tr('Už ste rodina. Ide sa na kapustnicu', 'You are family now. Time for cabbage soup'), 60, 40, 'wedding', 5000);
      else this.host.banner(tr('A UŽ STE RODINA', 'AND NOW YOU ARE FAMILY'), tr('Podal ti ruku aj zmrzlinu na oko. Kapustnica je o polnoci', 'He gave you his hand, and ice cream for your eye. Cabbage soup is at midnight'), 5000);
    });
    return true;
  }

  private agree(): void {
    const { offer } = this.ransom!;
    this.ransom = null;
    this.free();
    this.reward(tr('CESTA JE VOĽNÁ! 💍', 'THE ROAD IS CLEAR! 💍'), tr('Teraz do sály — nevestu treba strážiť', 'Now into the hall — somebody has to guard the bride'), offer, 0, 'wedding', 4600);
    this.to(after('rope'));
  }

  public override heave(): void {
    if (this.ransom) {
      if (this.ransom.more()) return this.host.sound('chime');
      this.ransom = null;
      this.free();
      this.host.sound('horn');
      this.host.drink(0.4);
      this.host.banner(tr(gendered('PREHNAL SI TO!', 'PREHNALA SI TO!'), 'YOU WENT TOO FAR!'), tr('Ženích ti podal pohárik a obišli ťa. V sále treba strážiť nevestu', 'The groom handed you a shot, and they drove round you. The bride needs guarding in the hall'), 4600);
      this.to(after('rope'));
      return;
    }
    const good = this.dance?.press();
    if (good === undefined || good === null) return;
    this.host.sound(good ? 'chime' : 'beep');
    if (!good && this.bride) this.say(this.bride, tr('Au, moja noha!', 'Ouch, my foot!'), 1.4);
  }

  public override get busy(): boolean {
    return this.ransom !== null || this.dance !== null || this.walk !== null;
  }

  public override leave(): void {
    if (this.busy) this.free();
    if (this.uncle) this.uncle.lean = 0;
    if (this.dance) this.home();
    this.ransom = this.dance = this.walk = null;
  }

  public override get pressing(): Hint | null {
    return this.ransom ? { use: 'talk', text: tr('Málo! Pýtať viac', 'Too little! Ask for more') } : this.dance ? { use: 'dance', text: tr('Krok', 'Step') } : null;
  }

  public override panel(): PanelState | null {
    const title = `💍 ${tr('Svadba', 'Wedding')}`;
    if (this.ransom) return { title, line: `€${this.ransom.offer}`, note: [tr('„Pustite nás, polievka stydne!“', '“Let us through, the soup is getting cold!”'), tr('„Viac nemám!“', '“That is all I have!”'), tr('„Svokra, požičajte!“', '“Mother-in-law, lend me some!”'), tr('Ženích červenie…', 'The groom is turning red…')][Math.min(3, this.ransom.asked)] };
    if (this.guard) return { title, line: `🛡️ ${this.guard.stopped} / ${KIDNAP.count}`, note: tr('Dotkni sa ich skôr, než prídu k neveste', 'Touch them before they reach the bride') };
    if (this.dance) return { title, line: `${this.dance.hits} / ${this.dance.beats}`, note: tr('Do rytmu!', 'To the beat!'), gauge: this.dance.swing.gauge };
    if (this.walk) return { title, line: `${Math.min(100, Math.round((this.walk.far / UNCLE.far) * 100))} %`, note: tr('Nech nespadne!', 'Do not let him fall!'), gauge: this.walk.steady.gauge };
    return null;
  }

  public override get goal(): { x: number; z: number } | null {
    const me = this.host.peds.state;
    if (Math.hypot(me.x - this.middle.x, me.z - this.middle.z) > 120) return null;
    if (this.act === 'rope') return DRIVE.point(ROPE, 0);
    if (this.act === 'brawl') return YARD;
    return this.act === 'over' ? null : this.act === 'uncle' ? this.uncle : this.bride;
  }

  protected lines(): { who: Actor; text: string }[] {
    const { bride, groom, uncle, rival } = this;
    if (!bride || !groom || !uncle || !rival) return [];
    const outside = !this.host.world.roomAt(this.host.peds.state.x, this.host.peds.state.z), n = this.others.length;
    if (outside) return this.act === 'rope'
      ? [{ who: this.others[n - 1], text: tr('Drž špagát, už idú! A tvár sa chudobne.', 'Hold the rope, they are coming! And look poor.') }, { who: this.others[n - 2], text: tr('Pod dvadsať eur nepúšťame ani kňaza.', 'Under twenty euros we do not even let the priest through.') }]
      : [{ who: rival, text: tr('Vaša strana zjedla všetky rezne!', 'Your side has eaten all the schnitzels!') }, { who: rival, text: tr('Kto povedal, že náš krstný nevie tancovať?!', 'Who said our godfather cannot dance?!') }];
    return [
      { who: uncle, text: tr('Ja som ju držal na rukách, keď bola takátoto malá!', 'I held her in my arms when she was this small!') }, { who: this.others[0], text: tr('Koľko dali do obálky, to nepovedia…', 'What they put in the envelope they will not say…') },
      { who: groom, text: tr('Už len dvesto ľuďom poďakovať…', 'Only two hundred people left to thank…') }, { who: this.others[2], text: tr('Torta má štyri poschodia, dom len jedno.', 'The cake has four storeys, the house only one.') },
      { who: bride, text: tr('Kto mi dupol na vlečku?!', 'Who trod on my train?!') }, { who: this.others[4], text: tr('Kapustnicu dávajú o polnoci, dovtedy vydrž.', 'Cabbage soup is at midnight, hold out until then.') },
    ];
  }

  public override close(): void {
    this.clear();
    super.close();
    this.act = 'rope';
    this.s = 8;
  }
}

/** Somebody from the other side of the family. Invented like all of them. */
const RIVAL = {
  name: 'Krstný z druhej strany', skill: 0.4, strength: 0.95, blow: ['VAŠA STRANA!', 'YOUR SIDE!'] as [string, string],
  look: { ...villagerLook(1050), build: 'm' as const, height: 1.84, girth: 1.22, hairStyle: 'short' as const, top: 0xf2efe6, accent: 0x7a2e2b, sleeves: 'short' as const, bottoms: 0x1c1d22, lower: 'trousers' as const, beard: true },
};
