import { chromium, type Browser, type Page } from 'playwright';

export interface Person { x: number; z: number; yaw: number; role: string; mood: string; brave?: boolean; knockedDown: number; fleeing: number; child: boolean; lost: boolean; aboard: boolean; homeX: number; homeZ: number; air: object | null; chase: object | null; mesh: { visible: boolean; position: { y: number } } }
export interface Machine { x: number; y: number; z: number; yaw: number; speed: number; ridden?: boolean; parked: boolean; isPolice: boolean; isPlayer: boolean; guard?: boolean; sink: number; hp: number; wreck?: number; held?: boolean; aiRoad?: object; spec: { kind: string; height: number } }
/** Somebody at a feast. */
export interface Actor { x: number; y: number; z: number; yaw: number; child: boolean; brave: boolean; away: { mood: string; fleeing: number; knockedDown: number } | null }
/** Private parts of the game the tests look at. */
interface Game {
  hud: { toggleFullMap(): void; showBanner(title: string, sub: string, ms?: number): void };
  playerPeds: { dancing: boolean; figure: { style: { build: string; hairStyle: string; lower: string; top: number } }; blast(x: number, z: number, r: number, earshot: number): number; calmDown(): void; guise: { ape?: boolean } | null; state: { x: number; y: number; z: number; yaw: number; hp: number }; others: (Person & { roamer: boolean; gone: boolean; robbed: number })[]; peds: Person[]; talkTo(p: unknown): void; swimming: boolean; depth: number; bed: { x: number; z: number } | null; perch: object | null; arrested: number | null };
  fishing: { phase: string; left: number; caught: number; running: boolean };
  keys: Set<string>;
  dayNight: { hour: number; day: number; set(hour: number): void; jump(days: number, hour: number): void };
  football: { held: boolean; holder: number | null; pos: { x: number; y: number; z: number }; place(x: number, z: number): void };
  shot: number | null;
  wildlife: { beasts: { kind: string; x: number; z: number; mood: string }[]; settle(who: string[], x: number, z: number): void };
  tables: { open(table: unknown): void };
  duel: { running: boolean; rival: { think: unknown }; duel: { both: { x: number; duck: boolean }[] } };
  fightWith(foe: unknown, ended: (won: boolean) => void): void;
  touch: { x: number; y: number; offer(id: string, on: boolean): void };
  friendsMatch: unknown;
  invited: { follow(game: string, code: string): Promise<void> };
  match: { side: number; start(): void; free: unknown; goal(end: number): void; men: { extra: boolean; wait: number; body: { root: { position: { x: number; z: number } } } }[]; running: boolean; friendly: boolean; left: number; score: [number, number] };
  world: { range: { stands: { x: number; z: number }[]; yaw: number }; addresses: { find(text: string, most: number): { x: number; z: number }[] }; roadBlocks: { x: number; z: number; yaw: number }[]; resolveCircleCollision(x: number, z: number, r: number): { hit: boolean }; roomAt(x: number, z: number): { id: string } | null; gates: { list: { a: [number, number]; b: [number, number]; swing: number }[] }; bells: { x: number; z: number; gate: boolean }[]; pub: { bar: { x: number; z: number } }; home: { board: { x: number; z: number }; bed: { up: { x: number; z: number } }; fridge: { x: number; z: number }; sofa: { up: { x: number; z: number } } }; bars: { id: string; spots: { x: number; z: number; dish: string }[] }[]; shops: { id: string; till: { x: number; z: number }; spots: { x: number; z: number }[] }[]; doors: { out: { x: number; z: number }; inn: { x: number; z: number }; yaw: number }[]; lakes: { canals: [[number, number], [number, number]][]; waters: { name: string; cx: number; cz: number }[]; under(x: number, z: number): object | null; frozen: boolean } };
  missions: { activeMission: { title: string } | null };
  startMission(): void;
  stopMission(): void;
  weather: { sky: string; cover: number };
  weatherNow(dt: number, elapsed: number): void;
  vehicleSystem: { passenger: object | null; grip: number; damage: { has(v: Machine): boolean }; vehicles: Machine[]; spawnVehicle(kind: string, x: number, z: number, yaw: number, colour: number, plate: string): Machine };
  riders: { list: { v: Machine; body: { root: { visible: boolean } } }[] };
  activeVehicle: Machine | null;
  carjack: { on: boolean };
  police: { clear(): void };
  activities: {
    pub: { spots: { id: string; x: number; z: number }[]; chess: unknown; faraon: unknown; darts: { leg: { left: number[]; before: number; darts: unknown[] } | null; lands(x: number, y: number, mine: boolean): void }; oko: { round: { net: number[] } | null } };
    goal: { x: number; z: number } | null;
    prompt(x: number, z: number): { use: string } | null;
    rides: { on: { left: number; plan: { id: string } } | null; list: { plan: { id: string; x: number; z: number; gate: { x: number; z: number } } }[] };
    feasts: { now: { feast: { id: string }; cast: Actor[]; cars?: { kind: string; group: { position: { x: number; z: number }; visible: boolean } }[]; calls?: { x: number; z: number; done: boolean }[]; doors?: { x: number; z: number; done: boolean }[]; battery?: { x: number; z: number }; works?: { flying: number }; podium: { playing: string | null; dancing: boolean } | null; use(x: number, z: number): boolean } | null };
    ape: number | null;
    drinking: { level: number };
    winter: { skating: boolean; held: boolean; game: { held: boolean; score: [number, number]; left: number } | null };
    klakanica: { mood: string; x: number; z: number; appear(x: number, z: number): void };
    daily: { supporters: { cast: { act: string }[] }; open: Set<{ cast: { x: number; z: number; child: boolean; body: { root: { visible: boolean } } }[]; middle: { x: number; z: number } }>; guests(): Iterable<{ x: number; z: number; child: boolean }>; use(x: number, z: number): boolean };
    range: { on: boolean; aiming: boolean; aim: { x: number; y: number }; gun: { id: string; shots: number }; holes: { points: number }[]; choose(n?: number): void; eye: { fov: number } | null };
    market: { isOpen: boolean };
    fields: { plots: { work: string; plot: { x: number; z: number; yaw: number } }[] };
    home: { busy: boolean; watching: boolean; zap(): void; panel(): { line: string } | null };
    shopping: { basket: { items: string[] } };
    race: { running: boolean; signUp: { x: number; z: number }; drivers: { me: boolean; s: number; v: Machine }[]; course: { length: number; point(s: number): { x: number; z: number; yaw: number } } };
    beer: { contest: { round: number; pause: number; mark: number; zone: number; lives: number; over: string | null } | null; place: { x: number; z: number } };
    gossips: { circles: { x: number; z: number; ladies: { x: number; z: number; body: { root: { visible: boolean } } }[] }[] };
  };
  online: { on: boolean; client: { groups: { members: unknown[] }[] }; update(dt: number): void; speeches(me: { x: number; y: number; z: number }): { text: string }[]; everybody(): { x: number; z: number; name: string; colour: string }[] };
  renderer: { domElement: HTMLCanvasElement };
  swim(): void;
  bag: { skating: { rider: { v: number; rail: object | null } | null; panel(): { line?: string } | null }; flying: { on: boolean; drone: { x: number; y: number; z: number; homing: boolean } | null; drawn(canvas: HTMLCanvasElement, camera: unknown): void } };
  camera: { position: { x: number; y: number; z: number }; near: number; fov: number };
  navigator: { stop(): void; start(goal: { x: number; z: number; label: string }, me: { x: number; z: number }, walking: boolean): void; goal: { label: string; x: number; z: number } | null; ahead: [number, number][]; left: number; advice: { text: string } | null };
  updateCamera(dt: number): void;
  cash: number;
  wantedLevel: number;
  cameraYaw: number;
  cameraPitch: number;
  command(code: string): void;
  fastTravel(x: number, z: number, label: string, yaw?: number): void;
  updateSimulation(dt: number, time: number): void;
}
declare global {
  interface Window { game: Game; pass: (seconds: number) => void; opened: string[]; yaw: number; clock: number }
}

