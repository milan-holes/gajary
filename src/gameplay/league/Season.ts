import * as THREE from 'three';
import { gendered } from '../../entities/Characters';
import type { Humanoid, Look } from '../../entities/Humanoid';
import type { PlayerAndPeds, Speech } from '../../entities/PlayerAndPeds';
import { tr } from '../../i18n';
import { settings } from '../../settings';
import type { PanelState } from '../../ui/GamePanel';
import type { Hint } from '../../ui/Icons';
import type { TableWindow } from '../../ui/TableWindow';
import { PITCH, benchSeat } from '../../world/Stadium';
import type { Football } from '../Football';
import { onPitch } from '../Football';
import type { FootballMatch } from '../FootballMatch';
import { MATCH_SECONDS } from '../MatchRules';
import { MatchStaff, coachAt } from '../MatchStaff';
import { deed } from '../Standing';
import { Career } from './Career';
import { ClubTable } from './ClubTable';
import type { Club } from './Clubs';
import { MISSED, SMELLS, THINKS, WEEKDAYS, callsIn, drillPay, pay, weekday, type Duty, type Reason } from './LeagueRules';
import { Training, score as pointsOf } from './Training';

/** What the season needs from the game around it. */
export interface SeasonHost {
  /** Whether the player is in Gajary, where the club is. */
  readonly home: boolean;
  readonly day: number;
  readonly hour: number;
  /** How drunk the player is. */
  readonly drink: number;
  /** Neither in a vehicle nor busy with something else. */
  readonly free: boolean;
  earn(euros: number): void;
  banner(title: string, text: string, ms: number): void;
  sound(what: 'done' | 'lost' | 'chime' | 'whistle' | 'clap'): void;
  /** Go on to a later moment. */
  jump(days: number, hour: number): void;
  /** Line up on the pitch in the shirt of the club. */
  enter(at: { x: number; z: number; yaw: number }): void;
  /** The shirt only, or back into one's own clothes. */
  dress(kit: boolean): void;
  place(x: number, z: number, yaw: number): void;
  track(event: string, data?: Record<string, string | number>): void;
}

export const kitOf = (c: Club): Partial<Look> => ({ top: c.kit[0], accent: c.kit[1], trim: c.kit[1], sleeves: 'short', bottoms: c.kit[2], lower: 'shorts', socks: c.kit[0], shoes: 0x1b1b1d });
const clock = (h: number): string => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
/** Hours the trainer is at the ground: as long as somebody plays there. */
const OPEN = { from: 8.5, to: 22 };

/** The player as a professional: trainer, contract, Sunday matches, trainings, and the bench for whoever came from the pub. */
export class Season {
  public readonly group = new THREE.Group();
  public readonly staff = new MatchStaff();
  public readonly career = new Career();
  public readonly table: ClubTable;
  private readonly training: Training;
  /** The league match that is on. `on`: the player has been on the pitch. */
  private match: { duty: Duty; rival: Club; on: boolean; goals: number } | null = null;
  private bench: { why: Reason; sat: number; think: number; cheers: number; clap: number } | null = null;
  private readonly seat = new THREE.Object3D();
  private reminded = '';
  private wait = 6;

  constructor(private readonly host: SeasonHost, private readonly game: FootballMatch, ball: Football, private readonly peds: PlayerAndPeds, tables: TableWindow) {
    this.training = new Training(ball);
    this.group.add(this.staff.group, this.training.group, this.seat);
    this.table = new ClubTable(tables, this.career, {
      now: () => ({ day: host.day, hour: host.hour }),
      here: () => this.atCoach(peds.state.x, peds.state.z),
      sign: () => this.sign(),
      quit: () => this.quit(),
      begin: (d) => (d.kind === 'match' ? this.kickOff(d) : this.drill(d)),
      wait: (d) => this.waitFor(d),
    });
  }

  private sign(): void {
    const euros = this.career.sign(this.host.day, this.host.hour);
    this.host.earn(euros);
    this.host.sound('done');
    this.host.track('pro_signed');
    this.host.banner(tr(gendered('SI PROFESIONÁL!', 'SI PROFESIONÁLKA!'), 'YOU ARE A PROFESSIONAL!'), tr(`ŠK Gajary • + €${euros} za podpis • tréning utorok a štvrtok, zápas v nedeľu`, `ŠK Gajary • + €${euros} for signing • training on Tuesday and Thursday, match on Sunday`), 5200);
  }

