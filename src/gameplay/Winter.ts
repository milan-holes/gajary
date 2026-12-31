import * as THREE from 'three';
import { gendered } from '../entities/Characters';
import { hockeyStick, lace } from '../entities/Skaters';
import type { Humanoid } from '../entities/Humanoid';
import type { PlayerAndPeds } from '../entities/PlayerAndPeds';
import { tr } from '../i18n';
import { touchOn } from '../settings';
import type { PanelState } from '../ui/GamePanel';
import type { Hint } from '../ui/Icons';
import type { GajaryWorld } from '../world/GajaryWorld';
import { fromRink, onRink } from '../world/Ice';
import { Hockey } from './Hockey';
import { DRAW, shotSpeed } from './HockeyRules';

export interface WinterHost {
  earn(euros: number): void;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'hit' | 'whistle' | 'done' | 'lace'): void;
  place(x: number, z: number, yaw: number): void;
  track(event: string, data?: Record<string, string | number>): void;
}

/** Metres from the bank within which one sits down and puts the skates on. */
const BANK = 3.5;

/** What one does on the frozen ponds: skate anywhere on the ice, and play hockey on the two rinks. */
export class Winter {
  public readonly group = new THREE.Group();
  private readonly games: Hockey[];
  private worn: THREE.Object3D[] = [];
  private wearer: Humanoid | null = null;
  private stick: THREE.Object3D | null = null;
  private swing = 0;
  /** Seconds the button for the shot has been held. */
  private drawn: number | null = null;

  constructor(private readonly world: GajaryWorld, private readonly peds: PlayerAndPeds, private readonly host: WinterHost) {
    this.games = world.rinks.map((r) => new Hockey(r, {
      hit: () => this.near(r.x, r.z) && host.sound('hit'),
      whistle: () => this.near(r.x, r.z) && host.sound('whistle'),
      goal: (team, [home, guests], playing) => {
        if (!playing) return;
        if (team === 0) host.earn(20);
        host.banner(team === 0 ? tr('GÓÓÓL!', 'GOAL!') : tr('GÓL HOSTÍ', 'GOAL FOR THE GUESTS'), `${this.world.town.name} ${home} : ${guests} ${tr('Hostia', 'Guests')}${team === 0 ? ' • + €20' : ''}`, 2200);
      },
      end: (home, guests, euros) => {
        this.leave();
        host.earn(euros);
        host.track('hockey_end', { home, guests });
        if (home > guests) host.sound('done');
        host.banner(home > guests ? tr('VÍŤAZSTVO!', 'VICTORY!') : home === guests ? tr('REMÍZA', 'A DRAW') : tr('PREHRA', 'DEFEAT'), `${this.world.town.name} ${home} : ${guests} ${tr('Hostia', 'Guests')}${euros ? ` • + €${euros}` : ''}`, 4200);
      },
    }));
    this.group.add(...this.games.map((g) => g.group));
  }

  private near(x: number, z: number): boolean {
    return Math.hypot(this.peds.state.x - x, this.peds.state.z - z) < 45;
  }

  /** The game the player takes part in. */
  public get game(): Hockey | null {
    return this.games.find((g) => g.running) ?? null;
  }

  /** The puck is at the player's stick. */
  public get held(): boolean {
    return this.game?.held ?? false;
  }

  public get skating(): boolean {
    return this.worn.length > 0;
  }

  /** The rink the player is on or right beside. */
  private rinkAt(x: number, z: number): Hockey | null {
    return this.games.find((g) => {
      const p = onRink(g.rink, x, z);
      return Math.abs(p.along) < g.rink.halfLength + 2 && Math.abs(p.across) < g.rink.halfWidth + 2;
    }) ?? null;
  }

  /** On the ice, or close enough to sit down and change shoes. */
  private byIce(x: number, z: number): boolean {
    const { lakes } = this.world;
    if (this.world.hallAt(x, z, BANK)) return true;
    if (!lakes.frozen) return false;
    if (lakes.icy(x, z)) return true;
    const b = lakes.bank(x, z);
    return b !== null && b.d < BANK && lakes.icy(b.x + b.nx * 0.5, b.z + b.nz * 0.5) !== null;
  }

  public prompt(x: number, z: number): Hint | null {
    if (!this.byIce(x, z)) return null;
    if (!this.skating) return { use: 'skate', text: tr('Obuť si korčule', 'Put your skates on') };
    if (this.rinkAt(x, z)) return { use: 'puck', text: tr('Zahrať si hokej (2½ min)', 'Play hockey (2½ min)') };
    return this.world.lakes.toShore(x, z) < BANK ? { use: 'skate', text: tr('Vyzuť korčule', 'Take your skates off') } : null;
  }

