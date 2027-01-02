import * as THREE from 'three';
import { tr } from '../i18n';
import { touchOn, settings, setSettings } from '../settings';
import { gendered, heroName } from '../entities/Characters';
import { Gossips } from '../entities/Gossips';
import type { Guest, PlayerAndPeds, Speech } from '../entities/PlayerAndPeds';
import { vehicleName, type Vehicle, type VehicleSystem } from '../entities/VehicleSystem';
import type { Look } from '../entities/Humanoid';
import type { SoundEngine } from '../audio/SoundEngine';
import type { Hint } from '../ui/Icons';
import type { PanelState } from '../ui/GamePanel';
import type { GajaryWorld } from '../world/GajaryWorld';
import type { Room } from '../world/Interiors';
import { Beer } from './Beer';
import { Dating } from './dating/Dating';
import type { Foe } from './duel/DuelScene';
import { Election } from './election/Election';
import { gain, mayorOn } from './election/ElectionRules';
import { Greetings } from './Greetings';
import { deed, priced, rank } from './Standing';
import { Shopping } from './Shopping';
import { ENTRY } from './BeerRules';
import { Doorbells } from './Doorbells';
import { BEER, Drinking, LIMIT, WARNING, WINE } from './Drinking';
import { MENU } from './BarRules';
import { Ambulance } from './Ambulance';
import { Bars } from './Bars';
import type { Friends } from '../friends/Friends';
import type { TableWindow } from '../ui/TableWindow';
import { PubGames } from './pub/PubGames';
import { Fields } from './Fields';
import { Market } from './Market';
import { MARKET } from './MarketRules';
import { Home } from './Home';
import type { Dish } from '../world/Venues';
import { AUTOCROSS, Race, clock } from './Race';
import { hours, type Feast } from './Calendar';
import { Daily } from './daily/Daily';
import type { DailyHost } from './daily/DailyScene';
import { Feasts } from './feasts/Feasts';
import { Klakanica } from './Klakanica';
import { Winter } from './Winter';
import { Graves } from './outdoors/Graves';
import { Snow } from './outdoors/Snow';
import { Range } from './Range';
import { SchoolSports } from './SchoolSports';
import { Rides, TICKET, fairOpen, type Steering } from './Rides';

/** An hour of the game in our seconds, and what one is during it. */
export const APE_TIME = 60;
const APE: Partial<Look> = { ape: true, height: 1.55, girth: 1 };

/** What the activities need from the game around them. */
export interface Host {
  cash: number;
  readonly wantedLevel: number;
  readonly hour: number;
  /** Just out of the water, and what falls from the sky. */
  readonly wet: boolean;
  readonly sky: 'dry' | 'rain' | 'snow';
  /** 0 … 1 how much of the ground is white. */
  readonly cover: number;
  /** The weather for the forecast on television. */
  readonly clouds: string;
  /** Game day, see Calendar.ts. */
  readonly day: number;
  setHour(hour: number): void;
  banner(title: string, text: string, ms: number): void;
  addWanted(stars: number): void;
  /** Everything is forgiven; true if the police were after the player. */
  forgive(): boolean;
  /** Opens the wardrobe. */
  dress(): void;
  /** The next ride by train is paid. */
  ticket(): void;
  /** Put the player into a vehicle, or on the ground at a place. */
  board(v: Vehicle): void;
  place(x: number, z: number, yaw?: number): void;
  /** On the ground and on their own, wherever they are sitting; `false` while a match, a mission or an arrest will not let them. */
  alight(): boolean;
  /** The window with those who fight one against one. */
  challenge(): void;
  /** One against one with somebody who has a quarrel with the player. */
  duel(foe: Foe, ended: (won: boolean) => void): void;
  /** The match on the football ground. */
  readonly match: { running: boolean; score: readonly [number, number] };
  /** On their own feet, neither in a vehicle nor lying on the ground. */
  readonly free: boolean;
  /** A mission, a match or the police keep the player busy. */
  readonly occupied: boolean;
  track(event: string, data?: Record<string, string | number>): void;
}

/** Beer is sold at the counters inside Matelko, U Čermáka and Pizzeria Kino, and at the door of Fabiš, which one cannot enter. */
const DOORS = [{ x: -385.8, z: -373.2 }];

/** Everything to do in the village besides driving and missions: gates, doorbells, gossipers, beer, the pub contest and the tractor race. */
export class Activities {
  public readonly group = new THREE.Group();
  public readonly drinking = new Drinking();
  public readonly beer: Beer;
  /** Need for Tractor, and autocross. */
  private readonly races: Race[];
  public readonly rides: Rides;
  public readonly feasts: Feasts;
  public readonly daily: Daily;
  public readonly winter: Winter;
  public readonly klakanica: Klakanica;
  public readonly graves: Graves;
  public readonly snow: Snow;
  public readonly ambulance: Ambulance;
  public readonly shopping: Shopping;
  public readonly bars: Bars;
  /** Cards and chess in U Čermáka. */
  public readonly pub: PubGames;
  public readonly home: Home;
  public readonly market: Market;
  public readonly fields: Fields;
  public readonly range: Range;
  public readonly sports: SchoolSports;
  public readonly dating: Dating;
  public readonly election: Election;
  private readonly greetings: Greetings;
  private readonly keys = { x: 0, z: 0, space: false };
  private readonly bells: Doorbells;
  private readonly gossips: Gossips;
  /** Seconds until the police mind drunken driving again. */
  private lenient = 0;
  private elapsed = 0;
  /** A feast that has begun and has not been announced yet. */
  private news: Feast | null = null;

