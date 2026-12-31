import type { TownId } from './towns/Town';
import { CHOICES, type WeatherChoice } from './gameplay/WeatherRules';
import { tidySongs, type Song } from './audio/YouTube';
import { tidyName } from './names';
import { cardLevel, lower, type Tier } from './Pace';

/** Everything the player can configure, kept in the browser. */
export type Quality = 'auto' | 'low' | 'medium' | 'high' | 'custom';

export interface Detail {
  /** How far houses, roofs and trees are drawn, in metres. */
  view: number;
  /** How far small things (pots, fence wires, graves, signs) are drawn. */
  detail: number;
  /** 0 off, 1 near and soft, 2 wide and fine. */
  shadows: 0 | 1 | 2;
  /** Highest number of pixels per CSS pixel. */
  pixels: number;
  /** Fine aerial photograph on the ground (four times the memory). */
  fineGround: boolean;
  /** Cars nearer than this get their full model. */
  carDetail: number;
  /** Real light sources of street lamps at night. */
  lights: number;
  /** Villagers walking about. */
  people: number;
}

/** Záhoráčtina (the dialect of the village), Slovak, English. */
export type Lang = 'zah' | 'sk' | 'en';

export interface Settings extends Detail {
  lang: Lang;
  /** The player has picked the language; otherwise it is Slovak, by the user's wish. */
  langPicked: boolean;
  quality: Quality;
  /** What this device has turned out to manage in play; '' while nothing speaks against the first guess. */
  managed: '' | Tier;
  /** Lower the resolution by itself when the picture stutters. */
  adaptive: boolean;
  touch: 'auto' | 'on' | 'off';
  sensitivity: number;
  fps: boolean;
  /** Show the card with the mission on offer; otherwise only a small button for it. */
  missionBox: boolean;
  /** After midnight the village belongs to drunks. Off unless the player wants it. */
  nightDrunks: boolean;
  /** Where the player sees the village from; C goes through them in this order. */
  camera: CameraView;
  /** Which character the player is (`HEROES` in entities/Characters.ts). */
  hero: string;
  /** Name the player gave the character; may be empty. Leaves this browser only if the player goes online. */
  name: string;
  /** Starting place chosen last (`spawns` of the town). */
  spawn: string;
  /** The place the player is in (src/towns). */
  town: TownId;
  /** Radio station, 0 is off. */
  radio: number;
  /** Songs of the player's own station, and how loud they are, 0 … 1. */
  playlist: Song[];
  music: number;
  /** Game days played so far: decides what the village celebrates. */
  day: number;
  /** Rain, snow, sunshine, or what suits the day. */
  weather: WeatherChoice;
  /** Aerial photograph on the ground. */
  satellite: boolean;
  /** Distance of the camera, 1 is normal. */
  zoom: number;
  /** Play with others: only once the player has chosen it. */
  online: boolean;
  /** Fights between players. Whoever switches it off can neither hit nor be hit. */
  pvp: boolean;
  /** Google Analytics, which sets cookies: only after a `yes`. `ask` = not answered yet. */
  analytics: 'ask' | 'yes' | 'no';
  /** Newest version whose list of changes the player has opened. */
  seenNews: string;
  /** Best time in the tractor race in seconds, and most glasses emptied in the pub contest; 0 is none. */
  bestRace: number;
  /** Best time for three laps of autocross, in seconds. */
  bestAutocross: number;
  /** Lap of the school track, seconds, and the long jump beside it, metres. */
  bestLap: number;
  bestJump: number;
  bestBeer: number;
  /** Best series at the shooting range by gun, see gameplay/RangeRules.ts. */
  bestShots: string;
  /** The mode for noting down what differs from the real village (ui/Survey.ts). */
  survey: boolean;
  /** Google Street View beside the picture of the game in that mode: loaded only after the player has asked for it once. */
  surveyStreet: boolean;
  /** What the player has sprayed on walls, see gameplay/outdoors/TagRules.ts. */
  tags: string;
  /** Where the weeds were cut and on which day, see gameplay/jobs/WeedRules.ts. */
  mown: string;
  /** How many of the ladder "na férovku" have been beaten (gameplay/duel/Fighters.ts). */
  duel: number;
  /** The player has bought the house in Pivovar. */
  house: boolean;
  /** … and the flat in the block by the community hall. */
  flat: boolean;
  /** Euros in the pocket, what the village thinks of the player and the last thing it has seen (gameplay/Standing.ts). */
  cash: number;
  respect: number;
  lastDeed: string;
  /** Numbers of the crowns of Záhorie found, and of the mission on offer. */
  crowns: string;
  mission: number;
  /** Who the player is courting, how well it goes, 0 … 100, whether they are a couple, and the day the parents expect the player from, or -1 (gameplay/dating). */
  sweet: string;
  love: number;
  pair: boolean;
  wooed: number;
  /** Day on which the campaign for mayor began, support in per cent and the ids of what was promised; -1 is no campaign (gameplay/election). */
  run: number;
  support: number;
  pledges: string;
  /** Last day in office, the feast the mayor has set, as `day:feast`, and the last day the salary was fetched. */
  mayor: number;
  decree: string;
  paid: number;
  /** Best time in the contest of the firemen, seconds. */
  bestFire: number;
  /** Most points in one run on the skateboard or on roller skates, and in one series of tricks. */
  bestSkate: number;
  bestTrick: number;
  /** Views photographed from the drone (`VIEWS` in gameplay/drone/DroneRules.ts), separated by commas. */
  aerials: string;
  /** Candles and flowers on graves, snowmen, and haircuts by character: see Graves.ts, SnowRules.ts and Barber.ts. */
  graves: string;
  snowmen: string;
  cuts: string;
  /** The player's own version of each character, see entities/Wardrobe.ts. */
  looks: string;
  /** Fights "na férovku" are seen through the player's own eyes instead of from the side. */
  duelEyes: boolean;
  /** Numbers of online players whose messages are not shown, separated by commas. */
  muted: string;
  /** Professional at ŠK Gajary (gameplay/league): day of signing or -1, day of the first match of the season, our results in it, what the trainer thinks, 0 … 100, day of the last training, goals. */
  pro: number;
  season: number;
  scores: string;
  trust: number;
  drilled: number;
  proGoals: number;
  /** The last time the player had too much, in hours since the first day. */
  drankAt: number;
}

