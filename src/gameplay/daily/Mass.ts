import * as THREE from 'three';
import { gendered } from '../../entities/Characters';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { join, paint } from '../../entities/Shapes';
import { tr } from '../../i18n';
import type { BuildingData, GajaryMapData } from '../../types';
import type { Hint } from '../../ui/Icons';
import type { PanelState } from '../../ui/GamePanel';
import { churchFrame } from '../../world/ChurchInterior';
import { ENTERABLE } from '../../world/Interiors';
import type { Actor } from '../feasts/Scene';
import { isSunday } from '../league/LeagueRules';
import { Routes } from '../Routes';
import { DailyScene, type DailyHost } from './DailyScene';

type Pt = [number, number];

/** The hours of the Sunday mass. A **guess**: no timetable of the real parish could be found. */
export const MASS = { from: 10, to: 11, first: 6.5, last: 14.5 } as const;
/** Metres in one hour of the game: they stroll, and an hour is a minute. */
const PACE = 1.35, METRES = PACE * 60;
/** Couples who come, seconds in the pew that count as having been there. */
const COUPLES = 7, STAY = 20;

/** Where somebody who walks to mass and back is at this hour: metres along the way, and which way they face. */
export function onTheWay(hour: number, length: number, i: number): { s: number; there: 'home' | 'going' | 'seated' | 'returning' } {
  const come = MASS.from - 0.12 - (i % COUPLES) * 0.06, go = MASS.to + 0.04 + (i % COUPLES) * 0.05;
  if (hour >= go) {
    const s = length - (hour - go) * METRES;
    return s <= 0 ? { s: 0, there: 'home' } : { s, there: 'returning' };
  }
  const s = length - (come - hour) * METRES;
  return s <= 0 ? { s: 0, there: 'home' } : s >= length ? { s: length, there: 'seated' } : { s, there: 'going' };
}

/** What happens at this hour: the parts of a mass, much shortened. */
export function partOf(hour: number): 'before' | 'song' | 'sermon' | 'kneel' | 'stand' | 'after' {
  if (hour < MASS.from) return 'before';
  if (hour >= MASS.to) return 'after';
  const k = (hour - MASS.from) / (MASS.to - MASS.from);
  return k < 0.18 ? 'song' : k < 0.5 ? 'sermon' : k < 0.62 ? 'stand' : k < 0.8 ? 'kneel' : 'song';
}

/** Ways from seven houses around the church, no two next to each other, to the church door. */
export function waysToChurch(map: GajaryMapData, door: Pt, routes = new Routes(map.roads)): Pt[][] {
  const out: Pt[][] = [], homes: BuildingData[] = [];
  for (const b of map.buildings) {
    if (out.length >= COUPLES) break;
    const away = Math.hypot(b.cx - door[0], b.cz - door[1]);
    if (b.kind !== 'house' || !b.num || away < 35 || away > 170 || homes.some((h) => Math.hypot(h.cx - b.cx, h.cz - b.cz) < 26)) continue;
    const r = routes.find({ x: b.cx, z: b.cz }, { x: door[0], z: door[1] }, true);
    if (!r || r.length < 35 || r.length > 175) continue;
    const [fx, fz] = r.pts[0], gate = b.pts.reduce((p, q) => (Math.hypot(q[0] - fx, q[1] - fz) < Math.hypot(p[0] - fx, p[1] - fz) ? q : p));
    if (Math.hypot(gate[0] - fx, gate[1] - fz) > 22) continue;
    homes.push(b);
    out.push([[gate[0], gate[1]], ...r.pts, door]);
  }
  return out;
}

/** The lower half of a cassock, down to the ankles. */
export const hem = (colour: number): THREE.Mesh => new THREE.Mesh(paint(new THREE.CylinderGeometry(0.2, 0.31, 0.62, 14, 1, true).translate(0, -0.56, 0), colour), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));

/** Place on a line after so many metres. */
function placeOn(pts: Pt[], s: number): { x: number; z: number; yaw: number } {
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (s <= d || i === pts.length - 1) {
      const k = d > 0 ? Math.min(1, Math.max(0, s / d)) : 0;
      return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    }
    s -= d;
  }
  return { x: pts[0][0], z: pts[0][1], yaw: 0 };
}
const lengthOf = (pts: Pt[]): number => pts.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