/** Stands in for every tile of the aerial photograph. */
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

export interface Opened {
  browser: Browser;
  page: Page;
  /** Every error the page has reported. */
  faults: string[];
  text: (id: string) => Promise<string>;
}

/** Open the game in a browser of its own and hold its clock. `settings`: what the player has saved. `prepare`: before the page is loaded. */
export async function openGame(url: string, settings: Record<string, unknown> = {}, prepare?: (page: Page) => Promise<void>): Promise<Opened> {
  // A desktop session is not needed, and under WSL it makes the drawing hang
  const { DISPLAY: _x, WAYLAND_DISPLAY: _w, ...env } = process.env as Record<string, string>;
  const browser = await chromium.launch({ env, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width: 640, height: 360 }, locale: 'sk-SK', reducedMotion: 'reduce' });
  const page = await context.newPage(), faults: string[] = [];
  const text = (id: string) => page.evaluate((i) => document.getElementById(i)?.textContent?.trim() ?? '', id);
  page.on('pageerror', (e) => faults.push(e.message));
  page.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
  await page.route((url) => url.hostname !== '127.0.0.1', (r) => r.fulfill({ contentType: 'image/png', body: PIXEL, headers: { 'access-control-allow-origin': '*' } }));
  // The test must not ask Futbalnet
  await page.route('**/api/league', (r) => r.fulfill({ json: { at: '2027-04-05', rows: ['ŠK Gajary', 'FK Studienka', 'FKM Stupava', 'FC Suchohrad'].map((name, i) => ({ name, played: 12, won: 12 - i, drawn: 0, lost: i, scored: 40, against: 9, points: 36 - 3 * i })) } }));
  await page.route('**/src/main.ts*', async (r) => {
    const answer = await r.fetch();
    const code = await answer.text();
    const held = code.replace('new GtaGajaryGame();', 'window.game = new GtaGajaryGame();').replace('requestAnimationFrame(this.animate);', '');
    if (held.length === code.length) throw new Error('main.ts no longer has the lines this test holds on to');
    await r.fulfill({ response: answer, body: held });
  });
  // Playing with others is switched off in the game for now; what is there of it goes on being tested
  if (settings.online) await page.route('**/online/offered.ts*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const ONLINE = true;' }));
  await page.addInitScript((saved) => {
    // Only at the first visit: a reload finds what the player has set
    if (!localStorage.getItem('gta-gajary-settings')) localStorage.setItem('gta-gajary-settings', JSON.stringify({ quality: 'low', lang: 'sk', langPicked: true, ...saved }));
    // A headless browser that has caught the mouse sends itself mouse events without end, until nothing else gets through.
    // The game can do without: it is refused after Esc and in embedded pages as well
    Element.prototype.requestPointerLock = () => Promise.reject(new Error('refused by the test'));
    window.opened = [];
    window.open = (url) => { window.opened.push(String(url)); return null; };
    let time = 0;
    window.pass = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.game.updateSimulation(1 / 30, (time += 1 / 30)); };
  }, settings);
  await prepare?.(page);
  await page.goto(url);
  // Without a graphics card blurred and moving panels take most of the time, and the picture itself is not looked at
  await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; backdrop-filter: none !important } canvas { visibility: hidden !important }' });
  // Building the village takes some twenty seconds; an error on the way ends the wait at once
  const ready = () => page.evaluate(() => !(document.getElementById('btn-play') as HTMLButtonElement).disabled);
  for (let i = 0; i < 200 && !(await ready()); i++) {
    if (faults.length) throw new Error(`The game does not start: ${faults.join('; ')}`);
    await page.waitForTimeout(500);
  }
  if (!(await ready())) throw new Error(`The game does not start: ${await text('btn-play')}`);
  return { browser, page, faults, text };
}
