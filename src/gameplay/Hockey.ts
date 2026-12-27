import * as THREE from 'three';
import { BLADE, BLADE_AT, skater, type Skater } from '../entities/Skaters';
import { GOAL, ICE, fromRink, onRink, type Rink } from '../world/Ice';
import { turnTo } from './Fight';
import { LINEUP, PERIOD, Puck, post, prize, way, type At, type Team } from './HockeyRules';

interface Man extends At, Skater {
  team: Team;
  i: number;
  va: number;
  vc: number;
  yaw: number;
  phase: number;
  /** Seconds until the next try at the puck, and of the swing of the stick. */
  wait: number;
  swing: number;
  /** Seconds they have had the puck. */
  has: number;
}

export interface HockeyEvents {
  hit(): void;
  whistle(): void;
  goal(team: Team, score: [number, number], playing: boolean): void;
  end(home: number, guests: number, euros: number): void;
}

/** Chance that a try at somebody else's puck succeeds, and that the keeper holds a hard shot in reach. */
const STEAL = 0.4, SAVE = 0.62;

/** Four against four on a frozen pond, keepers included. While the player only watches, somebody else takes their place. People, teams and results are invented. */
export class Hockey {
  public readonly group = new THREE.Group();
  public running = false;
  public left = 0;
  public readonly score: [number, number] = [0, 0];
  public readonly puck: Puck;
  /** The player has the puck at the stick. */
  public held = false;
  private readonly men: Man[] = [];
  private readonly disc: THREE.Mesh;
  private owner: Man | null = null;
  /** Seconds during which nobody can take the puck: just hit, or after a goal. */
  private loose = 0;
  private pause = 0;
  private turn = false;
  private me: At = { along: 0, across: 0 };