  constructor(private readonly world: GajaryWorld, private readonly peds: PlayerAndPeds, vehicles: VehicleSystem, private readonly sound: SoundEngine, private readonly host: Host, tables: TableWindow, friends: Friends) {
    this.beer = new Beer(world.pub, peds);
    this.races = [new Race(world, vehicles), ...(world.mapData.morava ? [new Race(world, vehicles, AUTOCROSS)] : [])];
    this.bells = new Doorbells(world.bells);
    this.shopping = new Shopping(world, {
      get cash() { return host.cash; },
      set cash(v) { host.cash = v; },
      heal: (hp) => (peds.state.hp = Math.min(100, peds.state.hp + hp)),
      addWanted: (stars) => host.addWanted(stars),
      banner: (title, text, ms) => host.banner(title, text, ms),
      sound: (what) => (what === 'till' ? sound.playTill() : sound.playBeep(false)),
      track: (event, data) => host.track(event, data),
    });
    this.bars = new Bars(world);
    const { drinking } = this;
    this.pub = new PubGames(world, tables, friends, {
      get cash() { return host.cash; },
      set cash(v) { host.cash = v; },
      get drunk() { return drinking.level; },
      banner: (title, text, ms) => host.banner(title, text, ms),
      sound: (what) => ({
        draw: () => sound.playCard('draw'), play: () => sound.playCard('play'), shuffle: () => sound.playCard('shuffle'), won: () => sound.playMissionComplete(), lost: () => sound.playLost(),
        piece: () => sound.playPiece(false), taken: () => sound.playPiece(true), clink: () => sound.playClink(), dart: () => sound.playBoard('pop'),
      })[what](),
      track: (event, data) => host.track(event, data),
    });
    this.home = new Home(world, peds, {
      get cash() { return host.cash; },
      set cash(v) { host.cash = v; },
      get hour() { return host.hour; },
      get day() { return host.day; },
      get outlook() { const m = Math.floor(host.hour * 60); return { sky: host.clouds, hour: host.hour, clock: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }; },
      setHour: (h) => host.setHour(h),
      sober: () => this.drinking.sober(),
      place: (x, z, yaw) => host.place(x, z, yaw),
      banner: (title, text, ms) => host.banner(title, text, ms),
      sound: (what) => (what === 'done' ? sound.playMissionComplete() : what === 'eat' ? sound.playDrink() : sound.playBeep(false)),
      track: (event) => host.track(event),
    });
    this.market = new Market(world, {
      get cash() { return host.cash; },
      set cash(v) { host.cash = v; },
      heal: (hp) => (peds.state.hp = Math.min(100, peds.state.hp + hp)),
      banner: (title, text, ms) => host.banner(title, text, ms),
      sound: () => sound.playChime(),
      track: (event, data) => host.track(event, data),
    });
    this.fields = new Fields({
      get cash() { return host.cash; },
      set cash(v) { host.cash = v; },
      banner: (title, text, ms) => host.banner(title, text, ms),
      sound: (what) => (what === 'done' ? sound.playMissionComplete() : undefined),
      track: (event) => host.track(event),
    }, (x, z) => world.groundUnder(x, z));
    this.range = new Range(world, peds, {
      get cash() { return host.cash; },
      set cash(v) { host.cash = v; },
      get drunk() { return Math.min(1.5, drinking.level * 0.6); },
      place: (x, z, yaw) => host.place(x, z, yaw),
      banner: (title, text, ms) => host.banner(title, text, ms),
      sound: (what) => (what === 'done' ? sound.playMissionComplete() : what === 'pick' ? sound.playChime() : sound.playBeep(false)),
      shot: (loud, smoke) => sound.playShot(loud, smoke),
      track: (event, data) => host.track(event, data),
    });
    this.sports = new SchoolSports({
      banner: (title, text, ms) => host.banner(title, text, ms),
      sound: (what) => (what === 'done' ? sound.playMissionComplete() : sound.playBeep(what === 'go')),
      track: (event, data) => host.track(event, data),
    });
    this.gossips = new Gossips(world, {
      reward: (euros, hp) => {
        host.cash += euros;
        peds.state.hp = Math.min(100, peds.state.hp + hp);
      },
      banner: (title, text, ms) => host.banner(title, text, ms),
      sound: (what) => (what === 'done' ? sound.playMissionComplete() : sound.playChime()),
      spread: () => {
        deed('rumour');
        gain(2);
      },
    });
    this.rides = new Rides({ thud: (force) => this.sound.playCrash(force * 0.4), note: (n, away) => this.sound.playOrgan(n, away), clack: (away) => this.sound.playClack(away), scream: () => this.sound.playScream() });
    const stage: DailyHost = {
      world, vehicles, peds,
      get hour() { return host.hour; },
      get day() { return host.day; },
      pay: (euros) => host.cash >= euros && ((host.cash -= euros), true),
      forgive: () => host.forgive(),
      dress: () => host.dress(),
      ticket: () => host.ticket(),
      track: (event) => host.track(event),
      snip: () => sound.playSnip(),
      organ: (semitone, away) => sound.playOrgan(semitone, away),
      setHour: (h) => host.setHour(h),
      earn: (euros) => (host.cash = Math.max(0, host.cash + euros)),
      heal: (hp) => (peds.state.hp = Math.min(100, peds.state.hp + hp)),
      banner: (title, text, ms) => host.banner(title, text, ms),
      place: (x, z, yaw) => host.place(x, z, yaw),
      sound: (what) => ({
        scream: () => sound.playScream(), swish: () => sound.playSwish(), lash: () => sound.playLash(), squeal: () => sound.playSqueal(), splash: () => sound.playSplash(0.5), heave: () => sound.playHeave(), done: () => sound.playMissionComplete(), chime: () => sound.playChime(), horn: () => sound.playHorn(), drink: () => sound.playDrink(),
        doorbell: () => sound.playDoorbell(), beep: () => sound.playBeep(false), bells: () => sound.playBells(),
        clink: () => sound.playClink(), lost: () => sound.playLost(), thud: () => sound.playThud(), whistle: () => sound.playWhistle(), kiss: () => sound.playChime(),
      })[what](),
      music: (part, semitone, away) => {
        if (away < 60) this.heard = 1;
        sound.playBand(part, semitone, away);
      },
      bang: (what, x, z, size) => {
        const away = Math.hypot(x - peds.state.x, z - peds.state.z);
        if (what === 'whizz') sound.playWhizz(away);
        else sound.playBang(away, size);
      },
      challenge: () => host.challenge(),
      duel: (foe, ended) => host.duel(foe, ended),
      keys: this.keys,
      giggle: (away) => sound.playGiggle(away),
      crowd: (what, away) => (what === 'clap' ? sound.playClap(away) : sound.playCrowd(what, away)),
      get match() { return host.match; },
      drink: (strong) => { sound.playDrink(); if (this.drinking.drink(strong)) this.tooMuch(); },
      steal: (kind, colour, x, z, yaw, owner) => {
        const v = vehicles.spawnVehicle(kind, x, z, yaw, colour);
        deed('theft');
        sound.playPickup();
        host.board(v);
        if (owner) peds.addRider(owner, x + Math.cos(yaw) * 1.7, z - Math.sin(yaw) * 1.7, yaw, true);
        host.addWanted(1);
        host.track('veteran_stolen');
        host.banner(vehicleName(v), tr('Ukradnuté priamo zo zrazu! Majiteľ beží za tebou.', 'Stolen right from the meeting! The owner is running after you.'), 3000);
      },
    };
    this.feasts = new Feasts(stage);
    this.dating = new Dating(world, tables, {
      get day() { return host.day; },
      get hour() { return host.hour; },
      banner: (title, text, ms) => host.banner(title, text, ms),
      sound: (what) => ({ done: () => sound.playMissionComplete(), lost: () => sound.playLost(), chime: () => sound.playChime(), bark: () => sound.playAnimal('bark', 6), pick: () => sound.playPickup() })[what](),
      drink: (strong) => stage.drink(strong),
    });
    this.election = new Election(tables, {
      get cash() { return host.cash; },
      set cash(v) { host.cash = v; },
      get day() { return host.day; },
      get hour() { return host.hour; },
      banner: (title, text, ms) => host.banner(title, text, ms),
      sound: (what) => ({ done: () => sound.playMissionComplete(), lost: () => sound.playLost(), chime: () => sound.playChime(), bells: () => sound.playBells(), clink: () => sound.playClink() })[what](),
      speak: (p, text) => peds.speak(p, text),
      track: (event) => host.track(event),
    });
    this.greetings = new Greetings(peds);
    this.daily = new Daily(stage, this.dating, tables, friends);
    peds.guests = () => this.guests();
    peds.onStir = (who) => this.daily.stir(who) ?? this.feasts.now!.stir(who);
    this.winter = new Winter(world, peds, {
      earn: (euros) => (host.cash += euros),
      banner: (title, text, ms) => host.banner(title, text, ms),
      place: (x, z, yaw) => host.place(x, z, yaw),
      sound: (what) => (what === 'hit' ? sound.playClack(0) : what === 'whistle' ? sound.playWhistle() : what === 'lace' ? sound.playPickup() : sound.playMissionComplete()),
      track: (event, data) => host.track(event, data),
    });
    this.graves = new Graves(world.mapData.graves, peds, {
      get cash() { return host.cash; },
      set cash(v) { host.cash = v; },
      get day() { return host.day; },
      get hour() { return host.hour; },
      banner: (title, text, ms) => host.banner(title, text, ms),
      sound: (what) => (what === 'match' ? sound.playCard('play') : sound.playStep('grass', false)),
      track: (event, data) => host.track(event, data),
    }, (x, z) => world.floorHeight(x, z));
    const people = () => [...peds.everybody(), ...this.guests()];
    this.ambulance = new Ambulance({ world, vehicles, peds, banner: (title, text, ms) => host.banner(title, text, ms) });
    this.snow = new Snow(world, peds, people, {
      get cover() { return host.cover; },
      addWanted: (stars) => host.addWanted(stars),
      banner: (title, text, ms) => host.banner(title, text, ms),
      sound: (what) => ({ scrape: () => sound.playStep('snow', true), throw: () => sound.playSwish(), splat: () => sound.playStep('snow', false), done: () => sound.playMissionComplete(), giggle: () => sound.playGiggle(6) })[what](),
      car: (x, z) => vehicles.keepOff(x, z, 0.05) !== null,
      track: (event, data) => host.track(event, data),
    });
    this.klakanica = new Klakanica({
      comes: () => {
        sound.playBells();
        sound.playWail(20);
        host.banner(tr('KĽAKANICA!', 'KĽAKANICA!'), tr('Zvonilo a ty si ešte vonku. Bež — alebo sa schovaj dnu či do auta!', 'The bell has rung and you are still outside. Run — or hide indoors or in a car!'), 4600);
        host.track('klakanica');
      },
      wail: (distance) => sound.playWail(distance),
      gone: (escaped) => escaped && host.banner(tr('JE PREČ', 'SHE IS GONE'), tr('Kľakanica ťa nechala tak. Na dnes.', 'The kľakanica has let you go. For tonight.'), 2600),
      caught: () => this.carriedOff(),
    });
    this.group.add(this.ambulance.group, this.graves.group, this.snow.group, this.dating.group, this.beer.group, this.shopping.group, this.bars.group, this.pub.group, this.home.group, this.market.group, this.fields.group, this.range.group, ...this.races.map((r) => r.group), this.gossips.group, this.rides.group, this.feasts.group, this.daily.group, this.winter.group, this.klakanica.group);
    this.vehicles = vehicles;
  }

