import * as THREE from 'three';
import { climate } from './entities/Climate';
import { spent } from './entities/Helicopter';
import { Torch } from './entities/Torch';
import { buildPeople, villagerLook } from './entities/Humanoid';
import { SatelliteGround } from './world/SatelliteGround';
import './fonts/fonts.css';
import './style.css';
import type { GajaryMapData } from './types';
import { createTextureBundle } from './textures';
import { GajaryWorld } from './world/GajaryWorld';
import { PADDOCK } from './world/Autocross';
import { DayNight } from './world/DayNight';
import { isVehicleKind, manned, VehicleSystem, vehicleName, type Vehicle } from './entities/VehicleSystem';
import { DANCES } from './entities/Dances';
import { StreetTune } from './gameplay/StreetTune';
import { AvatarEditor } from './ui/AvatarEditor';
import { drawPortraits, gendered, hero, heroName, renewPortrait } from './entities/Characters';
import { ARREST, PlayerAndPeds, type Blow, type Pedestrian } from './entities/PlayerAndPeds';
import { Impacts } from './entities/Impact';
import { Carjack } from './gameplay/Carjack';
import { Cannon, SHELL, aim } from './gameplay/Cannon';
import { Animals } from './entities/Animals';
import { Wildlife } from './entities/Wildlife';
import { Cockpit } from './entities/Cockpit';
import { Riders } from './entities/Riders';
import { Drivers, seatOf, takeSeat } from './entities/Drivers';
import { TICKET, Trains } from './entities/Trains';
import { FARE, Trams } from './entities/Trams';
import { Raft, RAFT_FEE } from './gameplay/outdoors/Raft';
import { Runners } from './entities/Runners';
import { WaterLife } from './entities/WaterLife';
import { Buses, type LineStop } from './entities/BusLine';
import { Football, WINDUP, fromPitch, shotAfter } from './gameplay/Football';
import { turnTo } from './gameplay/Fight';
import { highBall } from './gameplay/MatchRules';
import { PARTY } from './entities/Stunts';
import { Jobs } from './gameplay/jobs/Jobs';
import type { JobHost } from './gameplay/jobs/Job';
import { Season, type SeasonHost } from './gameplay/league/Season';
import { floods, glows } from './world/Floodlights';
import { FootballMatch, GUEST_KIT, HOME_KIT } from './gameplay/FootballMatch';
import { SMALL_PITCH } from './world/SchoolGrounds';
import { PITCH, onGround } from './world/Stadium';
import { Fishing, LIMIT } from './gameplay/Fishing';
import { MissionSystem } from './gameplay/MissionSystem';
import { deed, newDay } from './gameplay/Standing';
import { mayorOn } from './gameplay/election/ElectionRules';
import { LifeTable } from './ui/LifeTable';
import type { Look } from './entities/Humanoid';
import { DuelScene, findArena, type Foe } from './gameplay/duel/DuelScene';
import { DuelTable } from './gameplay/duel/DuelTable';
import { LADDER } from './gameplay/duel/Fighters';
import { FootballFriends, type PitchHost } from './gameplay/FootballFriends';
import { Friends, invitation, TITLES } from './friends/Friends';
import { Invitation } from './friends/Invitation';
import { Playlist } from './ui/Playlist';
import { TableWindow } from './ui/TableWindow';
import { Ears, motorOf } from './audio/Ears';
import { SoundEngine } from './audio/SoundEngine';
import { HudAndStreetView } from './ui/HudAndStreetView';
import { RealityCheckOverlay, type CameraSnapTarget } from './ui/RealityCheckOverlay';
import { heroPicker } from './ui/HeroPicker';
import { SettingsPanel } from './ui/SettingsPanel';
import { TouchControls } from './ui/TouchControls';
import { SpeechBubbles } from './ui/Speech';
import { GamePanel, type PanelState } from './ui/GamePanel';
import { type Hint, type Icon } from './ui/Icons';
import { CalendarPanel } from './ui/CalendarPanel';
import { daysUntil, feastNow, feastOn, type Feast } from './gameplay/Calendar';
import { Cities } from './ui/Cities';
import { News } from './ui/News';
import { Tags } from './gameplay/outdoors/Tags';
import { Backpack } from './gameplay/Backpack';
import { Activities } from './gameplay/Activities';
import { MOVES, type Move } from './gameplay/Fight';
import { Police } from './gameplay/Police';
import { OnlinePlay } from './online/OnlinePlay';
import { ONLINE } from './online/offered';
import { Mode, type Place } from './online/protocol';
import { bindAnalytics, track } from './analytics';
import { drawIcons } from './ui/Rich';
import { bindReports, type FindingPlace } from './ui/Report';
import { Survey } from './ui/Survey';
import { lookFrom } from './ui/StreetView';
import { Navigator, type Goal } from './gameplay/Navigator';
import { tr, translatePage, type Lang } from './i18n';
import { TOWNS, into, isTown, type Town, type TownId } from './towns';
import { beyond, distance, hoursOnRoad, pack, townAt, unpack, type Trip, type Way } from './gameplay/Travel';
import { MARKET } from './gameplay/MarketRules';
import { app, install, later, onApp, restart, startOffline } from './offline';
import { UpdateWindow } from './ui/UpdateWindow';
import { fareFor, hoursFor } from './gameplay/Taxi';
import { CHOICES, SIGN } from './gameplay/WeatherRules';
import { joinMorava, type MoravaData } from './world/Morava';
import { joinRange, type RangeData } from './world/ShootingRange';
import { thriftyLights } from './world/LightShader';
import { Weather, letItSnow } from './world/Weather';
import { lower, Pace, pixelRatio, tierOf } from './Pace';
import { autoPreset, isTouchDevice, onSettings, setSettings, settings, softwareDrawing, touchOn, VIEWS, type Settings } from './settings';

/** Sign of a vehicle on the button that takes it. */
const vehicleIcon = (v: Vehicle): Icon => (v.spec.boat ? 'boat' : v.spec.kind === 'buggy' || v.spec.kind === 'autocross' ? 'flag' : v.spec.bike === 'bicycle' || v.spec.bike === 'scooter' ? v.spec.bike : v.spec.bike ? 'motorbike' : v.spec.kind === 'bus' || v.spec.kind === 'tractor' || v.spec.kind === 'tank' || v.spec.kind === 'helicopter' ? v.spec.kind : 'car');

// Before the first material is compiled
letItSnow();
thriftyLights();

/** A fill-up at a petrol station also mends what is broken; a wash takes the dents out. */
const FUEL = 20, WASH = 8;

class GtaGajaryGame {
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private ambientLight!: THREE.AmbientLight;

  private world!: GajaryWorld;
  private vehicleSystem!: VehicleSystem;
  private playerPeds!: PlayerAndPeds;
  private bus!: Buses;
  private riders!: Riders;
  private drivers!: Drivers;
  private runners!: Runners;
  private carjack!: Carjack;
  private police!: Police;
  private impacts = new Impacts();
  private cannon!: Cannon;
  /** Seconds the world holds its breath after a hit, and how much the camera still shakes. */
  private hitStop = 0;
  private jolt = 0;
  /** Seconds until a car can hurt again. */
  private bumped = 0;
  /** The balls of ŠK Gajary and of the small pitch at the school. */
  private balls: Football[] = [];
  private get football(): Football {
    return this.balls[Math.hypot(this.lastFoot.x - SMALL_PITCH.x, this.lastFoot.z - SMALL_PITCH.z) < 70 && !this.match.running ? 1 : 0];
  }
  private match!: FootballMatch;
  private animals!: Animals;
  private wildlife!: Wildlife;
  private waterLife!: WaterLife;
  private fishing = new Fishing(Math.random, (x, z) => this.world.lakes.under(x, z) !== null);
  /** Seconds until the reel clicks again. */
  private click = 0;
  /** What F or the button does right now. */
  private action: Hint | null = null;
  private bubbles = new SpeechBubbles();
  private gamePanel = new GamePanel();
  private activities!: Activities;
  /** Skateboard, roller skates and drone. */
  private bag!: Backpack;
  private tags!: Tags;
  private online = new OnlinePlay();
  /** Cards, chess and invitations; and the friends who play along. */
  private tables!: TableWindow;
  private readonly friends = new Friends();
  private playlist!: Playlist;
  /** One against one, seen from the side. */
  private duel!: DuelScene;
  private duelTable!: DuelTable;
  /** The player and the village: reputation and everything that is kept. */
  private life!: LifeTable;
  private friendsMatch!: FootballFriends;
  private jobs!: Jobs;
  /** Contract, league and trainings of the professional. */
  private season!: Season;
  /** How far the floodlights have warmed up, 0 … 1. */
  private lit = 0;
  private invited!: Invitation;
  private news!: News;
  private cities!: Cities;
  private updates!: UpdateWindow;
  private calendar!: CalendarPanel;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');
  /** Seconds since the player was last hit; wounds close slowly after a while. */
  private sinceHurt = 99;
  /** Seconds since the player was in the water. */
  private sinceSwim = 99;
  /** Seconds left on the ground after a lost fight. */
  private knockedOut = 0;
  private touch!: TouchControls;
  private panel!: SettingsPanel;
  private trains!: Trains;
  private trams!: Trams;
  private raft!: Raft;
  /** Bus the player rides as a passenger. */
  private riding: Vehicle | null = null;
  private wantsOff = false;
  private lastFoot = { x: 0, z: 0 };
  private jumpHeld = false;
  /** Share of the configured resolution that this machine can keep up with. */
  private readonly pace = new Pace();
  private readonly frames = { time: 0, count: 0 };
  /** The game itself is changing the quality, not the player. */
  private adjusting = false;
  private frame = 0;
  private ready = false;
  private missions!: MissionSystem;
  private sound = new SoundEngine();
  private ears!: Ears;
  /** Where U Čermáka is, for the talk one hears through its door. */
  private pub = { x: 0, z: 0 };
  private hud!: HudAndStreetView;
  private navigator!: Navigator;
  private survey!: Survey;
  private realityCheck!: RealityCheckOverlay;
  private cameraSnapTarget: CameraSnapTarget | null = null;

  private activeVehicle: Vehicle | null = null;
  private keys = new Set<string>();
  private cockpit = new Cockpit();
  private eye = new THREE.Vector3();
  /** Heading of the vehicle in the last picture; in the first-person view the head turns with it. */
  private carYaw: number | null = null;
  private cameraYaw = 0.4;
  private cameraPitch = 0.28;
  private cameraZoom = 1;
  private zoomTimer = 0;
  /** Seconds since the mouse last turned the camera; the chase view takes over again after a pause. */
  private sinceLook = 99;
  private camDist = 6;

  /** Kept with the settings, so that nobody begins from nothing every time. */
  private get cash(): number {
    return settings.cash;
  }

  private set cash(euros: number) {
    setSettings({ cash: Math.max(0, Math.round(euros)) });
  }

  private wantedLevel = 0;
  private wantedDecayTimer = 0;
  /** Stars the running mission gave at its start; 0 once the player has added to them. */
  private missionStars = 0;
  private get packagesFound(): number {
    return this.world.collectibles.filter((c) => c.collected).length;
  }
  private dayNight!: DayNight;
  private readonly weather = new Weather();
  private started = false;
  private clock = new THREE.Clock();
  private serviceCooldown = 0;
  /** Until when the edge of the map is not mentioned again. */
  private edgeSaid = 0;

  constructor() {
    this.setupSplashListeners();
    this.panel = new SettingsPanel(() => this.started && this.captureMouse(), () => this.online.forget(), this.playlist = new Playlist((title, text) => this.hud.showBanner(title, text, 3600)));
    this.news = new News(() => this.started && this.captureMouse());
    this.cities = new Cities({ here: () => this.town, travel: (x, z, label, yaw) => this.fastTravel(x, z, label, yaw), onClose: () => this.started && this.captureMouse() });
    document.getElementById('btn-cities')!.addEventListener('click', () => {
      this.hud.toggleFullMap();
      this.cities.open();
    });
    this.tables = new TableWindow(() => this.started && this.captureMouse());
    this.invited = new Invitation(this.tables, this.friends, (game) => {
      if (game === 'futbal') this.friendsMatch.visit();
      else if (game === 'hasici') this.activities.daily.track.friends.visit();
      else if (game === 'sach') this.activities.pub.chess.visit();
      else this.activities.pub.faraon.visit();
    });
    this.friends.onChange = () => {
      const { trouble, guest } = this.friends;
      if (!trouble || !guest) return this.tables.draw();
      this.friendsMatch.dropped();
      this.invited.show(trouble);
    };
    this.updates = new UpdateWindow(() => this.captureMouse());
    this.calendar = new CalendarPanel(() => ({ day: this.dayNight.day, hour: this.dayNight.hour }), (f) => this.visit(f), () => this.started && this.captureMouse());
    bindAnalytics();
    this.sound.tune(settings.radio);
    this.cameraZoom = settings.zoom;
    this.touch = new TouchControls({
      look: (dx, dy) => this.look(dx * 1.9, dy * 1.7),
      press: (code) => this.started && !this.paused() && this.command(code),
    });
    drawIcons();
    this.translate();
    this.arrangeControls();
    onSettings((changed) => this.applySettings(changed));
    this.followApp();
    bindReports(() => {
      if (!this.started) return null;
      const { x, z } = this.playerPeds.state;
      return { x, z, ...this.world.toLatLon(x, z), street: this.world.getNearestStreet(x, z).street };
    });
    void this.boot().finally(() => startOffline());
  }

  private setupSplashListeners(): void {
    if (!isTown(settings.town)) settings.town = 'gajary';
    // Whoever follows an invitation plays where the pub and the pitch are
    if (invitation(location.search)) settings.town = 'gajary';
    this.trip = unpack(settings.town);
    const pill = (text: string, data: [string, string], click: () => void) => {
      const b = document.createElement('button');
      b.className = 'spawn-pill';
      b.textContent = text;
      b.dataset[data[0]] = data[1];
      b.addEventListener('click', click);
      return b;
    };
    document.getElementById('town-pills')!.replaceChildren(...Object.values(TOWNS).map((t) => pill(t.name, ['town', t.id], () => {
      if (t.id === settings.town) return;
      setSettings({ town: t.id, spawn: t.spawns[0].id });
      window.location.reload();
    })));
    if (!this.town.home) document.getElementById('spawn-pills')!.replaceChildren(...this.town.spawns.map((p) => {
      const b = pill(tr(p.sk, p.en), ['spawn', p.id], () => undefined);
      b.dataset.en = p.en;
      b.textContent = p.sk;
      return b;
    }));
    document.querySelectorAll('[data-spawn]').forEach((pill) => {
      pill.addEventListener('click', () => {
        setSettings({ spawn: (pill as HTMLElement).dataset.spawn! });
      });
    });
    for (const [id, own] of this.town.home ? [['home', settings.house], ['flat', settings.flat]] as const : []) {
      document.querySelector(`[data-spawn="${id}"]`)!.classList.toggle('hidden', !own);
      if (!own && settings.spawn === id) settings.spawn = 'church';
    }
    this.markSpawn();
    document.getElementById('game-quit')!.addEventListener('click', () => this.command('KeyX'));
    document.querySelectorAll<HTMLElement>('[data-lang]').forEach((b) => b.addEventListener('click', () => setSettings({ lang: b.dataset.lang as Lang })));
    document.addEventListener('click', (e) => (e.target as Element).closest?.('.open-avatar') && this.renderer && this.avatar.open());
    document.getElementById('btn-gamepad')!.addEventListener('click', () => setSettings({ touch: touchOn() ? 'off' : 'on' }));
  }

  /** The place this page has loaded. */
  private get town(): Town {
    return TOWNS[settings.town];
  }

  /** What the start screen looks at. */
  private get middle(): { x: number; z: number } {
    return this.town.home ? { x: 0, z: 0 } : this.town.spawns[0];
  }

  /** Set while the player comes from another place: the game then goes on without the start screen. */
  private trip: Trip | null = null;
  /** The page is about to load the next place. */
  private leaving = false;

  /** Show which starting place is chosen: the one of the last visit, until another is picked. */
  private markSpawn(): void {
    const { spawns } = this.town;
    if (!spawns.some((p) => p.id === settings.spawn)) settings.spawn = spawns[0].id;
    document.querySelectorAll<HTMLElement>('[data-town]').forEach((p) => p.classList.toggle('active', p.dataset.town === settings.town));
    document.querySelectorAll<HTMLElement>('[data-spawn]').forEach((p) => p.classList.toggle('active', p.dataset.spawn === settings.spawn));
  }

  /** Offer to install the game, and show that a new version waits. Asking about it in play is up to `updates`; it never starts by itself, because the running mission would be gone. */
  private followApp(): void {
    const button = document.getElementById('btn-install')!;
    button.addEventListener('click', () => void install());
    document.getElementById('btn-update')!.addEventListener('click', () => restart());
    document.getElementById('btn-update-hud')!.addEventListener('click', () => this.panel.open('app'));
    document.querySelectorAll('.for-online').forEach((e) => e.classList.toggle('hidden', !ONLINE));
    onApp(() => {
      button.classList.toggle('hidden', !app.installable);
      for (const id of ['update-note', 'btn-update-hud']) document.getElementById(id)!.classList.toggle('hidden', app.status !== 'update');
    });
  }

  private translate(): void {
    translatePage();
    document.querySelectorAll<HTMLElement>('[data-lang]').forEach((b) => b.classList.toggle('active', b.dataset.lang === settings.lang));
    if (this.ready) document.getElementById('btn-play')!.textContent = tr('Hrať', 'Play');
    const invited = invitation(location.search), note = document.getElementById('invite-note')!;
    note.classList.toggle('hidden', !invited);
    if (invited) note.textContent = `${tr('Kamarát ťa pozýva', 'A friend invites you')}: ${tr(...TITLES[invited.game])}. ${tr('Klikni na Hrať a pripojíš sa.', 'Press Play to join.')}`;
    this.touch.translate();
    this.drawPicker();
    this.hud?.refreshTexts();
  }

  /** Characters on the start screen. */
  private drawPicker(): void {
    const focus = document.activeElement?.id;
    const old = document.querySelector('#hero-picker .hero-row')?.scrollLeft;
    document.getElementById('hero-picker')!.replaceChildren(heroPicker('hero'));
    const row = document.querySelector<HTMLElement>('#hero-picker .hero-row')!;
    // Upright phones show only a few at a time: begin at the chosen one
    const chosen = row.querySelector<HTMLElement>('.on')!;
    row.scrollLeft = old || chosen.offsetLeft - row.offsetLeft - (row.clientWidth - chosen.offsetWidth) / 2;
    if (focus?.startsWith('hero-')) document.getElementById(focus)?.focus();
  }

  /** Gamepad on the screen, or keyboard and mouse. */
  private arrangeControls(): void {
    document.body.classList.toggle('touch-device', touchOn());
    this.touch.show(touchOn() && this.started);
    document.getElementById('btn-gamepad')!.classList.toggle('active', touchOn());
    if (touchOn()) document.exitPointerLock?.();
    this.hud?.refreshTexts();
  }

  private applySettings(changed: (keyof Settings)[]): void {
    if (changed.includes('radio')) this.sound.tune(settings.radio);
    const has = (...k: (keyof Settings)[]) => k.some((x) => changed.includes(x));
    if (has('survey')) document.getElementById('btn-survey')!.classList.toggle('hidden', !settings.survey);
    if (has('lang')) this.translate();
    if (has('touch')) this.arrangeControls();
    if (has('looks', 'cuts')) renewPortrait();
    if (has('hero', 'name', 'looks', 'cuts')) this.drawPicker();
    if (has('spawn')) this.markSpawn();
    document.getElementById('fps')!.classList.toggle('hidden', !settings.fps);
    if (!this.renderer) return;
    if (has('pixels', 'adaptive', 'quality')) {
      if (!this.adjusting) this.pace.begin();
      this.resize();
    }
    if (has('view')) {
      this.camera.far = settings.view + 300;
      this.camera.updateProjectionMatrix();
    }
    if (!this.ready) return;
    // Level gaze through one's own eyes, slightly from above otherwise
    if (has('camera')) this.cameraPitch = settings.camera === 'first' ? 0.06 : 0.28;
    if (has('shadows', 'lights')) this.dayNight.configure();
    if (has('fineGround')) this.world.satellite.reload();
    if (has('hero', 'cuts', 'looks')) this.playerPeds.changePlayer(this.match.running ? this.kit : undefined);
    if (has('people')) this.playerPeds.spawnVillagers();
    if (has('satellite')) this.showSatellite();
  }

  /** Nothing is going on that a question would spoil. */
  private get quiet(): boolean {
    return !this.match.running && !this.season.drilling && !this.jobs.busy && !this.missions.activeMission && !this.wantedLevel && !this.playerPeds.arrested && !this.playerPeds.lying && !this.playerPeds.underAttack && this.knockedOut <= 0
      && !this.fishing.active && !this.activities.busy && this.shot === null && Math.abs(this.activeVehicle?.speed ?? 0) < 2;
  }

  private paused(): boolean {
    return this.updates.isOpen() || this.tables.isOpen() || this.hud.isOverlayOpen() || this.panel.isOpen() || this.news.isOpen() || this.cities.isOpen() || this.calendar.isOpen() || this.online.isOpen() || this.survey.isOpen() || this.avatar.isOpen();
  }

  private showSatellite(): void {
    this.world.satellite.setVisible(settings.satellite);
    this.hud.updateSatButton(settings.satellite);
  }