  private quit(): void {
    this.career.quit();
    this.host.sound('lost');
    this.host.banner(tr('ZMLUVA ROZVIAZANÁ', 'CONTRACT ENDED'), tr('Tréner si vzdychol a išiel na pivo', 'The trainer sighed and went for a beer'), 3200);
  }

  private waitFor(d: Duty): void {
    this.host.jump(d.day - this.host.day, Math.max(d.at - 0.75, 0));
    const at = coachAt();
    this.host.place(at.x, at.z, PITCH.yaw + Math.PI / 2);
  }

  /** Is the trainer there, and the player beside him? */
  private atCoach(x: number, z: number): boolean {
    if (this.busy || !this.present) return false;
    const c = this.staff.coach;
    return Math.hypot(c.x - x, c.z - z) < 2.3;
  }

  private get present(): boolean {
    return this.host.hour >= OPEN.from && this.host.hour < OPEN.to;
  }

  /** A training or a league match is on. */
  public get busy(): boolean {
    return this.match !== null || this.training.running;
  }

  public get drilling(): boolean {
    return this.training.running;
  }

  public get sitting(): boolean {
    return this.bench !== null;
  }

  public prompt(x: number, z: number): Hint | null {
    if (!this.host.home || !this.atCoach(x, z)) return null;
    const d = this.career.open(this.host.day, this.host.hour);
    return { use: 'ball', text: !this.career.signed ? tr('Tréner — zmluva a tabuľka ligy', 'Trainer — contract and league table') : !d ? tr('Tréner — tabuľka a program', 'Trainer — table and fixtures') : d.kind === 'match' ? tr('Tréner — nastúpiť na zápas!', 'Trainer — play the match!') : tr('Tréner — začať tréning', 'Trainer — start training') };
  }

  public use(x: number, z: number): boolean {
    if (!this.host.home || !this.atCoach(x, z)) return false;
    this.table.open();
    return true;
  }

  private drill(d: Duty): void {
    this.career.done(d);
    const at = this.training.start();
    this.game.watch(false);
    this.host.dress(true);
    this.host.place(at.x, at.z, at.yaw);
    this.host.sound('whistle');
    this.host.banner(tr('TRÉNING', 'TRAINING'), tr('Najprv slalom s loptou, potom päť striel na bránu', 'First the slalom with the ball, then five shots at goal'), 3600);
    this.staff.speak('coach', this.host.drink > SMELLS ? tr('Fuj! Tebou by sa dalo podpaľovať!', 'Ugh! One could light a fire with you!') : tr('Kužele neobchádzaj zďaleka, nehryzú!', 'Do not run wide of the cones, they do not bite!'), 4);
  }

  private kickOff(d: Duty): void {
    const rival = this.career.opponent(d.round)!, why = this.career.bench(d.day, this.host.hour, this.host.drink);
    this.career.done(d);
    this.match = { duty: d, rival, on: why === null, goals: 0 };
    const at = this.game.start([], { name: rival.name, kit: kitOf(rival), strength: rival.strength }, why !== null);
    this.host.track('league_match', { round: d.round + 1 });
    if (why === null) {
      this.host.enter(at);
      this.host.banner(`ŠK GAJARY – ${rival.short.toUpperCase()}`, tr(`${d.round + 1}. kolo. Tréner ti verí — si v základe!`, `Round ${d.round + 1}. The trainer trusts you — you start!`), 4200);
      return;
    }
    this.sit(why);
  }