  private readonly vehicles: VehicleSystem;

  /** A minigame is running. */
  /** Seconds for which a band or the DJ still counts as playing near by. */
  private heard = 0;
  public get musical(): boolean {
    return this.heard > 0;
  }

  public get busy(): boolean {
    return this.race.running || this.beer.contest !== null || this.rides.on !== null || this.feasts.busy || this.daily.busy || this.home.busy || this.range.on || this.winter.game !== null || this.sports.running;
  }

  private bar(x: number, z: number): boolean {
    const { pub } = this.world;
    return (pub !== null && Math.hypot(pub.bar.x - x, pub.bar.z - z) < 2.1) || DOORS.some((d) => Math.hypot(d.x - x, d.z - z) < 4.5);
  }

  /** F on foot. True if there was something to do here. */
  public use(x: number, z: number, yaw: number, vehicleNear: boolean): boolean {
    if (this.beer.contest) return true;
    if (this.home.busy) return this.home.use(x, z);
    if (this.rides.on) return this.getOff();
    if (this.range.use(x, z)) return true;
    if (this.daily.busy) return this.daily.use(x, z);
    if (this.feasts.use(x, z) || this.daily.use(x, z) || this.winter.use(x, z)) return true;
    if (this.graves.use(x, z)) return true;
    if (this.sports.use(x, z) || this.dating.use(x, z) || this.election.use(x, z)) return true;
    const ride = this.rides.near(x, z);
    if (ride) return this.getOn(ride);
    const race = this.races.find((r) => r.near(x, z));
    if (race) return this.startRace(race);
    if (this.gossips.use(x, z)) return true;
    if (this.beer.near(x, z)) return this.startContest();
    if (this.bar(x, z)) return this.buy('beer');
    const dish = this.bars.at(x, z);
    if (dish) return this.buy(dish);
    if (this.pub.use(x, z) || this.market.use(x, z) || this.shopping.use(x, z) || this.home.use(x, z) || this.pass(x, z)) return true;
    const gate = this.world.gates.near(x, z, yaw);
    if (gate) {
      if (this.world.gates.toggle(gate, x, z)) this.sound.playGate(gate.wanted === 1);
      return true;
    }
    return !vehicleNear && this.ring(x, z);
  }

