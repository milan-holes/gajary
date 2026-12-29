import * as THREE from 'three';
import { gendered } from '../../entities/Characters';
import type { PlayerAndPeds } from '../../entities/PlayerAndPeds';
import { blob, join, leaf, paint, stick, type P3 } from '../../entities/Shapes';
import { tr } from '../../i18n';
import { setSettings, settings } from '../../settings';
import type { GraveData } from '../../types';
import type { Hint } from '../../ui/Icons';
import { deed } from '../Standing';

export interface GraveHost {
  cash: number;
  readonly day: number;
  readonly hour: number;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'match' | 'lay'): void;
  track(event: string, data?: Record<string, string | number>): void;
}

export type Offering = 'c' | 'f';
export interface Placed { grave: number; what: Offering; day: number }

/** Euros, and days until the candle has burnt down or the flowers have wilted. */
export const PRICE: Record<Offering, number> = { c: 1, f: 3 }, LASTS: Record<Offering, number> = { c: 2, f: 5 };
/** Kept at most; the oldest go first. */
const MOST = 60;

/** What the settings remember: `grave.what.day`, parted by commas. */
export function readPlaced(text: string, today: number, graves: number): Placed[] {
  return text.split(',').flatMap((t): Placed[] => {
    const [g, w, d] = t.split('.'), grave = Number(g), day = Number(d);
    if (!g || !d || (w !== 'c' && w !== 'f') || !Number.isInteger(grave) || grave < 0 || grave >= graves || !Number.isFinite(day)) return [];
    return today - day >= 0 && today - day < LASTS[w] ? [{ grave, what: w, day }] : [];
  }).slice(-MOST);
}

export const writePlaced = (list: readonly Placed[]): string => list.slice(-MOST).map((p) => `${p.grave}.${p.what}.${p.day}`).join(',');

const CLOTH = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const FLAME = new THREE.MeshBasicMaterial({ color: 0xffd27a });
const GLASS = new THREE.MeshLambertMaterial({ color: 0xc2242a, emissive: 0x8a1410, transparent: true, opacity: 0.86 });

/** A lantern of red glass with a tin lid, as everybody buys them at the gate. */
function lantern(): THREE.Group {
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.15, 12).translate(0, 0.085, 0), GLASS),
    new THREE.Mesh(join([paint(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 12).translate(0, 0.006, 0), 0xc8a85a), paint(new THREE.ConeGeometry(0.06, 0.05, 12).translate(0, 0.185, 0), 0xc8a85a), blob(0.012, 0.012, 0.012, [0, 0.215, 0], 0xc8a85a)]), CLOTH),
    new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6).scale(1, 1.8, 1).translate(0, 0.1, 0), FLAME)
  );
  return g;
}

/** Chrysanthemums laid across the slab, tied with a ribbon. `n` chooses the colour. */
function bunch(n: number): THREE.Mesh {
  const colours = [[0xf3efe2, 0xf6d9e6], [0xf0c22e, 0xf6e9b0], [0xb3263c, 0xf3efe2], [0xd37ab0, 0xf3efe2]][n % 4], parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const side = ((i % 5) - 2) * 0.05, far = 0.3 + (i % 3) * 0.055, head: P3 = [side * 1.7, 0.05 + ((i * 7) % 4) * 0.018, far];
    parts.push(stick([side * 0.15, 0.025, -0.12], head, 0.004, 0.004, 0x3f6b35, 4), blob(0.036, 0.026, 0.036, head, colours[i % 2], 8), blob(0.013, 0.012, 0.013, [head[0], head[1] + 0.022, head[2]], 0xe5b93c, 6));
    if (i % 2) parts.push(leaf([[side, 0.03, 0.05], [side + 0.035, 0.05, 0.14], [side * 1.4, 0.05, 0.22], [side - 0.035, 0.045, 0.14]], 0x4c7a3e));
  }
  parts.push(paint(new THREE.TorusGeometry(0.026, 0.009, 6, 12).translate(0, 0.03, -0.02), n % 2 ? 0xf2f0ea : 0x7a2030));
  return new THREE.Mesh(join(parts), CLOTH);
}

/** The cemetery: whoever stands at a grave can light a candle and lay down flowers. No names, no jokes. */
export class Graves {
  public readonly group = new THREE.Group();
  private placed: Placed[];
  private readonly shown = new Map<string, THREE.Object3D>();
  private readonly middle = { x: 0, z: 0, r: 0 };
  private day = -1;
  private flicker = 0;

  constructor(private readonly graves: GraveData | undefined, private readonly peds: PlayerAndPeds, private readonly host: GraveHost, private readonly floor: (x: number, z: number) => number) {
    this.placed = readPlaced(settings.graves, host.day, graves?.slabs.length ?? 0);
    const all = graves?.slabs ?? [];
    for (const [x, z] of all) Object.assign(this.middle, { x: this.middle.x + x / all.length, z: this.middle.z + z / all.length });
    this.middle.r = Math.max(0, ...all.map(([x, z]) => Math.hypot(x - this.middle.x, z - this.middle.z))) + 3;
  }

