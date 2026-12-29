import type { Icon } from '../ui/Icons';
import * as THREE from 'three';
import { tr } from '../i18n';
import type { RoadData } from '../types';
import type { Addresses } from '../world/Addresses';
import { Routes, along, type Route } from './Routes';

export interface Goal {
  x: number;
  z: number;
  /** What the player reads: "Hlavná 64" or the name of a place. */
  label: string;
  street?: string;
}

/** Beside the route for this many metres the way is worked out anew. */
const LOST = 24;

/** Shows the way to a real address: works out the route along the streets, follows the player on it and says where to turn. */
export class Navigator {
  public readonly group = new THREE.Group();
  public goal: Goal | null = null;
  /** The way still to go, for the maps; begins at the player. */
  public ahead: [number, number][] = [];
  private route: Route | null = null;
  private routes: Routes | null = null;
  private at = 0;
  private wait = 0;
  private walking = true;
  private readonly beam: THREE.Mesh;

  constructor(private readonly roads: RoadData[], private readonly addresses: Addresses, private readonly streetAt: (x: number, z: number) => string) {
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 44, 14, 1, true).translate(0, 22, 0), new THREE.MeshBasicMaterial({ color: 0xec4899, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
    this.beam.visible = false;
    this.group.add(this.beam);
  }

  /** The address of a place: of the house there, or else of the street. */
  public describe(x: number, z: number): Goal {
    const a = this.addresses.near(x, z, undefined, 28);
    if (a) return { x: a.x, z: a.z, street: a.street, label: a.street ? `${a.street} ${a.num}` : `Gajary ${a.num}` };
    return { x, z, label: this.streetAt(x, z) || tr('Vybraný bod na mape', 'Point chosen on the map') };
  }

  /** Metres left, by road. */
  public get left(): number {
    return this.route ? Math.max(0, this.route.length - this.at) : 0;
  }

  public start(goal: Goal, me: { x: number; z: number }, walking: boolean): void {
    this.goal = goal;
    this.plan(me, walking);
  }

  public stop(): void {
    this.goal = this.route = null;
    this.ahead = [];
    this.beam.visible = false;
  }

  private plan(me: { x: number; z: number }, walking: boolean): void {
    this.routes ??= new Routes(this.roads);
    this.walking = walking;
    this.at = this.wait = 0;
    this.route = this.goal && this.routes.find(me, this.goal, walking);
    if (this.goal) this.beam.position.set(this.goal.x, 0, this.goal.z);
    this.beam.visible = this.goal !== null;
    this.follow(me);
  }

  private follow(me: { x: number; z: number }): number {
    if (!this.route || !this.goal) {
      this.ahead = this.goal ? [[me.x, me.z], [this.goal.x, this.goal.z]] : [];
      return 0;
    }
    const n = along(this.route, me.x, me.z, this.at);
    this.at = n.at;
    this.ahead = [[me.x, me.z], ...this.route.pts.slice(n.i), [this.goal.x, this.goal.z]];
    return n.off;
  }

  /** True once the player has arrived; the navigation is then over. */
  public update(dt: number, me: { x: number; z: number }, walking: boolean): boolean {
    const { goal } = this;
    if (!goal) return false;
    const off = this.follow(me), away = Math.hypot(goal.x - me.x, goal.z - me.z), end = this.route?.pts.at(-1);
    if (away < 9 || (end && Math.hypot(end[0] - me.x, end[1] - me.z) < (walking ? 5 : 9))) {
      this.stop();
      return true;
    }
    this.wait += dt;
    if (this.wait > 1 && (off > LOST || walking !== this.walking)) this.plan(me, walking);
    return false;
  }

  /** The next thing to do. */
  public get advice(): { arrow: Icon; text: string; place: string } | null {
    if (!this.goal) return null;
    const metres = (m: number) => (m >= 950 ? `${(m / 1000).toFixed(1).replace('.', tr(',', '.'))} km` : `${Math.max(0, Math.round(m / 10) * 10)} m`);
    const place = `${this.goal.label}${this.route ? ` • ${metres(this.left)}` : ''}`;
    const t = this.route?.turns.find((q) => q.at > this.at + 2);
    if (!t) return { arrow: 'flag', text: this.route ? tr('Si takmer v cieli', 'You are almost there') : tr('Sem cesta nevedie — choď podľa čiary', 'No road leads there — follow the line'), place };
    if (t.end) return { arrow: 'ahead', text: `${tr('Rovno', 'Straight on')} ${metres(t.at - this.at)}`, place };
    const back = Math.abs(t.angle) > 2.6, left = t.angle > 0;
    return { arrow: back ? 'turn' : left ? 'left' : 'right', text: `${metres(t.at - this.at)} ${back ? tr('otoč sa', 'turn round') : left ? tr('doľava', 'left') : tr('doprava', 'right')}${t.street ? ` — ${t.street}` : ''}`, place };
  }
}