export const VIEWS = ['classic', 'first', 'close', 'high'] as const;
export type CameraView = (typeof VIEWS)[number];

export const PRESETS: Record<'low' | 'medium' | 'high', Detail> = {
  low: { view: 320, detail: 70, shadows: 0, pixels: 1.25, fineGround: false, carDetail: 20, lights: 0, people: 16 },
  medium: { view: 600, detail: 130, shadows: 1, pixels: 1.5, fineGround: true, carDetail: 34, lights: 2, people: 28 },
  high: { view: 1300, detail: 260, shadows: 2, pixels: 2, fineGround: true, carDetail: 60, lights: 4, people: 36 },
};

export const isTouchDevice = (): boolean => matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(any-pointer: fine)').matches);

/** What suits this device: phones and weak machines get less. */
export function autoPreset(managed: '' | Tier = settings.managed): Tier {
  const guess = guessPreset();
  return managed ? lower(guess, managed) : guess;
}

function guessPreset(): Tier {
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 4;
  if (isTouchDevice()) return memory >= 6 && cores >= 8 ? 'medium' : 'low';
  const card = cardLevel(graphicsCard());
  if (card === 'software') return 'low';
  return lower(card, memory < 4 || cores < 4 ? 'low' : memory < 8 || cores < 8 ? 'medium' : 'high');
}

