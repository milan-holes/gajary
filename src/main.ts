import * as THREE from 'three';
import './fonts/fonts.css';
import './style.css';
import type { GajaryMapData } from './types';
import { createTextureBundle } from './textures';
import { GajaryWorld } from './world/GajaryWorld';
import { DayNight } from './world/DayNight';
import { VehicleSystem, vehicleName, type Vehicle } from './entities/VehicleSystem';
import { drawPortraits, gendered, heroName } from './entities/Characters';
import { PlayerAndPeds } from './entities/PlayerAndPeds';
import { BusLine, type LineStop } from './entities/BusLine';
import { Football } from './gameplay/Football';
import { MissionSystem } from './gameplay/MissionSystem';
import { SoundEngine } from './audio/SoundEngine';
import { HudAndStreetView } from './ui/HudAndStreetView';
import { RealityCheckOverlay, type CameraSnapTarget } from './ui/RealityCheckOverlay';
import { heroPicker } from './ui/HeroPicker';
import { SettingsPanel } from './ui/SettingsPanel';
import { TouchControls } from './ui/TouchControls';
import { tr, translatePage } from './i18n';
import { app, install, onApp, restart, startOffline } from './offline';
import { isTouchDevice, onSettings, setSettings, settings, touchOn, type Settings } from './settings';

/** Key hint in front of a prompt; players without a keyboard see the button of the gamepad. */
const keyF = (): string => (touchOn() ? '🚪 ' : '[F] ');