  /** The door of a public building the player stands at, and the side it leads to. */
  private doorAt(x: number, z: number): { to: { x: number; z: number }; yaw: number; room: Room | null } | null {
    let best = 1.5, found: ReturnType<Activities['doorAt']> = null;
    for (const d of this.world.doors) for (const [from, to, turn] of [[d.out, d.inn, 0], [d.inn, d.out, Math.PI]] as const) {
      const away = Math.hypot(from.x - x, from.z - z);
      if (away >= best || this.world.resolveCircleCollision(to.x, to.z, 0.38).hit) continue;
      best = away;
      found = { to, yaw: d.yaw + turn, room: this.world.roomAt(to.x, to.z) };
    }
    return found;
  }

  /** Through a door, for whoever does not want to aim at it. */
  private pass(x: number, z: number): boolean {
    const door = this.doorAt(x, z);
    if (!door) return false;
    this.host.place(door.to.x, door.to.z, door.yaw);
    this.sound.playGate(true);
    return true;
  }

  /** U, or F at a front door. */
  public ring(x: number, z: number): boolean {
    const bell = this.bells.near(x, z);
    if (!bell) return false;
    this.bells.ring(bell, this.host.hour);
    this.sound.playDoorbell();
    return true;
  }

  public bellAt(x: number, z: number): boolean {
    return !this.busy && this.bells.near(x, z) !== null;
  }

  private getOn(ride: NonNullable<ReturnType<Rides['near']>>): boolean {
    const { host } = this;
    if (!fairOpen(host.hour)) host.banner(tr('ZATVORENÉ', 'CLOSED'), tr('Kolotoče sa točia od 10:00 do 22:00', 'The rides turn from 10:00 to 22:00'), 2200);
    else if (host.cash < TICKET) host.banner(tr('LÍSTOK €2', 'A TICKET IS €2'), tr('Bez lístka sa nevozí', 'No ticket, no ride'), 1800);
    else {
      host.cash -= TICKET;
      this.rides.board(ride);
      this.peds.perch = this.rides.mount;
      this.sound.playChime();
      host.track('ride', { ride: ride.plan.id });
      host.banner(tr(ride.plan.sk, ride.plan.en).toUpperCase(), `- €${TICKET} • ${tr('Drž sa, ideme!', 'Hold on, here we go!')}`, 1800);
    }
    return true;
  }

  private getOff(): boolean {
    this.peds.perch = null;
    const to = this.rides.leave();
    this.host.place(to.x, to.z, to.yaw);
    return true;
  }