  /** On the bench, and what the trainer has to say about it. */
  private sit(why: Exclude<Reason, null>): void {
    this.bench = { why, sat: 0, think: THINKS.first, cheers: 0, clap: 0 };
    this.host.dress(true);
    const s = benchSeat(0, 3);
    this.seat.position.set(s.x, 0.03, s.z);
    this.seat.rotation.y = s.yaw;
    this.peds.perch = this.seat;
    this.peds.perched = (b, t) => this.pose(b, t);
    this.staff.seatTaken = true;
    const words = {
      drunk: tr('Z teba to ťahá ako z krčmy! Sadni si a dýchaj na druhú stranu.', 'You smell like a pub! Sit down and breathe the other way.'),
      hangover: tr('Včera ťa videli pri pive. Dnes budeš vidieť ty nás — z lavičky.', 'They saw you with a beer yesterday. Today you will see us — from the bench.'),
      lazy: tr('Na tréningu si nebol' + gendered('', 'a') + '. Kto netrénuje, sedí.', 'You were not at training. Who does not train, sits.'),
      trust: tr('Ešte ti neverím. Sadni si a ukáž, že ti na tom záleží.', 'I do not trust you yet. Sit down and show me that you care.'),
    }[why];
    this.staff.speak('coach', words, 6);
    this.host.banner(tr('SEDÍŠ NA LAVIČKE', 'YOU ARE ON THE BENCH'), words, 6000);
  }

  private pose(b: Humanoid, t: number): void {
    b.sit(t, 0.47, 0, Math.sin(t * 0.5) * 0.6);
    if ((this.bench?.clap ?? 0) > 0) b.clap(t);
  }

  /** Space on the bench: whoever cheers is seen by the trainer. */
  public cheer(): void {
    const b = this.bench;
    if (!b || b.clap > 0) return;
    b.clap = 2.4;
    b.cheers++;
    this.host.sound('clap');
    if (b.cheers === 4) this.staff.speak('coach', tr('Dobre, dobre, vidím ťa!', 'All right, all right, I can see you!'));
  }

  public get pressing(): Hint | null {
    return this.bench ? { use: 'party', text: tr('Povzbudzovať (tréner to vidí)', 'Cheer (the trainer notices)') } : null;
  }

  private rise(): void {
    if (!this.bench) return;
    this.bench = null;
    this.staff.seatTaken = false;
    if (this.peds.perch !== this.seat) return;
    this.peds.perch = this.peds.perched = null;
  }

  private callIn(): void {
    this.rise();
    this.match!.on = true;
    const at = this.game.sendOn();
    this.host.place(at.x, at.z, at.yaw);
    this.host.sound('chime');
    this.staff.speak('coach', tr('Ty! Áno, ty! Rozcvič sa cestou a hraj!', 'You! Yes, you! Warm up on the way and play!'), 4);
    this.host.banner(tr('IDEŠ NA IHRISKO!', 'YOU ARE GOING ON!'), tr('Tréner ťa zavolal. Ukáž mu to!', 'The trainer has called you. Show him!'), 3600);
  }

  /** Something happens in the match that the referee has to do with. */
  public whistle(what: 'whistle' | 'foul'): void {
    this.staff.whistle(what);
  }

  /** A goal has been scored in the match, or at training; `true` if it belongs to the season and nobody else has to deal with it. */
  public goal(end: 1 | -1): boolean {
    if (this.training.running) {
      if (this.training.goal(end)) this.tell({ what: 'goal' });
      return true;
    }
    if (this.match && end > 0 && this.game.own) this.match.goals++;
    return false;
  }

  /** The final whistle. `true` if it was a league match. */
  public finished(us: number, them: number): boolean {
    const m = this.match;
    if (!m) return false;
    this.match = null;
    this.rise();
    const { euros, trust } = pay(us, them, m.on);
    this.career.record([us, them], m.goals);
    this.career.trusts(trust);
    this.host.dress(false);
    this.host.earn(euros);
    if (m.on) deed('match');
    this.host.sound(us >= them ? 'done' : 'lost');
    const place = this.career.place;
    this.host.banner(us > them ? tr('VÍŤAZSTVO!', 'VICTORY!') : us === them ? tr('REMÍZA', 'A DRAW') : tr('PREHRA', 'DEFEAT'), `ŠK Gajary ${us} : ${them} ${m.rival.short} • + €${euros} • ${tr(`${place}. miesto v tabuľke`, `number ${place} in the table`)}`, 6000);
    return true;
  }