  private async boot(): Promise<void> {
    const playBtn = document.getElementById('btn-play') as HTMLButtonElement;
    try {
      const baseUrl = import.meta.env.BASE_URL.endsWith('/')
        ? import.meta.env.BASE_URL
        : `${import.meta.env.BASE_URL}/`;
      const load = async (name: string): Promise<unknown> => {
        const url = `${baseUrl === './' ? '/' : baseUrl}data/${name}.json`, resp = await fetch(url);
        if (!resp.ok || !resp.headers.get('content-type')?.includes('json')) throw new Error(`Unexpected response for ${url} (HTTP ${resp.status})`);
        return resp.json();
      };
      // The village, the river west of it, and the shooting range in the east
      const [village, river, range] = await Promise.all([load(this.town.map), ...(this.town.home ? [load('morava'), load('range')] : [])]);
      const mapData = this.town.home ? joinRange(joinMorava(village as GajaryMapData, river as MoravaData), range as RangeData) : village as GajaryMapData;

      this.initThree();
      drawPortraits(this.renderer);
      this.drawPicker();
      const textures = createTextureBundle();
      this.world = new GajaryWorld(mapData, textures);
      this.world.land?.intoShaders(this.scene, () => this.ahead());
      playBtn.removeAttribute('data-en');
      const progress = (share: number) => (playBtn.textContent = `${tr('Načítavam mapu…', 'Loading the map…')} ${Math.round(share * 90)} %`);
      await this.world.build(progress, this.middle);
      this.scene.add(this.world.group);
      // Neither ever moves; what is in them still does
      this.scene.matrixAutoUpdate = this.world.group.matrixAutoUpdate = false;

      this.ears = new Ears(this.sound, this.world);
      this.pub = this.world.bars.find((b) => b.id === 'cermak')?.keeper ?? this.pub;
      this.vehicleSystem = new VehicleSystem(this.world, textures);
      this.scene.add(this.vehicleSystem.group);

      this.bus = new Buses(this.world, this.vehicleSystem);
      this.playerPeds = new PlayerAndPeds(this.world);
      this.playerPeds.onBlow = (b) => this.blow(b);
      this.trains = new Trains(this.world, {
        hit: (from) => {
          this.sound.playCrash(1);
          this.jolt = 1;
          this.hurt(400, from, 'kick');
          this.hud.showBanner(tr('VLAK!', 'TRAIN!'), tr('Na koľajach sa nestojí', 'One does not stand on the tracks'), 2600);
        },
        horn: (away) => this.sound.playHorn(away * 0.35),
        clack: (away) => this.sound.playClack(away),
        chime: () => this.sound.playChime(),
        edge: (to) => {
          this.dayNight.set(this.dayNight.hour + 2);
          this.hud.showBanner(to.toUpperCase(), tr('Rožok, káva z automatu a späť — ubehli 2 hodiny', 'A roll, coffee from the machine and back — 2 hours have passed'), 3800);
        },
        away: (to, km) => this.travel(to, 'train', km),
      });
      this.trams = new Trams(this.world, this.vehicleSystem, {
        hit: (from) => {
          this.sound.playCrash(0.8);
          this.jolt = 1;
          this.hurt(70, from, 'kick');
          this.hud.showBanner(tr('ELEKTRIČKA!', 'TRAM!'), tr('Tá neuhne — a aj tak pôjde načas', 'It will not swerve — and still be on time'), 2600);
        },
        bell: (away) => { if (away < 90) this.sound.playBell(); },
        clack: (away) => this.sound.playClack(away),
        chime: () => this.sound.playChime(),
        stop: (name, board) => this.tramStops(name, board),
        away: (to, line, drives) => this.travel(to, 'tram', 3, { line, drives }),
      });
      this.raft = new Raft(this.world, {
        hour: () => this.dayNight.hour,
        sound: (what) => {
          if (what === 'splash') this.sound.playSplash(0.8);
          else if (what === 'knock') this.sound.playThud();
          else if (what === 'done') this.sound.playMissionComplete();
          else this.sound.playBeep(what === 'gate');
        },
        banner: (title, text, ms) => this.hud.showBanner(title, text, ms),
        ashore: (earned, hurt) => {
          this.leaveTrain(true);
          this.cash += earned;
          if (hurt) this.hurt(hurt, { x: this.playerPeds.state.x + 1, z: this.playerPeds.state.z }, 'kick');
        },
      });
      this.scene.add(this.trains.group, this.trams.group, this.raft.group);
      this.playerPeds.solid = (x, z, r, y) => this.vehicleSystem.keepOff(x, z, r, y);
      this.playerPeds.barred = (x, z, r, y) => ((y ?? 0) < 3 ? this.trains.keepOff(x, z, r) : null) ?? this.trams.keepOff(x, z, r, y);
      this.police = new Police(this.vehicleSystem, this.playerPeds);
      this.vehicleSystem.onSink = (v) => this.capsize(v);
      this.cannon = new Cannon({ solid: (x, y, z, own) => this.stopsShell(x, y, z, own) }, (at, by) => this.explode(at, by));
      this.scene.add(this.impacts.group, this.cannon.group);
      this.playerPeds.addDrunks(this.world.beds);
      this.playerPeds.addOfficers(this.world.roadBlocks.flatMap((b) => b.officers.map((o) => ({ ...o, y: b.y }))));
      this.riders = new Riders(this.world, this.vehicleSystem, (...who) => this.playerPeds.addRider(...who));
      this.carjack = new Carjack({
        world: this.world, peds: this.playerPeds,
        rider: (v) => this.riders.take(v),
        seat: (v) => this.vehicleSystem.riderSeat(v),
        sound: (what, female) => ({ door: () => this.sound.playGate(true), heave: () => this.sound.playHeave(), shout: () => this.sound.playVoice('hurt', female === true), shut: () => this.sound.playThud() })[what](),
        officer: (v, p) => this.police.thrown(v, p),
        done: (v) => this.takeWheel(v, true),
        off: (v, empty) => { if (empty) this.vehicleSystem.park(v); },
      });
      this.playerPeds.onThud = (p) => { if (Math.hypot(p.x - this.playerPeds.state.x, p.z - this.playerPeds.state.z) < 35) this.sound.playThud(); };
      this.vehicleSystem.onLanding = (v) => {
        const away = Math.hypot(v.x - this.playerPeds.state.x, v.z - this.playerPeds.state.z);
        if (away < 90) this.sound.playCrash(0.9 * (1 - away / 100));
        this.jolt = Math.max(this.jolt, 0.5 * Math.max(0, 1 - away / 40));
      };
      this.vehicleSystem.me = this.playerPeds.state;
      this.drivers = new Drivers({
        world: this.world, fleet: this.vehicleSystem, peds: this.playerPeds,
        horn: (away) => this.sound.playHorn(away),
        door: (away) => away < 30 && this.sound.playGate(true),
        fined: () => {
          this.addWanted(Math.max(1, this.wantedLevel));
          this.hud.showBanner(tr('PRIESTUPOK!', 'OFFENCE!'), tr('Policajtom sa na ceste nezavadzia', 'One does not stand in the way of the police'), 2400);
        },
      });
      this.playerPeds.onTopple = () => {
        this.sound.playThud();
        this.jolt = Math.max(this.jolt, 0.35);
        deed('rude');
      };
      this.runners = new Runners(this.world, this.playerPeds);
      this.scene.add(this.playerPeds.group, this.riders.group, this.drivers.group);
      this.animals = new Animals(this.world, (what, distance) => this.sound.playAnimal(what, distance));
      this.wildlife = new Wildlife(this.world, (what, distance) => this.sound.playAnimal(what, distance), (from) => {
        this.impact(this.playerPeds.state.x, this.playerPeds.state.z, 'kick', 0.8, from);
        this.hurt(22, from, 'kick');
      });
      this.waterLife = new WaterLife(this.world);
      this.scene.add(this.wildlife.group, this.animals.group, this.waterLife.group);
      this.playerPeds.onWater = (what, px, pz) => {
        this.sound.playSplash(what === 'in' ? 1 : 0.25);
        this.waterLife.ripples.add(px, pz, what === 'in' ? 2.6 : 1.3, what === 'in' ? 2 : 1.4);
      };

      const ball = new Football(this.world);
      this.balls = [ball, new Football(this.world, SMALL_PITCH)];
      this.scene.add(...this.balls.map((b) => b.mesh));
      const near = (at: { x: number; z: number }, r: number) => Math.hypot(this.lastFoot.x - at.x, this.lastFoot.z - at.z) < r;
      const on: PitchHost = {
        kick: () => near(ball.pos, 45) && this.sound.playKick(),
        whistle: () => near(PITCH, 90) && this.sound.playWhistle(),
        note: (kind, side) => {
          const what = { throw: tr('AUT', 'THROW-IN'), corner: tr('ROH', 'CORNER'), goalkick: tr('KOP OD BRÁNY', 'GOAL KICK'), foul: tr('FAUL', 'FOUL') }[kind];
          if (kind === 'foul') this.season.whistle('foul');
          this.hud.showBanner(what, kind === 'foul' ? tr('Trafil si nohy, nie loptu — kopú hostia', 'You hit the legs, not the ball — free kick for the guests') : side === 0 ? this.town.club : this.guests, kind === 'foul' ? 1900 : 1100);
        },
        end: (home, guests, reward) => {
          if (this.season.finished(home, guests)) return;
          this.leavePitch();
          this.cash += reward;
          if (reward) deed('match');
          const won = (home - guests) * (this.playedFor ? -1 : 1), title = won > 0 ? tr('VÍŤAZSTVO!', 'VICTORY!') : won === 0 ? tr('REMÍZA', 'A DRAW') : tr('PREHRA', 'DEFEAT');
          if (won >= 0) this.sound.playMissionComplete();
          else this.sound.playLost();
          this.hud.showBanner(title, `${this.town.club} ${home} : ${guests} ${tr('Hostia', 'Guests')}${reward ? ` • + €${reward}` : ''}`, 4500);
        },
        enter: (at, side) => this.enterPitch(at, side),
        goal: (end) => this.scored(end),
        lost: () => this.leavePitch(),
      };
      this.match = new FootballMatch(ball, {
        kick: () => { on.kick(); this.friendsMatch.say({ t: 'kick' }); },
        whistle: () => { on.whistle(); this.season.whistle('whistle'); this.friendsMatch.say({ t: 'whistle' }); },
        note: (kind, side) => { on.note(kind, side); this.friendsMatch.say({ t: 'note', kind, side }); },
        end: (home, guests, reward) => {
          this.friendsMatch.say({ t: 'end', home, guests, reward });
          this.friendsMatch.stop();
          on.end(home, guests, reward);
        },
        goal: (end) => this.friendsMatch.say({ t: 'goal', end }),
      });
      this.friendsMatch = new FootballFriends(this.tables, this.friends, this.match, ball, on);
      this.scene.add(this.match.group);
      this.season = new Season(this.seasonHost(), this.match, ball, this.playerPeds, this.tables);
      this.jobs = new Jobs(this.jobHost());
      this.scene.add(this.season.group, glows(), this.jobs.group);
      this.duel = new DuelScene(this.world, {
        gong: () => this.sound.playGong(), swing: () => this.sound.playPunch(false), block: () => this.sound.playPunch(true, 0.4), thud: () => this.sound.playThud(),
        hit: (force, foot) => (foot ? this.sound.playFoot() : this.sound.playPunch(true, force)), voice: (what, woman) => this.sound.playVoice(what, woman), cheer: () => this.sound.playCrowd('goal', 25),
      });
      this.scene.add(this.duel.group);
      this.duelTable = new DuelTable(this.tables, (c) => this.fightWith(c, (won) => {
        const n = LADDER.indexOf(c);
        if (!won) return this.hud.showBanner(tr('PREHRA', 'DEFEAT'), `${c.name}: „${tr('Trénuj a príď zas.', 'Train and come again.')}“`, 3600);
        this.cash += c.prize;
        deed('duel');
        if (n >= settings.duel) setSettings({ duel: n + 1 });
        this.hud.showBanner(n === LADDER.length - 1 ? tr('KRÁĽ GAJÁR!', 'KING OF GAJARY!') : tr('VÍŤAZSTVO!', 'VICTORY!'), `+ €${c.prize}${LADDER[n + 1] ? ` • ${tr('ďalší na rade', 'next in line')}: ${LADDER[n + 1].name}` : ''}`, 4200);
      }));
      this.life = new LifeTable(this.tables, () => ({ day: this.dayNight.day, crowns: this.packagesFound, all: this.world.collectibles.length, mayor: mayorOn(this.dayNight.day), busy: !this.quiet, club: this.season.line }), () => window.location.reload(), () => this.season.table.open());
      document.getElementById('btn-life')!.addEventListener('click', () => this.command('KeyZ'));
      document.getElementById('duel-quit')!.addEventListener('click', () => this.command('KeyX'));

      const found = settings.crowns.split(',');
      for (const c of this.world.collectibles) if (found.includes(String(c.id))) c.mesh.visible = !(c.collected = true);
      this.missions = new MissionSystem();
      this.scene.add(this.missions.group);

      this.navigator = new Navigator(mapData.roads, this.world.addresses, (x, z) => this.world.getNearestStreet(x, z).street);
      this.scene.add(this.navigator.group);
      this.survey = new Survey({
        spot: (u, v) => this.spotAt(u, v),
        stand: () => this.placeOf(this.playerPeds.state.x, this.playerPeds.state.z, 0, 0),
        shot: () => this.snapshot(),
        navigate: (f) => this.navigate({ x: f.x, z: f.z, label: f.address || f.street }),
        closed: () => this.captureMouse(),
        said: (title, text) => this.hud.showBanner(title, text, 2200),
      });
      const mark = document.getElementById('btn-survey')!;
      mark.classList.toggle('hidden', !settings.survey);
      mark.addEventListener('click', () => this.command('KeyY'));
      this.hud = new HudAndStreetView(mapData, this.world.addresses, this.navigator, {
        // The map is built before the house is
        estates: () => (this.town.home && (this.activities as Activities | undefined)?.home.estates) || [],
        onStartMission: () => this.startMission(),
        onSkipMission: () => this.skipMission(),
        onStopMission: () => this.stopMission(),
        onToggleSatellite: () => {
          setSettings({ satellite: !settings.satellite });
          return settings.satellite;
        },
        onCycleTime: () => this.dayNight.skip(),
        onCycleWeather: () => this.nextWeather(),
        onFastTravel: (x, z, label, yaw) => this.fastTravel(x, z, label, yaw),
        onNavigate: (goal) => this.navigate(goal),
        findings: () => (settings.survey ? this.survey.marks : []),
        weeds: () => this.jobs.weeds.marks,
      });

      this.realityCheck = new RealityCheckOverlay(mapData.meta, (target) => {
        this.cameraSnapTarget = target;
        if (target) {
          this.leaveBus(null);
          this.leaveTrain(true);
          this.playerPeds.state.x = target.x;
          this.playerPeds.state.z = target.z;
          if (this.activeVehicle) {
            this.activeVehicle.x = target.x;
            this.activeVehicle.z = target.z;
            this.activeVehicle.speed = 0;
          }
        }
      });

      this.dayNight = new DayNight({
        scene: this.scene,
        sun: this.sunLight,
        hemi: this.hemiLight,
        ambient: this.ambientLight,
        lampGlow: this.world.streetLampLights,
        lamps: this.world.lamps,
        windowGlow: this.world.windowGlow,
      });
      this.dayNight.day = Math.max(0, Math.floor(settings.day));
      this.scene.add(this.weather.group);
      this.activities = new Activities(this.world, this.playerPeds, this.vehicleSystem, this.sound, this.host(), this.tables, this.friends);
      this.bag = this.packBag();
      document.getElementById('btn-bag')!.addEventListener('click', () => this.started && this.bag.open());
      this.scene.add(this.activities.group, this.online.enter(this.world, this.vehicleSystem, {
        place: () => this.whereabouts(),
        struck: (from, move, by) => {
          if (settings.pvp && !this.paused() && !this.activeVehicle && !this.riding && !this.activities.busy && this.hurt(MOVES[move].damage * 0.55, from, move)) this.online.knockedOut(by);
        },
        travel: (x, z, label) => this.fastTravel(x, z, label),
        closed: () => this.started && this.captureMouse(),
        rung: () => this.sound.playBell(),
      }));
      this.showSatellite();
      this.bindControls();

      buildPeople(Infinity);
      await this.world.hangUp(this.renderer, () => new Promise((done) => setTimeout(done)));
      // Prepare the shaders now; otherwise the first steps in the village would stutter
      const { middle } = this;
      this.dayNight.update(0, 0, middle, null);
      this.world.cull(middle.x, middle.z, true);
      this.weather.group.children.forEach((o) => (o.visible = true));
      await this.renderer.compileAsync(this.scene, this.camera);
      this.ready = true;
      playBtn.disabled = false;
      this.translate();
      playBtn.addEventListener('click', () => this.startGame());
      if (this.trip) this.startGame();

      // Start render loop immediately so Gajary skyline renders live behind splash!
      this.animate();
    } catch (err) {
      playBtn.removeAttribute('data-en');
      playBtn.textContent = tr('Mapa sa nenačítala', 'The map did not load');
      console.error('Failed to load Gajary map:', err);
    }
  }

  private initThree(): void {
    const container = document.getElementById('game-container')!;
    this.renderer = new THREE.WebGLRenderer({ antialias: !(settings.pixels < 1.3 && window.devicePixelRatio > 2) && !softwareDrawing(), powerPreference: 'high-performance' });
    SatelliteGround.renderer = this.renderer;
    // Asking for errors makes the browser wait for each new shader in the middle of the game
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.3, settings.view + 300);
    this.camera.position.set(-55, 28, 72);
    this.camera.lookAt(0, 12, 4);