  constructor(public readonly rink: Rink, private readonly on: HockeyEvents) {
    this.puck = new Puck(rink);
    this.disc = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.045, 16), new THREE.MeshLambertMaterial({ color: 0x121316 }));
    (this.disc.material as THREE.Material).userData.bare = 1;
    this.group.add(this.disc);
    this.group.visible = false;
  }

  private recruit(): void {
    for (const team of [0, 1] as Team[]) LINEUP.forEach((_, i) => {
      const s = skater(team, i);
      this.group.add(s.body.root);
      this.men.push({ ...s, team, i, along: 0, across: 0, va: 0, vc: 0, yaw: 0, phase: i * 1.7 + team, wait: 0, swing: 0, has: 0 });
    });
  }

  /** The place the player takes stays empty while they play. */
  private get squad(): Man[] {
    return this.running ? this.men.filter((m) => m.team === 1 || m.i < LINEUP.length - 1) : this.men;
  }

  private lineUp(): void {
    const goal = this.rink.halfLength - GOAL.line;
    for (const m of this.men) {
      const d = way(m.team), l = LINEUP[m.i];
      Object.assign(m, { along: l.along * d * goal, across: l.across * d * this.rink.halfWidth, va: 0, vc: 0, wait: 0.4, swing: 0, has: 0, yaw: this.rink.yaw + (m.team ? Math.PI : 0) });
    }
    this.puck.place(0, 0);
    this.puck.va = (Math.random() - 0.5) * 2;
    this.puck.vc = (Math.random() < 0.5 ? -1 : 1) * 2.4;
    this.owner = null;
    this.held = false;
    this.loose = 0.5;
  }

  /** Returns where the player lines up. */
  public start(): { x: number; z: number; yaw: number } {
    this.running = true;
    this.left = PERIOD;
    this.score[0] = this.score[1] = 0;
    this.pause = 0;
    if (!this.men.length) this.recruit();
    this.lineUp();
    this.on.whistle();
    return { ...fromRink(this.rink, -1.6, 0.8), yaw: this.rink.yaw };
  }

  public stop(): void {
    this.running = false;
    this.held = false;
    this.left = PERIOD;
    this.score[0] = this.score[1] = 0;
    this.lineUp();
  }

  /** Is somebody there to see it, and is there ice and daylight? */
  public show(on: boolean): void {
    if (on === this.group.visible) return;
    this.group.visible = on;
    if (!on) return;
    if (!this.men.length) this.recruit();
    if (!this.running) this.stop();
  }

  /** Off the stick along a direction in the village. */
  public shoot(yaw: number, speed: number): void {
    const a = yaw - this.rink.yaw;
    this.hit(Math.cos(a) * speed, Math.sin(a) * speed);
  }

  /** To the mate nearest to the direction looked at, else straight ahead. */
  public pass(yaw: number): void {
    const a = yaw - this.rink.yaw, look = { along: Math.cos(a), across: Math.sin(a) };
    let best: Man | null = null, top = 0.45;
    for (const m of this.squad.filter((q) => q.team === 0 && q.i > 0)) {
      const da = m.along - this.puck.along, dc = m.across - this.puck.across, d = Math.hypot(da, dc) || 1, facing = (da * look.along + dc * look.across) / d;
      if (d > 2.5 && facing > top) [best, top] = [m, facing];
    }
    if (best) this.send(best, 0);
    else this.hit(look.along * 11, look.across * 11);
  }

  private send(to: Man, spread: number): void {
    const t = Math.hypot(to.along - this.puck.along, to.across - this.puck.across) / 12;
    const da = to.along + to.va * t - this.puck.along, dc = to.across + to.vc * t - this.puck.across + (Math.random() - 0.5) * spread, d = Math.hypot(da, dc) || 1, v = 9 + d * 0.3;
    this.hit((da / d) * v, (dc / d) * v);
  }

  private hit(va: number, vc: number): void {
    Object.assign(this.puck, { va, vc });
    this.held = false;
    this.owner = null;
    this.loose = 0.28;
    this.on.hit();
  }

  /** `me`: the player, with the direction they look in and how fast they glide; `plays`: on skates and on their feet. */
  public update(dt: number, me: { x: number; z: number; yaw: number }, plays: boolean): void {
    if (!this.group.visible) return;
    const { puck, rink } = this;
    this.me = onRink(rink, me.x, me.z);
    this.loose = Math.max(0, this.loose - dt);
    if (this.pause > 0) {
      if ((this.pause -= dt) <= 0) {
        this.lineUp();
        this.on.whistle();
      }
    } else {
      this.left -= dt;
      if (this.left <= 0) {
        const [h, g] = this.score, mine = this.running;
        this.stop();
        this.on.whistle();
        if (mine) this.on.end(h, g, prize(h, g));
        return;
      }
      this.reach(dt, me, plays);
    }
    const end = this.owner || this.held ? null : puck.slide(dt);
    if (end && this.pause <= 0) {
      const team: Team = end > 0 ? 0 : 1;
      this.score[team]++;
      this.pause = 2.6;
      Object.assign(puck, { va: puck.va * 0.1, vc: 0 });
      this.on.whistle();
      this.on.goal(team, this.score, this.running);
    }
    this.play(dt, plays);
    this.draw(dt, me);
  }

  /** The player and the puck. */
  private reach(dt: number, me: { yaw: number }, plays: boolean): void {
    const { puck } = this;
    if (!this.running || !plays) {
      this.held = false;
      return;
    }
    const a = me.yaw - this.rink.yaw, s = Math.sin(a), c = Math.cos(a);
    const at = { along: this.me.along + c * BLADE_AT.ahead + s * -BLADE_AT.side, across: this.me.across + s * BLADE_AT.ahead + c * BLADE_AT.side };
    if (!this.held) {
      if (this.loose > 0 || this.owner || Math.hypot(puck.along - at.along, puck.across - at.across) > 1.15) return;
      this.held = true;
      this.on.hit();
    }
    // From one side of the blade to the other
    const sway = Math.sin(performance.now() * 0.009) * 0.09, k = Math.min(1, dt * 14);
    puck.along += (at.along - s * sway - puck.along) * k;
    puck.across += (at.across + c * sway - puck.across) * k;
    [puck.va, puck.vc] = [0, 0];
    this.keepOut();
    const W = this.rink.halfWidth - 0.35, L = this.rink.halfLength - 0.35;
    puck.along = Math.max(-L, Math.min(L, puck.along));
    puck.across = Math.max(-W, Math.min(W, puck.across));
  }

  private play(dt: number, plays: boolean): void {
    const { puck } = this, men = this.squad, goal = this.rink.halfLength - GOAL.line;
    const ahead = { along: puck.along + puck.va * 0.35, across: puck.across + puck.vc * 0.35 };
    const far = (p: At, q: At): number => Math.hypot(p.along - q.along, p.across - q.across);
    const holds: Team | null = this.held ? 0 : this.owner?.team ?? null;
    const chaser = [0, 1].map((t) => (holds === t ? null : men.filter((m) => m.team === t && m.i > 0).reduce((p, q) => (far(q, ahead) < far(p, ahead) ? q : p))));
    // Whoever is asked first gets the puck when two reach for it: that changes from frame to frame
    this.turn = !this.turn;
    for (const m of this.turn ? men : [...men].reverse()) {
      const d = way(m.team);
      m.wait = Math.max(0, m.wait - dt);
      m.swing = Math.max(0, m.swing - dt);
      let to = post(m.i, m.team, puck, this.rink), pace = m.i === 0 ? 4 : 5.6;
      if (this.owner === m) {
        m.has += dt;
        const foe = men.some((o) => o.team !== m.team && o.i > 0 && far(o, m) < 1.9) || (this.running && m.team === 1 && far(this.me, m) < 1.9);
        to = { along: d * (goal - 2.5), across: m.across * 0.55 + Math.sin(m.has * 2.2 + m.i) * 2.6 };
        pace = 6.3;
        const toGoal = Math.hypot(d * goal - m.along, m.across);
        if ((toGoal < 11 && m.has > 0.5 && d * m.along < goal - 1) || (toGoal < 15 && foe)) this.strike(m, d * goal);
        else if ((foe && m.has > 0.4) || m.has > 3.2) this.feed(m, d);
      } else if (chaser[m.team] === m && this.pause <= 0) {
        to = holds === null ? ahead : { along: puck.along - d * 0.3, across: puck.across };
        // The team of the player leaves the puck to them when they are nearer
        pace = this.running && m.team === 0 && far(this.me, puck) < 3 ? 3 : 7;
      }
      this.skate(m, to, pace, dt);
      if (this.pause > 0 || this.loose > 0 || m.wait > 0 || this.owner === m) continue;
      const reach = far(m, puck);
      if (m.i === 0) this.keep(m, reach);
      else if (reach < 1.25 && holds !== m.team) {
        // Somebody has it already: that takes more than one try
        if (holds !== null && Math.random() > STEAL) {
          m.wait = 0.9;
          m.swing = 0.25;
          continue;
        }
        if (this.held || this.owner) this.on.hit();
        this.held = false;
        this.owner = m;
        m.has = 0;
        this.loose = 0.35;
      }
    }
    // Elbow room, also for the player
    for (const [i, a] of men.entries()) for (const b of [...men.slice(i + 1), ...(plays ? [null] : [])]) {
      const q = b ?? this.me, da = a.along - q.along, dc = a.across - q.across, gap = Math.hypot(da, dc);
      if (gap > 0.95 || gap < 0.001) continue;
      const push = ((0.95 - gap) / gap) * (b ? 0.5 : 1);
      a.along += da * push;
      a.across += dc * push;
      if (b) [b.along, b.across] = [b.along - da * push, b.across - dc * push];
    }
    const { owner } = this;
    if (owner) {
      const a = owner.yaw - this.rink.yaw, s = Math.sin(a), c = Math.cos(a), k = Math.min(1, dt * 16);
      puck.along += (owner.along + c * BLADE_AT.ahead - s * BLADE_AT.side - puck.along) * k;
      puck.across += (owner.across + s * BLADE_AT.ahead + c * BLADE_AT.side - puck.across) * k;
      [puck.va, puck.vc] = [0, 0];
      this.keepOut();
    }
  }

  /** Nobody carries the puck into the goal: it has to be shot. */
  private keepOut(): void {
    const { puck } = this, line = this.rink.halfLength - GOAL.line, deep = Math.abs(puck.along) - line;
    if (deep > -0.2 && deep < 1.1 && Math.abs(puck.across) < GOAL.width / 2 + 0.1) puck.along = Math.sign(puck.along) * (line - 0.2);
  }

  private keep(m: Man, reach: number): void {
    const { puck } = this, coming = Math.sign(puck.va) === -way(m.team);
    if (reach > 0.85 || this.held) return;
    m.wait = 0.35;
    if (puck.speed > 8 && coming && Math.random() > SAVE) return;
    m.swing = 0.3;
    // Away to the side, or on to somebody of their own
    this.feed(m, way(m.team));
  }

  private strike(m: Man, goal: number): void {
    const da = goal - this.puck.along, dc = (Math.random() - 0.5) * 2.6 - this.puck.across, d = Math.hypot(da, dc) || 1, v = 13 + Math.random() * 6;
    m.wait = 0.8;
    m.swing = 0.35;
    this.hit((da / d) * v, (dc / d) * v);
  }

  private feed(m: Man, d: 1 | -1): void {
    const mates = this.squad.filter((o) => o !== m && o.team === m.team && o.i > 0 && Math.hypot(o.along - m.along, o.across - m.across) > 2.5);
    const to = mates.length ? mates.reduce((p, q) => (q.along * d > p.along * d ? q : p)) : null;
    m.wait = 0.7;
    m.swing = 0.3;
    if (to) this.send(to, 1.2);
    else this.hit(d * 9, (Math.random() - 0.5) * 8);
  }

  private skate(m: Man, to: At, pace: number, dt: number): void {
    const da = to.along - m.along, dc = to.across - m.across, d = Math.hypot(da, dc) || 1, v = Math.min(pace, d * 2), k = Math.min(1, dt * (m.i === 0 ? 6 : 3.2));
    m.va += ((da / d) * v - m.va) * k;
    m.vc += ((dc / d) * v - m.vc) * k;
    const { halfLength: L, halfWidth: W } = this.rink;
    m.along = Math.max(-L + 0.8, Math.min(L - 0.8, m.along + m.va * dt));
    m.across = Math.max(-W + 0.8, Math.min(W - 0.8, m.across + m.vc * dt));
    const fast = Math.hypot(m.va, m.vc) > 1.6 && m.i > 0, face = fast ? Math.atan2(m.vc, m.va) : Math.atan2(this.puck.across - m.across, this.puck.along - m.along);
    m.yaw += turnTo(m.yaw, this.rink.yaw + face) * Math.min(1, dt * 8);
    m.phase += dt * (2.6 + Math.hypot(m.va, m.vc) * 0.5);
  }

  private draw(dt: number, me: { x: number; z: number }): void {
    const { puck } = this, p = fromRink(this.rink, puck.along, puck.across);
    this.disc.position.set(p.x, ICE + 0.024, p.z);
    for (const m of this.men) {
      m.body.root.visible = !this.running || m.team === 1 || m.i < LINEUP.length - 1;
      if (!m.body.root.visible) continue;
      const at = fromRink(this.rink, m.along, m.across);
      m.body.setDetail(Math.hypot(at.x - me.x, at.z - me.z) < 13);
      m.body.skate(m.phase, m.i === 0 ? 0.1 : Math.min(1, Math.hypot(m.va, m.vc) / 4), dt, true);
      m.stick.rotation.y = Math.sin((m.swing / 0.35) * Math.PI) * 0.9;
      m.body.root.position.set(at.x, ICE + BLADE, at.z);
      m.body.root.rotation.y = m.yaw;
    }
  }
}