/** A slow tune of our own for the organ, semitones above C with a chord below every other one. */
const HYMN = [7, 7, 9, 11, 12, 11, 9, 7, 4, 5, 7, 9, 7, 5, 4, 2], LOW = [-12, -7, -5, -12];

interface Soul { a: Actor; way: Pt[]; length: number; i: number; seat: Pt; /** Beside the other one on the way, metres. */ side: number }

/** Sunday morning: couples walk to mass from their houses, sit in the pews, and walk home again. */
export class Mass extends DailyScene {
  protected override readonly outdoor: boolean = true;
  public override readonly sudden: boolean = true;
  private readonly at: (x: number, z: number) => Pt;
  private readonly yaw: number;
  private readonly L: number;
  private ways: Pt[][] | null = null;
  private souls: Soul[] = [];
  private priest: Actor | null = null;
  private rung = -1;
  private note = 0;
  private sat = 0;
  private blessed = -1;

  constructor(host: DailyHost, private readonly map: GajaryMapData, church: BuildingData) {
    const f = churchFrame(church), c = Math.cos(f.yaw), s = Math.sin(f.yaw);
    super(host, { x: f.x, z: f.z }, 150);
    this.at = (x, z) => [f.x + x * c + z * s, f.z - x * s + z * c];
    [this.yaw, this.L] = [f.yaw, f.L];
  }

  public static of(host: DailyHost): Mass | null {
    const map = host.world.mapData, b = map.buildings.find((q) => q.id === ENTERABLE.church);
    return b ? new Mass(host, map, b) : null;
  }

  public due(hour: number): boolean {
    return isSunday(this.host.day) && hour >= MASS.first && hour < MASS.last;
  }

  /** Middle of a place in the pews, counted from the front. */
  private pew(row: number, x: number): Pt {
    return [x, this.L - 8.3 - 20 + 3 + row * 0.95];
  }

  protected people(): void {
    const { at, L } = this, door = at(0, L + 2.6);
    this.ways ??= waysToChurch(this.map, door);
    this.souls = [];
    this.ways.forEach((out, n) => {
      const row = 1 + (n >> 1), s = n % 2 ? -1 : 1;
      for (const k of [0, 1]) {
        const i = n * 2 + k, look = villagerLook(1500 + i * 7), woman = k === 1;
        const body = new Humanoid({
          ...look, build: woman ? 'f' : 'm', height: woman ? 1.64 : 1.77, hair: n % 3 ? 0xb9b5ad : 0x5a4030, hairStyle: woman ? (n % 2 ? 'scarf' : 'bun') : 'short', beard: false,
          top: woman ? [0x5d3a4c, 0x34506b, 0x7a2e2b, 0x4b5a43][n % 4] : 0x2a2d33, accent: woman ? 0xd8cdb8 : 0xf4f3ee, sleeves: 'long', bottoms: woman ? 0x2f2f38 : 0x26282d, lower: woman ? 'skirt' : 'trousers', lap: woman, shoes: 0x1a1715,
        });
        const seat = this.pew(row, s * (2.45 + k * 0.8)), way = [...out, at(0, L - 2), at(0, seat[1]), at(...seat)], a = this.actor(body, ...way[0], 0, 'walk');
        body.root.visible = false;
        a.pose = (b) => this.devout(b, a);
        this.souls.push({ a, way, length: lengthOf(way), i: n, seat: at(...seat), side: k ? 0.36 : -0.36 });
      }
    });
    const [x, z] = at(0, L - 28.3 - 2.75), robe = new Humanoid({ ...villagerLook(1601), build: 'm', height: 1.78, girth: 1.14, hair: 0x9a958c, hairStyle: 'short', glasses: true, beard: false, top: 0xf3f0e6, accent: 0xf3f0e6, sleeves: 'long', bottoms: 0xf3f0e6, lower: 'skirt', shoes: 0x1a1715 });
    robe.attach('spine', new THREE.Mesh(join([-1, 1].map((s) => paint(new THREE.BoxGeometry(0.075, 0.5, 0.02).translate(s * 0.085, 0.12, 0.165), 0x2f7a45))), new THREE.MeshLambertMaterial({ vertexColors: true })));
    robe.attach('hips', hem(0xf3f0e6));
    this.priest = this.actor(robe, x, z, this.yaw, 'stand');
    this.priest.body.outside = false;
    this.priest.pose = (b, t) => {
      const part = partOf(this.host.hour);
      if (part === 'sermon') b.chat(t, 0.5 + Math.sin(t * 0.8) * 0.5);
      else if (part !== 'after' && part !== 'before') b.bless(t);
    };
  }