  /** What the counter here sells: a beer at the counters without a landlord of their own. */
  private buy(dish: Dish): boolean {
    const { host, drinking } = this, { sk, en, strong, hp } = MENU[dish], tab = host.cash < priced(MENU[dish].price) && rank(settings.respect) === 'pride', price = tab ? 0 : priced(MENU[dish].price);
    if (tab) host.banner(tr('NA ÚČET PODNIKU', 'ON THE HOUSE'), tr('Tebe? Vždy.', 'For you? Always.'), 1800);
    else if (host.cash < price) {
      host.banner(tr('NA SEKERU NEDÁVAME', 'NO CREDIT HERE'), tr('Najprv si niečo zarob', 'Earn something first'), 1800);
      return true;
    }
    host.cash -= price;
    this.sound.playDrink();
    host.track(dish);
    this.peds.state.hp = Math.min(100, this.peds.state.hp + hp);
    const over = drinking.drink(strong);
    this.bars.served(dish, drinking.level);
    if (over) this.tooMuch();
    else if (strong > 0 && drinking.level > WARNING) host.banner(tr('UŽ TOHO MÁŠ DOSŤ', 'YOU HAVE HAD ENOUGH'), tr('Ešte trochu a už nebudeš človek…', 'A little more and you will not be human any more…'), 2200);
    else if (strong > 0 && drinking.blur(true) > 0) host.banner(`${tr('NA ZDRAVIE!', 'CHEERS!')}`, tr('Nejako sa to všetko hýbe…', 'Somehow everything is moving…'), 1700);
    else host.banner(strong > 0 ? `${tr('NA ZDRAVIE!', 'CHEERS!')}` : `${tr(sk, en).toUpperCase()}`, `- €${price}${hp ? ` • {heart} + ${hp}` : ''}`, 1200);
    return true;
  }

  /** Everybody the player could pick a fight with who belongs to a feast or to daily life. */
  private *guests(): Iterable<Guest> {
    yield* this.feasts.now?.guests() ?? [];
    yield* this.daily.guests();
  }

  /** The kľakanica has caught the player: at dawn they wake up, and the pocket is lighter. */
  private carriedOff(): void {
    const { host } = this;
    this.sound.playScream();
    this.home.blackout(() => {
      const lost = Math.min(host.cash, 30);
      host.cash -= lost;
      host.setHour(5.6);
      host.banner(tr('KĽAKANICA ŤA MALA', 'THE KĽAKANICA HAD YOU'), tr(`Je ráno a ty nevieš, kde si ${gendered('bol', 'bola')} • -€${lost}`, `It is morning and you do not know where you have been • -€${lost}`), 4800);
    });
  }

  /** Seconds left as a chimpanzee, `null` for a human being. */
  public ape: number | null = null;

  /** One too many. In Slovak whoever is drunk "has an ape": here they become one, for an hour of the game, and then the lights go out. */
  private tooMuch(): void {
    if (this.ape !== null) return this.sleepItOff();
    this.ape = APE_TIME;
    this.drinking.level = 1.3;
    this.peds.guise = APE;
    this.peds.changePlayer();
    this.sound.playScream();
    this.host.track('ape');
    this.host.banner(tr('MÁŠ OPICU!', 'YOU ARE AN APE!'), tr('A poriadnu. O hodinu odpadneš…', 'One glass too many. In an hour you will pass out…'), 4200);
  }

  /** Back to human while it is dark. */
  private sleepItOff(): void {
    this.ape = null;
    this.passOut();
  }

  /** One too many: hours later at home, or on a bench in front of the church. */
  private passOut(): void {
    const { host } = this;
    deed('drunk');
    this.home.blackout(() => {
      const lost = Math.min(host.cash, 20);
      host.cash -= lost;
      this.drinking.level = 1;
      this.peds.guise = null;
      this.peds.changePlayer();
      host.setHour(host.hour + 7);
      host.track('blackout');
      host.banner(tr('OKNO', 'BLACKOUT'), this.world.town.home && (settings.house || settings.flat)
        ? tr(`${gendered('Zobudil', 'Zobudila')} si sa doma v posteli. Kto ťa priniesol? • -€${lost}`, `You woke up in your own bed. Who carried you here? • -€${lost}`)
        : !this.world.town.home ? tr(`${gendered('Zobudil', 'Zobudila')} si sa na lavičke pod holým nebom • -€${lost}`, `You woke up on a bench under the open sky • -€${lost}`)
        : tr(`${gendered('Zobudil', 'Zobudila')} si sa na lavičke pred kostolom • -€${lost}`, `You woke up on a bench in front of the church • -€${lost}`), 4600);
    });
  }

  private startContest(): boolean {
    if (this.host.cash < ENTRY) {
      this.host.banner(tr('VKLAD €10', 'THE STAKE IS €10'), tr('Bez peňazí si neprisadneš', 'No money, no seat'), 1800);
      return true;
    }
    this.host.cash -= ENTRY;
    this.beer.start();
    this.host.track('beer_contest_start');
    this.host.banner(tr('POSLEDNÝ PRI PIVE', 'LAST BEER STANDING'), touchOn() ? tr('Skok = dúšok, keď je ručička v zelenom', 'Jump = gulp while the marker is in the green') : tr('[Space] = dúšok, keď je ručička v zelenom. [X] vzdať.', '[Space] = gulp while the marker is in the green. [X] give up.'), 4200);
    return true;
  }