    this.hemiLight = new THREE.HemisphereLight(0xdff0ff, 0x5c6e4b, 0.8);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.25);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xfff6e5, 1.55);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 480;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.resize();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      this.sound.sleep(document.hidden);
      this.keys.clear();
      this.touch.release();
    });
    // Phones take the graphics memory away from pages in the background; geometry lives only there, so load again
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      const again = +(sessionStorage.getItem('gajary-lost') ?? 0);
      sessionStorage.setItem('gajary-lost', String(again + 1));
      if (again > 0) setSettings({ quality: 'low' });
      if (again < 3) window.setTimeout(() => location.reload(), 400);
    });
  }

  private resize(): void {
    const [w, h] = [window.innerWidth, window.innerHeight];
    this.camera.aspect = w / h;
    // Upright phones would otherwise see a narrow slit
    this.camera.fov = this.fov();
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(pixelRatio(w, h, window.devicePixelRatio, settings.pixels, settings.adaptive ? tierOf(settings.quality, autoPreset) : null) * this.pace.sharpness);
    this.renderer.setSize(w, h);
  }

  private fov(): number {
    return (window.innerHeight > window.innerWidth ? 74 : 62) + (settings.camera === 'first' ? 6 : 0);
  }

  /** Count frames, and give up sharpness and details while the picture stutters. */
  private keepPace(dt: number): void {
    if (dt > 0.4) return;
    const p = this.frames;
    p.time += dt;
    p.count++;
    if (p.time < 1) return;
    const fps = p.count / p.time;
    p.time = p.count = 0;
    if (settings.fps) document.getElementById('fps')!.textContent = `${Math.round(fps)} fps · ${this.renderer.info.render.calls} · ${Math.round(this.renderer.info.render.triangles / 1000)}k · ${this.renderer.domElement.width}×${this.renderer.domElement.height}`;
    if (!settings.adaptive || document.hidden) return;
    const tier = tierOf(settings.quality, autoPreset) ?? 'low';
    const advice = this.pace.note(fps, tier, settings.quality === 'auto');
    if (!advice) return;
    if (advice.tier) {
      const less = lower(advice.tier, tier) === advice.tier;
      this.adjusting = true;
      setSettings({ quality: 'auto', managed: advice.tier });
      this.adjusting = false;
      if (less && this.started) this.hud.showBanner(tr('NIŽŠIE DETAILY', 'LOWER DETAILS'), tr('Hra sekala — zmeníš to v nastaveniach', 'The game stuttered — change it in the settings'), 2600);
    }
    this.resize();
  }

  private startGame(): void {
    this.sound.init();
    // The start screen has offered the new version already
    if (app.status === 'update') later();
    this.started = true;
    this.pace.begin();
    this.resize();
    // After the welcome, which would cover it
    if (softwareDrawing()) window.setTimeout(() => this.hud.showBanner(tr('PREHLIADAČ KRESLÍ BEZ GRAFICKEJ KARTY', 'NO GRAPHICS CARD IN USE'), tr('Zapni v prehliadači hardvérovú akceleráciu, inak bude hra sekať', 'Switch on hardware acceleration in the browser, or the game will stutter'), 9000), 5000);
    document.getElementById('splash-screen')!.classList.add('hidden');
    document.getElementById('hud')!.classList.remove('hidden');

    const { spawns } = this.town, preset = spawns.find((p) => p.id === settings.spawn) ?? spawns[0];
    this.playerPeds.state.x = preset.x;
    this.playerPeds.state.z = preset.z;
    this.playerPeds.state.yaw = this.cameraYaw = preset.yaw ?? 0;
    this.world.cull(preset.x, preset.z, true);
    this.arrangeControls();
    this.captureMouse();
    if (isTouchDevice()) void this.fullScreen();

    this.online.start();
    this.playlist.start();
    const invited = invitation(location.search);
    if (invited) {
      history.replaceState(null, '', location.pathname);
      document.getElementById('invite-note')!.classList.add('hidden');
      void this.invited.follow(invited.game, invited.code);
    }
    track('game_start', { character: settings.hero, place: preset.id, online: ONLINE && settings.online ? 1 : 0 });
    if (this.trip) this.arrive(this.trip);
    else this.hud.showBanner(`${tr('VITAJ', 'WELCOME')}, ${heroName().toUpperCase()}!`, tr(preset.sk, preset.en), 3000);
  }

  /** Phones: hide the browser bars and turn the picture sideways where that is allowed. */
  private async fullScreen(): Promise<void> {
    try {
      await document.documentElement.requestFullscreen?.();
      await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape');
    } catch {
      // Not allowed here (iPhones, embedded pages): the game runs in the page as it is
    }
  }

  /** On to another place. The page loads its map; `at` is where to arrive, otherwise at the end of the road or line. */
  private travel(to: TownId, way: Way, km: number, more: Partial<Trip> = {}): void {
    if (this.leaving) return;
    this.leaving = true;
    this.leaveTrain(true);
    const v = way === 'road' || way === 'air' ? this.activeVehicle : null, hour = this.dayNight.hour + hoursOnRoad(km, way);
    const packed = pack({
      from: this.town.id, to, way, hour: hour % 24, hp: this.playerPeds.state.hp, wanted: this.wantedLevel, ...more,
      ...(v && { car: { kind: v.spec.kind, colour: v.bodyMat.color.getHex(), plate: v.plate ?? 'MA-420GJ', hp: v.hp, speed: way === 'air' ? v.speed : Math.min(14, Math.abs(v.speed)) } }),
    });
    setSettings({ town: to, spawn: TOWNS[to].spawns[0].id, day: this.dayNight.day + (hour >= 24 ? 1 : 0) });
    track('travel', { to, way });
    const go = () => window.location.reload();
    if (!packed) return go();
    this.hud.showBanner(TOWNS[to].name.toUpperCase(), tr(`Cesta ${TOWNS[to].into}…`, `On the way to ${TOWNS[to].name}…`), 6000);
    document.getElementById('leaving')!.classList.add('on');
    window.setTimeout(go, 650);
  }

  /** The other end of `travel`. */
  private arrive(trip: Trip): void {
    const s = this.playerPeds.state, { town } = this;
    this.trip = null;
    this.dayNight.set(trip.hour);
    s.hp = trip.hp;
    this.wantedLevel = trip.wanted;
    this.wantedDecayTimer = 20;
    const say = (text: string) => this.hud.showBanner(town.name.toUpperCase(), text, 3600);
    if (trip.at) {
      this.fastTravel(trip.at.x, trip.at.z, trip.at.label, trip.at.yaw);
      return;
    }
    if (trip.air && trip.car?.kind === 'helicopter') {
      const { x, y, z, yaw } = trip.air, v = this.vehicleSystem.spawnVehicle('helicopter', x, z, yaw, trip.car.colour, trip.car.plate);
      Object.assign(v, { y, hp: trip.car.hp, speed: trip.car.speed });
      v.rotor!.spool = 1;
      this.climbInto(v);
      this.playerPeds.state.y = y;
      this.world.cull(x, z, true);
      return say(tr(`Letíš ${town.into}`, `Flying to ${town.name}`));
    }
    const bus = trip.way === 'bus' ? this.bus.enter(trip.from, trip.line ?? '') : null;
    if (bus) {
      this.riding = bus;
      this.wantsOff = false;
      s.inVehicle = true;
      Object.assign(s, { x: bus.x, z: bus.z, yaw: bus.yaw });
      this.cameraYaw = bus.yaw;
      return say(`${tr('Autobus', 'Bus')} ${trip.line} · ${tr('ďalšia zastávka', 'next stop')}: ${this.bus.nextStop(bus)?.name ?? ''}`);
    }
    if (trip.way === 'tram' && this.trams.arrive(trip.from, trip.line ?? '', trip.drives === true)) {
      this.playerPeds.perch = this.trams.seat;
      const { x, z } = this.trams.seat.position;
      Object.assign(s, { x, z });
      this.cameraYaw = this.trams.seat.rotation.y;
      return say(`${tr('Električka', 'Tram')} ${trip.line} · ${tr('ďalšia zastávka', 'next stop')}: ${this.trams.heading}`);
    }
    if (trip.way === 'train' && this.trains.arrive(trip.from)) {
      this.playerPeds.perch = this.trains.seat;
      const { x, z } = this.trains.seat.position;
      Object.assign(s, { x, z });
      this.cameraYaw = this.trains.seat.rotation.y;
      return say(`${tr('Vlak', 'Train')} · ${tr('ďalšia stanica', 'next stop')}: ${this.trains.heading}`);
    }
    const gate = trip.gate, far = (q: { x: number; z: number }) => (gate ? Math.hypot(q.x - gate.x, q.z - gate.z) : 0);
    const e = this.world.exits.filter((q) => q.link.to === trip.from).sort((p, q) => far(p) - far(q))[0] ?? this.world.exits[0];
    if (!e) return;
    // In the right-hand lane, looking into the place
    const c = Math.cos(e.yaw), sn = Math.sin(e.yaw), u = -(e.width / 4), x = e.x + c * u + sn * 9, z = e.z - sn * u + c * 9;
    const high = e.y ? this.world.groundUnder(x, z, e.y + 0.6) : 0;
    Object.assign(s, { x, z, yaw: e.yaw, y: this.world.floorHeight(x, z, high) });
    this.cameraYaw = e.yaw;
    if (trip.car && isVehicleKind(trip.car.kind)) {
      const v = this.vehicleSystem.spawnVehicle(trip.car.kind, x, z, e.yaw, trip.car.colour, trip.car.plate);
      Object.assign(v, { hp: trip.car.hp, speed: trip.car.speed }, high ? { x, z, y: high } : {});
      this.climbInto(v);
    }
    say(tr(`${gendered('Prišiel', 'Prišla')} si ${town.into}`, `You have come to ${town.name}`));
  }

  private fastTravel(x: number, z: number, label: string, yaw?: number): void {
    const there = townAt(x, z);
    if (there !== this.town.id) return this.travel(there, 'map', distance(this.town.id, there), { wanted: 0, at: { x, z, yaw, label } });
    this.fishing.stop();
    this.leaveBus(null);
    this.leaveTrain(true);
    this.abandonMatch();
    this.activities.giveUp(true);
    // Cars stay outside
    if (this.activeVehicle && (this.activeVehicle.spec.boat || this.world.roomAt(x, z))) this.toggleEnterExitVehicle();
    if (yaw !== undefined && !this.activeVehicle) this.playerPeds.state.yaw = this.cameraYaw = yaw;
    // On foot even narrow spots will do; a car needs more room
    const col = this.world.resolveCircleCollision(x, z, this.activeVehicle ? 2.5 : 0.5);
    if (this.activeVehicle) {
      this.activeVehicle.x = col.x;
      this.activeVehicle.z = col.z;
      this.activeVehicle.y = this.world.groundUnder(col.x, col.z);
      this.activeVehicle.speed = 0;
      this.playerPeds.state.x = col.x;
      this.playerPeds.state.z = col.z;
    } else {
      // Down from whatever bridge one stood on
      Object.assign(this.playerPeds.state, { x: col.x, z: col.z, y: this.world.floorHeight(col.x, col.z), vy: 0 });
    }
    this.world.cull(col.x, col.z, true);
    this.hud.showBanner(tr('RÝCHLY PRESUN', 'FAST TRAVEL'), label, 2200);
  }

  /** From the calendar: to the feast, and on to its day if it is not going on now. */
  private visit(f: Feast): void {
    const { day, hour } = this.dayNight;
    // The world sorts itself out first: whoever sits in a ride or pulls a lorry has to let go of it
    this.activities.giveUp(true);
    if (feastNow(day, hour) !== f) this.dayNight.jump(daysUntil(f, day, hour), f.from + 0.02);
    this.fastTravel(f.x, f.z, `${tr(f.sk, f.en)}`, f.yaw);
    track('feast', { feast: f.id });
  }

  /** Begin the mission on offer. While one is running this does nothing: leaving it takes a deliberate stop or skip. */
  private startMission(): void {
    if (this.missions.activeMission || this.activities.busy) return;
    if (!this.town.home) return this.hud.showBanner(tr('MISIE SÚ V GAJAROCH', 'THE MISSIONS ARE IN GAJARY'), tr('Vráť sa domov cestou, autobusom alebo cez mapu', 'Go home by road, by bus or over the map'), 3000);
    const m = this.missions.start();
    if (m.wantedOnStart && this.wantedLevel < m.wantedOnStart) {
      this.missionStars = m.wantedOnStart;
      this.wantedLevel = m.wantedOnStart;
      this.wantedDecayTimer = 28;
    }
    this.sound.playPickup();
    this.hud.showBanner(`${tr('MISIA', 'MISSION')}: ${m.title}`, m.subtitle, 3400);
  }

  /** Side the player is on, or was in the last match. */
  private playedFor: 0 | 1 = 0;

  private get kit(): Partial<Look> {
    return this.playedFor ? GUEST_KIT : HOME_KIT;
  }

  private enterPitch(at: { x: number; z: number; yaw: number }, side: 0 | 1): void {
    this.playedFor = side;
    // Whoever follows an invitation may be anywhere, and in a car
    if (this.activeVehicle) this.toggleEnterExitVehicle();
    this.leaveBus(null);
    this.leaveTrain(true);
    this.activities.giveUp(true);
    Object.assign(this.playerPeds.state, { x: at.x, y: 0, z: at.z, yaw: at.yaw });
    this.lastFoot = { x: at.x, z: at.z };
    this.cameraYaw = at.yaw;
    this.playerPeds.changePlayer(this.kit);
    this.hud.showBanner(`ŠK GAJARY – ${tr('HOSTIA', 'GUESTS')}`, touchOn() ? tr('Tri minúty. Skok = strela; ostatné tlačidlá ukazujú prihrávky, sklz aj oslavu.', 'Three minutes. Jump = shoot; the other buttons show passes, slide tackle and celebration.') : tr('Tri minúty. [Space] strela (drž = silnejšia), [Q] krátka a [F] dlhá prihrávka, bez lopty sklz, [X] koniec.', 'Three minutes. [Space] shoot (hold = harder), [Q] short and [F] long pass, without the ball a slide tackle, [X] give up.'), 4200);
  }

  /** A goal in a match the player takes part in. */
  private scored(end: 1 | -1): void {
    const [home, guests] = this.match.score, ours = (end > 0) === (this.playedFor === 0);
    this.season.goal(end);
    // The friend's browser reports the goal before the new score
    this.hud.showBanner(ours ? tr('GÓÓÓL!', 'GOAL!') : end > 0 ? (this.town.home ? tr('GÓL GAJAROV', 'GOAL FOR GAJARY') : tr('GÓL DOMÁCICH', 'GOAL FOR THE HOME TEAM')) : tr('GÓL HOSTÍ', 'GOAL FOR THE GUESTS'), this.friends.joining ? this.town.club : `${this.town.club} ${home} : ${guests} ${this.guests}`, 2800);
    if (!ours || this.match.benched) return;
    this.glory = 5;
    this.cash += 20;
    this.sound.playMissionComplete();
  }

  /** The lamps come on when somebody plays in the dark. They take a few seconds to warm up. */
  private lightUp(dt: number, x: number, z: number): void {
    const { dayNight: d } = this, on = d.night > 0.2 && (this.match.running || this.match.friendly || this.season.drilling), before = this.lit;
    this.lit = Math.max(0, Math.min(1, this.lit + (on ? dt / 2.5 : -dt / 1.2)));
    if (this.lit !== before) floods(this.lit);
    const away = Math.hypot(x - PITCH.x, z - PITCH.z);
    // The beam belongs to whoever drives, except here
    if (this.lit > 0) {
      const over = fromPitch(0, -70), foot = fromPitch(0, 2);
      d.mast.from.set(over.x, 62, over.z);
      d.mast.to.set(foot.x, 0, foot.z);
    }
    d.flood = away < 130 ? this.lit * Math.min(1, d.night * 1.6) : 0;
  }

  private leavePitch(): void {
    this.playerPeds.changePlayer();
  }

  private abandonMatch(): void {
    if (!this.match.running) return;
    this.match.stop();
    this.friendsMatch.stop();
    if (this.season.walkedOff()) return;
    this.leavePitch();
    this.hud.showBanner(tr('ZÁPAS UKONČENÝ', 'MATCH ABANDONED'), tr('Zahrať si môžeš kedykoľvek znova', 'You can play again any time'), 2200);
  }

  /** Q, left mouse button or the fist on the gamepad: a pass during a match, a punch otherwise. L or the right button: a kick. */
  private strike(what: 'punch' | 'kick' = 'punch'): void {
    if (this.activeVehicle?.tank && what === 'punch') return this.fire(this.activeVehicle);
    if (this.activeVehicle || this.riding) return;
    if (this.bag.flying.on) return what === 'kick' ? this.bag.flying.photo() : undefined;
    if (what === 'kick' ? this.bag.skating.edge() : this.bag.skating.flip()) return;
    const { x, z } = this.playerPeds.state;
    if (this.fishing.active) return this.pullRod();
    if (this.match.benched) return this.season.cheer();
    if (this.match.running) {
      if (this.glory > 0) return this.celebrate();
      if (this.withBall(x, z)) {
        if (what === 'kick') this.lob();
        else this.match.pass(x, z, this.cameraYaw);
        this.playerPeds.kick();
      } else this.tackle();
      return;
    }
    if (this.glory > 0) return this.celebrate();
    if (this.activities.winter.game) return this.activities.winter.pass(this.cameraYaw);
    if (this.football.held) return what === 'kick' ? this.lob() : this.passOn();
    if (what === 'punch' && this.activities.range.shoot()) return;
    if (this.activities.busy) return;
    if (what === 'punch' && this.activities.swing(x, z, this.cameraYaw)) return;
    if (this.playerPeds.strike(what, this.cameraYaw)) this.sound.playPunch(false);
  }

  /** The ball is at the player's feet, or rolls by and nobody of the guests has it. */
  private withBall(x: number, z: number): boolean {
    return this.football.held || (!this.match.theirs && this.football.near(x, z, 1.9));
  }

  /** Feet first after the ball: the way the player runs, bent a little towards the ball if that is close. */
  private tackle(): void {
    const { x, z, yaw } = this.playerPeds.state, { pos } = this.football, off = turnTo(yaw, Math.atan2(pos.x - x, pos.z - z));
    if (!this.playerPeds.perform('tackle', Math.abs(off) < 0.9 && this.football.near(x, z, 6) ? yaw + off : yaw)) return;
    this.match.slide();
    this.sound.playPunch(false);
  }

  /** Seconds left to celebrate the player's goal, and how it was done last. */
  private glory = 0;
  private party = 0;

  private celebrate(): void {
    if (this.playerPeds.perform(PARTY[this.party % PARTY.length])) this.party++;
  }

  /** Through the air to somebody far away. */
  private longPass(): void {
    const { x, z } = this.playerPeds.state;
    if (this.match.running) {
      this.match.passLong(x, z, this.cameraYaw);
      this.playerPeds.kick();
      this.playerPeds.state.yaw = this.cameraYaw;
      return;
    }
    const { power, lift } = highBall(28);
    this.football.kick(Math.sin(this.cameraYaw) * power, lift, Math.cos(this.cameraYaw) * power);
    this.kicked();
  }

  /** High over everybody's heads. */
  private lob(): void {
    this.football.kick(Math.sin(this.cameraYaw) * 12.5, 8.2, Math.cos(this.cameraYaw) * 12.5);
    this.kicked();
  }

  /** Along the ground, to nobody in particular. */
  private passOn(): void {
    this.football.kick(Math.sin(this.cameraYaw) * 11, 0.4, Math.cos(this.cameraYaw) * 11);
    this.kicked();
  }

  private kicked(): void {
    this.playerPeds.kick();
    this.match.touched();
    this.sound.playKick();
    this.playerPeds.state.yaw = this.cameraYaw;
  }

  /** The longer the button is held, the harder the shot; it goes off when the button is let go. */
  private windUp(dt: number, pressed: boolean, atFeet: boolean): void {
    if (this.shot === null) {
      if (pressed && !this.jumpHeld && atFeet) this.shot = 0;
      return;
    }
    if (!atFeet) return void (this.shot = null);
    if (pressed) return void (this.shot += dt);
    const { power, lift } = shotAfter(this.shot);
    this.shot = null;
    this.football.shoot(this.cameraYaw, power, lift);
    this.kicked();
  }

  /** Seconds the button for the shot has been held; `null` when nobody is about to shoot. */
  private shot: number | null = null;

  private shotPanel(): PanelState | null {
    if (this.shot === null) return null;
    const k = Math.min(1, this.shot / WINDUP), n = Math.round(k * 10);
    return { title: `${tr('Strela', 'Shot')}`, line: '▰'.repeat(n) + '▱'.repeat(10 - n), note: tr('Pusti a ide to tam, kam sa pozeráš', 'Let go and it flies where you look') };
  }

  /** The gun of the tank. Whoever shoots in a village has the police after them. */
  private fire(tank: Vehicle): void {
    if (!this.cannon.fire(tank)) return;
    this.sound.playCannon(0);
    this.jolt = Math.max(this.jolt, 0.8);
    navigator.vibrate?.(60);
    this.animals.startle(tank.x, tank.z, 45);
    this.wildlife.startle(tank.x, tank.z, 120);
    if (this.wantedLevel < 2) this.hud.showBanner(tr('STREĽBA V DEDINE!', 'SHOTS IN THE VILLAGE!'), tr('Polícia SR už vie o tanku', 'The Slovak police know about the tank now'), 2200);
    this.addWanted(2);
  }

  private stopsShell(x: number, y: number, z: number, own: Vehicle): boolean {
    if (y <= this.world.floorHeight(x, z, y) + 0.02) return true;
    const house = this.world.index.buildingAt(x, z);
    // Over the roofs it flies on; halfway up the slope of a roof is near enough
    if (house) return y < house.h + (house.roof === 'flat' ? 0.1 : 1.2);
    return this.vehicleSystem.hitAt(x, y, z, own) !== null || (y < 4 && this.world.resolveCircleCollision(x, z, 0.06, y, 'in').hit);
  }

  /** A shell has gone off. Houses stand it; cars blow up, people fly and scatter. */
  private explode(at: THREE.Vector3, by: Vehicle): void {
    const { x, z } = this.playerPeds.state, away = Math.hypot(at.x - x, at.z - z);
    this.sound.playCannon(away, true);
    this.jolt = Math.max(this.jolt, 1.5 * Math.max(0, 1 - away / 70));
    this.animals.startle(at.x, at.z, 40);
    this.wildlife.startle(at.x, at.z, 90);
    const drivers = this.vehicleSystem.vehicles.filter((v) => !v.ridden && !v.isPolice && manned(v));
    const riders = this.riders.scare(at.x, at.z, SHELL.reach), cars = this.vehicleSystem.blast(at.x, at.z, SHELL.reach, by), down = this.playerPeds.blast(at.x, at.z, SHELL.reach, 38);
    for (const v of cars) {
      if (v.wreck !== 0) continue;
      this.cannon.burst(new THREE.Vector3(v.x, v.y + 0.9, v.z));
      this.sound.playBang(away, 1);
      if (!drivers.includes(v)) continue;
      // Out of the window, sooty but in one piece
      const a = Math.atan2(v.x - at.x, v.z - at.z) + (v.id % 2 ? 1.1 : -1.1), look = villagerLook(3100 + v.id);
      this.playerPeds.throwOut({ ...look, top: 0x26231f, accent: 0x26231f }, v.x, v.z, Math.sin(a), Math.cos(a), false, 0.95);
    }
    // Who has just jumped out does not stand it either
    if (!this.activeVehicle && !this.riding && away < SHELL.reach) this.hurt(55 * (1 - away / SHELL.reach), at, 'kick');
    if (cars.length || down || riders) this.addWanted(cars.some((v) => v.isPolice) ? 4 : 3);
  }

  /** Fist or foot has arrived somewhere. */
  private blow({ who, rival, result, unprovoked, move }: Blow): void {
    const { x, z } = this.playerPeds.state;
    this.animals.startle(x, z, 6);
    this.online.blow(move);
    if (rival) this.online.hit(rival.id, move);
    const met = who ?? rival;
    if (met) this.impact(met.x, met.z, move, result === 'blocked' ? 0.5 : result === 'down' ? 1.5 : 1);
    if (rival) return this.sound.playPunch(true);
    if (!who) return this.activities.blowAt(x, z);
    if (move === 'kick') this.sound.playFoot();
    else this.sound.playPunch(true, result === 'blocked' ? 0.4 : move === 'uppercut' ? 1.5 : 1);
    if (who && result !== 'blocked') this.sound.playVoice(result === 'down' ? 'down' : 'hurt', who.body.style.build === 'f');
    if (result === 'down') this.sound.playThud();
    navigator.vibrate?.(25);
    if (who.role === 'officer') {
      if (this.wantedLevel < 3) this.hud.showBanner(tr('NAPADNUTIE POLICAJTA!', 'ASSAULTING AN OFFICER!'), tr('Teraz ide do tuhého', 'Now it is getting serious'), 2200);
      this.addWanted(3);
    } else if (unprovoked) {
      deed('blow');
      if (this.wantedLevel === 0) this.hud.showBanner(tr('NIEKTO VOLÁ POLÍCIU!', 'SOMEBODY IS CALLING THE POLICE!'), tr('Nezačínaj si s pokojnými ľuďmi', 'Do not pick on peaceful people'), 2200);
      this.addWanted(1);
    }
  }

  /** Fist meets face, or foot meets belly: a flash there, a short stop, and the camera feels it. */
  private impact(x: number, z: number, move: Move, force: number, from: { x: number; z: number } = this.playerPeds.state): void {
    const yaw = Math.atan2(x - from.x, z - from.z), kick = move === 'kick';
    this.impacts.add(x - Math.sin(yaw) * 0.16, this.world.floorHeight(x, z) + (kick ? 1.02 : move === 'uppercut' ? 1.5 : 1.58), z - Math.cos(yaw) * 0.16, yaw, force, kick);
    this.hitStop = 0.05 + 0.04 * force;
    this.jolt = Math.max(this.jolt, 0.5 * force);
  }

  /** Into the canal or the pond with it: the vehicle goes down, the player swims or wades. */
  private capsize(v: Vehicle): void {
    if (this.activeVehicle !== v) return;
    this.toggleEnterExitVehicle();
    v.sunk = 0;
    Object.assign(this.playerPeds.state, { x: v.x - Math.cos(v.yaw) * 0.5, y: 0, z: v.z + Math.sin(v.yaw) * 0.5 });
    this.sound.playSplash(1.4);
    for (const r of [2, 3.4, 5]) this.waterLife.ripples.add(v.x, v.z, r, 1.2 + r * 0.3);
    this.hud.showBanner(tr('ŽBLNK!', 'SPLASH!'), tr(`${vehicleName(v)} je pod vodou. Z brehu ho vytiahnu neskôr.`, `${vehicleName(v)} is under water. They will pull it out later.`), 2600);
  }

  /** A car, the bus or a bicycle runs into the player on foot. */
  private runDown(dt: number): void {
    this.bumped = Math.max(0, this.bumped - dt);
    if (this.playerPeds.perch) return;
    const { state } = this.playerPeds, hit = this.vehicleSystem.keepOff(state.x, state.z, 0.42, state.y);
    // Trams see to that themselves
    if (!hit || hit.v.id < 0 || this.bumped > 0 || this.playerPeds.lying || state.y > 1.2) return;
    const speed = hit.v.speed * (Math.sin(hit.v.yaw) * hit.nx + Math.cos(hit.v.yaw) * hit.nz);
    if (speed < 3) return;
    this.bumped = 1;
    this.sound.playCrash(Math.min(0.8, speed / 14));
    this.jolt = 1;
    this.hurt(Math.min(95, (speed - 2) * (hit.v.spec.bike ? 3 : 7)), hit.v, 'kick');
    this.playerPeds.thrown(hit.nx, hit.nz, Math.min(10, 2 + speed * 0.7));
  }

  /** Officers on foot, and what comes of it. */
  private keepOrder(dt: number, x: number, z: number): void {
    const { playerPeds: me } = this, before = me.arrested;
    const event = this.police.update(dt, this.wantedLevel, { x, z, vehicle: this.activeVehicle, free: !me.lying && me.state.y < 1.1 && !me.isClimbing && !this.onRails && !this.activities.daily.sanctuary, within: !this.riding && !this.aloft && !me.swimming && this.knockedOut <= 0 });
    if (event === 'out') this.hud.showBanner(tr('STOJ, POLÍCIA!', 'STOP, POLICE!'), tr('Bežia za tebou — šprintuj, alebo ťa chytia', 'They are running after you — sprint or they will get you'), 2200);
    else if (event === 'pulled' && this.activeVehicle) {
      this.toggleEnterExitVehicle();
      this.hud.showBanner(tr('VON Z AUTA!', 'OUT OF THE CAR!'), tr('Policajti ťa vytiahli von', 'The officers have pulled you out'), 1800);
    } else if (event === 'seized') {
      this.activities.giveUp(true);
      this.sound.playPunch(true, 0.5);
      this.hud.showBanner(tr('CHYTILI ŤA!', 'CAUGHT!'), tr('Ruky za chrbát', 'Hands behind your back'), 2200);
    }
    const now = me.arrested;
    if (now === null) return;
    if ((before ?? 0) < ARREST.cuffs && now >= ARREST.cuffs) this.sound.playHandcuffs();
    if (now > ARREST.end) this.handleBusted();
  }

  /** True if that was the end of it. */
  private hurt(damage: number, by: { x: number; z: number }, move: Move): boolean {
    const s = this.playerPeds.state;
    if (this.playerPeds.lying || this.playerPeds.arrested !== null) return false;
    damage *= this.playerPeds.takeBlow(by, move);
    s.hp = Math.max(0, s.hp - damage);
    this.sinceHurt = 0;
    this.sound.playPunch(true);
    this.hud.flashHurt();
    navigator.vibrate?.(40);
    if (s.hp > 0) return false;
    this.sound.playThud();
    this.playerPeds.knockOut();
    this.knockedOut = 1.9;
    return true;
  }

  /** Carried away to the health centre. */
  private wakeAtClinic(): void {
    const s = this.playerPeds.state;
    this.playerPeds.getUp();
    const fee = Math.min(this.cash, 100);
    this.cash -= fee;
    this.wantedLevel = this.missionStars = 0;
    this.police.clear();
    this.abandonMatch();
    this.playerPeds.calmDown();
    Object.assign(s, { x: this.town.clinic.x, y: 0, z: this.town.clinic.z, yaw: this.town.clinic.yaw, hp: 100 });
    this.cameraYaw = this.town.clinic.yaw;
    this.hud.showBanner(tr(gendered('DOSTAL SI NAKLADAČKU!', 'DOSTALA SI NAKLADAČKU!'), 'WASTED!'), tr(`${this.town.id === 'malacky' ? 'Ošetrili ťa v nemocnici' : 'Ošetrili ťa v zdravotnom stredisku'} • -€${fee}`, `Patched up at the health centre • -€${fee}`), 4000);
  }

  private stopMission(): void {
    const was = this.missions.stop();
    if (!was) return;
    this.dropMissionStars();
    this.hud.showBanner(tr('MISIA ZASTAVENÁ', 'MISSION STOPPED'), `${was.title} — ${tr('môžeš ju spustiť znova', 'you can start it again')}`, 2400);
  }

  /** Show the way to an address along the streets. */
  private navigate(goal: Goal | null): void {
    if (!goal) return this.navigator.stop();
    this.navigator.start(goal, this.playerPeds.state, !this.activeVehicle);
    track('navigate');
    this.hud.showBanner(tr('NAVIGÁCIA', 'DIRECTIONS'), `${goal.label} • ${tr('choď po ružovej čiare', 'follow the pink line')}`, 1800);
  }

  /** How far before the camera the middle of the picture is: on hills the eye is turned so that it stays there. */
  private ahead(): number {
    const c = this.camera.position, to = this.started ? this.playerPeds.state : this.middle;
    return Math.max(10, Math.hypot(c.x - to.x, c.z - to.z));
  }

  /** What the camera sees at this share of the width and height of the picture: the wall of a house, or the ground. */
  private spotAt(u: number, v: number): FindingPlace {
    const { land } = this.world, me = this.playerPeds.state;
    if (land) land.raise(this.camera, this.ahead());
    const from = new THREE.Vector3().setFromMatrixPosition(this.camera.matrixWorld), way = new THREE.Vector3(u * 2 - 1, 1 - v * 2, 0.5).unproject(this.camera).sub(from).normalize();
    // Not what stands between the camera and the player, nor the player
    for (let s = Math.min(8, Math.hypot(me.x - from.x, me.z - from.z)) + 0.6; s < 260; s += 0.15) {
      const x = from.x + way.x * s, z = from.z + way.z * s, y = from.y + way.y * s - (land?.at(x, z) ?? 0), b = this.world.index.buildingAt(x, z, 0.1);
      if (b && y < b.h + (b.roof === 'flat' ? 0.3 : 1.8)) return this.placeOf(x, z, Math.max(0, y), b.id);
      if (y <= this.world.hill(x, z)) return this.placeOf(x, z, 0, 0);
    }
    return this.placeOf(me.x, me.z, 0, 0);
  }

  private placeOf(x: number, z: number, y: number, building: number): FindingPlace {
    const b = building ? this.world.mapData.buildings.find((q) => q.id === building) : undefined, near = b?.num ? { street: b.street, num: b.num } : this.world.addresses.near(x, z, undefined, 30);
    const { street } = this.world.getNearestStreet(x, z), heading = ((180 - THREE.MathUtils.radToDeg(this.cameraYaw)) % 360 + 360) % 360;
    const at = this.world.toLatLon(x, z), { index } = this.world;
    // Google's car drove along the streets: stand on the nearest one, on the one of the address if that is near
    const road = (b?.street ? index.nearestRoad(x, z, 45, (r) => r.drivable && r.name === b.street) : null) ?? index.nearestRoad(x, z, 60, (r) => r.drivable && r.name !== '') ?? index.nearestRoad(x, z, 90, (r) => r.drivable);
    const middle = b ? { x: b.pts.reduce((n, p) => n + p[0], 0) / b.pts.length, z: b.pts.reduce((n, p) => n + p[1], 0) / b.pts.length } : { x, z };
    const look = road ? lookFrom(this.world.toLatLon(road.x, road.z), this.world.toLatLon((x + middle.x) / 2, (z + middle.z) / 2), heading) : { ...at, heading };
    return { x, z, y, building, heading, street, address: near ? `${near.street || this.town.name} ${near.num}` : '', ...at, look };
  }

  /** The picture of this moment, without the panels. */
  private snapshot(): HTMLCanvasElement {
    this.renderer.render(this.scene, this.camera);
    const from = this.renderer.domElement, k = Math.min(1, 1280 / from.width), c = document.createElement('canvas');
    [c.width, c.height] = [Math.round(from.width * k), Math.round(from.height * k)];
    c.getContext('2d')!.drawImage(from, 0, 0, c.width, c.height);
    return c;
  }

  /** On to the next mission: it starts at once if one was running, otherwise it is only offered. */
  private skipMission(): void {
    const running = this.missions.activeMission !== null;
    this.missions.skip();
    this.dropMissionStars();
    if (running) return this.startMission();
    const { mission, no, of } = this.missions.offer;
    this.hud.showBanner(`${tr('ĎALŠIA MISIA', 'NEXT MISSION')} ${no}/${of}`, mission.title, 2000);
  }

  /** Police called by the mission itself go home with it; stars earned by the player's own driving stay. */
  private dropMissionStars(): void {
    if (this.missionStars && this.wantedLevel <= this.missionStars) this.wantedLevel = 0;
    this.missionStars = 0;
  }

  private bindControls(): void {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (code === 'Escape') for (const w of [this.updates, this.tables, this.panel, this.news, this.cities, this.calendar, this.online, this.survey, this.avatar]) if (w.isOpen()) w.close();
      if (this.tables.key(code)) e.preventDefault();
      if (this.updates.isOpen() || this.tables.isOpen() || this.panel.isOpen() || this.news.isOpen() || this.cities.isOpen() || this.survey.isOpen() || this.avatar.isOpen() || (this.calendar.isOpen() && code !== 'KeyI') || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '')) return;
      this.keys.add(code);

      if (!this.started) {
        // A focused button answers to these keys itself
        if ((code === 'Enter' || code === 'Space') && this.ready && document.activeElement?.tagName !== 'BUTTON') this.startGame();
        return;
      }

      if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault();

      if (code === 'Tab' || code === 'Enter' || code === 'F2') e.preventDefault();
      if (e.repeat && code !== 'KeyH') return;
      this.command(code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', (e) => {
      // The first click takes the mouse, later ones are punches
      if (e.button === 0) this.keys.add('Mouse0');
      if (document.pointerLockElement !== dom) this.captureMouse();
      else if ((e.button === 0 || e.button === 2) && !this.paused()) this.command(e.button ? 'KeyL' : 'KeyQ');
    });
    window.addEventListener('mouseup', (e) => e.button === 0 && this.keys.delete('Mouse0'));
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => {
      this.hud.setMouseHint(this.started && !touchOn() && document.pointerLockElement !== dom);
    });
    // Browsers without a promise for the request only say it this way
    document.addEventListener('pointerlockerror', () => document.body.classList.add('mouse-free'));
    // The view follows the mouse, no button needed. Without pointer lock it still turns while the
    // cursor is over the game itself, just not over a panel.
    window.addEventListener('mousemove', (e) => {
      if (!this.started || touchOn() || this.paused()) return;
      const locked = document.pointerLockElement === dom;
      if (!locked && e.target !== dom) return;
      // Browsers occasionally report one huge jump when the lock engages
      const dx = THREE.MathUtils.clamp(e.movementX, -160, 160);
      const dy = THREE.MathUtils.clamp(e.movementY, -160, 160);
      if (!dx && !dy) return;
      this.look(dx, dy);
    });
    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.cameraZoom = THREE.MathUtils.clamp(this.cameraZoom * (1 + Math.sign(e.deltaY) * 0.1), 0.55, 2);
      window.clearTimeout(this.zoomTimer);
      this.zoomTimer = window.setTimeout(() => setSettings({ zoom: Math.round(this.cameraZoom * 100) / 100 }), 600);
    }, { passive: false });
  }

  /** Somebody in the street who could be challenged: a grown-up villager with nothing against the player. */
  private opponent(): Pedestrian | null {
    const { x, z } = this.playerPeds.state;
    if (this.wantedLevel || this.missions.activeMission || this.activeVehicle || this.riding || this.match.running) return null;
    return this.playerPeds.grownUpAt(x, z);
  }

  private toVillager(p: Pedestrian, offer: (use: Icon, text: string) => string): string {
    if (this.activities.election.canShake(p)) return offer('hand', tr('Podať ruku voličovi', 'Shake hands with a voter'));
    if (!this.playerPeds.manners.told(p)) return offer('talk', p.manner.punch ? tr('A čo ďalej?', 'And then?') : tr(`Pokecať: ${p.soul!.name}`, `Have a chat: ${p.soul!.name}`));
    return offer('duel', tr('Vyzvať na férovku', 'Challenge to a fair fight'));
  }

  private challenge(p: Pedestrian): void {
    // Who runs for mayor shakes hands first
    if (this.activities.election.canShake(p)) return this.activities.election.shake(p);
    // One talks first; whoever has heard them out may still ask for a fight
    if (!this.playerPeds.manners.told(p)) return this.playerPeds.talkTo(p);
    this.fightWith({ name: p.body.style.build === 'f' ? tr('Susedka', 'Neighbour') : tr('Sused', 'Neighbour'), look: p.body.style, skill: 0.15 + Math.random() * 0.5, strength: 0.85, blow: ['SUSEDSKÁ VÝPOMOC', 'NEIGHBOURLY HELP'] }, (won) => {
      if (won) this.cash += 10;
      if (won) deed('duel');
      this.hud.showBanner(won ? tr('VÍŤAZSTVO!', 'VICTORY!') : tr('PREHRA', 'DEFEAT'), won ? `+ €10 • ${tr('Podali ste si ruky.', 'You shook hands.')}` : tr('Podali ste si ruky. Nabudúce!', 'You shook hands. Next time!'), 3200);
    });
  }

  private fightWith(foe: Foe, ended: (won: boolean) => void): void {
    const { x, z } = this.playerPeds.state, near = this.vehicleSystem.vehicles.filter((v) => Math.hypot(v.x - x, v.z - z) < 50);
    const arena = findArena(this.world, x, z, (px, pz) => near.some((v) => Math.hypot(v.x - px, v.z - pz) < v.spec.length / 2 + 0.6));
    if (!arena) return this.hud.showBanner(tr('TU NIE JE MIESTO', 'NO ROOM HERE'), tr('Na férovku treba kus voľnej zeme. Skús to inde.', 'A fair fight takes some open ground. Try elsewhere.'), 2400);
    const seen = [this.playerPeds.group, this.activities.daily.group, this.activities.feasts.group];
    for (const g of seen) g.visible = false;
    track('duel');
    this.duel.start(arena, { name: heroName(), look: hero().look }, foe, (won) => {
      for (const g of seen) g.visible = true;
      if (won) this.sound.playMissionComplete();
      else this.sound.playLost();
      ended(won);
    });
  }

  /** Another dance each time, right where the player stands; others online see it too. */
  private dance(): void {
    if (this.activeVehicle || this.riding || this.match.running || this.activities.busy || this.fishing.active) return;
    const n = this.playerPeds.dance();
    if (n === null) return;
    this.tune.begin(n);
    this.online.dance(n);
    this.hud.showBanner(tr(DANCES[n].sk, DANCES[n].en).toUpperCase(), tr('Ešte raz = iný tanec. Krok nabok a je koniec.', 'Once more = another dance. Walk off and it is over.'), 2200);
  }

  private readonly avatar = new AvatarEditor(() => this.started && !this.panel.isOpen() && this.captureMouse());
  private readonly tune = new StreetTune((part, semitone) => this.sound.playBand(part, semitone, 0));

  /** One press of a key or of a gamepad button. */
  private command(code: string): void {
    // Both hands full
    if (this.carjack.on && /^Key[EFQL]$/.test(code)) return;
    if (this.duel?.command(code)) return;
    if (code === 'KeyZ') {
      if (!this.paused()) this.life.open();
      return;
    }
    if (this.online.isOpen() && code !== 'KeyP') return;
    if (code === 'Tab') {
      this.hud.toggleFullMap();
      if (this.hud.isOverlayOpen()) document.exitPointerLock?.();
      else this.captureMouse();
    } else if (code === 'F2') {
      this.cities.open();
    } else if (code === 'Digit0') {
      this.bag.open();
    } else if (/^Digit[789]$/.test(code)) {
      this.bag.take((['board', 'rollers', 'drone'] as const)[+code.slice(5) - 7]);
    } else if (code === 'KeyF' || code === 'KeyE') {
      this.use();
    } else if (code === 'KeyQ') {
      this.strike();
    } else if (code === 'KeyL') {
      this.strike('kick');
    } else if (code === 'KeyV') {
      document.exitPointerLock?.();
      this.hud.toggleStreetView();
    } else if (code === 'KeyG') {
      setSettings({ satellite: !settings.satellite });
    } else if (code === 'KeyO') {
      this.panel.open();
    } else if (code === 'KeyI') {
      if (this.calendar.isOpen()) this.calendar.close();
      else this.calendar.open();
    } else if (code === 'KeyT') {
      this.dayNight.skip();
    } else if (code === 'KeyM') {
      this.nextWeather();
    } else if (code === 'KeyC') {
      const camera = VIEWS[(VIEWS.indexOf(settings.camera) + 1) % VIEWS.length];
      setSettings({ camera });
      const [sk, en] = { classic: ['Spoza postavy', 'From behind'], first: ['Z vlastných očí', 'First person'], close: ['Zblízka', 'Close'], high: ['Zhora', 'From above'] }[camera];
      this.hud.showBanner(tr('POHĽAD', 'VIEW'), tr(sk, en), 1100);
    } else if (code === 'KeyR') {
      const station = this.sound.cycleRadio();
      setSettings({ radio: this.sound.station });
      this.hud.showBanner(tr('RÁDIO GAJARY', 'RADIO GAJARY'), station, 1600);
    } else if (code === 'KeyH') {
      const bike = this.activeVehicle?.spec.bike;
      if (bike === 'bicycle' || bike === 'scooter') this.sound.playBell();
      else if (this.activeVehicle) this.sound.playHorn();
      else this.switchTorch();
    } else if (code === 'KeyN') {
      this.startMission();
    } else if (code === 'KeyK') {
      this.skipMission();
    } else if (code === 'KeyX') {
      if (this.bag.leave()) return;
      if (this.match.running) this.abandonMatch();
      else if (this.season.drilling) this.season.leave();
      else if (this.jobs.busy) this.jobs.stop();
      else if (this.fishing.active) this.fishing.stop();
      else if (this.activities.busy) this.activities.giveUp();
      else if (this.activities.forget()) return;
      else this.stopMission();
    } else if (code === 'KeyU') {
      if (!this.activeVehicle && !this.riding) this.activities.ring(this.playerPeds.state.x, this.playerPeds.state.z);
    } else if (code === 'Comma') {
      if (this.unbound && !this.bag.busy) this.tags.spray();
    } else if (code === 'Period') {
      this.dance();
    } else if (code === 'Enter') {
      this.online.openChat();
    } else if (code === 'KeyP') {
      if (this.online.isOpen()) this.online.close();
      else this.online.open();
    } else if (/^Digit[1-6]$/.test(code) && this.activities.range.on) {
      this.activities.range.choose(+code.slice(5) - 1);
    } else if (/^Digit[1-6]$/.test(code)) {
      this.online.say(+code.slice(5) - 1);
    } else if (code === 'KeyJ') {
      setSettings({ missionBox: !settings.missionBox });
    } else if (code === 'KeyY') {
      if (settings.survey) this.survey.open();
    } else if (code === 'KeyB') {
      document.exitPointerLock?.();
      void this.realityCheck.toggle();
    } else if (code === 'BracketLeft') {
      this.realityCheck.step(-1);
    } else if (code === 'BracketRight') {
      this.realityCheck.step(1);
    }
  }

  private nextWeather(): void {
    const weather = CHOICES[(CHOICES.indexOf(settings.weather) + 1) % CHOICES.length];
    setSettings({ weather });
    const [sk, en] = { auto: ['Podľa ročného obdobia', 'By season'], clear: ['Jasno', 'Clear'], clouds: ['Oblačno', 'Cloudy'], rain: ['Dážď', 'Rain'], snow: ['Sneh', 'Snow'] }[weather];
    this.hud.showBanner(tr('POČASIE', 'WEATHER'), tr(sk, en), 1300);
  }

  private look(dx: number, dy: number): void {
    if (this.activities.range.look(dx * 0.0026 * settings.sensitivity, dy * 0.0026 * settings.sensitivity)) return;
    const first = settings.camera === 'first';
    this.cameraYaw -= dx * 0.0026 * settings.sensitivity;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * 0.0022 * settings.sensitivity, first ? -1.35 : -0.35, first ? 1.4 : this.bag.flying.filming ? 1.52 : 1.25);
    this.sinceLook = 0;
  }

  /** Hide the cursor and let the mouse steer the camera; Esc gives it back. */
  private captureMouse(): void {
    if (!this.started || touchOn() || this.paused()) return;
    const dom = this.renderer.domElement;
    if (document.pointerLockElement === dom) return;
    // Refused right after Esc or in embedded pages: the view then follows the free cursor instead.
    const asked = dom.requestPointerLock?.() as unknown as Promise<void> | undefined;
    asked?.catch?.(() => document.body.classList.add('mouse-free'));
  }

  private board(v: Vehicle, stop: LineStop): void {
    this.riding = v;
    this.wantsOff = false;
    this.playerPeds.state.inVehicle = true;
    this.playerPeds.updatePlayerRiding(null);
    this.cameraYaw = v.yaw;
    this.sound.playChime();
    this.hud.showBanner(`${tr('AUTOBUS', 'BUS')} ${stop.no}`, `${stop.name} → ${stop.to} · ${tr('vystúpiš ďalším stlačením', 'press again to get off')}`, 2800);
  }

  /** Step out by the front door, on the right-hand side of the bus. */
  /** Where one stands after getting out at the left, `side` metres beside the middle and `on` metres ahead; on a bridge at the right, behind or in front if the railing is in the way. */
  private stepOut(v: Vehicle, side: number, on: number, r: number): { x: number; z: number } {
    const { world } = this, s = Math.sin(v.yaw), c = Math.cos(v.yaw), high = world.decks.at(v.x, v.z, v.y), end = v.spec.length / 2 + 0.7;
    const at = (u: number, w: number) => world.resolveCircleCollision(v.x + s * w + c * u, v.z + c * w - s * u, r, high);
    const left = at(-side, on);
    if (high < 1) return left;
    const up = (p: { x: number; z: number }): boolean => Math.abs(world.decks.at(p.x, p.z, high) - high) < 1;
    return [left, at(side, on), at(0, -end), at(0, end)].find(up) ?? { x: v.x, z: v.z };
  }

  private leaveBus(stop: LineStop | null): void {
    const v = this.riding;
    if (!v) return;
    this.riding = null;
    this.wantsOff = false;
    const col = this.stepOut(v, v.spec.width / 2 + 0.8, 4.6, 0.45);
    Object.assign(this.playerPeds.state, { x: col.x, y: this.world.decks.at(col.x, col.z, v.y), z: col.z, inVehicle: false, yaw: v.yaw - Math.PI / 2 });
    this.lastFoot = { x: col.x, z: col.z };
    if (stop) this.hud.showBanner(stop.name.toUpperCase(), tr(`${gendered('Vystúpil', 'Vystúpila')} si z autobusu`, 'You got off the bus'), 1800);
  }

  /** Bought at the station. */
  private ticket = false;

  private takeTrain(x: number, z: number): void {
    if (!this.ticket && this.cash < TICKET) return this.hud.showBanner(tr('LÍSTOK €2', 'A TICKET IS €2'), tr('Sprievodca čierneho pasažiera nezoberie', 'The conductor takes no fare dodgers'), 2200);
    const to = this.trains.enter(x, z);
    if (!to) return;
    if (!this.ticket) this.cash -= TICKET;
    this.ticket = false;
    this.stopMission();
    this.playerPeds.perch = this.trains.seat;
    this.sound.playChime();
    track('train');
    this.hud.showBanner(tr('VLAK', 'TRAIN'), `${this.town.name} → ${to}`, 2600);
  }

  /** The train, tram or raft the player is in. */
  private get onRails(): Trains | Trams | Raft | null {
    return this.trains.on ? this.trains : this.trams.on ? this.trams : this.raft.on ? this.raft : null;
  }

  private takeRaft(): void {
    if (this.cash < RAFT_FEE) return this.hud.showBanner(tr('CHÝBA TI NA RAFT', 'NOT ENOUGH FOR THE RAFT'), `€${RAFT_FEE}`, 1800);
    if (!this.raft.enter()) return;
    this.cash -= RAFT_FEE;
    this.stopMission();
    this.playerPeds.perch = this.raft.seat;
    this.playerPeds.perched = (body) => this.raft.paddle(body, 0);
    this.cameraYaw = this.raft.seat.rotation.y;
    track('raft');
  }

  /** Nobody asks for a ticket at the door of a tram. That comes later. */
  private blackRider = false;

  private takeTram(x: number, z: number): void {
    const t = this.trams.enter(x, z);
    if (!t) return;
    this.blackRider = !t.driven && this.cash < FARE;
    if (!t.driven && !this.blackRider) this.cash -= FARE;
    this.stopMission();
    this.playerPeds.perch = this.trams.seat;
    this.cameraYaw = this.trams.seat.rotation.y;
    track('tram', { drives: t.driven ? 1 : 0 });
    if (t.driven) {
      this.sound.playBell();
      this.addWanted(Math.min(3, this.wantedLevel + 2));
      return this.hud.showBanner(tr('ELEKTRIČKA JE TVOJA', 'THE TRAM IS YOURS'), tr('Plyn a brzda — zatáčať netreba', 'Throttle and brake — no steering needed'), 3000);
    }
    this.sound.playChime();
    this.hud.showBanner(`${tr('ELEKTRIČKA', 'TRAM')} ${t.no}`, this.blackRider ? tr('Bez lístka… len nech nejde revízor', 'No ticket… let us hope no inspector gets on') : `→ ${t.to}`, 2600);
  }

  /** The doors open at a stop, and sometimes an inspector gets on. */
  private tramStops(name: string, board: string): void {
    this.sound.playChime();
    if (!this.blackRider || Math.random() > 0.4) return this.hud.showBanner(name.toUpperCase(), `${tr('Smer', 'Towards')} ${board}`, 2000);
    this.blackRider = false;
    this.leaveTrain(true);
    this.cash = 0;
    this.sound.playGong();
    this.hud.showBanner(tr('REVÍZOR!', 'INSPECTOR!'), tr('„Cestovný lístok, prosím.“ Vzal ti aj posledné drobné a vysadil ťa', '“Ticket, please.” Took your last coins and put you out'), 3600);
  }

  /** Out of the train; `anyhow`: also while it is moving, because the player is taken somewhere else. */
  private leaveTrain(anyhow = false): void {
    const on = this.onRails;
    if (!on) return;
    if (!anyhow && on !== this.raft && !on.prompt(0, 0)) return this.hud.showBanner(on === this.trams ? tr('POČKAJ NA ZASTÁVKU', 'WAIT FOR THE STOP') : tr('POČKAJ NA STANICU', 'WAIT FOR THE STATION'), tr('Za jazdy sa nevystupuje', 'Nobody gets off while it is moving'), 1800);
    const to = on.leave()!;
    this.playerPeds.perch = null;
    this.playerPeds.perched = null;
    Object.assign(this.playerPeds.state, { x: to.x, z: to.z, yaw: to.yaw, y: this.world.floorHeight(to.x, to.z) });
    this.lastFoot = { x: to.x, z: to.z };
    this.cameraYaw = to.yaw;
  }

  /** F: whatever is at hand comes first, vehicles last. */
  private use(): void {
    const { x, z } = this.playerPeds.state;
    if (this.bag.flying.on) return this.bag.flying.land();
    if (this.bag.skating.busy) return;
    if (this.activities.home.busy) return void this.activities.use(x, z, 0, false);
    if (this.onRails) return this.leaveTrain();
    if (this.playerPeds.lying || this.playerPeds.isClimbing) return;
    if (!this.activeVehicle && !this.riding) {
      if (this.trains.prompt(x, z)) return this.takeTrain(x, z);
      if (this.trams.prompt(x, z)) return this.takeTram(x, z);
      if (this.raft.prompt(x, z)) return this.takeRaft();
      if (this.match.benched) return this.season.cheer();
      if (this.playerPeds.perch) return void this.activities.use(x, z, 0, false);
      if (this.bag.skating.use(x, z)) return;
      if (this.season.use(x, z) || (this.playerPeds.depth < 0.5 && this.jobs.use(x, z))) return;
      if (this.match.nearSignUp(x, z)) return this.tables.open(this.friendsMatch);
      if (this.glory > 0) return this.celebrate();
      if (this.match.running) return this.withBall(x, z) ? this.longPass() : this.tackle();
      if (this.fishing.active) return this.pullRod();
      const sleeper = this.playerPeds.sleeper(x, z);
      if (sleeper) return this.playerPeds.wake(sleeper);
      const dog = this.animals.dogAt(x, z);
      if (dog) {
        deed('dog');
        return this.animals.pet(dog);
      }
      if (this.activities.daily.use(x, z)) return;
      const spot = this.fishingSpot();
      if (spot) return this.castRod(spot);
      // Out of the water one can only climb into a boat
      if (this.playerPeds.depth > 0.5 && !this.vehicleSystem.findNearestVehicle(x, z, 4)?.spec.boat) return;
      if (this.activities.use(x, z, this.playerPeds.state.yaw, this.vehicleSystem.findNearestVehicle(x, z, 6) !== null)) return;
      const free = !this.vehicleSystem.findNearestVehicle(x, z, 5.5, this.playerPeds.state.y);
      if (this.football.held && free) return this.longPass();
      const other = free ? this.opponent() : null;
      if (other) return this.challenge(other);
      if (free && this.activities.snow.use(x, z)) return;
    }
    if (this.aloft) return this.hud.showBanner(tr('TERAZ NIE!', 'NOT NOW!'), tr('Najprv pristaň na zemi', 'Land on the ground first'), 1600);
    this.toggleEnterExitVehicle();
  }

  /** Where the float would land if the player cast now; `null` away from the water and beside a vehicle. */
  private fishingSpot(): { x: number; z: number } | null {
    const { x, z } = this.playerPeds.state;
    if (this.playerPeds.depth > 0.4 || this.vehicleSystem.findNearestVehicle(x, z, 2)) return null;
    return this.world.lakes.cast(x, z, this.cameraYaw);
  }

  private castRod(at: { x: number; z: number }): void {
    const s = this.playerPeds.state;
    s.yaw = Math.atan2(at.x - s.x, at.z - s.z);
    this.fishing.cast(at.x, at.z, s);
    this.sound.playReel();
  }

  /** What happens at the other end of the line. */
  private angle(dt: number, reeling: boolean): void {
    const { fishing, sound } = this, { at } = fishing, s = this.playerPeds.state;
    const event = fishing.update(dt, reeling);
    if (event === 'splash') {
      sound.playSplash(0.2);
      this.waterLife.ripples.add(at.x, at.z, 0.8);
    } else if (event === 'bite') {
      sound.playSplash(0.45);
      navigator.vibrate?.([60, 40, 60]);
    } else if (event === 'run') {
      sound.playReel();
      sound.playSplash(0.35);
      navigator.vibrate?.(90);
    } else if (event === 'lost') this.hud.showBanner(tr('UŠLA!', 'IT GOT AWAY!'), tr('Nabudúce potiahni skôr', 'Pull sooner next time'), 1500);
    else if (event === 'snapped') {
      sound.playPunch(false);
      this.hud.showBanner(tr('VLASEC PRASKOL!', 'THE LINE SNAPPED!'), tr('Keď ryba ťahá, prestaň navíjať', 'Stop winding while the fish pulls'), 2400);
    } else if (event === 'off') this.hud.showBanner(tr('VYVLIEKLA SA!', 'IT SLIPPED THE HOOK!'), tr('Vlasec nesmie byť voľný', 'Do not let the line go slack'), 2400);
    else if (event === 'caught') this.land();
    if (fishing.phase !== 'fight') return;
    // The angler turns with the fish
    s.yaw += Math.atan2(Math.sin(Math.atan2(fishing.at.x - s.x, fishing.at.z - s.z) - s.yaw), Math.cos(Math.atan2(fishing.at.x - s.x, fishing.at.z - s.z) - s.yaw)) * Math.min(1, dt * 4);
    if ((reeling || fishing.running) && (this.click -= dt) <= 0) {
      this.click = fishing.running ? 0.26 : 0.34;
      sound.playReel();
    }
  }

  /** The strip at the top while a fish is on the hook: the mark has to stay in the green. */
  private fishPanel(): PanelState | null {
    const { fishing } = this;
    if (fishing.phase !== 'fight') return null;
    const key = touchOn() ? '{reel}' : '[F]', low = 0.12, high = LIMIT, mid = (low + high) / 2;
    return {
      title: `${tr('Ryba na háčiku', 'Fish on the hook')}`, line: `${fishing.far.toFixed(1)} m`,
      note: fishing.running ? tr('Ťahá! Pusti a nechaj ju ísť', 'It pulls! Let go and let it run') : `${tr('Drž a navíjaj', 'Hold to wind in')}: ${key}`,
      gauge: { mark: Math.max(-1, Math.min(1, (fishing.tension - mid) / 0.5)), zone: (high - low) / 2 / 0.5, ready: true },
    };
  }

  private pullRod(): void {
    const early = this.fishing.phase === 'cast' || this.fishing.phase === 'wait';
    if (this.fishing.pull()) this.sound.playSplash(0.5);
    if (early) this.sound.playReel();
  }

  /** Out of the water: now one sees what it is. */
  private land(): void {
    const got = this.fishing.prey;
    if (!got) return;
    const { species, kg, euros } = got, { at } = this.fishing;
    this.sound.playSplash(0.8);
    this.waterLife.ripples.add(at.x, at.z, 1.8, 1.8);
    const weight = `${kg.toLocaleString(settings.lang === 'en' ? 'en-GB' : 'sk-SK', { minimumFractionDigits: 2 })} kg`;
    if (!euros) {
      this.hud.showBanner(tr(species.sk, species.en).toUpperCase(), species.price ? tr(`${weight} — pustíš ju späť`, `${weight} — back into the water`) : tr('Aj to sa stáva. Skús to znova!', 'It happens. Try again!'), 2400);
      return;
    }
    this.cash += euros;
    this.sound.playPickup();
    const record = this.fishing.caught > 1 && kg === this.fishing.best ? ` • ${tr('REKORD!', 'YOUR BEST!')}` : '';
    this.hud.showBanner(`${tr(species.sk, species.en).toUpperCase()}`, `${weight} • + €${euros}${record}`, 2800);
  }

  /** Out of the boat onto a jetty if there is one, else onto the bank, else into the water. */
  private ashore(v: Vehicle): { x: number; z: number } {
    const { world } = this;
    let bank: { x: number; z: number } | null = null;
    for (let r = 1.4; r < 5; r += 0.4) for (let i = 0; i < 20; i++) {
      const a = v.yaw + (i / 20) * Math.PI * 2, x = v.x + Math.sin(a) * r, z = v.z + Math.cos(a) * r, deck = world.onDeck(x, z);
      if (!deck && (bank || world.lakes.depth(x, z) > 0)) continue;
      if (world.resolveCircleCollision(x, z, 0.35, world.floorHeight(x, z), 'enter').hit) continue;
      if (deck) return { x, z };
      bank = { x, z };
    }
    return bank ?? { x: v.x - Math.cos(v.yaw) * 1.5, z: v.z + Math.sin(v.yaw) * 1.5 };
  }

  /** What a taxi asks for the way to the goal on the map; `null` without a goal, or without the money. */
  private get fare(): number | null {
    if (!this.navigator.goal || this.activeVehicle || this.riding || this.wantedLevel > 0) return null;
    const euros = fareFor(this.navigator.left);
    return this.navigator.left > 60 && this.cash >= euros ? euros : null;
  }

  /** In at the back and out at the goal: nobody has to watch the way, but it takes its time. */
  private takeTaxi(): void {
    const { goal, left } = this.navigator, euros = this.fare;
    if (!goal || euros === null || this.activities.home.busy) return;
    this.stopMission();
    this.sound.playPickup();
    this.activities.home.fade(() => {
      this.cash -= euros;
      this.dayNight.set(this.dayNight.hour + hoursFor(left));
      // Set down at the edge of the street, on the side of the house
      const on = this.world.index.nearestRoad(goal.x, goal.z, 60, (r) => r.drivable), d = on ? Math.hypot(goal.x - on.x, goal.z - on.z) || 1 : 1, k = on ? Math.min(1, (on.road.width / 2 + 0.7) / d) : 0;
      const to = on ? this.world.resolveCircleCollision(on.x + (goal.x - on.x) * k, on.z + (goal.z - on.z) * k, 0.5) : this.world.resolveCircleCollision(goal.x, goal.z, 0.5);
      Object.assign(this.playerPeds.state, { x: to.x, y: this.world.floorHeight(to.x, to.z), z: to.z, yaw: Math.atan2(goal.x - to.x, goal.z - to.z) });
      this.cameraYaw = this.playerPeds.state.yaw;
      this.lastFoot = { x: to.x, z: to.z };
      this.navigator.stop();
      track('taxi');
      this.hud.showBanner('BOLT', `${goal.label} • - €${euros} • ${tr('Päť hviezdičiek!', 'Five stars!')}`, 3000);
    });
  }

  /** Into an underground car park and out of it, by car or on foot. */
  private useRamp(x: number, z: number): void {
    const { world, playerPeds: { state } } = this, v = this.activeVehicle;
    if (v?.rotor || !world.cellars.length || this.riding || this.onRails || this.activities.home.busy || this.playerPeds.arrested !== null) return;
    for (const c of world.cellars) for (const [from, to, below] of [[c.gate, c.foot, true], [c.foot, c.gate, false]] as const) {
      const dx = x - from.x, dz = z - from.z, s = Math.sin(from.yaw), k = Math.cos(from.yaw), out = dx * s + dz * k;
      if (Math.abs(dx * k - dz * s) > 2.3 || out < -1 || out > (v ? v.spec.length / 2 + 1.2 : 1.1)) continue;
      const yaw = v && v.speed < -0.2 ? v.yaw + Math.PI : (v?.yaw ?? state.yaw);
      if (Math.sin(yaw) * s + Math.cos(yaw) * k > -0.4) continue;
      if (v && below && (v.spec.width > 2.25 || v.spec.height > 2.4 || v.spec.length > 6)) {
        v.speed = 0;
        return void this.hud.showBanner(tr('TAM SA NEZMESTÍŠ', 'YOU WILL NOT FIT'), tr('Garáž je len pre autá do výšky 2,4 m', 'The car park is only for cars up to 2.4 m high'), 2400);
      }
      if (v) v.speed = 0;
      this.activities.home.fade(() => {
        const far = v ? v.spec.length / 2 + 2.2 : 2, at = { x: to.x + Math.sin(to.yaw) * far, z: to.z + Math.cos(to.yaw) * far };
        if (v) {
          Object.assign(v, { ...at, yaw: to.yaw, speed: 2.5, lateralSpeed: 0, vy: 0, y: world.groundUnder(at.x, at.z) });
          v.ground.x = NaN;
        }
        Object.assign(state, { ...at, yaw: to.yaw, vy: 0, y: world.floorHeight(at.x, at.z) });
        this.cameraYaw = to.yaw;
        this.lastFoot = at;
        world.cull(at.x, at.z, true);
        if (below) track('garage');
        this.hud.showBanner(below ? tr(c.sk, c.en).toUpperCase() : tr('SPÄŤ NA SVETLE', 'BACK IN THE LIGHT'), below ? tr('Zelená šípka VÝJAZD vedie von, výťah hore do obchodov', 'The green sign VÝJAZD leads out, the lift goes up to the shops') : tr(c.sk, c.en), 2600);
      });
      return;
    }
  }

  /** In the air, or on a roof: nobody on the ground has anything to do with the player then. */
  private get aloft(): boolean {
    return this.activeVehicle !== null && this.vehicleSystem.airborne(this.activeVehicle);
  }

  /** What the pilot has to know: how high, and which keys go up and down. */
  private flightSays(v: Vehicle): string {
    if (v.rotor!.spool < 0.92) return tr('Rotor sa roztáča…', 'The rotor is spinning up…');
    if (spent(v)) return tr('Motor dohorieva — pristaň!', 'The engine is giving up — land!');
    const keys = touchOn() ? tr('↑ hore · ↓ dole', '↑ up · ↓ down') : tr('[Space] hore · [Q] dole', '[Space] up · [Q] down');
    return this.aloft ? `${Math.round(v.y)} m · ${keys}` : `${keys} · ${touchOn() ? '' : '[F] '}${tr('Vystúpiť', 'Get out')}`;
  }

  /** Over the edge of the map the next place begins; where nobody has drawn one, the helicopter stays. */
  private flyOn(v: Vehicle): void {
    const [w, n, e, s] = this.town.area, dx = v.x < w + 4 ? -1 : v.x > e - 4 ? 1 : 0, dz = v.z < n + 4 ? -1 : v.z > s - 4 ? 1 : 0;
    if (!dx && !dz) return;
    const x = v.x + dx * 24, z = v.z + dz * 24, to = this.leaving ? null : beyond(x, z, this.town.id);
    if (to && v.hp > 0 && !spent(v)) return this.travel(to, 'air', 0.3, { air: { x, y: Math.max(25, v.y), z, yaw: v.yaw } });
    v.x = THREE.MathUtils.clamp(v.x, w + 4, e - 4);
    v.z = THREE.MathUtils.clamp(v.z, n + 4, s - 4);
    if (this.leaving || this.edgeSaid > performance.now()) return;
    this.edgeSaid = performance.now() + 5000;
    this.hud.showBanner(tr('TU SA MAPA KONČÍ', 'THE MAP ENDS HERE'), tr('Ďalej zatiaľ nikto nič nenakreslil. Otoč to.', 'Nobody has drawn anything beyond yet. Turn round.'), 2400);
  }

  /** Moving staircases carry whoever stands on them. */
  private moveOnBelt(dt: number): void {
    const { state } = this.playerPeds, { world } = this;
    for (const b of world.belts) {
      const dx = state.x - b.x, dz = state.z - b.z, s = Math.sin(b.yaw), c = Math.cos(b.yaw);
      if (Math.abs(dx * c - dz * s) > b.hw || Math.abs(dx * s + dz * c) > b.hd || this.playerPeds.perch) continue;
      const floor = world.floorHeight(state.x, state.z, state.y);
      // Not below it, and not in the middle of a jump
      if (floor < 0.2 || Math.abs(state.y - floor) > 0.3) continue;
      state.x += s * b.pace * dt;
      state.z += c * b.pace * dt;
    }
  }

  private toggleEnterExitVehicle(): void {
    if (this.playerPeds.arrested !== null) return;
    if (this.riding) {
      const stop = this.bus.stoppedAt(this.riding);
      if (stop) return this.leaveBus(stop);
      this.wantsOff = !this.wantsOff;
      this.sound.playChime();
      this.hud.showBanner(
        this.wantsOff ? tr('ZASTAVÍ!', 'STOP REQUESTED') : tr('IDEŠ ĎALEJ', 'STAYING ON'),
        `${tr('Ďalšia zastávka', 'Next stop')}: ${this.bus.nextStop(this.riding)?.name ?? ''}`, 1600);
      return;
    }
    if (this.activeVehicle) {
      // Exit vehicle to left side
      const v = this.activeVehicle;
      // Left where it stops, free to take again
      this.vehicleSystem.park(v);
      const col = v.spec.boat ? this.ashore(v) : this.stepOut(v, v.spec.width * 0.9 + 0.6, 0, 0.6);
      this.playerPeds.state.x = col.x;
      this.playerPeds.state.z = col.z;
      this.playerPeds.state.y = this.world.lakes.under(col.x, col.z) && !this.world.onDeck(col.x, col.z, v.y) ? 0 : this.world.floorHeight(col.x, col.z, v.y);
      this.playerPeds.state.inVehicle = false;
      this.activeVehicle = null;
      return;
    }

    const coach = this.vehicleSystem.busBeside(this.playerPeds.state.x, this.playerPeds.state.z, 2.6);
    const at = coach && this.bus.stoppedAt(coach);
    if (coach && at) return this.board(coach, at);

    if (this.carjack.on) return;
    const nearest = this.vehicleSystem.findNearestVehicle(
      this.playerPeds.state.x,
      this.playerPeds.state.z,
      6.0,
      this.playerPeds.state.y
    );
    if (this.vehicleSystem.taxiAt(nearest) && this.fare) return this.takeTaxi();
    if (nearest && manned(nearest)) {
      this.sinceLook = 99;
      this.carjack.start(nearest);
    } else if (nearest) this.takeWheel(nearest, nearest.parked);
  }

  /** The seat is empty, and the player gets into it. */
  private takeWheel(nearest: Vehicle, stolen: boolean): void {
    nearest.isPlayer = true;
    nearest.parked = false;
    if (stolen && !nearest.spec.dirt && !nearest.spec.boat && nearest.spec.kind !== 'tractor') deed('theft');
    nearest.aiRoad = undefined; // Player hijacked it!
    if (nearest.spec.bike) nearest.mounted = 0;
    this.activeVehicle = nearest;
    this.playerPeds.state.inVehicle = true;
    this.sound.playPickup();
    if (nearest.isPolice) {
      this.wantedLevel = Math.max(this.wantedLevel, 2);
      this.missionStars = 0;
      this.wantedDecayTimer = 30;
      this.hud.showBanner(tr('UKRADNUTÉ POLICAJNÉ AUTO!', 'STOLEN POLICE CAR!'), tr('POLÍCIA SR ťa prenasleduje!', 'The Slovak police are after you!'), 2600);
    } else {
      const keys = !touchOn();
      const tip = nearest.spec.bike === 'bicycle' ? tr('Šliapeš po Gajaroch', 'Pedalling through Gajary') + (keys ? tr(' — W = pedále', ' — W = pedals') : '')
        : nearest.spec.bike === 'scooter' ? tr('Ticho a rýchlo', 'Quick and quiet') + (keys ? tr(' — W = plyn, Space = brzda', ' — W = throttle, Space = brake') : '')
        : nearest.spec.bike ? tr('Drž sa!', 'Hold on!') + (keys ? tr(' W = plyn, Space = brzda', ' W = throttle, Space = brake') : '')
        : nearest.spec.boat ? tr('Hore-dolu Moravou. Čln nemá brzdy.', 'Up and down the Morava. A boat has no brakes.') + (keys ? tr(' W = plyn, S = spiatočka', ' W = throttle, S = reverse') : '')
        : nearest.spec.dirt ? tr('Voľná jazda! Na hline sa kĺže.', 'Free driving! Clay is slippery.') + (keys ? tr(' Space = ručná brzda', ' Space = handbrake') : '')
        : nearest.tank ? tr('Pohľad = veža.', 'Look = turret.') + (keys ? tr(' [Q] alebo ľavé tlačidlo = výstrel', ' [Q] or left button = fire') : tr(' {shell} = výstrel', ' {shell} = fire'))
        : nearest.rotor ? (keys ? tr('[Space] hore, [Q] dole, W a S dopredu a dozadu', '[Space] up, [Q] down, W and S forward and back') : tr('↑ hore, ↓ dole, páčka = smer', '↑ up, ↓ down, stick = direction'))
        : nearest.spec.kind === 'bus' ? tr('Dvanásť metrov — pozor v zákrutách', 'Twelve metres long — mind the corners')
        : tr('Plný plyn po Gajaroch!', 'Full throttle through Gajary!') + (keys ? ' [Space = Drift]' : '');
      this.hud.showBanner(vehicleName(nearest), stolen && !nearest.spec.dirt ? `${tr('Ukradnuté!', 'Stolen!')} ${tip}` : tip, nearest.tank || nearest.rotor ? 4200 : 1900);
      if (nearest.tank) this.addWanted(1);
      if (nearest.rotor && stolen) this.addWanted(3);
    }
  }

  /** Whom the match is against. */
  private get guests(): string {
    return this.match.rival?.name ?? tr('Hostia', 'Guests');
  }

  /** Behind the wheel at once, wherever the player was. */
  private climbInto(v: Vehicle): void {
    this.stopMission();
    v.isPlayer = true;
    v.parked = false;
    this.activeVehicle = v;
    Object.assign(this.playerPeds.state, { x: v.x, z: v.z, yaw: v.yaw, inVehicle: true });
    this.cameraYaw = v.yaw;
    this.sinceLook = 99;
  }

  private jobHost(): JobHost {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const game = this;
    return {
      world: this.world, vehicles: this.vehicleSystem, peds: this.playerPeds,
      get day() { return game.dayNight.day; },
      get hour() { return game.dayNight.hour; },
      get vehicle() { return game.activeVehicle; },
      get free() { return !game.activeVehicle && !game.riding && !game.playerPeds.lying && game.playerPeds.arrested === null; },
      get occupied() { return game.match.running || game.season.drilling || game.activities.busy || game.missions.activeMission !== null || game.wantedLevel > 0; },
      earn: (euros) => (this.cash += euros),
      banner: (title, text, ms) => this.hud.showBanner(title, text, ms),
      sound: (what) => ({ done: () => this.sound.playMissionComplete(), lost: () => this.sound.playLost(), chime: () => this.sound.playChime(), doorbell: () => this.sound.playDoorbell(), thud: () => this.sound.playThud(), heave: () => this.sound.playHeave(), pickup: () => this.sound.playPickup() })[what](),
      board: (v) => this.climbInto(v),
      lead: (to) => (to ? this.navigator.start(to, this.playerPeds.state, !this.activeVehicle) : this.navigator.stop()),
      track,
    };
  }

  private seasonHost(): SeasonHost {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const game = this;
    return {
      home: game.town.home,
      get day() { return game.dayNight.day; },
      get hour() { return game.dayNight.hour; },
      get drink() { return game.activities.drinking.level + (game.activities.ape === null ? 0 : 2); },
      get free() { return !game.activeVehicle && !game.riding && !game.playerPeds.lying && game.playerPeds.arrested === null; },
      earn: (euros) => (this.cash += euros),
      banner: (title, text, ms) => this.hud.showBanner(title, text, ms),
      sound: (what) => ({ done: () => this.sound.playMissionComplete(), lost: () => this.sound.playLost(), chime: () => this.sound.playChime(), whistle: () => this.sound.playWhistle(), clap: () => this.sound.playCrowd('goal', 6) })[what](),
      jump: (days, hour) => this.dayNight.jump(days, hour),
      enter: (at) => this.enterPitch(at, 0),
      dress: (kit) => this.playerPeds.changePlayer(kit ? HOME_KIT : undefined),
      place: (x, z, yaw) => {
        Object.assign(this.playerPeds.state, { x, y: 0, z, yaw });
        this.lastFoot = { x, z };
        this.cameraYaw = yaw;
      },
      track,
    };
  }

  /** On foot, on the feet, and nothing else going on: the hands are free for a board or a drone. */
  private get unbound(): boolean {
    const p = this.playerPeds;
    return !this.activeVehicle && !this.riding && !p.lying && !p.chair && !p.perch && p.arrested === null && this.knockedOut <= 0 && !this.match.running && !this.season.drilling && !this.activities.busy && !this.activities.winter.skating && !this.fishing.active && !this.duel.running;
  }

  private packBag(): Backpack {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const game = this, { sound } = this;
    this.tags = new Tags(this.world, this.playerPeds, this.tables, {
      get wantedLevel() { return game.wantedLevel; },
      get night() { return game.dayNight.night; },
      get yaw() { return game.cameraYaw; },
      addWanted: (stars) => this.addWanted(stars),
      banner: (title, text, ms) => this.hud.showBanner(title, text, ms),
      sound: (what) => ({ shake: () => sound.playSpray(true), spray: () => sound.playSpray(false), beep: () => sound.playBeep(false) })[what](),
      track,
    });
    this.scene.add(this.tags.group);
    const bag = new Backpack(this.world, this.playerPeds, this.tables, {
      earn: (euros) => (this.cash += euros),
      banner: (title, text, ms) => this.hud.showBanner(title, text, ms),
      sound: (what) => ({
        pop: () => sound.playBoard('pop'), land: () => sound.playBoard('land'), grind: () => sound.playClack(0), trick: () => sound.playSwish(), bail: () => sound.playThud(), push: () => sound.playStep('road', false),
        done: () => sound.playMissionComplete(), beep: () => sound.playBeep(true), lace: () => sound.playPickup(),
      })[what](),
      rolling: (speed, rough) => sound.setWheels(speed, rough),
      held: () => this.keys.has('KeyF') || this.keys.has('KeyE') || this.touch.held('use'),
      place: (x, z, yaw) => {
        Object.assign(this.playerPeds.state, { x, z, yaw });
        this.cameraYaw = yaw;
        this.lastFoot = { x, z };
      },
      track,
    }, {
      get cash() { return game.cash; },
      set cash(v) { game.cash = v; },
      get windy() { return game.weather.rain > 0.2 || game.weather.snow > 0.2 ? 1.6 : 0.5; },
      banner: (title, text, ms) => this.hud.showBanner(title, text, ms),
      sound: (what) => ({ crash: () => sound.playCrash(0.4), shutter: () => sound.playPiece(true), done: () => sound.playMissionComplete(), beep: () => sound.playBeep(false) })[what](),
      hum: (volume, effort) => sound.setRotors(volume, effort),
      track,
    }, () => this.unbound, () => [
      {
        id: 'torch', icon: 'torch', key: 'H', name: tr('Baterka', 'Torch'), what: tr('Po zotmení, keď obec šetrí na lampách.', 'For after dark, when the municipality saves on street lamps.'),
        button: this.torch.on ? tr('Zhasnúť', 'Switch off') : tr('Zasvietiť', 'Switch on'), use: () => this.switchTorch(),
      },
      { id: 'spray', icon: 'spray', key: ',', name: tr('Spreje', 'Spray cans'), what: tr('Tvoj podpis na stene ostane navždy. Svedkovia tiež.', 'Your name stays on the wall for ever. So do the witnesses.'), button: tr('Vybrať nápis', 'Choose a tag'), use: () => this.tables.open(this.tags) },
      { id: 'dance', icon: 'dance', key: '.', name: tr('Tanec', 'Dance'), what: tr('Zakaždým iný. Dedina sa zabaví, ty sa zapotíš.', 'A different one each time. The village has fun, you work up a sweat.'), button: tr('Zatancovať', 'Dance'), use: () => this.dance() },
      ...(this.playerPeds.figure.style.tank ? [{ id: 'flex', icon: 'muscle', key: '', name: 'Biceps', what: tr('Dva kusy. Nosíš ich stále so sebou.', 'Two of them. You carry them everywhere.'), button: tr('Ukázať', 'Show off'), use: () => void this.playerPeds.flex() }] : []),
    ]);
    this.scene.add(bag.group);
    return bag;
  }

  /** What gates, pub and race may do with the game. */
  private host(): ConstructorParameters<typeof Activities>[4] {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const game = this;
    return {
      get cash() { return game.cash; },
      set cash(v) { game.cash = v; },
      get wantedLevel() { return game.wantedLevel; },
      get hour() { return game.dayNight.hour; },
      get day() { return game.dayNight.day; },
      get wet() { return game.sinceSwim < 25; },
      get sky() { return game.weather.snow > 0.2 ? 'snow' : game.weather.rain > 0.2 ? 'rain' : 'dry'; },
      get cover() { return game.weather.cover; },
      get clouds() { return game.weather.sky; },
      get match() { return game.match; },
      get free() { return !game.activeVehicle && !game.riding && !game.playerPeds.lying && game.playerPeds.arrested === null; },
      get occupied() { return game.match.running || game.season.drilling || game.missions.activeMission !== null || game.wantedLevel > 0 || game.playerPeds.arrested !== null || game.knockedOut > 0; },
      setHour: (h) => this.dayNight.set(h),
      banner: (title, text, ms) => this.hud.showBanner(title, text, ms),
      addWanted: (stars) => this.addWanted(Math.max(stars, this.wantedLevel)),
      dress: () => this.avatar.open(),
      ticket: () => (this.ticket = true),
      forgive: () => {
        const wanted = this.wantedLevel > 0;
        this.wantedLevel = this.missionStars = 0;
        this.playerPeds.forgive();
        return wanted;
      },
      board: (v) => this.climbInto(v),
      alight: () => {
        if (this.match.running || this.playerPeds.arrested !== null || this.playerPeds.lying || this.knockedOut > 0) return false;
        this.leaveBus(null);
        this.leaveTrain(true);
        if (this.activeVehicle) this.toggleEnterExitVehicle();
        return true;
      },
      challenge: () => this.tables.open(this.duelTable),
      duel: (foe, ended) => this.fightWith(foe, ended),
      place: (x, z, yaw) => {
        Object.assign(this.playerPeds.state, { x, y: 0, z });
        if (yaw !== undefined) this.playerPeds.state.yaw = this.cameraYaw = yaw;
      },
      track,
    };
  }

  /** Where the player is and what they are doing, for the others. */
  private whereabouts(): Place {
    const s = this.playerPeds.state, v = this.activeVehicle ?? this.riding;
    const mode = this.riding ? Mode.bus : v ? Mode.vehicle : this.playerPeds.lying ? Mode.lying : this.playerPeds.chair ? Mode.seated : this.playerPeds.swimming ? Mode.water : Mode.foot;
    return { x: s.x, y: s.y, z: s.z, yaw: s.yaw, speed: v ? v.speed : this.stride, mode, car: v ? v.spec.kind : '', colour: v ? (v.coat ?? v.bodyMat.color.getHex()) : 0 };
  }

  /** Speed on foot, metres per second. */
  private stride = 0;

  private addWanted(stars: number): void {
    const before = this.wantedLevel;
    this.wantedLevel = Math.min(5, Math.max(before, stars));
    if (this.wantedLevel > before) deed('crime');
    this.missionStars = 0;
    this.wantedDecayTimer = 26;
  }

  private animate = (): void => {
    requestAnimationFrame(this.animate);
    const real = this.clock.getDelta();
    this.hitStop = Math.max(0, this.hitStop - real);
    const dt = Math.min(0.05, real) * (this.hitStop > 0 ? 0.12 : 1);
    this.keepPace(real);
    const elapsed = this.clock.elapsedTime;

    if (!this.started) {
      // Scenic orbiting preview over real Kostol Zvestovania Pána & Hlavná ulica!
      const ang = elapsed * 0.14;
      const mid = this.middle;
      this.camera.position.set(mid.x + Math.sin(ang) * 95, 42, mid.z + Math.cos(ang) * 95);
      this.camera.lookAt(mid.x, 12, mid.z + 4);
      this.world.updateVisuals(elapsed);
      this.world.cull(mid.x, mid.z);
      this.dayNight.update(dt * 0.2, elapsed, mid, null);
      this.weatherNow(dt, elapsed);
      this.draw();
      return;
    }

    if (!this.paused()) {
      this.updateSimulation(dt, elapsed);
      this.updates.update(dt, this.quiet);
    } else {
      this.sound.hush();
      this.touch.release();
      this.stride = 0;
    }
    // The others go on while a window is open here
    this.online.update(dt);

    this.updateCamera(dt);
    this.shake(real);
    this.swim();
    this.camera.updateMatrixWorld();
    if (!this.paused()) this.weatherNow(dt, elapsed);
    this.world.land?.raise(this.camera, this.ahead());
    this.bubbles.update(this.cameraSnapTarget ? [] : [...this.playerPeds.speeches(), ...this.riders.speeches(this.playerPeds.state), ...this.drivers.speeches(this.playerPeds.state), ...this.animals.speeches(), ...[...this.match.labels()].map((l) => ({ x: l.x, y: 2.1, z: l.z, text: l.name })), ...this.season.speeches(this.playerPeds.state), ...this.jobs.speeches(this.playerPeds.state), ...this.activities.speeches(this.playerPeds.state), ...this.online.speeches(this.playerPeds.state)], this.camera, this.world.land);
    this.world.cull(this.camera.position.x, this.camera.position.z);
    this.draw();
  };

  /** The weather, around wherever the camera is now. */
  private weatherNow(dt: number, elapsed: number): void {
    const { weather: w, dayNight: d } = this, room = d.indoors, wheel = (this.activeVehicle !== null && !this.activeVehicle.spec.bike && !this.activeVehicle.spec.open) || this.riding !== null;
    w.update(dt, elapsed, d.day, d.hour, this.camera.position, 1 - d.night, room, wheel && settings.camera === 'first');
    Object.assign(d.weather, { sky: w.sky, cloud: w.cloud, falling: Math.max(w.rain * 0.7, w.snow), cover: w.cover });
    d.lanterns = [...this.activities.feasts.lanterns, ...this.activities.daily.lamps, ...this.activities.graves.lamps];
    this.shine();
    // No flashing for whoever has asked the system for a calm picture
    d.flash = this.activities.feasts.flash * (this.calm.matches ? 0.2 : 1);
    climate.rain = w.rain;
    climate.winter = w.snow > 0.1 || w.cover > 0.4;
    this.world.setSeason(w.cover > 0.5 ? 'winter' : feastOn(d.day).season);
    this.vehicleSystem.grip = w.grip;
    this.sound.setRain(w.rain * (room || wheel ? 0.4 : 1));
    this.hud.updateWeather(SIGN[w.sky], settings.weather === 'auto');
  }

  private readonly torch = new Torch();

  /** H on foot, the button at night, or out of the backpack. */
  private switchTorch(): void {
    if (this.riding || this.activeVehicle) return;
    this.torch.on = !this.torch.on;
    this.sound.playBoard('pop');
    if (this.torch.on && this.dayNight.night < 0.2 && !this.dayNight.indoors) this.hud.showBanner(tr('BATERKA SVIETI', 'THE TORCH IS ON'), tr('Lenže je deň. Počkaj do večera.', 'But it is daytime. Wait for the evening.'), 1800);
  }

  /** The beam goes where the player faces, a little downwards, however the camera turns round them; through their own eyes where these look; whoever needs both hands puts the torch away meanwhile. */
  private shine(): void {
    const p = this.playerPeds, { x, y, z } = p.state, d = this.dayNight, first = settings.camera === 'first', down = first ? this.cameraPitch : 0.12;
    const lit = this.torch.on && !this.activeVehicle && !this.riding && !p.lying && !p.chair && !p.perch && p.arrested === null && p.depth < 0.6 && !p.guise && !p.carrying && !this.bag.busy;
    this.torch.carry(lit && !p.act ? p.figure : null);
    p.lit = lit ? down : null;
    if (!lit) return void (d.torch = null);
    const yaw = first ? this.cameraYaw : p.state.yaw, s = Math.sin(yaw), c = Math.cos(yaw);
    d.torch ??= { from: new THREE.Vector3(), to: new THREE.Vector3() };
    d.torch.from.set(x + s * 0.55 - c * 0.22, y + 1.25, z + c * 0.55 + s * 0.22);
    d.torch.to.set(x + s * 12 * Math.cos(down), y + 1.25 - 12 * Math.sin(down), z + c * 12 * Math.cos(down));
  }

  /** Engine, siren, steps and everything around. */
  private listen(dt: number, x: number, z: number, room: string | null, metres: number): void {
    const v = this.activeVehicle, chase = this.vehicleSystem.vehicles.filter((c) => c.isPolice && c !== v).map((c) => Math.hypot(c.x - x, c.z - z));
    const { load } = this.jobs.weeds, motor = motorOf(v, this.riding !== null);
    this.sound.update(motor ?? (load === null ? null : 'cutter'), motor ? (this.riding ?? v)?.speed ?? 0 : 3 + (load ?? 0) * 5, this.wantedLevel, Math.min(120, ...chase), this.activities.ambulance.siren(x, z));
    const now = { x, z, night: this.dayNight.night, hour: this.dayNight.hour, snow: this.weather.cover, rain: this.weather.rain, indoors: this.dayNight.indoors, room, crowd: this.activities.daily.supporters.noise({ x, z }) };
    this.ears.listen(dt, now, this.pub);
    if (!v && !this.riding && this.playerPeds.grounded && this.playerPeds.depth < 0.1 && !this.activities.winter.skating && !this.bag.skating.rider) this.ears.walk(metres, metres / dt, now);
  }

  private draw(): void {
    // Shadows are renewed every other frame: drawing them costs as much as half the picture
    this.renderer.shadowMap.autoUpdate = false;
    if (this.frame++ % 2 === 0) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    if (this.started) this.bag.flying.drawn(this.renderer.domElement, this.camera);
  }

  private updateSimulation(dt: number, elapsed: number): void {
    this.tune.update(dt, this.playerPeds.dancing && !this.activities.musical);
    buildPeople();
    this.world.updateVisuals(elapsed);
    if (this.serviceCooldown > 0) this.serviceCooldown -= dt;

    // Gather player inputs
    const stick = this.touch;
    const clamp = (v: number) => THREE.MathUtils.clamp(v, -1, 1);
    const fwd = clamp(stick.y + (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
                (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0));
    const steerInput = clamp(stick.x + (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
                       (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0));
    const space = this.keys.has('Space') || stick.jump;
    const shift = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || stick.run;
    stick.setMode(this.duel.running ? 'duel' : this.riding ? 'bus' : this.activeVehicle ? (this.activeVehicle.rotor ? 'heli' : 'car') : this.bag.flying.on ? 'drone' : 'foot');
    stick.mark('home', this.bag.flying.on && this.bag.flying.drone.homing);
    stick.offer('turbo', this.activities.race.running && this.activities.race.boosts);
    stick.offer('fire', Boolean(this.activeVehicle?.tank));
    stick.offer('torch', !this.activeVehicle && !this.riding && (this.torch.on || this.dayNight.night > 0.3));
    // Not in the middle of a brawl, a match or anything else that needs the thumb
    stick.offer('dance', !this.activeVehicle && !this.riding && !this.playerPeds.fighting && !this.match.running && !this.activities.busy && !this.fishing.active);
    if (this.duel.running) {
      const fierce: Hint = { use: 'muscle', text: tr('Špeciál', 'Special') };
      stick.face('use', this.duel.charged ? fierce : null, this.duel.charged);
      stick.face('jump', null);
      stick.face('fist', null);
      // The stick counts to the left like the A key
      this.duel.update(dt, -steerInput, fwd, space, this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || stick.held('block'));
      this.sound.update(null, 0, 0);
      this.jumpHeld = space;
      return;
    }
    if (space && !this.jumpHeld && this.activities.beer.contest) this.activities.gulp();
    if (space && !this.jumpHeld) this.activities.home.zap();
    if (space && !this.jumpHeld) {
      this.activities.feasts.heave();
      this.activities.daily.heave();
    }
    if (space && !this.jumpHeld) {
      this.activities.range.choose();
      this.season.cheer();
    }
    if (this.playerPeds.perch && !this.onRails) this.followRide(dt);
    else this.rideYaw = null;

    // Update Player on foot or Vehicle driving
    let playerX = this.playerPeds.state.x;
    let playerZ = this.playerPeds.state.z;
    let playerYaw = this.playerPeds.state.yaw;

    if (!this.activeVehicle && !this.riding) {
      // Nobody walks with a fish on the line; otherwise two steps and the line is wound in
      const fight = this.fishing.phase === 'fight';
      if (this.fishing.active && !fight && Math.hypot(fwd, steerInput) > 0.3 && this.fishing.phase !== 'landing') this.fishing.stop();
      // Walk relative to camera forward
      const stays = fight || this.activities.range.on || this.bag.flying.on;
      const moveZ = stays ? 0 : fwd;
      const moveX = stays ? 0 : steerInput;
      this.playerPeds.rivals = this.online.rivals(playerX, playerZ);
      const atFeet = this.football.held || (this.football.near(playerX, playerZ, 1.1) && this.playerPeds.state.y < 0.5);
      this.windUp(dt, space, atFeet);
      this.activities.winter.trigger(dt, space, space && !this.jumpHeld, this.cameraYaw);
      this.playerPeds.dribbling = this.football.held || this.activities.winter.held;
      this.playerPeds.faceCamera = settings.camera === 'first';
      this.playerPeds.updatePlayerOnFoot(dt, moveX, moveZ, shift, space && !stays && !atFeet && !this.activities.winter.game && !(this.jumpHeld && this.football.near(playerX, playerZ, 8)), this.cameraYaw);
      playerX = this.playerPeds.state.x;
      playerZ = this.playerPeds.state.z;
      playerYaw = this.playerPeds.state.yaw;
    }

    this.bag.skating.update(dt, this.unbound);
    this.bag.flying.update(dt, { ahead: fwd, side: steerInput, up: (space || stick.held('up') ? 1 : 0) - (this.keys.has('KeyQ') || stick.held('down') ? 1 : 0), fast: shift }, this.cameraYaw, this.unbound);
    this.jumpHeld = space;

    // Whom traffic and bus must not run over
    const onFoot = !this.activeVehicle && !this.riding;
    this.vehicleSystem.passenger = this.fare === null ? null : this.playerPeds.state;
    this.vehicleSystem.people = [...this.playerPeds.inStreet(onFoot), ...this.online.everybody()];
    this.bus.update(dt, { x: playerX, z: playerZ }, this.riding, {
      horn: () => this.sound.playHorn(),
      arrive: (v, stop) => {
        if (v !== this.riding) return;
        this.sound.playChime();
        if (this.wantsOff) this.leaveBus(stop);
        else this.hud.showBanner(stop.name.toUpperCase(), `${tr('Smer', 'Towards')} ${stop.to}`, 2000);
      },
      edge: (_, town, line) => {
        if (town) return this.travel(town, 'bus', this.town.links.find((l) => l.to === town)?.km ?? 3, { line });
        this.dayNight.set(this.dayNight.hour + 0.5);
      },
    });
    if (this.riding) {
      const v = this.riding;
      Object.assign(this.playerPeds.state, { x: v.x, y: 0, z: v.z, yaw: v.yaw });
      playerX = v.x;
      playerZ = v.z;
      playerYaw = v.yaw;
    }

    // The turret follows the look; from behind the tank one looks down at it, so level is a little below the horizon
    if (this.activeVehicle?.tank) aim(this.activeVehicle.tank, this.cameraYaw, (settings.camera === 'first' ? 0.02 : 0.27) - this.cameraPitch, dt);
    this.vehicleSystem.update(
      dt,
      elapsed,
      this.activeVehicle
        ? this.activities.race.locked ? { throttle: 0, steer: 0, handbrake: true } : { throttle: fwd, steer: clamp(steerInput + this.activities.drinking.drift * Math.min(1, Math.abs(this.activeVehicle.speed) / 6)), handbrake: space, lift: (space || stick.held('up') ? 1 : 0) - (this.keys.has('KeyQ') || stick.held('down') ? 1 : 0) }
        : null,
      { x: playerX, z: playerZ },
      this.wantedLevel,
      (intensity) => {
        this.sound.playCrash(intensity);
        // Nobody calls the police because of a tyre at the autocross or a boat in the reeds
        const v = this.activeVehicle, fun = v && (v.spec.boat || (v.spec.dirt && Math.hypot(v.x - PADDOCK.x, v.z - PADDOCK.z) < 450));
        if (intensity > 0.55 && !this.activities.race.running && !fun) {
          this.addWanted(Math.min(3, this.wantedLevel + 1));
        }
      }
    );
    if (onFoot) this.runDown(dt);
    this.useRamp(playerX, playerZ);
    if (onFoot) this.moveOnBelt(dt);
    this.trains.update(dt, this.playerPeds.state, onFoot && !this.playerPeds.perch && !this.playerPeds.lying);
    this.trams.update(dt, this.playerPeds.state, onFoot && !this.playerPeds.perch && !this.playerPeds.lying, fwd);
    this.cameraYaw += this.raft.update(dt, steerInput, fwd);
    const out = this.riding || this.onRails || this.activeVehicle?.spec.boat || this.activeVehicle?.rotor || this.playerPeds.arrested !== null || this.knockedOut > 0 ? null : this.world.exitAt(playerX, playerZ, this.world.land ? (this.activeVehicle ?? this.playerPeds.state).y : undefined);
    if (out) this.travel(out.link.to, 'road', out.link.km, { gate: { x: out.x, z: out.z } });
    if (this.activeVehicle?.rotor) this.flyOn(this.activeVehicle);
    this.impacts.update(dt);
    this.cannon.update(dt, this.activeVehicle);

    if (this.activeVehicle) {
      this.playerPeds.state.x = this.activeVehicle.x;
      this.playerPeds.state.y = this.activeVehicle.y;
      this.playerPeds.state.z = this.activeVehicle.z;
      this.playerPeds.state.yaw = this.activeVehicle.yaw;
      playerX = this.activeVehicle.x;
      playerZ = this.activeVehicle.z;
      playerYaw = this.activeVehicle.yaw;

      // Vehicle destroyed check
      if (this.activeVehicle.hp <= 0) {
        this.hud.showBanner(this.activeVehicle.spec.boat ? tr('ČLN ROZBITÝ!', 'BOAT WRECKED!') : this.activeVehicle.rotor ? tr('VRTUĽNÍK ZNIČENÝ!', 'HELICOPTER WRECKED!') : tr('AUTO ZNIČENÉ!', 'CAR WRECKED!'), this.activeVehicle.spec.boat ? tr('Ďalej už len pomaly alebo plávať', 'Slowly from here, or swim') : tr(`${gendered('Vystúpil', 'Vystúpila')} si na poslednú chvíľu — choď do RAJA PNEU!`, 'You got out just in time — go to RAJA PNEU!'), 3000);
        this.activeVehicle.hp = 12;
        this.toggleEnterExitVehicle();
      }
    }

    if (this.activeVehicle) {
      const v = this.activeVehicle, seat = seatOf(v);
      this.playerPeds.updatePlayerRiding(this.vehicleSystem.riderSeat(v), seat && settings.camera !== 'first' ? (body) => takeSeat(body, v, seat, elapsed) : null);
    }
    this.drivers.update(dt, { x: playerX, z: playerZ }, this.carjack.empties);

    this.riders.update(dt, { x: playerX, z: playerZ }, this.activeVehicle, () => {
      this.sound.playCrash(0.45);
      this.addWanted(Math.max(1, this.wantedLevel + 1));
      this.hud.showBanner(tr('POLÍCIA SR VOLANÁ!', 'POLICE CALLED!'), tr(`${gendered('Zrazil', 'Zrazila')} si jazdca — utekaj do RAJA PNEU!`, 'You knocked over a rider — run to RAJA PNEU!'), 2300);
    });

    // Football: whatever moves can hit the ball
    const mover = { x: playerX, z: playerZ, vx: (playerX - this.lastFoot.x) / dt, vz: (playerZ - this.lastFoot.z) / dt, r: this.activeVehicle ? 1.1 : 0.38, y: this.playerPeds.state.y, yaw: this.playerPeds.state.yaw, grounded: this.playerPeds.grounded, feet: !this.activeVehicle && !this.riding && !this.playerPeds.lying && !this.playerPeds.perch && this.playerPeds.arrested === null && this.playerPeds.depth < 0.3 };
    if (Math.hypot(mover.vx, mover.vz) > 45) mover.vx = mover.vz = 0;
    if (!mover.feet) this.shot = null;
    const metres = Math.hypot(playerX - this.lastFoot.x, playerZ - this.lastFoot.z);
    this.lastFoot = { x: playerX, z: playerZ };
    this.stride = Math.min(12, Math.hypot(mover.vx, mover.vz));
    this.football.update(dt, mover, (who) => {
      this.sound.playKick();
      this.match.touched(who);
    }, (goals, end) => {
      if (this.match.running) {
        this.match.goal(end);
        this.scored(end);
        return;
      }
      if (this.season.drilling) return void this.season.goal(end);
      if (this.match.friendly) {
        this.match.goal(end);
        if (onGround(playerX, playerZ)) this.hud.showBanner(tr('GÓL!', 'GOAL!'), `${this.town.club} ${this.match.score[0]} : ${this.match.score[1]} ${tr('Hostia', 'Guests')}`, 2000);
        return;
      }
      // A ball that rolls in by itself is nobody's goal at the other end of the village
      if (Math.hypot(playerX - PITCH.x, playerZ - PITCH.z) > 95) return;
      this.glory = 3.4;
      this.cash += 20;
      this.sound.playMissionComplete();
      this.hud.showBanner(tr('GÓÓÓL!', 'GOAL!'), `${this.town.club} · ${goals} · + €20`, 2600);
    });

    if (this.match.running && (this.activeVehicle || this.riding || Math.hypot(playerX - PITCH.x, playerZ - PITCH.z) > 95)) this.abandonMatch();
    this.match.watch(!this.season.drilling && this.dayNight.hour > 8.5 && this.dayNight.hour < 22 && Math.hypot(playerX - PITCH.x, playerZ - PITCH.z) < 175);
    if (this.playerPeds.tackling) this.match.sliding(playerX, playerZ, playerYaw);
    this.glory = this.activeVehicle || this.riding || !this.football.celebrating ? 0 : Math.max(0, this.glory - dt);
    this.match.update(dt, { x: playerX, z: playerZ, mover });
    this.season.update(dt, { x: playerX, z: playerZ }, this.football.pos);
    this.lightUp(dt, playerX, playerZ);
    if (this.jobs.busy && (this.match.running || this.season.drilling || this.missions.activeMission || this.playerPeds.arrested !== null)) this.jobs.stop();
    this.jobs.update(dt, this.playerPeds.state);
    this.tags.update(dt, this.playerPeds.state);
    this.friendsMatch.update(dt, { x: playerX, z: playerZ, yaw: playerYaw, speed: this.stride, slide: this.playerPeds.tackling });

    // Fishing, fish and rings on the water
    if (this.fishing.active && (this.activeVehicle || this.riding || this.playerPeds.depth > 0.6 || this.playerPeds.lying || Math.hypot(this.fishing.at.x - playerX, this.fishing.at.z - playerZ) > 40)) this.fishing.stop();
    const reeling = ['KeyF', 'KeyE', 'KeyQ', 'Mouse0'].some((k) => this.keys.has(k)) || stick.held('use') || stick.held('fist');
    this.angle(dt, reeling);
    this.playerPeds.rod = this.waterLife.update(dt, { x: playerX, y: this.playerPeds.state.y, z: playerZ, yaw: this.playerPeds.state.yaw, swimming: this.playerPeds.depth > 0.5, hand: (side, out) => this.playerPeds.hand(side, out) }, this.fishing, reeling, 1 - this.dayNight.night, (distance) => distance < 30 && this.sound.playSplash(0.3 * (1 - distance / 30)));

    const around = {
      x: playerX, z: playerZ, speed: Math.min(20, Math.hypot(mover.vx, mover.vz)), onFoot: !this.activeVehicle && !this.riding, swimming: this.playerPeds.depth > 0.5,
      hour: this.dayNight.hour, cars: this.vehicleSystem.vehicles.filter((v) => !v.parked),
    };
    this.animals.update(dt, around);
    this.wildlife.update(dt, around);
    this.playerPeds.updateNight(dt, this.dayNight.hour);
    this.runners.update(dt, this.dayNight.hour);

    // Wounds close once nobody hits you any more
    this.sinceHurt += dt;
    this.sinceSwim = this.playerPeds.depth > 0.8 ? 0 : this.sinceSwim + dt;
    if (this.sinceHurt > 9 && this.playerPeds.state.hp < 100) this.playerPeds.state.hp = Math.min(100, this.playerPeds.state.hp + dt * 2.5);

    // Pedestrians
    this.playerPeds.manners.rain = this.weather.rain > 0.3;
    this.playerPeds.updatePedestrians(
      dt,
      this.activeVehicle
        ? { x: this.activeVehicle.x, z: this.activeVehicle.z, speed: this.activeVehicle.speed }
        : null,
      (p) => {
        this.sound.playCrash(0.45);
        if (p.role === 'officer') {
          this.addWanted(Math.max(3, this.wantedLevel + 1));
          return this.hud.showBanner(tr(`${gendered('ZRAZIL', 'ZRAZILA')} SI POLICAJTA!`, 'YOU HIT AN OFFICER!'), tr('Ten už dnes neslúži. Kolegovia ti to spočítajú.', 'He is off duty for today. His colleagues will make you pay.'), 2600);
        }
        this.addWanted(Math.max(1, this.wantedLevel + 1));
        this.hud.showBanner(tr('POLÍCIA SR VOLANÁ!', 'POLICE CALLED!'), tr(`${gendered('Zrazil', 'Zrazila')} si Gajarana — utekaj do RAJA PNEU!`, 'You knocked down a local — run to RAJA PNEU!'), 2300);
      },
      (damage, by, move) => {
        this.impact(this.playerPeds.state.x, this.playerPeds.state.z, move, 0.8, by);
        return this.hurt(damage, by, move);
      }
    );
    if (this.knockedOut > 0 && (this.knockedOut -= dt) <= 0) this.wakeAtClinic();
    this.keepOrder(dt, playerX, playerZ);
    this.activities.update(dt, { x: playerX, z: playerZ }, this.activeVehicle, shift, { x: steerInput, z: fwd, space }, this.dayNight.night);
    if (Math.hypot(this.playerPeds.state.x - playerX, this.playerPeds.state.z - playerZ) > 1) return;

    // Wanted star cooldown if evading police
    if (this.wantedLevel > 0) {
      this.wantedDecayTimer -= dt;
      if (this.police.hot(playerX, playerZ) || this.playerPeds.arrested !== null) this.wantedDecayTimer = Math.max(this.wantedDecayTimer, 7);
      if (this.wantedDecayTimer <= 0) {
        this.wantedLevel = Math.max(0, this.wantedLevel - 1);
        this.wantedDecayTimer = 22;
        if (this.wantedLevel === 0) {
          this.hud.showBanner(tr(`${gendered('UNIKOL', 'UNIKLA')} SI POLÍCII!`, 'YOU LOST THE POLICE!'), tr('Ulice sú opäť čisté.', 'The streets are quiet again.'), 2200);
        }
      }
    }

    // Collectibles
    for (const c of this.world.collectibles) {
      if (c.collected) continue;
      if (Math.hypot(c.x - playerX, c.z - playerZ) < 4.2 && !this.aloft) {
        c.collected = true;
        c.mesh.visible = false;
        setSettings({ crowns: this.world.collectibles.filter((q) => q.collected).map((q) => q.id).join(',') });
        this.cash += 250;
        this.sound.playPickup();
        this.hud.showBanner(
          `${tr('ZÁHORÁCKA KORUNA', 'CROWN OF ZÁHORIE')} ${this.packagesFound}/${this.world.collectibles.length}!`,
          `${c.label} • + €250`,
          2800
        );
      }
    }

    // Service Zones (Pay 'n' Spray at RAJA PNEU / Autoservis Čermák + Medkit at Lekáreň Harmónia)
    let prompt: string | null = null, jump: Hint | null = null;
    this.action = null;
    // The hint, and the same thing on the button of the gamepad
    const offer = (use: Icon, text: string): string => {
      this.action = { use, text };
      return touchOn() ? text : `[F] ${text}`;
    };
    const rolling = this.onRails;
    if (rolling) {
      const off = rolling.prompt(playerX, playerZ);
      prompt = off ? offer(off.use, off.text) : rolling === this.raft ? rolling.heading : `${rolling === this.trams ? tr('Ďalšia zastávka', 'Next stop') + ':' : tr('Smer', 'Towards')} ${rolling.heading}`;
    } else if (this.riding) {
      const next = this.bus.nextStop(this.riding)?.name ?? '', off = offer('exit', tr('Vystúpiť', 'Get off'));
      prompt = this.bus.stoppedAt(this.riding) ? `${off}: ${next}`
        : this.wantsOff ? `${tr('Vystupuješ na zastávke', 'Getting off at')} ${next}`
        : `${tr('Ďalšia zastávka', 'Next stop')}: ${next} · ${off}`;
    } else if (this.activeVehicle) {
      this.action = { use: 'exit', text: tr('Vystúpiť', 'Get out') };
      if (this.activeVehicle.rotor) prompt = this.flightSays(this.activeVehicle);
      if (this.activeVehicle.tank) prompt = this.cannon.loading > 0 ? tr('Nabíjam…', 'Loading…') : `${touchOn() ? '' : '[Q] '}${tr('Výstrel do červeného kruhu', 'Fire at the red ring')}`;
    }
    else {
      const coach = this.vehicleSystem.busBeside(playerX, playerZ, 2.6);
      const standing = coach && this.bus.stoppedAt(coach);
      const wet = this.playerPeds.depth > 0.5, rails = this.trains.prompt(playerX, playerZ) ?? this.trams.prompt(playerX, playerZ) ?? this.raft.prompt(playerX, playerZ);
      const beside = standing ? null : this.vehicleSystem.findNearestVehicle(playerX, playerZ, wet ? 4 : 5.5, this.playerPeds.state.y), nearCar = wet && !beside?.spec.boat ? null : beside;
      const sleeper = this.playerPeds.sleeper(playerX, playerZ);
      const here = this.match.running || wet ? null : this.activities.prompt(playerX, playerZ, playerYaw, false);
      const last = this.match.running || wet ? null : this.activities.prompt(playerX, playerZ, playerYaw, true);
      const coachSays = this.match.running ? null : this.season.prompt(playerX, playerZ);
      const work = this.match.running || wet ? null : this.jobs.prompt(playerX, playerZ);
      const ramps = this.match.running ? null : this.bag.skating.prompt(playerX, playerZ);
      const shoot: Hint = { use: 'ball', text: tr('Strela na bránu', 'Shoot') };
      const moves = touchOn() ? `${tr('Drž = silnejšia strela', 'Hold = harder shot')} · ${tr('krátka aj dlhá prihrávka', 'short and long pass')}` : `[Space] ${tr('Strela (drž = silnejšia)', 'Shoot (hold = harder)')} · [Q] ${tr('Krátka prihrávka', 'Short pass')} · [F] ${tr('Dlhá prihrávka', 'Long pass')} · [L] ${tr('Oblúkom', 'Lob')}`;
      const long: Hint = { use: 'longPass', text: tr('Dlhá prihrávka', 'Long pass') };
      if (rails) prompt = offer(rails.use, rails.text);
      else if (this.glory > 0) prompt = offer('party', tr('Osláviť gól', 'Celebrate the goal'));
      else if (this.match.benched) {
        jump = this.season.pressing;
        this.action = jump;
        if (jump) prompt = touchOn() ? `${jump.text}` : `[Space] ${jump.text}`;
      } else if (this.match.running) {
        if (this.withBall(playerX, playerZ)) {
          jump = shoot;
          this.action = long;
          prompt = moves;
        } else if (this.match.theirs && !this.football.celebrating && this.football.near(playerX, playerZ, 7)) prompt = touchOn() ? `${tr('Sklz po lopte', 'Slide for the ball')}` : `[Q] ${tr('Sklz: traf loptu, nie nohy', 'Slide tackle: hit the ball, not the legs')}`;
      } else if (this.match.nearSignUp(playerX, playerZ)) prompt = offer('ball', tr(`Zahrať zápas ${this.town.club} – Hostia (3 min)`, `Play the match ${this.town.club} – Guests (3 min)`));
      else if (this.bag.busy) prompt = null;
      else if (ramps) prompt = offer(ramps.use, ramps.text);
      else if (coachSays) prompt = offer(coachSays.use, coachSays.text);
      else if (work) prompt = offer(work.use, work.text);
      else if (this.fishing.phase === 'bite') prompt = offer('hook', tr('ZABER! Potiahni!', 'A BITE! Pull!'));
      else if (this.fishing.phase === 'landing') prompt = `${tr('Máš ju!', 'Got it!')}`;
      else if (this.fishing.phase === 'fight') offer('reel', tr('Navíjať', 'Wind in'));
      else if (this.fishing.active) prompt = `${tr('Čakaj na záber…', 'Wait for a bite…')} · ${offer('reel', tr('Zbaliť udicu', 'Reel in'))}`;
      else if (sleeper) prompt = offer('wake', tr('Zobudiť spáča (bude nahnevaný)', 'Wake the sleeper (they will be angry)'));
      else if (this.animals.dogAt(playerX, playerZ)) prompt = offer('dog', tr('Pohladkať psa', 'Pet the dog'));
      else if (here && this.activities.daily.prompt(playerX, playerZ)) prompt = offer(here.use, here.text);
      else if (this.fishingSpot()) prompt = offer('rod', tr('Loviť ryby — alebo sa poď okúpať', 'Go fishing — or have a swim'));
      else if (wet) prompt = this.playerPeds.swimming ? `${touchOn() ? tr('Plávaš — beh = rýchlejšie', 'Swimming — run = faster') : tr('Plávaš — [Shift] rýchlejšie', 'Swimming — [Shift] faster')}` : null;
      else if (here) prompt = offer(here.use, here.text);
      else if (standing) prompt = offer('bus', `${tr('Nastúpiť do autobusu', 'Board bus')} ${standing.no} → ${standing.to}`);
      else if (this.vehicleSystem.taxiAt(nearCar) && this.fare !== null) prompt = offer('car', `Bolt → ${this.navigator.goal?.label ?? ''} — €${this.fare}`);
      else if (nearCar) prompt = offer(vehicleIcon(nearCar), `${nearCar.ridden ? tr('Zhodiť jazdca a ukradnúť', 'Pull the rider off and steal') : manned(nearCar) ? tr('Vyhodiť vodiča a ukradnúť', 'Throw the driver out and steal') : nearCar.parked ? tr('Ukradnúť', 'Steal') : tr('Nastúpiť', 'Get in')}: ${vehicleName(nearCar)}`);
      else if (this.football.held || this.football.near(playerX, playerZ, 1.3)) {
        jump = shoot;
        if (this.football.held) this.action = long;
        prompt = moves;
      } else if (last) prompt = offer(last.use, last.text);
      else if (this.opponent()) prompt = this.toVillager(this.opponent()!, offer);
      else if (this.playerPeds.wallToClimb(dt)) {
        jump = { use: 'climb', text: tr('Preliezť', 'Climb over') };
        prompt = touchOn() ? jump.text : `[Space] ${jump.text}`;
      }
      else {
        const snow = wet ? null : this.activities.snow.prompt(playerX, playerZ), due = snow ? null : this.bus.arrival(playerX, playerZ);
        const line = this.trains.board(playerX, playerZ) ?? this.trams.board(playerX, playerZ);
        if (snow) prompt = offer(snow.use, snow.text);
        else if (line) prompt = line;
        else if (due && due.seconds < 900) {
          const when = due.seconds < 5 ? tr('práve prichádza', 'arriving now') : `${tr('o', 'in')} ${Math.floor(due.seconds / 60)}:${String(Math.floor((due.seconds % 60) / 5) * 5).padStart(2, '0')}`;
          prompt = `${due.name} · ${due.no} → ${due.to} · ${when}`;
        }
      }
    }

    // In a fight the fists come first, but the button goes on showing what it does
    if (!this.activeVehicle && !this.riding && !this.match.running && !this.fishing.active && this.playerPeds.underAttack) prompt = `${touchOn() ? '{fist} {kick} ' : `[Q] ${tr('úder', 'punch')} · [L] ${tr('kop', 'kick')} · `}${tr('stoj a kryješ sa — alebo utekaj!', 'stand still to block — or run!')}`;

    for (const sz of this.aloft ? [] : this.world.serviceZones) {
      if (Math.hypot(sz.x - playerX, sz.z - playerZ) < sz.radius) {
        prompt = tr(sz.name, sz.en);
        if (this.serviceCooldown <= 0) {
          if (sz.kind === 'repair' && this.activeVehicle) {
            const needs = this.activeVehicle.hp < this.activeVehicle.spec.maxHp || this.wantedLevel > 0;
            if (needs) {
              const cost = Math.min(this.cash, 100);
              this.cash -= cost;
              this.vehicleSystem.repairAndRepaint(this.activeVehicle);
              this.wantedLevel = 0;
              this.serviceCooldown = 6;
              this.sound.playMissionComplete();
              this.hud.showBanner(tr('PAY & SPRAY HOTOVO!', 'PAY & SPRAY DONE!'), tr('Auto opravené, nový lak a Polícia zrušená!', 'Car repaired, new paint and no more police!'), 2800);
            }
          } else if (sz.kind === 'fuel' && this.activeVehicle && this.activeVehicle.hp < this.activeVehicle.spec.maxHp && this.cash >= FUEL) {
            const v = this.activeVehicle;
            this.cash -= FUEL;
            v.hp = v.spec.maxHp;
            this.serviceCooldown = 8;
            this.sound.playPickup();
            this.hud.showBanner(tr('PLNÁ NÁDRŽ', 'TANK FULL'), tr(`Benzín, olej aj čisté sklo • -€${FUEL}`, `Petrol, oil and a clean windscreen • -€${FUEL}`), 2400);
          } else if (sz.kind === 'wash' && this.activeVehicle && this.cash >= WASH) {
            this.cash -= WASH;
            this.vehicleSystem.damage.repair(this.activeVehicle);
            this.serviceCooldown = 12;
            this.sound.playSplash(0.6);
            this.hud.showBanner(tr('AUTO AKO NOVÉ', 'THE CAR IS LIKE NEW'), tr(`Umyté aj s blatom z Gajár • -€${WASH}`, `Washed, mud from Gajary included • -€${WASH}`), 2400);
          } else if (sz.kind === 'heal' && this.playerPeds.state.hp < 100) {
            this.playerPeds.state.hp = 100;
            this.serviceCooldown = 5;
            this.sound.playPickup();
            this.hud.showBanner(tr('PLNÉ ZDRAVIE!', 'FULL HEALTH!'), tr('Dali ťa dokopy.', 'They patched you up.'), 2200);
          }
        }
      }
    }

    if (!this.riding && !this.aloft && this.world.roadBlocks.some((b) => Math.hypot(b.x - playerX, b.z - playerZ) < 17)) prompt = `${tr('Policajná uzávera — tadiaľto ďalej neprejdeš', 'Police roadblock — this is as far as you can go')}`;
    const on = this.riding || this.match.running || this.activeVehicle?.rotor ? undefined : this.world.exits.find((e) => Math.hypot(e.x - playerX, e.z - playerZ) < 22);
    if (on) prompt = `${tr('Cesta pokračuje', 'The road goes on')} ${into(TOWNS[on.link.to])} (${on.link.km} km)`;
    if (this.activities.busy && !this.activeVehicle) {
      prompt = null;
      this.action = this.activities.leaving;
      if (this.activities.beer.contest) jump = { use: 'beer', text: tr('Dúšok', 'Gulp') };
      else if (this.activities.home.watching) jump = { use: 'tv', text: tr('Iný program', 'Another channel') };
      else if (this.activities.range.on && !this.activities.range.aiming) jump = { use: 'target', text: tr('Iná zbraň', 'Another gun') };
      else if (this.activities.winter.held) jump = { use: 'puck', text: tr('Strela', 'Shoot') };
      else jump = this.activities.feasts.pressing ?? this.activities.daily.pressing;
    }
    const done = this.action ?? jump;
    stick.face('use', this.action, this.fishing.phase === 'bite');
    stick.face('jump', jump);
    stick.face('fist', this.match.running && !this.withBall(playerX, playerZ) ? { use: 'tackle', text: tr('Sklz', 'Slide tackle') } : this.match.running || this.football.held || this.activities.winter.game ? { use: 'pass', text: tr('Prihrávka', 'Pass') } : this.activities.range.on ? { use: 'shell', text: this.activities.range.aiming ? tr('Výstrel', 'Fire') : tr('Strieľať', 'Shoot') } : onFoot ? this.activities.swinging(playerX, playerZ, this.cameraYaw) : null);
    // Not two bells side by side
    stick.offer('bell', this.action?.use !== 'bell' && !this.activeVehicle && !this.riding && this.activities.bellAt(playerX, playerZ));
    this.gamePanel.show(this.shotPanel() ?? this.season.panel() ?? this.bag.skating.panel() ?? this.jobs.panel() ?? this.fishPanel() ?? this.activities.panel());
    this.hud.updateMatch(this.match.running && !this.match.benched ? { score: this.match.score, left: this.match.left, guests: (this.match.rival ? this.season.short : tr('Hostia', 'Guests')).toUpperCase() } : null);

    if (this.navigator.update(dt, { x: playerX, z: playerZ }, !this.activeVehicle && !this.riding)) {
      this.sound.playPickup();
      this.hud.showBanner(tr('SI V CIELI', 'YOU HAVE ARRIVED'), this.world.getNearestStreet(playerX, playerZ).street, 2400);
    }

    // Missions update
    const mRes = this.missions.update(dt, elapsed, playerX, playerZ);
    if (mRes.event === 'step') {
      this.sound.playPickup();
      this.hud.showBanner('CHECKPOINT!', `${tr('Ďalší cieľ', 'Next')}: ${mRes.stepLabel}`, 2000);
    } else if (mRes.event === 'complete') {
      this.cash += mRes.reward || 500;
      deed('mission');
      this.wantedLevel = this.missionStars = 0;
      this.sound.playMissionComplete();
      this.hud.showBanner(tr('MISIA SPLNENÁ!', 'MISSION PASSED!'), `${heroName()} • ${mRes.missionTitle} • + €${mRes.reward}`, 3800);
    } else if (mRes.event === 'failed') {
      this.sound.playCrash(0.8);
      this.dropMissionStars();
      this.hud.showBanner(tr('ČAS VYPRŠAL!', 'TIME IS UP!'), touchOn() ? String(mRes.missionTitle) : `${mRes.missionTitle} — ${tr('[N] skúsiť znova, [K] preskočiť', '[N] try again, [K] skip')}`, 3600);
    }

    const car = this.activeVehicle;
    const room = car || this.riding ? null : this.world.roomAt(playerX, playerZ);
    this.dayNight.indoors = room !== null && room.id !== 'stand' && room.id !== 'shed' && room.id !== 'range' && room.id !== 'schoolWalk';
    this.listen(dt, playerX, playerZ, room?.id ?? null, metres);
    this.dayNight.update(
      dt,
      elapsed,
      this.playerPeds.watch ?? { x: playerX, z: playerZ },
      car ? { x: car.x, y: car.y, z: car.z, yaw: car.yaw + car.steerAngle * 0.15, height: car.spec.bike ? 0.9 : 0.75 } : null
    );
    this.vehicleSystem.setNightLights(this.dayNight.night > 0.35);
    this.hud.updateClock(this.dayNight.clock());
    this.calendar.update();
    if (settings.day !== this.dayNight.day) {
      newDay();
      setSettings({ day: this.dayNight.day });
    }
    const going = feastNow(this.dayNight.day, this.dayNight.hour), today = going ?? feastOn(this.dayNight.day);

    // Update HUD, Minimap, GPS & Real Street Name
    // Whoever is in an underground car park is on the map where its ramp is
    const below = this.world.cellarAt(playerX, playerZ);
    if (below) [playerX, playerZ] = [below.gate.x, below.gate.z];
    const { lat, lon } = this.world.toLatLon(playerX, playerZ);
    const { street, zone } = this.world.getNearestStreet(playerX, playerZ);

    this.hud.updateHud({
      x: playerX,
      z: playerZ,
      yaw: playerYaw,
      lat,
      lon,
      street,
      house: this.world.addresses.near(playerX, playerZ, street, 38)?.num ?? '',
      zone,
      cash: this.cash,
      hp: this.playerPeds.state.hp,
      wantedLevel: this.wantedLevel,
      packagesFound: this.packagesFound,
      packagesTotal: this.world.collectibles.length,
      radioName: this.sound.getRadioName(),
      vehicle: this.activeVehicle,
      allVehicles: this.vehicleSystem.vehicles,
      mission: this.missions.activeMission,
      offer: this.town.home ? this.missions.offer : null,
      missionStep: this.missions.getCurrentStep(),
      missionTimeLeft: this.missions.timeLeft,
      interactionPrompt: prompt,
      interactionIcon: touchOn() && done && prompt?.includes(done.text) ? done.use : null,
      breath: this.playerPeds.breath,
      goal: this.jobs.goal ?? this.activities.goal ?? this.season.target,
      others: this.online.everybody(),
      feast: !going && this.activities.market.isOpen ? { x: MARKET.x, z: MARKET.z, icon: 'basket', name: tr('Trh', 'Market'), on: true } : going || this.dayNight.hour < today.to ? { x: today.x, z: today.z, icon: today.icon, name: tr(today.sk, today.en), on: going !== null } : null,
    });
  }

  /** The view turns with the ride; in a dodgem it swings back behind the car. */
  private followRide(dt: number): void {
    const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), { yaw } = this.playerPeds.state;
    if (this.rideYaw !== null) this.cameraYaw += near(yaw - this.rideYaw);
    this.rideYaw = yaw;
    if (this.sinceLook > 1.6) this.cameraYaw += near(yaw - this.cameraYaw) * Math.min(1, dt * 2);
  }

  /** Heading of the ride in the last picture. */
  private rideYaw: number | null = null;

  private handleBusted(): void {
    this.bag.skating.putAway(true);
    this.activities.giveUp(true);
    this.police.clear();
    this.wantedLevel = 0;
    const fine = Math.min(this.cash, 150);
    deed('arrest');
    this.cash -= fine;
    if (this.activeVehicle) this.toggleEnterExitVehicle();
    this.leaveBus(null);
    this.leaveTrain(true);
    // Respawn right outside Obecný úrad / Kostol in central Gajary
    const { spawns: [free], home } = this.town;
    this.playerPeds.state.x = home ? -24 : free.x;
    this.playerPeds.state.z = home ? 38 : free.z;
    this.hud.showBanner(`${heroName().toUpperCase()} — ${tr(gendered('ZATKNUTÝ', 'ZATKNUTÁ'), 'BUSTED')}!`, tr(`Pokuta -€${fine} • ${gendered('Prepustený', 'Prepustená')} na slobodu`, `Fine -€${fine} • Released`), 3500);
  }

  /** The camera takes part in a hit. */
  private shake(dt: number): void {
    if (this.jolt <= 0) return;
    this.jolt = Math.max(0, this.jolt - dt * 4.5);
    if (this.calm.matches || this.cameraSnapTarget) return;
    const t = this.clock.elapsedTime * 60, k = this.jolt ** 2 * 0.022;
    this.camera.rotateX(Math.sin(t * 1.3) * k);
    this.camera.rotateY(Math.sin(t) * k);
  }

  /** Too much beer: the picture blurs and sways for a while. */
  private swim(): void {
    const { drinking } = this.activities, calm = this.calm.matches;
    const blur = this.cameraSnapTarget ? 0 : drinking.blur(calm), css = blur > 0.1 ? `blur(${blur.toFixed(1)}px) saturate(${(1 + blur * 0.05).toFixed(2)})` : '';
    if (css !== this.blurred) this.renderer.domElement.style.filter = this.blurred = css;
    if (blur <= 0.1 || calm) return;
    const { roll, yaw, pitch } = drinking.sway(calm);
    this.camera.rotateZ(roll);
    this.camera.rotateY(yaw);
    this.camera.rotateX(pitch);
  }

  private blurred = '';

  private updateCamera(dt: number): void {
    if (this.duel?.running) {
      this.cockpit.enter(null);
      return this.duel.film(this.camera);
    }
    // When 1:1 Reality Check mode [B] is active, lock 3D camera to exact Street View car position & heading!
    const first = settings.camera === 'first' && !this.cameraSnapTarget;
    this.playerPeds.hideHead(first);
    if (!first) this.cockpit.enter(null);
    if (this.cameraSnapTarget) {
      const t = this.cameraSnapTarget;
      if (Math.abs(this.camera.fov - t.verticalFov) > 0.01) {
        this.camera.fov = t.verticalFov;
        this.camera.updateProjectionMatrix();
      }
      const rad = (t.headingDeg * Math.PI) / 180;
      // Compass heading: 0° = North (0, -1), 90° = East (+1, 0)
      const dirX = Math.sin(rad);
      const dirZ = -Math.cos(rad);
      this.camera.position.set(t.x, t.y, t.z);
      this.camera.lookAt(t.x + dirX * 40, t.y, t.z + dirZ * 40);
      return;
    }

    if (this.bag.flying.filming) {
      this.playerPeds.hideHead(false);
      return this.bag.flying.film(this.camera, this.cameraYaw, this.cameraPitch);
    }

    if (this.onRails) {
      this.playerPeds.hideHead(first);
      return this.onRails.film(this.camera, this.cameraYaw, this.cameraPitch, first);
    }

    const { eye } = this.activities.home;
    if (eye) {
      this.playerPeds.hideHead(true);
      this.camera.position.copy(eye.from);
      this.camera.lookAt(eye.to.x, eye.to.y, eye.to.z);
      return;
    }

    const sight = this.activities.range.eye;
    if (sight) {
      this.playerPeds.hideHead(true);
      this.camera.position.copy(sight.from);
      this.camera.fov = sight.fov;
      this.camera.near = 0.09;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(sight.to);
      return;
    }

    // Near things must not be cut open in front of one's own eyes; further out the depth buffer needs the room
    const fov = this.fov(), near = first ? 0.09 : 0.3;
    if (this.camera.fov !== fov || this.camera.near !== near) {
      this.camera.fov = fov;
      this.camera.near = near;
      this.camera.updateProjectionMatrix();
    }

    const px = this.playerPeds.state.x;
    const py = this.playerPeds.state.y;
    const pz = this.playerPeds.state.z;

    const v = this.activeVehicle ?? this.riding;
    this.sinceLook += dt;
    if (first) return this.lookThroughEyes(dt, v);
    this.carYaw = null;
    const rolls = v ? null : this.bag.skating.heading;
    if (rolls !== null && this.sinceLook > 1) {
      const diff = rolls - this.cameraYaw;
      this.cameraYaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, dt * 3.4);
      this.cameraPitch += (0.3 - this.cameraPitch) * Math.min(1, dt * 1.4);
    }
    const scene = this.carjack.view;
    if (scene !== null && this.sinceLook > 0.6) {
      const diff = scene - this.cameraYaw;
      this.cameraYaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, dt * 5);
      this.cameraPitch += (0.24 - this.cameraPitch) * Math.min(1, dt * 3);
    }
    if (v && this.sinceLook > 1.6 && Math.abs(v.speed) > 1.5) {
      // Hands off the mouse: swing back behind the vehicle
      let diff = v.yaw - this.cameraYaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      const ease = Math.min(1, (this.sinceLook - 1.6) * 1.2);
      this.cameraYaw += diff * Math.min(1, dt * 3.6 * ease);
      this.cameraPitch += (0.26 - this.cameraPitch) * Math.min(1, dt * 1.6 * ease);
    }

    const bike = Boolean(v?.spec.bike);
    let dist = v ? (bike ? 5.6 : 4.4 + v.spec.length * 1.05) : 4.3;
    let pitch = this.cameraPitch;
    if (settings.camera === 'close') dist *= 0.68;
    else if (settings.camera === 'high') {
      dist = 34;
      pitch = Math.max(pitch, 0.8);
    }
    dist *= this.cameraZoom;
    const indoors = this.world.roomAt(px, pz) !== null && (!v || this.world.cellarAt(px, pz) !== null);
    if (indoors) dist = Math.min(dist, v ? 6.5 : 5);
    if (indoors && v) pitch = Math.min(pitch, 0.16);

    // Orbit round a point at shoulder height (above the roof line for cars)
    const ty = Math.max(0.95, py + (v ? (bike ? 1.35 : 0.5 + v.spec.height * 0.75) : 1.55));
    const cp = Math.cos(pitch);
    const dx = -Math.sin(this.cameraYaw) * cp;
    const dz = -Math.cos(this.cameraYaw) * cp;
    const dy = Math.sin(pitch);

    // Walk outwards and stop short of the first wall, roof or the ground
    let free = dist;
    for (let s = 0.6; s <= dist; s += 0.3) {
      const y = ty + dy * s;
      const cx = px + dx * s, cz = pz + dz * s;
      if (indoors) {
        // Rooms: stop at walls, ceilings and the rows of the stand, but look out through open doors
        const room = this.world.roomAt(cx, cz);
        if (y < this.world.floorHeight(cx, cz, py) + 0.3 || y > this.world.under(cx, cz, py) - 0.2 || (room && y > room.top - 0.25) || this.world.resolveCircleCollision(cx, cz, 0.22, y > 0.7 ? Math.max(y, 2.2) : y).hit) {
          free = Math.max(0.5, s - 0.3);
          break;
        }
        if (room) continue;
      }
      const b = this.world.index.buildingAt(cx, cz, 0.3);
      const over = this.world.decks.ceiling(cx, cz, py);
      if (y < this.world.hill(cx, cz, py) + 0.35 || (y > over - 0.35 && y < over + 1.2) || (b && y < b.h + (b.roof === 'flat' ? 0.6 : 2.2))) {
        free = Math.max(0.6, s - 0.35);
        break;
      }
    }
    // Close in at once so walls never cut the view, ease back out
    this.camDist = free < this.camDist ? free : this.camDist + (free - this.camDist) * Math.min(1, dt * 5);
    this.camera.position.set(px + dx * this.camDist, Math.max(this.world.hill(px + dx * this.camDist, pz + dz * this.camDist, py) + 0.35, ty + dy * this.camDist), pz + dz * this.camDist);
    this.camera.lookAt(px, ty, pz);
  }

  /** First-person view: on foot, in the water, on two wheels or behind the wheel. */
  private lookThroughEyes(dt: number, v: Vehicle | null): void {
    const { eye } = this;
    const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    this.cockpit.enter(v, v === this.riding);
    if (v) {
      // The head turns with the vehicle, and looks ahead again after a while
      if (this.carYaw === null) this.cameraYaw = v.yaw;
      else this.cameraYaw += near(v.yaw - this.carYaw);
      this.carYaw = v.yaw;
      if (this.sinceLook > 1.6 && Math.abs(v.speed) > 1.5) {
        this.cameraYaw += near(v.yaw - this.cameraYaw) * Math.min(1, dt * 4);
        this.cameraPitch += ((v.spec.bike ? 0.22 : 0.1) - this.cameraPitch) * Math.min(1, dt * 3);
      }
    } else this.carYaw = null;
    if (v && !v.spec.bike && !v.spec.open) this.cockpit.eyes(v, v === this.riding, eye);
    else {
      this.playerPeds.eyes(eye);
      // In front of the face, clear of one's own collar
      eye.x += Math.sin(this.cameraYaw) * 0.09;
      eye.z += Math.cos(this.cameraYaw) * 0.09;
    }
    const cp = Math.cos(this.cameraPitch);
    this.camera.position.copy(eye);
    this.camera.lookAt(eye.x + Math.sin(this.cameraYaw) * cp, eye.y - Math.sin(this.cameraPitch), eye.z + Math.cos(this.cameraYaw) * cp);
  }
}

new GtaGajaryGame();
