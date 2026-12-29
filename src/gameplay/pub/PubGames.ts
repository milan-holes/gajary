import * as THREE from 'three';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import type { Friends } from '../../friends/Friends';
import { tr } from '../../i18n';
import type { Hint } from '../../ui/Icons';
import type { TableWindow } from '../../ui/TableWindow';
import type { GajaryWorld } from '../../world/GajaryWorld';
import type { PubGame } from '../../world/Venues';
import { ChessTable } from './ChessTable';
import { DartsTable } from './DartsTable';
import { FaraonTable, STAKE, type PubHost } from './FaraonTable';
import { OkoTable } from './OkoTable';

/** The tables in U Čermáka where something is played, the dartboard, and the regulars around them. */
export class PubGames {
  public readonly group = new THREE.Group();
  public readonly faraon: FaraonTable;
  public readonly chess: ChessTable;
  public readonly darts: DartsTable;
  public readonly oko: OkoTable;
  private readonly bodies: { body: Humanoid; x: number; z: number; stands: boolean }[] = [];
  private time = 0;

  constructor(private readonly world: GajaryWorld, private readonly window: TableWindow, friends: Friends, host: PubHost) {
    this.faraon = new FaraonTable(window, friends, host);
    this.chess = new ChessTable(window, friends, host);
    this.darts = new DartsTable(window, host);
    this.oko = new OkoTable(window, host);
  }

  public get spots() {
    return this.world.bars.flatMap((b) => b.games);
  }

  private at(x: number, z: number): PubGame | null {
    return this.spots.find((s) => Math.hypot(s.x - x, s.z - z) < 1.15)?.id ?? null;
  }

  public prompt(x: number, z: number): Hint | null {
    const id = this.at(x, z);
    if (!id) return null;
    const hints: Record<PubGame, () => Hint> = {
      faraon: () => ({ use: 'cards', text: `${tr('Zahrať si faraóna', 'Play faraón')} (€${STAKE})` }),
      sach: () => ({ use: 'chess', text: tr('Zahrať si šach', 'Play chess') }),
      sipky: () => ({ use: 'dart', text: tr('Zahrať si šípky', 'Play darts') }),
      oko: () => ({ use: 'cards', text: tr('Zahrať si oko o peniaze', 'Play oko for money') }),
    };
    return hints[id]();
  }

  public use(x: number, z: number): boolean {
    const id = this.at(x, z);
    if (id) this.window.open({ faraon: this.faraon, sach: this.chess, sipky: this.darts, oko: this.oko }[id]);
    return id !== null;
  }

  public update(dt: number, me: { x: number; z: number }): void {
    this.time += dt;
    const spots = this.spots, near = spots.some((s) => Math.hypot(s.x - me.x, s.z - me.z) < 40);
    if (near && !this.bodies.length) spots.flatMap((s) => s.regulars).forEach((r, i) => {
      const look = villagerLook(140 + i * 13), body = new Humanoid({ ...look, build: 'm', hairStyle: 'short', girth: 1.05 + i * 0.06, lower: 'trousers' });
      body.root.position.set(r.x, r.y, r.z);
      body.root.rotation.y = r.yaw;
      this.bodies.push({ body, x: r.x, z: r.z, stands: r.stands ?? false });
      this.group.add(body.root);
    });
    this.group.visible = near;
    if (!near) return;
    this.bodies.forEach(({ body, x, z, stands }, i) => {
      const t = this.time + i * 2.3;
      body.setDetail(Math.hypot(x - me.x, z - me.z) < 12);
      if (stands) {
        body.walk(0, 0, dt);
        body.drink(Math.max(0, Math.sin(t * 0.45) * 2 - 1));
      } else body.sit(t, 0.47, Math.max(0, Math.sin(t * 0.5) - 0.3), Math.sin(t * 0.4) * 0.35);
    });
  }
}