  /** Where to go next, for the radar: along the course, or to the bench that has not heard the news yet. */
  public get goal(): { x: number; z: number } | null {
    return this.race.next ?? this.feasts.now?.goal ?? this.daily.goal ?? this.gossips.goal ?? this.dating.goal;
  }

  /** The race that is on, or else the one through the streets. */
  public get race(): Race {
    return this.races.find((r) => r.running) ?? this.races[0];
  }

  private startRace(race: Race): boolean {
    if (this.feasts.driving && race.setup.streets) {
      this.host.banner('NEED FOR TRACTOR', tr('Cez obec práve ide spanilá jazda, počkaj chvíľu', 'The parade is on its way through the village, wait a moment'), 2400);
      return true;
    }
    this.host.track('race_start');
    this.host.board(race.start(heroName()));
    if (!race.setup.streets) this.host.banner('AUTOKROS GAJARY', touchOn() ? tr('Tri kolá po hline.', 'Three laps on clay.') : tr('Tri kolá po hline. [Space] ručná brzda, [X] vzdať.', 'Three laps on clay. [Space] handbrake, [X] give up.'), 3000);
    else this.host.banner('NEED FOR TRACTOR', touchOn() ? tr('Jedno kolo po Gajaroch. = turbo.', 'One lap through Gajary. = turbo.') : tr('Jedno kolo po Gajaroch. [Shift] turbo, [X] vzdať.', 'One lap through Gajary. [Shift] turbo, [X] give up.'), 3200);
    return true;
  }

  /** Space or the jump button in the pub contest. */
  public gulp(): void {
    this.settle(this.beer.gulp());
  }

  private settle(e: ReturnType<Beer['gulp']>): void {
    const c = this.beer.contest;
    if (!e || !c) return;
    if (e === 'spill') this.sound.playSplash(0.4);
    else this.sound.playDrink();
    if (e !== 'glass' && e !== 'dropout' && e !== 'won' && e !== 'lost') return;
    const { emptied, prize, place } = c;
    // What was in the glass that has just been emptied. Held back a little, or nobody could aim any more
    if (e !== 'lost') this.drinking.level = Math.min(2.4, this.drinking.level + (emptied % 3 === 0 ? WINE : BEER) * 0.55);
    if (e === 'dropout') this.sound.playThud();
    if (!c.over) return;
    if (emptied > settings.bestBeer) setSettings({ bestBeer: emptied });
    this.host.cash += prize;
    this.leaveTable();
    this.host.track('beer_contest_end', { place, glasses: emptied });
    if (e === 'won') {
      this.sound.playMissionComplete();
      this.host.banner(tr(gendered('POSLEDNÝ PRI PIVE!', 'POSLEDNÁ PRI PIVE!'), 'LAST BEER STANDING!'), tr(`${emptied} pohárov • + €${prize} • domov radšej pešo`, `${emptied} glasses • + €${prize} • better walk home`), 4500);
    } else this.host.banner(tr('POD STOLOM', 'UNDER THE TABLE'), `${place}. ${tr('miesto', 'place')}${prize ? ` • + €${prize}` : ''}`, 3600);
  }

  private leaveTable(): void {
    const at = this.beer.stop(), free = this.world.resolveCircleCollision(at.x, at.z, 0.4);
    this.host.place(free.x, free.z);
  }

  /** X with nothing else going on: the player no longer feels like spreading rumours. */
  public forget(): boolean {
    return this.snow.drop() || this.gossips.forget();
  }

  /** X, or something else has carried the player away. */
  public giveUp(quiet = false): void {
    if (this.race.running) this.race.stop();
    else if (this.beer.contest) this.leaveTable();
    else if (this.rides.on) return void this.getOff();
    else if (this.home.busy) return void this.home.use(0, 0);
    else if (this.range.on) return this.range.leave();
    else if (this.feasts.busy) return this.feasts.leave();
    else if (this.daily.busy) return this.daily.leave();
    else if (this.winter.game) this.winter.leave();
    else if (this.sports.running) this.sports.stop();
    else return;
    if (!quiet) this.host.banner(tr('HRA UKONČENÁ', 'GAME ABANDONED'), tr('Skúsiť to môžeš kedykoľvek znova', 'You can try again any time'), 2000);
  }