const SPAWN_PRESETS: Record<string, { x: number; z: number; yaw: number; sk: string; en: string }> = {
  church: { x: -24, z: 38, yaw: 0.4, sk: 'Kostol Zvestovania Pána & Hlavná', en: 'Church of the Annunciation & Hlavná' },
  pizzeria: { x: -64, z: -10, yaw: 1.3, sk: 'Pizzeria Kino', en: 'Pizzeria Kino' },
  stadium: { x: -96, z: -538, yaw: Math.PI, sk: 'ŠK Gajary — futbalové ihrisko', en: 'ŠK Gajary — football ground' },
  coop: { x: 88, z: 92, yaw: 0.4, sk: 'COOP Jednota & Obecný úrad', en: 'COOP Jednota & municipal office' },
  hall: { x: 85.8, z: -36.5, yaw: 0.3, sk: 'Spoločenský dom — dvere sú otvorené', en: 'Community hall — the door is open' },
  bus: { x: -824, z: 15.5, yaw: -1.2, sk: 'Garáže — konečná autobusu 260', en: 'Garáže — terminus of bus 260' },
  haban: { x: -985, z: 135, yaw: 1.6, sk: 'Rybníky Habán', en: 'Habán ponds' },
  bunker: { x: -385, z: -632, yaw: 1.5, sk: 'WWII Bunker LV/147', en: 'WWII bunker LV/147' },
};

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
  private bus!: BusLine;
  private football!: Football;
  private touch!: TouchControls;
  private panel!: SettingsPanel;
  /** Bus the player rides as a passenger. */
  private riding: Vehicle | null = null;
  private wantsOff = false;
  private lastFoot = { x: 0, z: 0 };
  private jumpHeld = false;
  /** Share of the configured resolution that this machine can keep up with. */
  private sharpness = 1;
  private pace = { time: 0, frames: 0, slow: 0, fast: 0 };
  private frame = 0;
  private ready = false;
  private missions!: MissionSystem;
  private sound = new SoundEngine();
  private hud!: HudAndStreetView;
  private realityCheck!: RealityCheckOverlay;
  private cameraSnapTarget: CameraSnapTarget | null = null;

  private activeVehicle: Vehicle | null = null;
  private keys = new Set<string>();
  private cameraMode = 0; // 0 = classic third-person, 1 = close action, 2 = high GTA2-ish overview
  private cameraYaw = 0.4;
  private cameraPitch = 0.28;
  private cameraZoom = 1;
  /** Seconds since the mouse last turned the camera; the chase view takes over again after a pause. */
  private sinceLook = 99;
  private camDist = 6;

  private cash = 500;
  private wantedLevel = 0;
  private wantedDecayTimer = 0;
  /** Stars the running mission gave at its start; 0 once the player has added to them. */
  private missionStars = 0;
  private bustProgress = 0;
  private packagesFound = 0;
  private dayNight!: DayNight;
  private started = false;
  private selectedSpawn = 'church';
  private clock = new THREE.Clock();
  private serviceCooldown = 0;

  constructor() {
    this.setupSplashListeners();
    this.panel = new SettingsPanel(() => this.started && this.captureMouse());
    this.touch = new TouchControls({
      look: (dx, dy) => this.look(dx * 1.9, dy * 1.7),
      press: (code) => this.started && !this.paused() && this.command(code),
    });
    this.translate();
    this.arrangeControls();
    onSettings((changed) => this.applySettings(changed));
    this.followApp();
    this.boot().finally(() => startOffline());
  }

  private setupSplashListeners(): void {
    document.querySelectorAll('.spawn-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.spawn-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        this.selectedSpawn = (pill as HTMLElement).dataset.spawn || 'church';
      });
    });
    document.querySelectorAll<HTMLElement>('[data-lang]').forEach((b) => b.addEventListener('click', () => setSettings({ lang: b.dataset.lang as 'sk' | 'en' })));
    document.getElementById('btn-gamepad')!.addEventListener('click', () => setSettings({ touch: touchOn() ? 'off' : 'on' }));
  }

  /** Offer to install the game, and tell about a new version once it has been downloaded. */
  private followApp(): void {
    const button = document.getElementById('btn-install')!;
    button.addEventListener('click', () => void install());
    document.getElementById('btn-update')!.addEventListener('click', () => restart());
    let was = app.status;
    onApp(() => {
      button.classList.toggle('hidden', !app.installable);
      document.getElementById('update-note')!.classList.toggle('hidden', app.status !== 'update');
      // Never restart by itself: money and the running mission would be gone
      if (app.status === 'update' && was !== 'update' && this.started) {
        this.hud.showBanner(tr('NOVÁ VERZIA HRY', 'NEW VERSION'), tr('Je stiahnutá — reštartuješ ju v nastaveniach ⚙️', 'Downloaded — restart it in the settings ⚙️'), 4000);
      }
      was = app.status;
    });
  }

  private translate(): void {
    translatePage();
    document.querySelectorAll<HTMLElement>('[data-lang]').forEach((b) => b.classList.toggle('active', b.dataset.lang === settings.lang));
    if (this.ready) document.getElementById('btn-play')!.textContent = tr('▶ HRAŤ GTA: GAJARY', '▶ PLAY GTA: GAJARY');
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
    const has = (...k: (keyof Settings)[]) => k.some((x) => changed.includes(x));
    if (has('lang')) this.translate();
    if (has('touch')) this.arrangeControls();
    if (has('hero', 'name')) this.drawPicker();
    document.getElementById('fps')!.classList.toggle('hidden', !settings.fps);
    if (!this.renderer) return;
    if (has('pixels', 'adaptive', 'quality')) {
      this.sharpness = 1;
      this.resize();
    }
    if (has('view')) {
      this.camera.far = settings.view + 300;
      this.camera.updateProjectionMatrix();
    }
    if (!this.ready) return;
    if (has('shadows', 'lights')) this.dayNight.configure();
    if (has('fineGround')) this.world.satellite.reload();
    if (has('hero')) this.playerPeds.changePlayer();
    if (has('people')) this.playerPeds.spawnVillagers();
  }

  private paused(): boolean {
    return this.hud.isOverlayOpen() || this.panel.isOpen();
  }

  private async boot(): Promise<void> {
    const playBtn = document.getElementById('btn-play') as HTMLButtonElement;
    try {
      const baseUrl = import.meta.env.BASE_URL.endsWith('/')
        ? import.meta.env.BASE_URL
        : `${import.meta.env.BASE_URL}/`;
      const mapUrl = baseUrl === './' ? '/data/gajary-map.json' : `${baseUrl}data/gajary-map.json`;
      const resp = await fetch(mapUrl);
      if (!resp.ok || !resp.headers.get('content-type')?.includes('json')) {
        throw new Error(`Unexpected response for ${mapUrl} (HTTP ${resp.status})`);
      }
      const mapData: GajaryMapData = await resp.json();

      this.initThree();
      drawPortraits(this.renderer);
      this.drawPicker();
      const textures = createTextureBundle();
      this.world = new GajaryWorld(mapData, textures);
      playBtn.removeAttribute('data-en');
      const progress = (share: number) => (playBtn.textContent = `${tr('NAČÍTAVAM MAPU...', 'LOADING MAP...')} ${Math.round(share * 90)} %`);
      await this.world.build(progress);
      this.scene.add(this.world.group);

      this.vehicleSystem = new VehicleSystem(this.world, textures);
      this.scene.add(this.vehicleSystem.group);

      this.bus = new BusLine(this.world, this.vehicleSystem);
      this.playerPeds = new PlayerAndPeds(this.world);
      this.scene.add(this.playerPeds.group);

      this.football = new Football(this.world);
      this.scene.add(this.football.mesh);

      this.missions = new MissionSystem();
      this.scene.add(this.missions.group);

      this.hud = new HudAndStreetView(mapData, {
        onStartMission: () => this.startMission(),
        onSkipMission: () => this.skipMission(),
        onStopMission: () => this.stopMission(),
        onToggleSatellite: () => {
          const next = !this.world.satellite.isVisible();
          this.world.satellite.setVisible(next);
          return next;
        },
        onCycleTime: () => this.dayNight.skip(),
        onFastTravel: (x, z, label) => this.fastTravel(x, z, label),
        onSetWaypoint: () => {
          this.hud.showBanner(tr('GPS BOD NASTAVENÝ', 'GPS POINT SET'), tr('Sleduj ružový bod na radare', 'Follow the pink dot on the radar'), 1800);
        },
      });

      this.realityCheck = new RealityCheckOverlay(mapData.meta, (target) => {
        this.cameraSnapTarget = target;
        if (target) {
          this.leaveBus(null);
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
      this.bindControls();

      // Prepare the shaders now; otherwise the first steps in the village would stutter
      this.dayNight.update(0, 0, { x: 0, z: 0 }, null);
      this.world.cull(0, 0);
      await this.renderer.compileAsync(this.scene, this.camera);
      this.ready = true;
      playBtn.disabled = false;
      this.translate();
      playBtn.addEventListener('click', () => this.startGame());

      // Start render loop immediately so Gajary skyline renders live behind splash!
      this.animate();
    } catch (err) {
      playBtn.removeAttribute('data-en');
      playBtn.textContent = tr('CHYBA NAČÍTANIA MAPY', 'THE MAP DID NOT LOAD');
      console.error('Failed to load Gajary map:', err);
    }
  }

  private initThree(): void {
    const container = document.getElementById('game-container')!;
    this.renderer = new THREE.WebGLRenderer({ antialias: !(settings.pixels < 1.3 && window.devicePixelRatio > 2), powerPreference: 'high-performance' });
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.pixels) * this.sharpness);
    this.renderer.setSize(w, h);
  }

  private fov(): number {
    return window.innerHeight > window.innerWidth ? 74 : 62;
  }

  /** Count frames, and give up some sharpness while the picture stutters. */
  private keepPace(dt: number): void {
    if (dt > 0.4) return;
    const p = this.pace;
    p.time += dt;
    p.frames++;
    if (p.time < 1) return;
    const fps = p.frames / p.time;
    p.time = p.frames = 0;
    if (settings.fps) document.getElementById('fps')!.textContent = `${Math.round(fps)} fps · ${this.renderer.info.render.calls} · ${Math.round(this.renderer.info.render.triangles / 1000)}k`;
    if (!settings.adaptive || document.hidden) return;
    p.slow = fps < 38 ? p.slow + 1 : 0;
    p.fast = fps > 56 ? p.fast + 1 : 0;
    if (p.slow >= 3) {
      p.slow = 0;
      if (this.sharpness > 0.6) {
        this.sharpness = Math.max(0.6, this.sharpness * 0.85);
        this.resize();
      } else if (settings.quality === 'auto' && fps < 26 && settings.view > 320) {
        setSettings({ quality: settings.view > 600 ? 'medium' : 'low' });
        this.hud.showBanner(tr('NIŽŠIE DETAILY', 'LOWER DETAILS'), tr('Hra sekala — zmeníš to v nastaveniach', 'The game stuttered — change it in the settings'), 2600);
      }
    } else if (p.fast >= 12 && this.sharpness < 1) {
      p.fast = 0;
      this.sharpness = Math.min(1, this.sharpness / 0.92);
      this.resize();
    }
  }

  private startGame(): void {
    this.sound.init();
    this.started = true;
    document.getElementById('splash-screen')!.classList.add('hidden');
    document.getElementById('hud')!.classList.remove('hidden');

    const preset = SPAWN_PRESETS[this.selectedSpawn] || SPAWN_PRESETS.church;
    this.playerPeds.state.x = preset.x;
    this.playerPeds.state.z = preset.z;
    this.playerPeds.state.yaw = preset.yaw;
    this.cameraYaw = preset.yaw;
    this.arrangeControls();
    this.captureMouse();
    if (isTouchDevice()) this.fullScreen();

    this.hud.showBanner(`${tr('VITAJ', 'WELCOME')}, ${heroName().toUpperCase()}!`, tr(preset.sk, preset.en), 3000);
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

  private fastTravel(x: number, z: number, label: string): void {
    this.leaveBus(null);
    // On foot even narrow spots will do; a car needs more room
    const col = this.world.resolveCircleCollision(x, z, this.activeVehicle ? 2.5 : 0.5);
    if (this.activeVehicle) {
      this.activeVehicle.x = col.x;
      this.activeVehicle.z = col.z;
      this.activeVehicle.y = 0;
      this.activeVehicle.speed = 0;
      this.playerPeds.state.x = col.x;
      this.playerPeds.state.z = col.z;
    } else {
      this.playerPeds.state.x = col.x;
      this.playerPeds.state.z = col.z;
    }
    this.hud.showBanner(tr('RÝCHLY PRESUN', 'FAST TRAVEL'), label, 2200);
  }

  /** Begin the mission on offer. While one is running this does nothing: leaving it takes a deliberate stop or skip. */
  private startMission(): void {
    if (this.missions.activeMission) return;
    const m = this.missions.start();
    if (m.wantedOnStart && this.wantedLevel < m.wantedOnStart) {
      this.missionStars = m.wantedOnStart;
      this.wantedLevel = m.wantedOnStart;
      this.wantedDecayTimer = 28;
    }
    this.sound.playPickup();
    this.hud.showBanner(`${tr('MISIA', 'MISSION')}: ${m.title}`, m.subtitle, 3400);
  }

  private stopMission(): void {
    const was = this.missions.stop();
    if (!was) return;
    this.dropMissionStars();
    this.hud.showBanner(tr('MISIA ZASTAVENÁ', 'MISSION STOPPED'), `${was.title} — ${tr('môžeš ju spustiť znova', 'you can start it again')}`, 2400);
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
      if (code === 'Escape' && this.panel.isOpen()) this.panel.close();
      if (this.panel.isOpen() || /INPUT|SELECT/.test(document.activeElement?.tagName ?? '')) return;
      this.keys.add(code);

      if (!this.started) {
        // A focused button answers to these keys itself
        if ((code === 'Enter' || code === 'Space') && this.ready && document.activeElement?.tagName !== 'BUTTON') this.startGame();
        return;
      }

      if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault();

      if (code === 'Tab') e.preventDefault();
      if (e.repeat && code !== 'KeyH') return;
      this.command(code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', () => this.captureMouse());
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => {
      this.hud.setMouseHint(this.started && !touchOn() && document.pointerLockElement !== dom);
    });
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
    }, { passive: false });
  }

  /** One press of a key or of a gamepad button. */
  private command(code: string): void {
    if (code === 'Tab') {
      this.hud.toggleFullMap();
      if (this.hud.isOverlayOpen()) document.exitPointerLock?.();
      else this.captureMouse();
    } else if (code === 'KeyF' || code === 'KeyE') {
      this.toggleEnterExitVehicle();
    } else if (code === 'KeyV') {
      document.exitPointerLock?.();
      this.hud.toggleStreetView();
    } else if (code === 'KeyG') {
      const on = !this.world.satellite.isVisible();
      this.world.satellite.setVisible(on);
      this.hud.updateSatButton(on);
    } else if (code === 'KeyO') {
      this.panel.open();
    } else if (code === 'KeyT') {
      this.dayNight.skip();
    } else if (code === 'KeyC') {
      this.cameraMode = (this.cameraMode + 1) % 3;
    } else if (code === 'KeyR') {
      const station = this.sound.cycleRadio();
      this.hud.showBanner(tr('RÁDIO GAJARY', 'RADIO GAJARY'), station, 1600);
    } else if (code === 'KeyH') {
      if (this.activeVehicle) this.sound.playHorn();
    } else if (code === 'KeyN') {
      this.startMission();
    } else if (code === 'KeyK') {
      this.skipMission();
    } else if (code === 'KeyX') {
      this.stopMission();
    } else if (code === 'KeyB') {
      document.exitPointerLock?.();
      this.realityCheck.toggle();
    } else if (code === 'BracketLeft') {
      this.realityCheck.step(-1);
    } else if (code === 'BracketRight') {
      this.realityCheck.step(1);
    }
  }

  private look(dx: number, dy: number): void {
    this.cameraYaw -= dx * 0.0026 * settings.sensitivity;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * 0.0022 * settings.sensitivity, -0.35, 1.25);
    this.sinceLook = 0;
  }

  /** Hide the cursor and let the mouse steer the camera; Esc gives it back. */
  private captureMouse(): void {
    if (!this.started || touchOn() || this.paused()) return;
    const dom = this.renderer.domElement;
    if (document.pointerLockElement === dom) return;
    // Refused right after Esc or in embedded pages: the view then follows the free cursor instead.
    const asked = dom.requestPointerLock?.() as unknown as Promise<void> | undefined;
    asked?.catch?.(() => undefined);
  }

  private board(v: Vehicle, stop: LineStop): void {
    this.riding = v;
    this.wantsOff = false;
    this.playerPeds.state.inVehicle = true;
    this.playerPeds.updatePlayerRiding(null);
    this.cameraYaw = v.yaw;
    this.sound.playChime();
    this.hud.showBanner(tr('AUTOBUS 260', 'BUS 260'), `${stop.name} → ${stop.out ? 'Malacky' : 'Garáže'} · ${tr('vystúpiš ďalším stlačením', 'press again to get off')}`, 2800);
  }

  /** Step out by the front door, on the right-hand side of the bus. */
  private leaveBus(stop: LineStop | null): void {
    const v = this.riding;
    if (!v) return;
    this.riding = null;
    this.wantsOff = false;
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw), side = v.spec.width / 2 + 0.8;
    const col = this.world.resolveCircleCollision(v.x + s * 4.6 - c * side, v.z + c * 4.6 + s * side, 0.45);
    Object.assign(this.playerPeds.state, { x: col.x, y: 0, z: col.z, inVehicle: false, yaw: v.yaw - Math.PI / 2 });
    this.lastFoot = { x: col.x, z: col.z };
    if (stop) this.hud.showBanner(stop.name.toUpperCase(), tr(`${gendered('Vystúpil', 'Vystúpila')} si z autobusu`, 'You got off the bus'), 1800);
  }

  private toggleEnterExitVehicle(): void {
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
      v.isPlayer = false;
      // Left where it stops, free to take again
      v.parked = true;
      v.speed = 0;
      v.lateralSpeed = 0;
      v.y = this.world.getRampHeight(v.x, v.z);
      v.vy = 0;
      const exitX = v.x - Math.cos(v.yaw) * (v.spec.width * 0.9 + 0.6);
      const exitZ = v.z + Math.sin(v.yaw) * (v.spec.width * 0.9 + 0.6);
      const col = this.world.resolveCircleCollision(exitX, exitZ, 0.6);
      this.playerPeds.state.x = col.x;
      this.playerPeds.state.z = col.z;
      this.playerPeds.state.y = 0;
      this.playerPeds.state.inVehicle = false;
      this.activeVehicle = null;
      return;
    }

    const coach = this.vehicleSystem.busBeside(this.playerPeds.state.x, this.playerPeds.state.z, 2.6);
    const at = coach && this.bus.stoppedAt(coach);
    if (coach && at) return this.board(coach, at);

    const nearest = this.vehicleSystem.findNearestVehicle(
      this.playerPeds.state.x,
      this.playerPeds.state.z,
      6.0
    );
    if (nearest) {
      nearest.isPlayer = true;
      const stolen = nearest.parked;
      nearest.parked = false;
      nearest.aiRoad = undefined; // Player hijacked it!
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
          : nearest.spec.bike ? tr('Drž sa!', 'Hold on!') + (keys ? tr(' W = plyn, Space = brzda', ' W = throttle, Space = brake') : '')
          : nearest.spec.kind === 'bus' ? tr('Dvanásť metrov — pozor v zákrutách', 'Twelve metres long — mind the corners')
          : tr('Plný plyn po Gajaroch!', 'Full throttle through Gajary!') + (keys ? ' [Space = Drift]' : '');
        this.hud.showBanner(vehicleName(nearest), stolen ? `${tr('Ukradnuté!', 'Stolen!')} ${tip}` : tip, 1900);
      }
    }
  }

  private addWanted(stars: number): void {
    this.wantedLevel = Math.min(5, Math.max(this.wantedLevel, stars));
    this.missionStars = 0;
    this.wantedDecayTimer = 26;
  }

  private animate = (): void => {
    requestAnimationFrame(this.animate);
    const real = this.clock.getDelta();
    const dt = Math.min(0.05, real);
    this.keepPace(real);
    const elapsed = this.clock.elapsedTime;

    if (!this.started) {
      // Scenic orbiting preview over real Kostol Zvestovania Pána & Hlavná ulica!
      const ang = elapsed * 0.14;
      this.camera.position.set(Math.sin(ang) * 95, 42, Math.cos(ang) * 95);
      this.camera.lookAt(0, 12, 4);
      this.world.updateVisuals(elapsed);
      this.world.cull(0, 0);
      this.dayNight.update(dt * 0.2, elapsed, { x: 0, z: 0 }, null);
      this.draw();
      return;
    }

    if (!this.paused()) this.updateSimulation(dt, elapsed);
    else this.touch.release();

    this.updateCamera(dt);
    this.world.cull(this.camera.position.x, this.camera.position.z);
    this.draw();
  };

  private draw(): void {
    // The near, soft shadows are renewed every other frame, the wide ones always
    const soft = settings.shadows === 1;
    this.renderer.shadowMap.autoUpdate = !soft;
    if (soft && this.frame++ % 2 === 0) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  private updateSimulation(dt: number, elapsed: number): void {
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
    stick.setMode(this.riding ? 'bus' : this.activeVehicle ? 'car' : 'foot');

    // Update Player on foot or Vehicle driving
    let playerX = this.playerPeds.state.x;
    let playerZ = this.playerPeds.state.z;
    let playerYaw = this.playerPeds.state.yaw;

    if (!this.activeVehicle && !this.riding) {
      // Walk relative to camera forward
      const moveZ = fwd;
      const moveX = steerInput;
      const atFeet = this.football.near(playerX, playerZ, 1.1) && this.playerPeds.state.y < 0.5;
      if (space && !this.jumpHeld && atFeet) {
        this.football.shoot(this.cameraYaw);
        this.sound.playKick();
        this.playerPeds.state.yaw = this.cameraYaw;
      }
      this.playerPeds.updatePlayerOnFoot(dt, moveX, moveZ, shift, space && !atFeet && !(this.jumpHeld && this.football.near(playerX, playerZ, 8)), this.cameraYaw);
      playerX = this.playerPeds.state.x;
      playerZ = this.playerPeds.state.z;
      playerYaw = this.playerPeds.state.yaw;
    }

    this.jumpHeld = space;

    this.bus.update(dt, { x: playerX, z: playerZ }, this.riding, {
      horn: () => this.sound.playHorn(),
      arrive: (v, stop) => {
        if (v !== this.riding) return;
        this.sound.playChime();
        if (this.wantsOff) this.leaveBus(stop);
        else this.hud.showBanner(stop.name.toUpperCase(), stop.out ? tr('Smer Malacky', 'Towards Malacky') : tr('Smer Garáže', 'Towards Garáže'), 2000);
      },
      edge: () => {
        // The road to Malacky lies beyond the map: the ride there and back only passes on the clock
        this.dayNight.set(this.dayNight.hour + 0.8);
        this.hud.showBanner('MALACKY', tr('Železničná stanica a späť — ubehlo 48 minút', 'To the railway station and back — 48 minutes have passed'), 3600);
      },
    });
    if (this.riding) {
      const v = this.riding;
      Object.assign(this.playerPeds.state, { x: v.x, y: 0, z: v.z, yaw: v.yaw });
      playerX = v.x;
      playerZ = v.z;
      playerYaw = v.yaw;
    }

    this.vehicleSystem.update(
      dt,
      elapsed,
      this.activeVehicle
        ? { throttle: fwd, steer: steerInput, handbrake: space }
        : null,
      { x: playerX, z: playerZ },
      this.wantedLevel,
      (intensity) => {
        this.sound.playCrash(intensity);
        if (intensity > 0.55) {
          this.addWanted(Math.min(3, this.wantedLevel + 1));
        }
      },
      () => {
        // Police close proximity bust check
        const spd = this.activeVehicle ? Math.abs(this.activeVehicle.speed) : 0;
        if (spd < 5.5) {
          this.bustProgress += dt;
          if (this.bustProgress > 2.4) {
            this.handleBusted();
          }
        } else {
          this.bustProgress = Math.max(0, this.bustProgress - dt * 2);
        }
      }
    );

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
        this.hud.showBanner(tr('AUTO ZNIČENÉ!', 'CAR WRECKED!'), tr(`${gendered('Vystúpil', 'Vystúpila')} si na poslednú chvíľu — choď do RAJA PNEU!`, 'You got out just in time — go to RAJA PNEU!'), 3000);
        this.activeVehicle.hp = 45;
        this.toggleEnterExitVehicle();
      }
    }

    if (this.activeVehicle) this.playerPeds.updatePlayerRiding(this.vehicleSystem.riderSeat(this.activeVehicle));

    // Football: whatever moves can hit the ball
    const mover = { x: playerX, z: playerZ, vx: (playerX - this.lastFoot.x) / dt, vz: (playerZ - this.lastFoot.z) / dt, r: this.activeVehicle ? 1.1 : 0.38, y: this.playerPeds.state.y };
    if (Math.hypot(mover.vx, mover.vz) > 45) mover.vx = mover.vz = 0;
    this.lastFoot = { x: playerX, z: playerZ };
    this.football.update(dt, mover, () => this.sound.playKick(), (goals) => {
      this.cash += 20;
      this.sound.playMissionComplete();
      this.hud.showBanner(tr('GÓÓÓL!', 'GOAL!'), `ŠK Gajary · ${goals} · + €20`, 2600);
    });

    // Pedestrians
    this.playerPeds.updatePedestrians(
      dt,
      this.activeVehicle
        ? { x: this.activeVehicle.x, z: this.activeVehicle.z, speed: this.activeVehicle.speed }
        : null,
      () => {
        this.sound.playCrash(0.45);
        this.addWanted(Math.max(1, this.wantedLevel + 1));
        this.hud.showBanner(tr('POLÍCIA SR VOLANÁ!', 'POLICE CALLED!'), tr(`${gendered('Zrazil', 'Zrazila')} si Gajarana — utekaj do RAJA PNEU!`, 'You knocked down a local — run to RAJA PNEU!'), 2300);
      }
    );

    // Wanted star cooldown if evading police
    if (this.wantedLevel > 0) {
      this.wantedDecayTimer -= dt;
      if (this.wantedDecayTimer <= 0) {
        this.wantedLevel = Math.max(0, this.wantedLevel - 1);
        this.wantedDecayTimer = 22;
        if (this.wantedLevel === 0) {
          this.hud.showBanner(tr(`${gendered('UNIKOL', 'UNIKLA')} SI POLÍCII!`, 'YOU LOST THE POLICE!'), tr('Ulice Gajar sú opäť čisté.', 'The streets of Gajary are quiet again.'), 2200);
        }
      }
    } else {
      this.bustProgress = 0;
    }

    // Collectibles
    for (const c of this.world.collectibles) {
      if (c.collected) continue;
      if (Math.hypot(c.x - playerX, c.z - playerZ) < 4.2) {
        c.collected = true;
        c.mesh.visible = false;
        this.packagesFound++;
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
    let prompt: string | null = null;
    if (this.riding) {
      const next = this.bus.nextStop(this.riding)?.name ?? '';
      prompt = this.bus.stoppedAt(this.riding) ? `${keyF()}${tr('Vystúpiť', 'Get off')}: ${next}`
        : this.wantsOff ? `🔔 ${tr('Vystupuješ na zastávke', 'Getting off at')} ${next}`
        : `🚌 ${tr('Ďalšia zastávka', 'Next stop')}: ${next} · ${keyF()}${tr('Vystúpiť', 'Get off')}`;
    } else if (!this.activeVehicle) {
      const coach = this.vehicleSystem.busBeside(playerX, playerZ, 2.6);
      const standing = coach && this.bus.stoppedAt(coach);
      const nearCar = standing ? null : this.vehicleSystem.findNearestVehicle(playerX, playerZ, 5.5);
      if (standing) prompt = `${keyF()}${tr('Nastúpiť do autobusu 260', 'Board bus 260')} → ${standing.out ? 'Malacky' : 'Garáže'}`;
      else if (nearCar) prompt = `${keyF()}${nearCar.parked ? tr('Ukradnúť', 'Steal') : tr('Nastúpiť', 'Get in')}: ${vehicleName(nearCar)}`;
      else if (this.football.near(playerX, playerZ, 1.3)) prompt = `${touchOn() ? '⤴ ' : '[Space] '}${tr('Strela na bránu', 'Shoot')}`;
      else {
        const due = this.bus.arrival(playerX, playerZ);
        if (due && due.seconds < 900) {
          const when = due.seconds < 5 ? tr('práve prichádza', 'arriving now') : `${tr('o', 'in')} ${Math.floor(due.seconds / 60)}:${String(Math.floor((due.seconds % 60) / 5) * 5).padStart(2, '0')}`;
          prompt = `🚏 ${due.name} · 260 → ${due.out ? 'Malacky' : 'Garáže'} · ${when}`;
        }
      }
    }

    for (const sz of this.world.serviceZones) {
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
          } else if (sz.kind === 'heal' && this.playerPeds.state.hp < 100) {
            this.playerPeds.state.hp = 100;
            this.serviceCooldown = 5;
            this.sound.playPickup();
            this.hud.showBanner(tr('PLNÉ ZDRAVIE!', 'FULL HEALTH!'), tr('Dali ťa dokopy.', 'They patched you up.'), 2200);
          }
        }
      }
    }

    // Missions update
    const mRes = this.missions.update(dt, elapsed, playerX, playerZ);
    if (mRes.event === 'step') {
      this.sound.playPickup();
      this.hud.showBanner('CHECKPOINT!', `${tr('Ďalší cieľ', 'Next')}: ${mRes.stepLabel}`, 2000);
    } else if (mRes.event === 'complete') {
      this.cash += mRes.reward || 500;
      this.wantedLevel = this.missionStars = 0;
      this.sound.playMissionComplete();
      this.hud.showBanner(tr('MISIA SPLNENÁ!', 'MISSION PASSED!'), `${heroName()} • ${mRes.missionTitle} • + €${mRes.reward}`, 3800);
    } else if (mRes.event === 'failed') {
      this.sound.playCrash(0.8);
      this.dropMissionStars();
      this.hud.showBanner(tr('ČAS VYPRŠAL!', 'TIME IS UP!'), touchOn() ? String(mRes.missionTitle) : `${mRes.missionTitle} — ${tr('[N] skúsiť znova, [K] preskočiť', '[N] try again, [K] skip')}`, 3600);
    }

    // Sound engine update
    this.sound.update(
      dt,
      elapsed,
      Boolean(this.riding || (this.activeVehicle && this.activeVehicle.spec.bike !== 'bicycle')),
      this.riding ? this.riding.speed * 0.6 : this.activeVehicle ? this.activeVehicle.speed : 0,
      this.wantedLevel
    );

    const car = this.activeVehicle;
    const room = car || this.riding ? null : this.world.roomAt(playerX, playerZ);
    this.dayNight.indoors = room !== null && room.id !== 'stand';
    this.dayNight.update(
      dt,
      elapsed,
      { x: playerX, z: playerZ },
      car ? { x: car.x, y: car.y, z: car.z, yaw: car.yaw + car.steerAngle * 0.15, height: car.spec.bike ? 0.9 : 0.75 } : null
    );
    this.vehicleSystem.setNightLights(this.dayNight.night > 0.35);
    this.hud.updateClock(this.dayNight.clock(), this.dayNight.icon());

    // Update HUD, Minimap, GPS & Real Street Name
    const { lat, lon } = this.world.toLatLon(playerX, playerZ);
    const { street, zone } = this.world.getNearestStreet(playerX, playerZ);

    this.hud.updateHud({
      x: playerX,
      z: playerZ,
      yaw: playerYaw,
      lat,
      lon,
      street,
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
      offer: this.missions.offer,
      missionStep: this.missions.getCurrentStep(),
      missionTimeLeft: this.missions.timeLeft,
      interactionPrompt: prompt,
    });
  }

  private handleBusted(): void {
    this.wantedLevel = 0;
    this.bustProgress = 0;
    const fine = Math.min(this.cash, 150);
    this.cash -= fine;
    if (this.activeVehicle) this.toggleEnterExitVehicle();
    this.leaveBus(null);
    // Respawn right outside Obecný úrad / Kostol in central Gajary
    this.playerPeds.state.x = -24;
    this.playerPeds.state.z = 38;
    this.hud.showBanner(`${heroName().toUpperCase()} — ${tr(gendered('ZATKNUTÝ', 'ZATKNUTÁ'), 'BUSTED')}!`, tr(`Pokuta -€${fine} • ${gendered('Prepustený', 'Prepustená')} na Hlavnej ulici`, `Fine -€${fine} • Released on Hlavná street`), 3500);
  }

  private updateCamera(dt: number): void {
    // When 1:1 Reality Check mode [B] is active, lock 3D camera to exact Street View car position & heading!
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

    const fov = this.fov();
    if (this.camera.fov !== fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }

    const px = this.playerPeds.state.x;
    const py = this.playerPeds.state.y;
    const pz = this.playerPeds.state.z;

    const v = this.activeVehicle ?? this.riding;
    this.sinceLook += dt;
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
    if (this.cameraMode === 1) dist *= 0.68;
    else if (this.cameraMode === 2) {
      dist = 34;
      pitch = Math.max(pitch, 0.8);
    }
    dist *= this.cameraZoom;
    const indoors = !v && this.world.roomAt(px, pz) !== null;
    if (indoors) dist = Math.min(dist, 5);

    // Orbit round a point at shoulder height (above the roof line for cars)
    const ty = py + (v ? (bike ? 1.35 : 0.5 + v.spec.height * 0.75) : 1.55);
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
        if (y < this.world.floorHeight(cx, cz) + 0.3 || (room && y > room.top - 0.25) || this.world.resolveCircleCollision(cx, cz, 0.22, y).hit) {
          free = Math.max(0.5, s - 0.3);
          break;
        }
        if (room) continue;
      }
      const b = this.world.index.buildingAt(cx, cz, 0.3);
      if (y < 0.35 || (b && y < b.h + (b.roof === 'flat' ? 0.6 : 2.2))) {
        free = Math.max(0.6, s - 0.35);
        break;
      }
    }
    // Close in at once so walls never cut the view, ease back out
    this.camDist = free < this.camDist ? free : this.camDist + (free - this.camDist) * Math.min(1, dt * 5);
    this.camera.position.set(px + dx * this.camDist, Math.max(0.35, ty + dy * this.camDist), pz + dz * this.camDist);
    this.camera.lookAt(px, ty, pz);
  }
}

new GtaGajaryGame();
