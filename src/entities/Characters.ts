import * as THREE from 'three';
import { tidyName } from '../names';
import { setSettings, settings } from '../settings';
import { STYLES, readCuts, withHair, writeCuts, type Hair } from './Haircuts';
import { Humanoid, PLAYER_LOOK, type Look } from './Humanoid';
import { hairdoOf, packLook, readLook, readLooks, writeLooks } from './Wardrobe';

/** Someone the player can be. All of them are invented types, not people from the village. */
export interface Hero {
  id: string;
  sk: string;
  en: string;
  look: Look;
}

export const HEROES: Hero[] = [
  { id: 'driver', sk: 'Šofér', en: 'Driver', look: PLAYER_LOOK },
  {
    id: 'footballer', sk: 'Futbalista', en: 'Footballer',
    look: { build: 'm', height: 1.8, girth: 0.95, skin: 0xd9a582, hair: 0x8a5a2e, hairStyle: 'short', top: 0x1f7a3d, accent: 0xf2f2ee, sleeves: 'short', bottoms: 0xf0efe9, lower: 'shorts', shoes: 0x1b1b1d },
  },
  {
    id: 'fireman', sk: 'Hasič', en: 'Firefighter',
    look: { build: 'm', height: 1.86, girth: 1.08, skin: 0xe3b594, hair: 0x1c1614, hairStyle: 'cap', top: 0x1d2b4d, accent: 0xc8281e, sleeves: 'long', bottoms: 0x1a2338, lower: 'trousers', shoes: 0x141416 },
  },
  {
    id: 'muscle', sk: 'Svalovec', en: 'Muscleman',
    look: { build: 'm', height: 1.84, girth: 1, skin: 0xc98f66, hair: 0x2a1d15, hairStyle: 'short', cut: 'crop', top: 0xf2f1ec, accent: 0x1b1b1d, sleeves: 'short', bottoms: 0x2b3036, lower: 'trousers', shoes: 0xe8e6e0, tank: true },
  },
  {
    id: 'winegrower', sk: 'Vinár', en: 'Winegrower',
    look: { build: 'm', height: 1.74, girth: 1.2, skin: 0xcf9a76, hair: 0xb8b4ac, hairStyle: 'bald', top: 0x8a3038, accent: 0xd8c9a0, sleeves: 'short', bottoms: 0x5a5243, lower: 'trousers', shoes: 0x3a2a1e, beard: true },
  },
  {
    id: 'student', sk: 'Študentka', en: 'Student',
    look: { build: 'f', height: 1.7, girth: 0.95, skin: 0xecc3a5, hair: 0x6b3a20, hairStyle: 'long', top: 0xd9a21c, accent: 0x2f3a4a, sleeves: 'long', bottoms: 0x33455f, lower: 'trousers', shoes: 0xe8e6e0 },
  },
  {
    id: 'waitress', sk: 'Čašníčka', en: 'Waitress',
    look: { build: 'f', height: 1.67, girth: 0.98, skin: 0xe3b594, hair: 0x1c1614, hairStyle: 'bun', top: 0xece9e2, accent: 0x1b1b1d, sleeves: 'short', bottoms: 0x1e1f24, lower: 'skirt', shoes: 0x1b1b1d },
  },
  {
    id: 'cyclist', sk: 'Cyklistka', en: 'Cyclist',
    look: { build: 'f', height: 1.73, girth: 0.94, skin: 0xd9a582, hair: 0xa57c48, hairStyle: 'cap', top: 0x1595a8, accent: 0xe8501e, sleeves: 'short', bottoms: 0x17181c, lower: 'shorts', shoes: 0xdeddd8, glasses: true },
  },
  {
    id: 'granny', sk: 'Babka', en: 'Granny',
    look: { build: 'f', height: 1.6, girth: 1.16, skin: 0xe3b594, hair: 0xd9d6cf, hairStyle: 'scarf', top: 0x4c5b7a, accent: 0xb0303a, sleeves: 'long', bottoms: 0x2c2f3a, lower: 'skirt', shoes: 0x2a211b },
  },
];

/** Who the player is, before any barber and wardrobe. */
export const born = (): Hero => HEROES.find((h) => h.id === settings.hero) ?? HEROES[0];
/** As the player has dressed them, or at least with the hair the barber left on them. */
const styled = (h: Hero): Hero => ({ ...h, look: readLook(readLooks(settings.looks)[h.id] ?? '') ?? withHair(h.look, readCuts(settings.cuts)[h.id]) });
export const hero = (): Hero => (settings.cuts || settings.looks ? styled(born()) : born());