  /** The player has walked off: three nil for the others. */
  public walkedOff(): boolean {
    const m = this.match;
    if (!m) return false;
    this.match = null;
    this.rise();
    this.career.record([0, 3], m.goals);
    this.career.trusts(MISSED.walkedOff);
    this.host.dress(false);
    this.host.banner(tr(gendered('UTIEKOL SI ZO ZÁPASU', 'UTIEKLA SI ZO ZÁPASU'), 'YOU RAN AWAY FROM THE MATCH'), tr('Kontumácia 0 : 3 a tréner ti to nezabudne', 'Forfeited 0 : 3, and the trainer will not forget it'), 4200);
    return true;
  }

  /** X at training. */
  public leave(): void {
    if (!this.training.running) return;
    this.training.stop();
    this.host.dress(false);
    this.career.trusts(-3);
    this.host.banner(tr('KONIEC TRÉNINGU', 'TRAINING OVER'), tr('Tréner: „Už? Ja som ešte ani nezapískal!“', 'Trainer: “Already? I have not even blown the whistle!”'), 2600);
  }

  private tell(t: NonNullable<ReturnType<Training['update']>>): void {
    if (t.what === 'gate') return this.host.sound('chime');
    if (t.what === 'shots') return this.host.banner(tr('STRELY NA BRÁNU', 'SHOTS AT GOAL'), tr('Lopta leží v zelenom kruhu', 'The ball lies in the green ring'), 2400);
    if (t.what === 'goal') {
      this.host.sound('clap');
      return this.staff.speak('coach', tr('Gól! Vidíš, že to ide!', 'Goal! See, you can do it!'), 2);
    }
    if (t.what === 'saved') return this.staff.speak('coach', tr('Chytil! A to je to náhradník!', 'Saved! And he is only the substitute!'), 2);
    if (t.what === 'wide') return this.staff.speak('coach', tr('Tú loptu nájdeme až na jar…', 'We will find that ball next spring…'), 2);
    if (t.what !== 'end') return;
    const points = pointsOf(t.gates, t.goals), { euros, trust } = drillPay(points);
    this.career.trusts(trust);
    this.host.dress(false);
    this.host.earn(euros);
    this.host.sound('done');
    this.host.track('training', { points });
    this.host.banner(tr('KONIEC TRÉNINGU', 'TRAINING OVER'), `${points} / 100 • + €${euros} • ${Training.verdict(points)}`, 5200);
  }

  public update(dt: number, me: { x: number; z: number }, ball: { x: number; z: number }): void {
    const { host, game } = this, { day, hour } = host;
    if (this.training.running) {
      if (Math.hypot(me.x - PITCH.x, me.z - PITCH.z) > 90 || !host.free) this.leave();
      else {
        const t = this.training.update(dt, me);
        if (t) this.tell(t);
      }
    }
    if (this.bench) this.watch(dt);
    this.staff.update(dt, game.running || game.friendly ? { ball: onPitch(ball.x, ball.z), resting: false, score: game.score } : null, this.present || this.training.running, me);
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.5;
    if (host.drink > SMELLS + 0.3) this.career.drank(day, hour);
    for (const n of this.career.tick(day, hour, this.busy)) {
      host.sound(n.what === 'season' && n.place < 4 ? 'done' : 'lost');
      if (n.what === 'missed') host.banner(n.duty.kind === 'match' ? tr(gendered('ZMEŠKAL SI ZÁPAS!', 'ZMEŠKALA SI ZÁPAS!'), 'YOU MISSED THE MATCH!') : tr(gendered('NEBOL SI NA TRÉNINGU', 'NEBOLA SI NA TRÉNINGU'), 'YOU WERE NOT AT TRAINING'), n.score ? tr(`Bez teba ${n.score[0]} : ${n.score[1]} • tréner zúri`, `Without you ${n.score[0]} : ${n.score[1]} • the trainer is furious`) : tr('Tréner si to zapísal', 'The trainer has made a note'), 4200);
      else if (n.what === 'sacked') host.banner(tr('KONČÍŠ V KLUBE', 'YOU ARE OUT OF THE CLUB'), tr('Tréner roztrhal zmluvu. Zajtra sa ho môžeš skúsiť spýtať znova.', 'The trainer has torn up the contract. You can try asking him again tomorrow.'), 5200);
      else {
        host.earn(n.euros);
        host.banner(n.place === 1 ? tr('MAJSTRI! POSTUPUJEME!', 'CHAMPIONS! WE GO UP!') : tr('KONIEC SEZÓNY', 'END OF THE SEASON'), tr(`${n.place}. miesto • + €${n.euros} • guláš pre celú dedinu`, `Number ${n.place} • + €${n.euros} • goulash for the whole village`), 6500);
      }
    }
    this.remind(day, hour);
  }

