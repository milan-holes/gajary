import * as THREE from 'three';
import type { PlayerAndPeds } from '../entities/PlayerAndPeds';
import { tr } from '../i18n';
import { settings, touchOn } from '../settings';
import { button, el } from '../ui/Dom';
import { rich } from '../ui/Rich';
import type { Table, TableWindow } from '../ui/TableWindow';
import type { GajaryWorld } from '../world/GajaryWorld';
import { type DroneHost, Flying } from './drone/Flying';
import { VIEWS } from './drone/DroneRules';
import { type SkateHost, Skating } from './skate/Skating';

/** Something simple in the bag, which the game itself knows how to use. */
export interface Thing { id: string; icon: string; key: string; name: string; what: string; button: string; use(): void }

/** What the player carries about and can take out anywhere: skateboard, roller skates and a drone. */
export class Backpack implements Table {
  public readonly group = new THREE.Group();
  public readonly skating: Skating;
  public readonly flying: Flying;

  constructor(world: GajaryWorld, peds: PlayerAndPeds, private readonly window: TableWindow, skate: SkateHost, drone: DroneHost, private readonly free: () => boolean, private readonly things: () => Thing[] = () => []) {
    this.skating = new Skating(world, peds, skate, this.group);
    this.flying = new Flying(world, peds, drone, this.group);
  }

  public get title(): string {
    return tr('Batoh', 'Backpack');
  }

  public open(): void {
    if (this.window.shows(this)) this.window.close();
    else if (this.free()) this.window.open(this);
  }

  /** Something is out that wants the keys for itself. */
  public get busy(): boolean {
    return this.flying.on || this.skating.running || this.skating.busy;
  }

  public take(what: 'board' | 'rollers' | 'drone'): void {
    if (!this.free()) return;
    if (what === 'drone') {
      if (!this.flying.on) this.skating.putAway(true);
      this.flying.launch();
    } else if (!this.flying.on) this.skating.take(what);
  }

  /** X. True if something was put away. */
  public leave(): boolean {
    if (this.flying.on) {
      this.flying.land();
      return true;
    }
    return this.skating.leave();
  }

  public draw(body: HTMLElement): void {
    const list = el('div', 'bag'), aerials = settings.aerials.split(',').filter(Boolean).length;
    const line = (id: string, icon: string, key: string, name: string, what: string, best: string, label: string, act: () => void) => {
      const row = el('div', 'bag-item'), text = el('div');
      const mark = el('span', 'bag-icon');
      rich(mark, `{${icon}}`);
      text.append(el('b', '', name), el('p', '', what), el('small', '', [best, touchOn() || !key ? '' : `${tr('kláves', 'key')} ${key}`].filter(Boolean).join(' · ')));
      row.append(mark, text, button(`bag-${id}`, 'mini-btn go', label, () => {
        this.window.close();
        act();
      }));
      list.append(row);
    };
    const item = (id: 'board' | 'rollers' | 'drone', icon: string, key: string, name: string, what: string, best: string, out: boolean) =>
      line(id, icon, key, name, what, best, out ? tr('Odložiť', 'Put away') : tr('Vybrať', 'Take out'), () => this.take(id));
    const best = settings.bestSkate ? `${tr('rekord', 'best')} ${settings.bestSkate}` : '';
    item('board', 'board', '7', tr('Skejtbord', 'Skateboard'), tr('Triky ako za čias prvého pentia. Rampy stoja na parkovisku na Hlavnej.', 'Tricks as in the days of the first Pentium. The ramps are on the car park by Hlavná.'), best, this.skating.gear === 'board');
    item('rollers', 'rollers', '8', tr('Kolieskové korčule', 'Roller skates'), tr('Rýchlejšie než skejt, a dá sa na nich salto.', 'Faster than the board, and you can do a somersault on them.'), '', this.skating.gear === 'rollers');
    item('drone', 'drone', '9', 'Dron', tr('Dedina z výšky. Obec platí za fotky do kalendára.', 'The village from above. The municipality pays for pictures for its calendar.'), `${tr('fotky', 'pictures')} ${aerials}/${VIEWS.length}`, this.flying.on);
    for (const t of this.things()) line(t.id, t.icon, t.key, t.name, t.what, '', t.button, () => t.use());
    body.append(list);
  }

  public left(): void {
    // Nothing to tidy up
  }
}