  public update(dt: number, me: { x: number; z: number }, vehicle: Vehicle | null, boost: boolean, steering: Steering, evening: number): void {
    this.heard -= dt;
    this.elapsed += dt;
    Object.assign(this.keys, steering);
    this.drinking.update(dt);
    if (this.ape !== null) {
      this.ape = Math.max(0, this.ape - dt);
      if (this.ape === 0 && !this.busy && this.host.alight()) this.sleepItOff();
    }
    this.peds.drunk = this.drinking.wobble;
    const { host } = this;
    this.world.gates.update(dt, me.x, me.z);
    this.bells.update(dt, (what, bell) => {
      if (what === 'dog') this.sound.playAnimal('bark', 4);
      if (what !== 'police') return;
      host.addWanted(1);
      void bell;
      host.banner(tr('NIEKTO VOLÁ POLÍCIU!', 'SOMEBODY IS CALLING THE POLICE!'), tr('Toľko sa nezvoní', 'One does not ring that often'), 2200);
    });
    this.gossips.update(dt, me, { stars: host.wantedLevel, drunk: this.drinking.level, vehicle: vehicle?.spec.kind ?? null, speed: vehicle?.speed ?? 0, hour: host.hour, wet: host.wet, sky: host.sky, feast: this.feasts.now?.feast.id ?? null, cash: host.cash });

    // Police nearby notice who drives in curves
    this.lenient = Math.max(0, this.lenient - dt);
    if (vehicle && !this.busy && this.lenient <= 0 && this.drinking.level > LIMIT && Math.abs(vehicle.speed) > 3 && this.vehicles.vehicles.some((v) => v.isPolice && !v.isPlayer && Math.hypot(v.x - me.x, v.z - me.z) < 38)) {
      this.lenient = 45;
      host.addWanted(1);
      host.banner(tr('FÚKAŤ!', 'BREATHALYSER!'), tr('Hliadka si všimla, že jazdíš pod vplyvom', 'The patrol noticed that you are driving drunk'), 2600);
    }

    this.dating.update(dt, me);
    this.election.update(dt, this.elapsed > 6 && !this.busy && !host.occupied);
    if (host.free && !this.busy && !host.wantedLevel) this.greetings.update(dt, me, host.hour, mayorOn(host.day));

    // Not over the welcome at the start of the game
    this.news = this.feasts.update(dt, host.day, host.hour, me) ?? this.news;
    if (!this.feasts.now) this.news = null;
    this.daily.update(dt, host.hour, me, this.feasts.now?.feast ?? null);
    this.winter.update(dt, { ...me, yaw: this.peds.state.yaw }, host.hour, host.free);
    this.graves.update(dt, me);
    this.ambulance.update(dt, me);
    this.snow.update(dt, host.free && !this.busy);
    this.klakanica.update(dt, host.day, host.hour, { ...me, yaw: this.peds.state.yaw, outside: host.free && !this.world.roomAt(me.x, me.z), busy: this.busy || host.occupied || this.feasts.now !== null });
    this.sports.update(dt, me, this.peds.state.y - this.world.floorHeight(me.x, me.z, this.peds.state.y), host.free);
    this.shopping.update(dt, me);
    this.bars.update(dt, me);
    this.pub.update(dt, me);
    if (this.range.on && (vehicle || (!this.range.aiming && Math.hypot(steering.x, steering.z) > 0.3))) this.range.leave();
    this.range.update(dt, me, boost);
    this.fields.update(host.day * 24 + host.hour, me, vehicle);
    if (this.market.update(dt, host.day, host.hour, me) && this.world.town.home && this.elapsed > 4.5) host.banner(`${tr('TRH PRI SPOLOČENSKOM DOME', 'MARKET BY THE COMMUNITY HALL')}`, `${tr('Ovocie, zelenina, med', 'Fruit, vegetables, honey')} • ${MARKET.from}:00 – ${MARKET.to}:00`, 4200);
    this.home.update(dt, me, vehicle !== null || Math.hypot(steering.x, steering.z) > 0.3);
    const begun = this.elapsed > 4.5 ? this.news : null;
    if (begun) {
      this.news = null;
      this.sound.playChime();
      host.banner(`${tr(begun.sk, begun.en).toUpperCase()}`, `${tr(begun.placeSk, begun.placeEn)} • ${hours(begun)}`, 5000);
    }
    if (this.rides.on && vehicle) this.getOff();
    if (this.rides.update(dt, me, host.hour, evening, steering)) {
      this.getOff();
      this.sound.playChime();
      host.banner(tr('KONIEC JAZDY', 'END OF THE RIDE'), tr('Ešte raz? Lístok stojí €2', 'Once more? A ticket is €2'), 2200);
    }

    if (this.beer.contest) {
      // Carried off, for instance by fast travel
      if (!this.peds.chair || vehicle || Math.hypot(this.peds.chair.x - me.x, this.peds.chair.z - me.z) > 3) this.giveUp(true);
      else this.settle(this.beer.update(dt));
    }
    if (this.race.running && !vehicle) return this.giveUp();
    const { race } = this, { setup } = race;
    for (const r of this.races) if (r !== race) r.update(dt, this.elapsed, false);
    const e = race.update(dt, this.elapsed, boost);
    if (!e) return;
    if (e.kind === 'beep' || e.kind === 'go') this.sound.playBeep(e.kind === 'go');
    else if (e.kind === 'turbo') this.sound.playHorn();
    else if (e.kind === 'end') {
      host.cash += e.prize;
      if (e.record) setSettings({ [setup.best]: Math.round(e.time * 10) / 10 });
      host.track('race_end', { place: e.place, seconds: Math.round(e.time) });
      if (e.place <= 3) this.sound.playMissionComplete();
      host.banner(e.place === 1 ? (setup.streets ? tr('KRÁĽ TRAKTOROV!', 'KING OF TRACTORS!') : tr('KRÁĽ HLINY!', 'KING OF CLAY!')) : `${e.place}. ${tr('MIESTO', 'PLACE')}`, `${clock(e.time)}${e.record ? ` • ${tr('REKORD!', 'YOUR BEST!')}` : ` • ${tr('rekord', 'best')} ${clock(settings[setup.best])}`}${e.prize ? ` • + €${e.prize}` : ''}`, 4800);
    }
  }