  /** In the pew everybody does as the others do. */
  private devout(b: Humanoid, a: Actor): void {
    if (a.pace > 0) return;
    const part = partOf(this.host.hour);
    if (part === 'kneel' || part === 'stand') b.pray(part === 'kneel');
    // One of them always nods off
    else if (part === 'sermon' && a.phase % 7 < 1.2) b.slump(0.6);
  }

  protected step(dt: number, hour: number, me: { x: number; z: number }): void {
    const part = partOf(hour), { host } = this, away = this.away(me);
    // Bells: half an hour before, when it begins, and when it is over
    const bell = hour >= MASS.to ? 3 : hour >= MASS.from - 0.05 ? 2 : hour >= MASS.from - 0.5 ? 1 : 0;
    if (this.rung < 0) this.rung = bell;
    if (bell > this.rung && away < 170) host.sound('bells');
    this.rung = Math.max(bell, this.rung);
    for (const p of this.souls) {
      const { a } = p, { s, there } = onTheWay(hour, p.length, p.i), inside = s > p.length - (this.L * 0.9);
      if (a.away) continue;
      a.body.root.visible = there !== 'home';
      if (there === 'home') continue;
      a.body.outside = !inside;
      if (there === 'seated') {
        const up = part === 'stand' || part === 'song';
        Object.assign(a, { x: p.seat[0], z: p.seat[1], yaw: this.yaw + Math.PI, act: up ? (part === 'song' ? 'sing' : 'stand') : part === 'kneel' ? 'stand' : 'sit', pace: 0 });
      } else {
        const q = placeOn(p.way, s), yaw = q.yaw + (there === 'returning' ? Math.PI : 0), w = Math.max(0, Math.min(1, s / 4, (p.length - s - 3) / 4)) * p.side;
        Object.assign(a, { x: q.x + Math.cos(q.yaw) * w, z: q.z - Math.sin(q.yaw) * w, act: 'walk', pace: PACE });
        a.yaw += Math.atan2(Math.sin(yaw - a.yaw), Math.cos(yaw - a.yaw)) * Math.min(1, dt * 6);
      }
      a.y = host.world.floorHeight(a.x, a.z);
    }
    if (this.priest && !this.priest.away) this.priest.body.root.visible = hour > MASS.from - 0.4 && hour < MASS.to + 0.6;
    if (part === 'song' && away < 60) {
      this.note += dt / 0.62;
      const n = Math.floor(this.note);
      if (n !== Math.floor(this.note - dt / 0.62)) {
        host.organ(HYMN[n % HYMN.length], away);
        if (n % 2 === 0) for (const o of [0, 7]) host.organ(LOW[(n >> 2) % LOW.length] + o, away);
      }
    }
    if (!this.held) return;
    if (part === 'before' || part === 'after') return;
    this.sat += dt;
    if (this.sat < STAY || this.blessed === host.day) return;
    this.blessed = host.day;
    this.reward(tr('NEDEĽNÁ OMŠA', 'SUNDAY MASS'), tr('Celá dedina videla, že si tu. Aj tá pani vzadu, čo si píše.', 'The whole village saw you here. Even the lady at the back who takes notes.'), 0, 20, 'mass');
  }

  public override get busy(): boolean {
    return this.held;
  }

  public override leave(): void {
    this.free();
  }

