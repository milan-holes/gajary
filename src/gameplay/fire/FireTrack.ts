import * as THREE from 'three';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { blob, join, paint, stick } from '../../entities/Shapes';
import { tr } from '../../i18n';
import { setSettings, settings, touchOn } from '../../settings';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import type { TableWindow } from '../../ui/TableWindow';
import type { Friends } from '../../friends/Friends';
import { Kit } from '../../world/Kit';
import type { Feast } from '../Calendar';
import type { Actor } from '../feasts/Scene';
import { DailyScene, type DailyHost } from '../daily/DailyScene';
import { ATTACK, Attack, placeOf, PRIZES, TEAMS } from './FireRules';
import { FireFriends } from './FireFriends';

/** The pump, on the wide green along Hlavná, and the way one runs. The green is measured, the track on it invented. */
export const TRACK = { x: -98, z: 25.2, yaw: 1.05 };
/** `s` metres along the track and `a` to its left. */
export const onTrack = (s: number, a: number): { x: number; z: number } => ({ x: TRACK.x + Math.sin(TRACK.yaw) * s + Math.cos(TRACK.yaw) * a, z: TRACK.z + Math.cos(TRACK.yaw) * s - Math.sin(TRACK.yaw) * a });
export const alongTrack = (x: number, z: number): number => (x - TRACK.x) * Math.sin(TRACK.yaw) + (z - TRACK.z) * Math.cos(TRACK.yaw);
const FAR = ATTACK.line + 13;

const solid = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const UP = new THREE.Vector3(0, 1, 0);

/** Pump, basin and targets of the volunteer firemen. They train here every day; on the day of the contest the whole village watches. */
export class FireTrack extends DailyScene {
  public run: Attack | null = null;
  public readonly friends: FireFriends;
  private contest = false;
  private readonly targets: THREE.Mesh[] = [];
  private readonly fallen = [0, 0];
  private readonly hose: THREE.Mesh;
  private readonly jet: THREE.Mesh;
  private readonly spray: THREE.Mesh;
  private crew: Actor[] = [];