  /** The grave the player stands at. */
  public at(x: number, z: number): number | null {
    if (!this.graves || Math.hypot(x - this.middle.x, z - this.middle.z) > this.middle.r) return null;
    let best = 1.7, found: number | null = null;
    this.graves.slabs.forEach(([gx, gz], i) => {
      const d = Math.hypot(gx - x, gz - z);
      if (d < best) [best, found] = [d, i];
    });
    return found;
  }

  /** What can be brought there now: first the light, then the flowers. */
  private next(grave: number): Offering | null {
    const has = (what: Offering) => this.placed.some((p) => p.grave === grave && p.what === what);
    return !has('c') ? 'c' : !has('f') ? 'f' : null;
  }

  public prompt(x: number, z: number): Hint | null {
    const grave = this.at(x, z), what = grave === null ? null : this.next(grave);
    if (!what) return null;
    return what === 'c' ? { use: 'candle', text: `${tr('Zapáliť sviečku', 'Light a candle')} (€${PRICE.c})` } : { use: 'flower', text: `${tr('Položiť kvety', 'Lay flowers')} (€${PRICE.f})` };
  }

  public use(x: number, z: number): boolean {
    const grave = this.at(x, z), what = grave === null ? null : this.next(grave), { host } = this;
    if (grave === null || !what) return false;
    if (this.peds.act) return true;
    if (host.cash < PRICE[what]) {
      host.banner(tr('NEMÁŠ DROBNÉ', 'NO CHANGE ON YOU'), tr('Postoj aspoň chvíľu v tichu.', 'Then stand here in silence for a while.'), 2200);
      return true;
    }
    host.cash -= PRICE[what];
    const [gx, gz] = this.graves!.slabs[grave];
    this.peds.state.yaw = Math.atan2(gx - x, gz - z);
    this.peds.act = { left: 1.7, pose: (body) => { body.crouch(1); body.present(); } };
    this.placed.push({ grave, what, day: host.day });
    setSettings({ graves: writePlaced(this.placed) });
    this.show();
    host.sound(what === 'c' ? 'match' : 'lay');
    host.track(what === 'c' ? 'candle' : 'grave_flowers');
    deed('candle');
    host.banner(what === 'c' ? tr('SVIEČKA HORÍ', 'THE CANDLE IS LIT') : tr('KVETY SÚ NA HROBE', 'THE FLOWERS ARE ON THE GRAVE'), what === 'c'
      ? tr(`${gendered('Spomenul', 'Spomenula')} si si. Svetlo vydrží dva dni.`, 'You remembered them. The light will last two days.')
      : tr('Chryzantémy. Na dušičky ich tu býva celé more.', 'Chrysanthemums. On All Souls\' Day there is a sea of them here.'), 2600);
    return true;
  }

  /** Where the player's own light goes and where the flowers lie, in the frame of the grave: +Z from the headstone to the foot. */
  private show(): void {
    const keep = new Set<string>();
    for (const p of this.placed) {
      const key = `${p.grave}${p.what}`;
      keep.add(key);
      if (this.shown.has(key)) continue;
      const [x, z, w] = this.graves!.slabs[p.grave], n = (p.grave * 7919) % 1000, top = 0.21 + (n % 5) * 0.03, yaw = this.graves!.yaw + Math.PI, thing = p.what === 'c' ? lantern() : bunch(p.grave);
      const [side, on] = p.what === 'c' ? [w * 0.28, 0.02] : [-w * 0.12, 0.12], s = Math.sin(yaw), c = Math.cos(yaw);
      thing.position.set(x + side * c + on * s, this.floor(x, z) + top, z - side * s + on * c);
      thing.rotation.y = p.what === 'c' ? 0 : yaw + 0.5;
      this.shown.set(key, thing);
      this.group.add(thing);
    }
    for (const [key, thing] of this.shown) if (!keep.has(key)) {
      thing.removeFromParent();
      this.shown.delete(key);
    }
  }

  public update(dt: number, me: { x: number; z: number }): void {
    if (!this.graves) return;
    this.group.visible = Math.hypot(me.x - this.middle.x, me.z - this.middle.z) < this.middle.r + 90;
    if (this.day !== this.host.day) {
      this.day = this.host.day;
      this.placed = readPlaced(writePlaced(this.placed), this.day, this.graves.slabs.length);
      this.show();
    }
    this.flicker += dt;
    if (this.group.visible) GLASS.emissiveIntensity = 0.85 + Math.sin(this.flicker * 9) * 0.12 + Math.sin(this.flicker * 23) * 0.08;
  }

  /** Light of the player's own candles, for whoever stands near them in the dark. */
  public get lamps(): { x: number; y: number; z: number }[] {
    if (!this.group.visible) return [];
    return [...this.shown].flatMap(([key, t]) => (key.endsWith('c') ? [{ x: t.position.x, y: t.position.y + 0.9, z: t.position.z }] : []));
  }
}