let card: string | null = null;
/** Name of the graphics card the browser uses, '' if it does not say. It is only looked at here and never sent anywhere. */
export function graphicsCard(): string {
  if (card !== null) return card;
  card = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
    if (gl) {
      const more = gl.getExtension('WEBGL_debug_renderer_info');
      card = String(gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    // No WebGL to ask: the start of the game says so itself
  }
  return card;
}
/** The browser draws with the processor: hardware acceleration is off or does not work. */
export const softwareDrawing = (): boolean => cardLevel(graphicsCard()) === 'software';

const KEY = 'gta-gajary-settings';

function load(): Settings {
  const base: Settings = {
    ...PRESETS[guessPreset()], quality: 'auto', managed: '', lang: 'sk', langPicked: false, adaptive: true, touch: 'auto', sensitivity: 1, fps: false,
    missionBox: true, nightDrunks: false, camera: 'classic',
    hero: 'driver', name: '', spawn: 'church', town: 'gajary', radio: 0, playlist: [], music: 0.6, day: 0, weather: 'auto', satellite: true, zoom: 1,
    online: false, pvp: true, analytics: 'ask', seenNews: '', bestRace: 0, bestAutocross: 0, bestLap: 0, bestJump: 0, bestBeer: 0, bestShots: '', duel: 0, house: false, flat: false, survey: false, surveyStreet: false, tags: '', mown: '',
    cash: 500, respect: 0, lastDeed: '', graves: '', snowmen: '', cuts: '', looks: '', duelEyes: false, muted: '', crowns: '', mission: 0, sweet: '', love: 0, pair: false, wooed: -1, run: -1, support: 0, pledges: '', mayor: -1, decree: '', paid: -1, bestFire: 0, bestSkate: 0, bestTrick: 0, aerials: '',
    pro: -1, season: -1, scores: '', trust: 0, drilled: -1, proGoals: 0, drankAt: -1000,
  };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    for (const k of Object.keys(base) as (keyof Settings)[]) {
      if (typeof saved[k] === typeof base[k]) (base as unknown as Record<string, unknown>)[k] = saved[k];
    }
  } catch {
    // Unreadable or blocked storage: play with the defaults
  }
  if (!(base.quality === 'auto' || base.quality === 'custom' || base.quality in PRESETS)) base.quality = 'auto';
  // Earlier versions chose by the browser and wrote that down: not a choice of the player
  if (!base.langPicked || !['zah', 'sk', 'en'].includes(base.lang)) base.lang = 'sk';
  if (!VIEWS.includes(base.camera)) base.camera = 'classic';
  if (!CHOICES.includes(base.weather)) base.weather = 'auto';
  base.name = tidyName(base.name);
  base.playlist = tidySongs(base.playlist);
  base.music = Math.max(0, Math.min(1, base.music));
  if (!['ask', 'yes', 'no'].includes(base.analytics)) base.analytics = 'ask';
  // Numbers that would be nonsense in play: a file edited by hand, or an old version
  base.cash = Number.isFinite(base.cash) ? Math.max(0, Math.round(base.cash)) : 500;
  base.respect = Math.max(-100, Math.min(100, base.respect || 0));
  base.love = Math.max(0, Math.min(100, base.love || 0));
  base.support = Math.max(0, Math.min(100, base.support || 0));
  base.trust = Math.max(0, Math.min(100, base.trust || 0));
  base.zoom = Math.max(0.55, Math.min(2, base.zoom));
  if (!['', 'low', 'medium', 'high'].includes(base.managed)) base.managed = '';
  if (base.quality !== 'custom') Object.assign(base, PRESETS[base.quality === 'auto' ? autoPreset(base.managed) : base.quality]);
  return base;
}

export const settings: Settings = load();

type Listener = (changed: (keyof Settings)[]) => void;
const listeners: Listener[] = [];
export const onSettings = (l: Listener): void => void listeners.push(l);

/** Change settings, remember them and tell everyone. Touching a single detail makes the quality "custom". */
export function setSettings(patch: Partial<Settings>): void {
  const next = { ...patch };
  if (next.lang) next.langPicked = true;
  if (next.quality && next.quality !== 'custom') Object.assign(next, PRESETS[next.quality === 'auto' ? autoPreset(next.managed ?? settings.managed) : next.quality]);
  else if (!next.quality && Object.keys(PRESETS.low).some((k) => k in next)) next.quality = 'custom';
  const changed = (Object.keys(next) as (keyof Settings)[]).filter((k) => next[k] !== settings[k]);
  Object.assign(settings, next);
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private mode: the choice lasts until the page is closed
  }
  if (changed.length) for (const l of listeners) l(changed);
}

export const touchOn = (): boolean => settings.touch === 'on' || (settings.touch === 'auto' && isTouchDevice());