  public use(x: number, z: number): boolean {
    if (this.game) return true;
    if (!this.prompt(x, z)) return false;
    if (!this.skating) {
      this.wear();
      this.host.sound('lace');
      this.host.banner(tr('KORČULE OBUTÉ', 'SKATES ON'), touchOn() ? tr('Beh = rýchlejšie. Na klzisku si zahráš hokej.', 'Run = faster. On the rink you can play hockey.') : tr('[Shift] = rýchlejšie. Na klzisku si zahráš hokej.', '[Shift] = faster. On the rink you can play hockey.'), 2800);
      return true;
    }
    const rink = this.rinkAt(x, z);
    if (!rink) {
      this.takeOff();
      return true;
    }
    rink.show(true);
    const at = rink.start();
    this.host.place(at.x, at.z, at.yaw);
    this.stick = hockeyStick();
    this.peds.figure.root.add(this.stick);
    this.peds.skates = { armed: true };
    this.host.track('hockey_start');
    this.host.banner(`${tr('HOKEJ', 'HOCKEY')} ${this.world.town.name.toUpperCase()} – ${tr('HOSTIA', 'GUESTS')}`, touchOn() ? tr('Drž skok = tvrdšia strela, päsť = prihrávka.', 'Hold jump = harder shot, fist = pass.') : tr('[Space] strela (drž = tvrdšia), [Q] prihrávka, [Shift] rýchlejšie, [X] koniec.', '[Space] shoot (hold = harder), [Q] pass, [Shift] faster, [X] give up.'), 4200);
    return true;
  }

  private wear(): void {
    this.wearer = this.peds.figure;
    this.worn = lace(this.wearer);
    this.peds.skates = { armed: false };
  }

  private takeOff(): void {
    for (const o of this.worn) o.removeFromParent();
    this.worn = [];
    this.stick?.removeFromParent();
    this.stick = null;
    this.drawn = null;
    this.peds.skates = null;
  }

  /** Off the rink: the stick stays there, the skates stay on. */
  public leave(): void {
    if (this.game) this.game.stop();
    this.stick?.removeFromParent();
    this.stick = null;
    this.drawn = null;
    if (this.skating) this.peds.skates = { armed: false };
  }

  /** The button for shots, held or not. */
  public trigger(dt: number, pressed: boolean, fresh: boolean, yaw: number): void {
    const g = this.game;
    if (!g) return;
    if (this.drawn === null) {
      if (fresh && g.held) this.drawn = 0;
      return;
    }
    if (!g.held) return void (this.drawn = null);
    if (pressed) return void (this.drawn += dt);
    g.shoot(yaw, shotSpeed(this.drawn));
    this.drawn = null;
    this.swing = 0.35;
  }

  public pass(yaw: number): void {
    const g = this.game;
    if (!g?.held) return;
    g.pass(yaw);
    this.swing = 0.3;
  }

  /** `hour`: by day others play there; `foot`: the player is on their feet and not in a vehicle. */
  public update(dt: number, me: { x: number; z: number; yaw: number }, hour: number, foot: boolean): void {
    const { frozen } = this.world.lakes, ice = frozen || this.world.hallAt(me.x, me.z, BANK) !== null;
    if (this.skating && (!ice || !foot || !this.byIce(me.x, me.z))) {
      const quiet = !ice || !foot;
      if (this.game) this.leave();
      this.takeOff();
      if (!quiet) this.host.banner(tr('KORČULE DOLE', 'SKATES OFF'), tr(`${gendered('Zišiel', 'Zišla')} si z ľadu`, 'You left the ice'), 1500);
    }
    // Wearing something else means a new body
    if (this.skating && this.wearer !== this.peds.figure) this.wear();
    const { game } = this;
    if (game && this.byIce(me.x, me.z)) this.peds.keepWithin((x, z) => {
      // The banks of snow hold whoever plays
      const p = onRink(game.rink, x, z), L = game.rink.halfLength - 0.6, W = game.rink.halfWidth - 0.6;
      return Math.abs(p.along) <= L && Math.abs(p.across) <= W || Math.abs(p.along) > L + 3 || Math.abs(p.across) > W + 3 ? null : fromRink(game.rink, Math.max(-L, Math.min(L, p.along)), Math.max(-W, Math.min(W, p.across)));
    });
    if (game && !this.rinkAt(me.x, me.z)) {
      this.leave();
      this.host.banner(tr('ZÁPAS UKONČENÝ', 'MATCH ABANDONED'), tr('Zahrať si môžeš kedykoľvek znova', 'You can play again any time'), 2200);
    }
    for (const g of this.games) {
      const seen = (frozen || g.rink.indoor === true) && (g.running || (hour > 8 && hour < 20 && Math.hypot(me.x - g.rink.x, me.z - g.rink.z) < 150));
      g.show(seen);
      g.update(dt, me, foot);
    }
    if (this.stick) {
      this.swing = Math.max(0, this.swing - dt);
      this.stick.rotation.y = this.drawn !== null ? -Math.min(1, this.drawn / DRAW) * 0.9 : Math.sin((this.swing / 0.35) * Math.PI) * 0.9;
    }
  }

  public panel(): PanelState | null {
    const g = this.game;
    if (!g) return null;
    const left = Math.max(0, Math.ceil(g.left)), n = this.drawn === null ? 0 : Math.round(Math.min(1, this.drawn / DRAW) * 10);
    return {
      title: `${this.world.town.name} ${g.score[0]} : ${g.score[1]} ${tr('Hostia', 'Guests')}`, line: this.drawn === null ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '▰'.repeat(n) + '▱'.repeat(10 - n),
      note: g.held ? (touchOn() ? tr('Drž skok a pusti: strela', 'Hold jump and let go: shot') : tr('[Space] strela • [Q] prihrávka', '[Space] shoot • [Q] pass')) : tr('Vezmi si puk', 'Get the puck'),
    };
  }
}