  public override panel(): PanelState | null {
    if (!this.held) return null;
    const part = partOf(this.host.hour);
    return {
      title: tr('Nedeľná omša', 'Sunday mass'),
      line: { before: tr('Začína sa o 10:00', 'It begins at 10:00'), song: tr('Spieva sa', 'A hymn'), sermon: tr('Kázeň', 'The sermon'), stand: tr('Stojí sa', 'All stand'), kneel: tr('Kľačí sa', 'All kneel'), after: tr('Koniec, ide sa na obed', 'It is over, time for lunch') }[part],
      note: this.blessed === this.host.day ? tr('Odsedené. Nedeľný obed čaká.', 'Done. Sunday lunch is waiting.') : tr('Vydrž, kým kostolník neprestane zazerať.', 'Hold on until the sexton stops staring.'),
    };
  }

  /** The nearest free place in the pews. */
  private place(x: number, z: number): Pt | null {
    let best = 1.6, found: Pt | null = null;
    for (let row = 0; row < 11; row++) for (const s of [-1, 1]) {
      const p = this.at(...this.pew(row, s * 1.55)), d = Math.hypot(p[0] - x, p[1] - z);
      if (d < best && !this.souls.some((o) => Math.hypot(o.seat[0] - p[0], o.seat[1] - p[1]) < 0.5)) [best, found] = [d, p];
    }
    return found;
  }

  public prompt(x: number, z: number): Hint | null {
    if (this.host.hour < MASS.from - 0.6 || this.host.hour >= MASS.to) return null;
    return this.place(x, z) ? { use: 'church', text: tr('Sadnúť si na omšu', 'Sit down for mass') } : null;
  }

  public use(x: number, z: number): boolean {
    if (this.held) {
      this.free();
      return true;
    }
    const p = this.prompt(x, z) && this.place(x, z);
    if (!p) return false;
    this.sat = 0;
    this.hold(...p, this.yaw + Math.PI, (body, time) => {
      const part = partOf(this.host.hour);
      if (part === 'song' || part === 'stand') body.walk(time, 0, 0);
      else if (part === 'kneel') { body.walk(time, 0, 0); body.pray(true); }
      else body.sit(time, 0.44);
    });
    return true;
  }

  protected lines(hour: number): { who: Actor; text: string }[] {
    const part = partOf(hour), out: { who: Actor; text: string }[] = [], seen = this.souls.filter((s) => !s.a.away && s.a.body.root.visible).map((s) => s.a);
    const add = (who: Actor | null | undefined, text: string) => { if (who) out.push({ who, text }); };
    if (part === 'sermon') {
      add(this.priest, tr('A kto mal auto na chodníku, nech si spytuje svedomie.', 'And whoever parked on the pavement shall search their conscience.'));
      add(seen[3], tr('Pst! To je na tvojho.', 'Shh! He means yours.'));
      add(this.priest, tr('Láska k blížnemu platí aj na suseda, čo kosí v nedeľu.', 'Loving thy neighbour also covers the one who mows on a Sunday.'));
      add(seen[4], tr('Zapla som tú rúru, alebo nie?', 'Did I switch that oven on or not?'));
      return out;
    }
    if (part === 'song' || part === 'kneel' || part === 'stand') return out;
    if (part === 'before') {
      add(seen[1], tr('Pohni sa, zase budeme stáť vzadu!', 'Get a move on, or we stand at the back again!'));
      add(seen[2], tr('Mäso je v rúre, do dvanástej musím byť doma.', 'The roast is in the oven, I must be home by twelve.'));
      add(seen[5], tr('Vidíš, čo má na sebe? A do kostola!', 'See what she is wearing? And to church!'));
      return out;
    }
    add(seen[0], tr('Dnes to mal krátke. Ide sa k Čermákovi?', 'He kept it short today. Off to Čermák\'s?'));
    add(seen[1], tr('Domov sa ide! Rezance stydnú.', 'Home we go! The noodles are getting cold.'));
    add(seen[3], tr(gendered('Mladý v kostole? To bude pršať.', 'Mladá v kostole? To bude pršať.'), 'A young one in church? It is going to rain.'));
    return out;
  }
}