  constructor(host: DailyHost, tables: TableWindow, friends: Friends) {
    super(host, onTrack(20, 0), 110);
    this.friends = new FireFriends(tables, friends, () => this.begin(), () => host.place(onTrack(-1.4, 2.4).x, onTrack(-1.4, 2.4).z, TRACK.yaw));
    const kit = new Kit(), o = kit.at(TRACK.x, TRACK.z, TRACK.yaw);
    // Pump on its frame, the basin behind it, the line, and the board that counts
    o.box(0.9, 0.12, 0.6, -0.9, 0.12, 0, 0x2b2d30).box(0.6, 0.5, 0.45, -0.95, 0.24, 0, 0xc8281e).cyl(0.13, 0.13, 0.3, -0.55, 0.35, 0.05, 0xb4bac0, 10).box(0.3, 0.18, 0.3, -1.1, 0.74, 0, 0x33373b);
    o.cyl(1, 1, 0.7, -0.9, 0, -2, 0x2f62ad, 16).cyl(0.93, 0.93, 0.03, -0.9, 0.66, -2, 0x7fb4cf, 16);
    o.box(9, 0.02, 0.12, 0, 0.01, ATTACK.line, 0xf4f1e8).box(3, 0.02, 0.12, 0, 0.01, -0.9, 0xf4f1e8);
    ATTACK.targets.forEach((t) => o.box(0.08, 1.5, 0.08, t - 0.45, 0, FAR + 0.1, 0x6b4f33).box(0.08, 1.5, 0.08, t + 0.45, 0, FAR + 0.1, 0x6b4f33));
    this.group.add(kit.build(1, true));
    const b = onTrack(0, -0.95), w = onTrack(-2, -0.9);
    this.wall(b.x - 0.3, b.z, b.x + 0.3, b.z, 0.6, 0.9);
    this.wall(w.x - 0.4, w.z, w.x + 0.4, w.z, 1.7, 0.7);
    const mat = solid();
    const plate = join([paint(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 18).rotateX(Math.PI / 2).translate(0, 0.42, 0), 0xf4f1e8), paint(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 18).rotateX(Math.PI / 2).translate(0, 0.42, -0.005), 0xc8281e), paint(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 14).rotateX(Math.PI / 2).translate(0, 0.42, -0.01), 0xf4f1e8)]);
    for (const t of ATTACK.targets) {
      const m = new THREE.Mesh(plate, mat), p = onTrack(FAR, t);
      m.position.set(p.x, 0.95, p.z);
      m.rotation.order = 'YXZ';
      m.rotation.y = TRACK.yaw;
      m.castShadow = true;
      this.targets.push(m);
      this.group.add(m);
    }
    // One metre long each, stretched to what is needed
    this.hose = new THREE.Mesh(join([stick([0, 0, 0], [0, 1, 0], 0.045, 0.045, 0xd9d2bd, 7)]), mat);
    this.jet = new THREE.Mesh(join([stick([0, 0, 0], [0, 1, 0], 0.03, 0.14, 0xffffff, 8)]), new THREE.MeshBasicMaterial({ color: 0xdff1fb, transparent: true, opacity: 0.62, depthWrite: false }));
    this.spray = new THREE.Mesh(join([blob(0.5, 0.4, 0.35, [0, 0, 0], 0xffffff, 9)]), new THREE.MeshBasicMaterial({ color: 0xeaf6fc, transparent: true, opacity: 0.4, depthWrite: false }));
    this.hose.visible = this.jet.visible = this.spray.visible = false;
    this.group.add(this.hose, this.jet, this.spray);
  }

  public due(hour: number, feast: Feast | null): boolean {
    this.contest = feast?.id === 'hasici';
    return hour >= 7 && hour < 21;
  }

  protected people(): void {
    const crew = (n: number, s: number, a: number, yaw: number, act: Actor['act'], more = {}) => {
      const p = onTrack(s, a);
      return this.actor(new Humanoid({ ...villagerLook(n), top: 0x1d2b4d, accent: 0xc8281e, bottoms: 0x1a2338, lower: 'trousers', sleeves: 'long', hairStyle: 'cap', shoes: 0x14161a, ...more }), p.x, p.z, yaw, act);
    };
    this.crew = [crew(902, 0.4, -2.4, TRACK.yaw + 1.2, 'chat', { girth: 1.3, beard: true }), crew(905, 1.5, 3.6, TRACK.yaw - 1.6, 'stand', { build: 'f', hairStyle: 'long' }), crew(908, -1.2, 3.8, TRACK.yaw - 1.4, 'chat')];
  }

  private at(x: number, z: number): boolean {
    const p = onTrack(-0.6, 0.6);
    return Math.hypot(p.x - x, p.z - z) < 2.2;
  }

  public prompt(x: number, z: number): Hint | null {
    if (this.run) return null;
    if (this.at(x, z)) return { use: 'hose', text: `${this.contest ? tr('Súťaž — požiarny útok', 'Contest — fire attack') : tr('Tréning — požiarny útok', 'Training — fire attack')}${settings.bestFire ? ` (${tr('rekord', 'best')} ${settings.bestFire.toFixed(1)} s)` : ''}` };
    const c = this.crew[1];
    return c && Math.hypot(c.x - x, c.z - z) < 2 ? { use: 'talk', text: tr('Súťažiť s kamarátmi', 'Compete with friends') } : null;
  }

  public use(x: number, z: number): boolean {
    if (this.run) {
      this.leave();
      return true;
    }
    const what = this.prompt(x, z)?.use;
    if (what === 'hose') this.begin();
    else if (what === 'talk') this.friends.open();
    return what !== undefined;
  }

  /** Ready, steady: everything in its place. */
  public begin(): void {
    this.run = new Attack();
    this.fallen.fill(0);
    this.host.sound('whistle');
    const p = onTrack(-0.5, 0.35);
    this.hold(p.x, p.z, TRACK.yaw - 1.2, (b, t) => b.dig(t * 1.5));
    this.host.banner(tr('PRÍPRAVA — POZOR — VPRED!', 'READY — STEADY — GO!'), touchOn() ? tr('Skok v zelenom = hadica drží', 'Jump in the green = the hose holds') : tr('[Space] v zelenom = hadica drží. [X] vzdať.', '[Space] in the green = the hose holds. [X] give up.'), 2600);
  }

  public override heave(): void {
    const how = this.run?.press();
    if (how === 'slip') {
      this.host.sound('thud');
      if (this.crew[0]) this.say(this.crew[0], tr('Doľava sa to krúti! DOĽAVA!', 'You turn it to the left! LEFT!'));
    } else if (how === 'on') {
      this.host.sound('clink');
      if (this.run!.phase !== 'run') return;
      this.free();
      this.host.banner(tr('BEŽ S PRÚDNICOU!', 'RUN WITH THE NOZZLE!'), touchOn() ? tr('Rovno na bielu čiaru', 'Straight to the white line') : tr('[W] + [Shift] rovno na bielu čiaru', '[W] + [Shift] straight to the white line'), 1800);
    }
  }

  protected step(dt: number, _hour: number, me: { x: number; z: number }): void {
    if (!this.cast.length) this.crew = [];
    const r = this.run;
    this.targets.forEach((m, i) => {
      this.fallen[i] = r && r.hits[i] >= 1 ? Math.min(1, this.fallen[i] + dt * 3) : r ? 0 : Math.max(0, this.fallen[i] - dt);
      m.rotation.x = this.fallen[i] * 1.45;
    });
    this.hose.visible = r !== null && r.phase !== 'couple';
    this.jet.visible = this.spray.visible = r?.phase === 'aim' && r.water;
    if (!r) return;
    const s = alongTrack(me.x, me.z), keys = this.host.keys, was = r.phase;
    const down = r.update(dt, s, keys.x, keys.space);
    if (r.phase === 'run') {
      const side = Math.abs((me.x - TRACK.x) * Math.cos(TRACK.yaw) - (me.z - TRACK.z) * Math.sin(TRACK.yaw));
      // Off with somebody else's hose, or simply gone for a beer
      if (side > 16 || s < -9 || s > FAR + 6 || r.time > 120) return this.abandon();
    }
    if (was === 'run' && r.phase === 'aim') {
      const p = onTrack(ATTACK.line, 0);
      this.hold(p.x, p.z, TRACK.yaw, (b, t) => {
        b.walk(0, 0, 0.03);
        b.lift(0.18 + (this.run?.water ? 0.012 * Math.sin(t * 25) : 0), 0);
      });
      this.host.banner(tr('VODA!', 'WATER!'), touchOn() ? tr('Drž skok a mier páčkou na terče', 'Hold jump and aim at the targets with the stick') : tr('Drž [Space], mier [A] a [D]', 'Hold [Space], aim with [A] and [D]'), 2400);
    }
    if (r.phase === 'aim' && !this.held) return this.abandon();
    this.draw(r, me);
    if (down === null) return;
    this.host.sound('clink');
    if (r.phase === 'done') this.finish(r.time);
  }

  /** Hose on the ground behind the player, and the jet before them. */
  private draw(r: Attack, me: { x: number; z: number }): void {
    const from = onTrack(0, -0.5), l = Math.hypot(me.x - from.x, me.z - from.z), ground = this.host.world.floorHeight(me.x, me.z);
    const lay = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) => {
      const d = b.clone().sub(a), len = d.length();
      m.position.copy(a);
      m.scale.set(1, Math.max(0.01, len), 1);
      m.quaternion.setFromUnitVectors(UP, d.normalize());
    };
    if (l > 0.3) lay(this.hose, new THREE.Vector3(from.x, 0.08, from.z), new THREE.Vector3(me.x, ground + (r.phase === 'aim' ? 0.75 : 0.5), me.z));
    if (r.phase !== 'aim') return;
    const a = onTrack(ATTACK.line + 0.6, 0), hit = onTrack(FAR, r.aim);
    lay(this.jet, new THREE.Vector3(a.x, 1.15, a.z), new THREE.Vector3(hit.x, 1.3, hit.z));
    this.spray.position.set(hit.x, 1.3, hit.z);
    this.spray.scale.setScalar(0.8 + Math.random() * 0.5);
  }

  private finish(time: number): void {
    const t = Math.round(time * 10) / 10, best = !settings.bestFire || t < settings.bestFire;
    this.run = null;
    this.free();
    if (best) setSettings({ bestFire: t });
    const note = `${t.toFixed(1)} s${best ? ` • ${tr('REKORD!', 'YOUR BEST!')}` : ''}`;
    if (this.friends.finished(t)) return this.host.sound('done');
    if (!this.contest) {
      this.host.sound('done');
      return this.host.banner(tr('TERČE DOLE!', 'TARGETS DOWN!'), `${note} • ${tr('ostrá súťaž je v júni', 'the real contest is in June')}`, 3600);
    }
    const place = placeOf(t), prize = PRIZES[place];
    if (place === 1) this.reward(tr('POHÁR JE DOMA! 🏆', 'THE CUP STAYS HERE! 🏆'), note, prize, 0, 'fire', 5000);
    else {
      this.host.sound('done');
      if (prize) this.host.earn(prize);
      const ahead = TEAMS[place - 2];
      this.host.banner(`${place}. ${tr('MIESTO', 'PLACE')}`, `${note} • ${tr('pred tebou', 'ahead of you')}: ${tr(ahead.sk, ahead.en)} ${ahead.time.toFixed(1)} s${prize ? ` • + €${prize}` : ''}`, 5000);
    }
  }

  private abandon(): void {
    this.run = null;
    this.free();
    this.friends.finished(null);
    this.host.banner(tr('ÚTOK UKONČENÝ', 'ATTACK CALLED OFF'), tr('Hadice niekto zroluje za teba', 'Somebody will roll up the hoses for you'), 2200);
  }

  public override get busy(): boolean {
    return this.run !== null;
  }

  public override leave(): void {
    if (this.run) this.abandon();
  }

  public override get pressing(): Hint | null {
    return !this.run || this.run.phase === 'run' ? null : this.run.phase === 'couple' ? { use: 'hose', text: tr('Spojiť', 'Couple') } : { use: 'water', text: tr('Voda', 'Water') };
  }

  public override panel(): PanelState | null {
    const r = this.run;
    if (!r) return null;
    const title = `🚒 ${tr('Požiarny útok', 'Fire attack')}`, line = `${r.time.toFixed(1)} s`;
    if (r.phase === 'couple') return { title, line: `${line} · ${r.coupled} / ${ATTACK.couplings}`, note: r.stuck > 0 ? tr('Zaseklo sa to!', 'It is stuck!') : tr('Spoj hadice', 'Couple the hoses'), gauge: { ...r.swing.gauge, ready: r.stuck <= 0 } };
    if (r.phase === 'run') return { title, line, note: `${tr('K čiare', 'To the line')}: ${Math.max(0, Math.round(ATTACK.line - alongTrack(this.host.peds.state.x, this.host.peds.state.z)))} m` };
    const t = ATTACK.targets[r.next] ?? 0;
    // Left on the screen is left of the player
    return { title, line: `${line} · 🎯 ${Math.round(Math.max(0, ...r.hits.filter((h) => h < 1)) * 100)} %`, note: tr('Drž prúd na terči', 'Hold the jet on the target'), gauge: { mark: Math.max(-1, Math.min(1, (t - r.aim) / 3)), zone: ATTACK.reach / 3, ready: r.water } };
  }

  public override get goal(): { x: number; z: number } | null {
    return this.run?.phase === 'run' ? onTrack(ATTACK.line, 0) : null;
  }

  protected lines(): { who: Actor; text: string }[] {
    if (!this.crew.length || this.run) return [];
    const [chief, girl, lad] = this.crew;
    return [
      { who: chief, text: tr('Hasič nikdy nespí. Hasič čaká.', 'A fireman never sleeps. A fireman waits.') }, { who: lad, text: tr('Minulý rok nás predbehli dôchodcovia. S barlami!', 'Last year the pensioners beat us. On crutches!') },
      { who: girl, text: tr('Zavolaj kamarátov, dáme si to na čas!', 'Call your friends, we will do it against the clock!') }, { who: chief, text: tr('Keď nehorí, súťažíme. Keď horí, tiež prídeme.', 'When nothing burns, we compete. When something burns, we come as well.') },
    ];
  }
}