  private remind(day: number, hour: number): void {
    const d = this.busy || !this.host.home ? null : this.career.next(day, hour);
    if (!d || d.day !== day || hour < 7) return;
    const open = hour >= d.opens, key = `${d.day}${open}`;
    if (key === this.reminded) return;
    this.reminded = key;
    const name = this.career.opponent(d.round)?.short ?? '';
    this.host.sound('chime');
    this.host.banner(d.kind === 'match' ? `${tr('DNES HRÁŠ', 'YOU PLAY TODAY')}: ${name.toUpperCase()}` : `${tr('DNES JE TRÉNING', 'TRAINING TODAY')}`, `${tr(...WEEKDAYS[weekday(day)])} ${clock(d.at)} • ${open ? tr('Tréner čaká pri lavičke — ihrisko je na radare', 'The trainer waits by the bench — the ground is on the radar') : tr('ihrisko ŠK Gajary. A nech ťa nevidím v krčme!', 'ŠK Gajary ground. And do not let me see you in the pub!')}`, 5200);
  }

  private watch(dt: number): void {
    const b = this.bench!, { game } = this;
    if (!game.running || this.peds.perch !== this.seat) return;
    b.sat += dt;
    b.clap = Math.max(0, b.clap - dt);
    if ((b.think -= dt) > 0 || game.left < THINKS.late || game.left > MATCH_SECONDS - THINKS.first + 1) return;
    b.think = THINKS.every;
    if (Math.random() < callsIn(b.why, game.score[1] - game.score[0], b.cheers)) return this.callIn();
    this.staff.speak('coach', [tr('Hm… ešte nie.', 'Hm… not yet.'), tr('Seď! Povedal som seď!', 'Sit! I said sit!'), tr('Rozmýšľam o tom. Pomaly.', 'I am thinking about it. Slowly.')][Math.floor(Math.random() * 3)]);
  }

  /** The other club, short enough for the scoreboard. */
  public get short(): string {
    return this.match?.rival.short ?? tr('Hostia', 'Guests');
  }

  /** The bench, the slalom, or the ground when it is time. */
  public get target(): { x: number; z: number } | null {
    if (this.training.running) return this.training.goalAt;
    return this.host.home && !this.busy && this.career.open(this.host.day, this.host.hour) ? this.staff.coach : null;
  }

  public panel(): PanelState | null {
    const { score, left } = this.game, s = Math.max(0, Math.ceil(left));
    if (this.bench) return { title: `${tr('Lavička', 'The bench')} · ${tr('povzbudení', 'cheers')}: ${this.bench.cheers}`, line: `Gajary ${score[0]} : ${score[1]} ${this.short} • ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, note: tr('Čakaj, či ťa tréner zavolá. Keď prehrávame, ide to rýchlejšie.', 'Wait for the trainer to call you. It goes faster when we are losing.') };
    return this.training.panel();
  }

  public speeches(me: { x: number; z: number }): Speech[] {
    return this.staff.speeches(me);
  }

  /** One line for the window "you and the village". */
  public get line(): string {
    const d = this.career.next(this.host.day, this.host.hour);
    if (!this.career.signed) return tr('Profesionál: tréner ŠK Gajary hľadá posily', 'Professional: the trainer of ŠK Gajary is looking for players');
    return `ŠK Gajary: ${tr(`${this.career.place}. miesto, dôvera trénera ${settings.trust} %`, `number ${this.career.place}, trust of the trainer ${settings.trust} %`)}${d ? ` · ${d.kind === 'match' ? tr('zápas', 'match') : tr('tréning', 'training')} ${tr(...WEEKDAYS[weekday(d.day)])} ${clock(d.at)}` : ''}`;
  }
}