  /** What F or the button does for whoever stands here on foot, most important first. `last`: things that only count when nothing else is at hand. */
  public prompt(x: number, z: number, yaw: number, last: boolean): Hint | null {
    if (this.busy) return null;
    const ring = this.bells.near(x, z);
    if (last) {
      const house = ring && this.world.addresses.near(ring.x, ring.z, undefined, 16);
      return ring ? { use: 'bell', text: `${tr('Zazvoniť', 'Ring the bell')}${house ? ` — ${house.street} ${house.num}` : ''}` } : null;
    }
    const feast = this.feasts.prompt(x, z) ?? this.range.prompt(x, z) ?? this.daily.prompt(x, z) ?? this.winter.prompt(x, z) ?? this.graves.prompt(x, z) ?? this.sports.prompt(x, z) ?? this.dating.prompt(x, z) ?? this.election.prompt(x, z);
    if (feast) return feast;
    const ride = this.rides.near(x, z);
    if (ride) return { use: ride.plan.id === 'coaster' ? 'coaster' : 'ride', text: `${tr(ride.plan.sk, ride.plan.en)} — ${fairOpen(this.host.hour) ? tr('odviezť sa (€2)', 'have a ride (€2)') : tr('otvorené 10:00 – 22:00', 'open 10:00 – 22:00')}` };
    const race = this.races.find((r) => r.near(x, z));
    if (race && !race.setup.streets) return { use: 'flag', text: `${tr('Autokros — preteky na 3 kolá', 'Autocross — race over 3 laps')}${settings.bestAutocross ? ` (${tr('rekord', 'best')} ${clock(settings.bestAutocross)})` : ''}` };
    if (race) return { use: 'tractor', text: `${tr('Need for Tractor — preteky traktorov', 'Need for Tractor — tractor race')}${settings.bestRace ? ` (${tr('rekord', 'best')} ${clock(settings.bestRace)})` : ''}` };
    const chat = this.gossips.prompt(x, z);
    if (chat) return chat;
    if (this.beer.near(x, z)) return { use: 'beer', text: tr('Posledný pri pive — pivný súboj (€10)', 'Last beer standing — drinking contest (€10)') };
    if (this.bar(x, z)) return { use: 'beer', text: `${tr('Objednať pivo', 'Order a beer')} (€${priced(MENU.beer.price)})` };
    const buy = this.market.prompt(x, z) ?? this.bars.prompt(x, z) ?? this.pub.prompt(x, z) ?? this.shopping.prompt(x, z) ?? this.home.prompt(x, z);
    if (buy) return buy;
    const door = this.doorAt(x, z);
    if (door) return { use: door.room ? 'enter' : 'exit', text: door.room ? `${tr('Vojsť dnu', 'Go inside')} — ${tr(door.room.sk, door.room.en)}` : tr('Von dverami', 'Out through the door') };
    const gate = this.world.gates.near(x, z, yaw);
    if (!gate) return null;
    const bell = ring ? ` · ${touchOn() ? '{bell}' : '[U]'} ${tr('Zazvoniť', 'Ring the bell')}` : '';
    return { use: 'gate', text: `${gate.wanted ? tr('Zavrieť bránu', 'Close the gate') : gate.leaves === 1 ? tr('Otvoriť bránku', 'Open the garden gate') : tr('Otvoriť bránu', 'Open the gate')}${bell}` };
  }

  /** What the button does in the middle of an activity: out of the ride, off the car of the parade. */
  public get leaving(): Hint | null {
    return this.home.busy ? this.home.leaving : this.range.on ? this.range.leaving : this.rides.on || this.feasts.busy ? { use: 'exit', text: this.rides.on ? tr('Vystúpiť', 'Get off') : tr('Stačilo', 'Enough') } : this.daily.busy ? { use: 'exit', text: tr('Stačilo', 'Enough') } : null;
  }

  /** Q, the left mouse button or the fist on the gamepad where it is no blow: the whip at Easter. */
  public swinging(x: number, z: number, yaw: number): Hint | null {
    return this.busy ? null : this.feasts.now?.swinging(x, z, yaw) ?? this.snow.swinging;
  }

  public swing(x: number, z: number, yaw: number): boolean {
    return !this.busy && ((this.feasts.now?.swing(x, z, yaw) ?? false) || this.snow.swing(yaw));
  }

  /** The player's fists were out here. */
  public blowAt(x: number, z: number): void {
    this.gossips.scold(x, z);
  }

  public speeches(me: { x: number; z: number }): Speech[] {
    return [...this.ambulance.speeches(), ...this.snow.speeches(), ...this.bells.speeches().filter((s) => Math.hypot(s.x - me.x, s.z - me.z) < 30), ...this.gossips.speeches(me), ...this.dating.speeches(me), ...this.feasts.speeches(me), ...this.daily.speeches(me), ...this.beer.speeches(), ...this.shopping.speeches(), ...this.range.speeches(), ...this.market.speeches(), ...this.bars.speeches()];
  }

  private apePanel(): PanelState | null {
    if (this.ape === null) return null;
    const left = Math.ceil(this.ape);
    return { title: `${tr('Šimpanz', 'Chimpanzee')}`, line: tr(`Odpadneš o ${left} min`, `You pass out in ${left} min`), note: tr('Ujo, ujo! Banány majú v Jednote.', 'Ook, ook! They have bananas at the Jednota.') };
  }

  public panel(): PanelState | null {
    return this.home.panel() ?? this.winter.panel() ?? this.sports.panel() ?? this.range.panel() ?? this.beer.panel(touchOn()) ?? this.race.panel(touchOn()) ?? this.fields.panel() ?? this.daily.panel() ?? this.gossips.panel() ?? this.rides.panel() ?? this.feasts.panel() ?? this.election.panel() ?? this.apePanel();
  }

  /** Tables, benches and tractors in the list of places to travel to. */
  public get places(): { race: { x: number; z: number }; beer: { x: number; z: number } | null } {
    return { race: this.race.signUp, beer: this.beer.place };
  }
}