/** Keep a look for the character the player is now; `null` gives back the one they came with. What the barber knows about the hair follows. */
export function wear(look: Look | null): void {
  const { id } = born(), looks = readLooks(settings.looks), cuts = readCuts(settings.cuts);
  delete looks[id];
  delete cuts[id];
  if (look) {
    looks[id] = packLook(look);
    const style = hairdoOf(look);
    if (STYLES.some((s) => s.id === style)) cuts[id] = { style, hair: look.hair, beard: Boolean(look.beard) };
  }
  setSettings({ looks: writeLooks(looks), cuts: writeCuts(cuts) });
}

/** What the barber leaves on the head. */
export function trim(hair: Hair): void {
  const { id } = born(), own = readLook(readLooks(settings.looks)[id] ?? '');
  if (own) wear(withHair(own, hair));
  else setSettings({ cuts: writeCuts({ ...readCuts(settings.cuts), [id]: hair }) });
}

/** The look of another player: their own, or else that of the character; the first one if this version does not know it. */
export const lookOf = (id: string, own = ''): Look => readLook(own) ?? (HEROES.find((h) => h.id === id) ?? HEROES[0]).look;

/** The name the player typed, or else the kind of character. */
export const heroName = (): string => tidyName(settings.name) || (settings.lang === 'en' ? hero().en : hero().sk);

/** Slovak past tense and adjectives follow the character: `gendered('Vystúpil', 'Vystúpila')`. */
export const gendered = (m: string, f: string): string => (hero().look.build === 'f' ? f : m);

const pictures = new Map<string, string>();

/** Portrait of a character as an image address; empty until `drawPortraits` has run. */
export const portrait = (id: string): string => pictures.get(id) ?? '';

let studio: THREE.WebGLRenderer | null = null;

/** Pictures of people, one after the other, with the game's own renderer: it draws over the canvas and leaves it blank. */
function shoot(renderer: THREE.WebGLRenderer, looks: { look: Look; turn: number; close: boolean; whole?: boolean }[]): string[] {
  const [w, h] = looks[0]?.whole ? [150, 260] : [96, 128];
  const size = renderer.getSize(new THREE.Vector2());
  const ratio = renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(w * 2, h * 2, false);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x24344a);
  scene.add(new THREE.HemisphereLight(0xdfeaff, 0x5c5348, 1.7));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
  sun.position.set(1.6, 3, 3);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(24, w / h, 0.1, 10);

  const copy = document.createElement('canvas');
  [copy.width, copy.height] = [w * 2, h * 2];
  const ctx = copy.getContext('2d')!;
  const out = looks.map(({ look, turn, close, whole }) => {
    const body = new Humanoid(look);
    body.setDetail(true, true);
    body.walk(0.7, 0.35, 0.1);
    body.root.rotation.y = turn;
    scene.add(body.root);
    // From the hips up, everyone's eyes at the same height in the picture; at the barber's only the head
    const eyes = look.height * 0.94;
    if (whole) {
      // Everybody at the same distance, so that tall is tall
      camera.position.set(0, 1.15, 5.1);
      camera.lookAt(0, 1.0, 0);
    } else {
      camera.position.set(0, eyes - (close ? 0 : 0.05), close ? 1.15 : 2.05);
      camera.lookAt(0, eyes - (close ? 0.03 : 0.24), 0);
    }
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, 0, 0);
    scene.remove(body.root);
    body.dispose();
    return copy.toDataURL('image/webp', 0.85);
  });
  renderer.setPixelRatio(ratio);
  renderer.setSize(size.x, size.y);
  return out;
}

/** Photograph every character; call it before the picture is shown to the player. */
export function drawPortraits(renderer: THREE.WebGLRenderer): void {
  studio = renderer;
  shoot(renderer, HEROES.map((h) => ({ look: styled(h).look, turn: 0.32, close: false }))).forEach((p, i) => pictures.set(HEROES[i].id, p));
}

/** Head of somebody with this look, for the barber; empty before `drawPortraits`. */
export const photograph = (look: Look, turn: number): string => (studio ? shoot(studio, [{ look, turn, close: true }])[0] : '');

/** The whole person, for the wardrobe. */
export const mirrorImage = (look: Look, turn: number): string => (studio ? shoot(studio, [{ look, turn, close: false, whole: true }])[0] : '');

/** The player has other clothes or hair now: a new picture for the row of characters. */
export function renewPortrait(): void {
  const h = born();
  if (studio) pictures.set(h.id, shoot(studio, [{ look: styled(h).look, turn: 0.32, close: false }])[0]);
}
