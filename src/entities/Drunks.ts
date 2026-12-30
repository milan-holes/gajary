import type { GajaryMapData } from '../types';
import type { MapIndex } from '../world/Footprint';
import type { Kit } from '../world/Kit';
import { tr } from '../i18n';
import { villagerLook, type Look } from './Humanoid';

/** Where someone sleeps it off: the root point of the lying figure (its feet), the way it lies, and how high. */
export interface Bed {
  x: number;
  z: number;
  /** Heading of the figure as `rotation.z`; the head lies towards -(sin, cos) of it. */
  yaw: number;
  y: number;
  look: Look;
}

/** Invented types, not people from the village. */
const LOOKS: Look[] = [
  { build: 'm', height: 1.76, girth: 1.14, skin: 0xd99a7c, hair: 0x8d8a84, hairStyle: 'cap', top: 0x4a5a3a, accent: 0x6b5a3a, sleeves: 'long', bottoms: 0x3a3a3c, lower: 'trousers', shoes: 0x2a211b, beard: true },
  { build: 'm', height: 1.83, girth: 0.96, skin: 0xdb9f80, hair: 0x4b3322, hairStyle: 'short', top: 0x7a6a52, accent: 0x7a2e2b, sleeves: 'long', bottoms: 0x3d4a61, lower: 'trousers', shoes: 0x5a3f2b, beard: true },
  { build: 'm', height: 1.7, girth: 1.22, skin: 0xd2907a, hair: 0xb8b4ac, hairStyle: 'bald', top: 0xd0ccc0, accent: 0x3a3a3c, sleeves: 'short', bottoms: 0x4b4a3a, lower: 'trousers', shoes: 0x1b1b1d },
  { build: 'f', height: 1.64, girth: 1.08, skin: 0xd99a7c, hair: 0x7c3f22, hairStyle: 'long', top: 0x5c4b6e, accent: 0x33363a, sleeves: 'long', bottoms: 0x2c3a52, lower: 'trousers', shoes: 0x3a2a1e },
];

/** Someone on the way from one pub to the next; `i` seeds the variation. */
export const roamer = (i: number): Look => ({ ...villagerLook(i * 7 + 3), ...(i % 3 === 0 ? { ...LOOKS[(i / 3) % LOOKS.length] } : {}), glasses: false });

/** Is it the hour of the drunks? From midnight until the first light. */
export const lateHour = (hour: number): boolean => hour < 5;

/** The one bench of the churchyard park (OpenStreetMap) that is taken by day. There were four sleepers; the user asked for one at most. */
const BENCHES: [number, number][] = [[34.56, 43.18]];

/** Lying on a bench: feet, seat height and direction. Benches look at the nearest path, the sleeper lies along the seat; `up`: on the path side, where one gets off. */
export function alongBench(index: MapIndex, [x, z]: [number, number], half = 0.88): { x: number; y: number; z: number; yaw: number; up: { x: number; z: number } } {
  const path = index.nearestRoad(x, z, 25, () => true), front = path ? Math.atan2(path.x - x, path.z - z) : 0, yaw = front + Math.PI / 2;
  return { x: x + Math.sin(yaw) * half, y: 0.6, z: z + Math.cos(yaw) * half, yaw, up: { x: x + Math.sin(front) * 0.95, z: z + Math.cos(front) * 0.95 } };
}

export function beds(map: GajaryMapData, index: MapIndex): Bed[] {
  const out: Bed[] = [];
  BENCHES.forEach(([bx, bz], i) => {
    const bench = map.benches.find(([x, z]) => Math.hypot(x - bx, z - bz) < 0.5);
    if (!bench) return;
    out.push({ ...alongBench(index, bench, LOOKS[i].height / 2), look: LOOKS[i] });
  });
  return out;
}

/** What they emptied before falling asleep. */
export function bottles(kit: Kit, list: Bed[]): void {
  list.forEach((b, i) => {
    const g = kit.at(b.x - Math.sin(b.yaw) * 0.9, b.z - Math.cos(b.yaw) * 0.9, b.yaw + Math.PI / 2);
    const glass = [0x3f6b3a, 0x6b4a22, 0x7f9a86];
    for (let k = 0; k < 3; k++) {
      const [x, z, c] = [-0.5 + k * 0.42 + (i % 2) * 0.1, 0.5 + ((k * 7 + i * 3) % 5) * 0.07, glass[(k + i) % 3]];
      if (k === 1) g.bar([x, 0.05, z], [x + 0.17, 0.05, z + 0.08], 0.036, c, 7).bar([x + 0.17, 0.05, z + 0.08], [x + 0.25, 0.05, z + 0.12], 0.014, c, 6);
      else g.cyl(0.036, 0.036, 0.17, x, 0.02, z, c, 8).cyl(0.034, 0.013, 0.09, x, 0.19, z, c, 8);
    }
    g.box(0.3, 0.22, 0.2, 0.75, 0.02, 0.5, [0xd8d6cc, 0x3f7fb5, 0xc8a03a, 0xd8d6cc][i % 4]);
  });
}

const one = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

export const LINES = {
  mended: () => one([tr('Zašili ma. Vraj to bude pekná jazva!', 'They stitched me up. It will be a fine scar!'), tr('Tri lieky a papier na podpis. Som ako nový človek.', 'Three pills and a form to sign. Good as new.'), tr('Doktor povedal, že mám tvrdú hlavu.', 'The doctor said I have a thick skull.')]),
  woken: () => one([tr('Čo ma budíš?!', 'Why did you wake me?!'), tr('Ja som ešte nedospal!', 'I was not done sleeping!'), tr('Kto mi vypil pivo?!', 'Who drank my beer?!'), tr('Teraz uvidíš!', 'Now you will see!')]),
  /** Knocked over by somebody running, and once they are up again. */
  toppled: () => one([tr('Ááá!', 'Aaah!'), tr('Moje vajíčka!', 'My eggs!'), tr('Kam letíš?!', 'Where is the fire?!'), tr('Zrazil ma vlak!', 'A train has hit me!'), tr('Ojojój!', 'Ouch, ouch!')]),
  dusted: () => one([tr('Behať sa chodí na ihrisko!', 'Running is for the football ground!'), tr('Daj si blinker, keď beháš!', 'Use an indicator when you run!'), tr('Kto mi teraz vyperie nohavice?!', 'Who is going to wash my trousers now?!'), tr('Ani traktor by ma tak nezložil!', 'Not even a tractor would have floored me like that!')]),
  /** The player as an old lady, to nobody in particular. */
  back: () => one([tr('Jój, moje kríže!', 'Oh, my poor back!'), tr('Zas ma seklo!', 'My back has gone again!'), tr('Bude pršať. Cítim to v krížoch.', 'It is going to rain. I feel it in my back.'), tr('Ja už nemám dvadsať… ani šesťdesiat!', 'I am not twenty any more… nor sixty!'), tr('To máš z toho okopávania zemiakov!', 'That comes from all that potato hoeing!'), tr('Kde mám tú masť z diviaka?!', 'Where is that boar ointment of mine?!')]),
  fight: () => one([tr('Poď sem!', 'Come here!'), tr('Ja ti dám!', 'I will show you!'), tr('Hik!', 'Hic!'), tr('Neutekaj!', 'Stop running!')]),
  beaten: () => one([tr('Dobre, dobre…', 'All right, all right…'), tr('Idem si ľahnúť…', 'I am going to lie down…')]),
  gaveUp: () => one([tr('Kašlem na teba…', 'Forget it…'), tr('Idem spať.', 'Back to sleep.')]),
  hurt: () => one([tr('Au!', 'Ouch!'), tr('Čo robíš?!', 'What are you doing?!'), tr('Pomoc!', 'Help!'), tr('Zavolám políciu!', 'I am calling the police!')]),
  brave: () => one([tr('Toto ti nedarujem!', 'You will pay for this!'), tr('Tak ty takto?!', 'So that is how it is?!')]),
  /** At a feast: those who run, and those who step in. */
  panic: () => one([tr('Ááá! Pomoc!', 'Aaah! Help!'), tr('Bijú sa! Utekajte!', 'A fight! Run!'), tr('Ježišmária!', 'Good heavens!'), tr('Zavolajte políciu!', 'Call the police!'), tr('Au! Nechaj ma!', 'Ouch! Leave me alone!')]),
  help: () => one([tr('Hej! Nechaj ich na pokoji!', 'Hey! Leave them alone!'), tr('Zábavu nám kaziť nebudeš!', 'You will not spoil our party!'), tr('Chlapi, poďte sem!', 'Lads, over here!')]),
  officer: () => one([tr('Útok na políciu?!', 'Attacking the police?!'), tr('Na zem!', 'Down on the ground!')]),
  stop: () => one([tr('Stoj! Polícia!', 'Stop! Police!'), tr('Zostaňte stáť!', 'Stay where you are!'), tr('Nemáte kam ujsť!', 'There is nowhere to run!')]),
  cuffs: () => one([tr('Ruky za chrbát!', 'Hands behind your back!'), tr('Ste zatknutý, poďte.', 'You are under arrest, come along.')]),
  roam: () => one([tr('Kde je tu krčma?', 'Where is the pub?'), tr('Ešte jedno!', 'One more!'), tr('Hik!', 'Hic!'), tr('Kde bývam?', 'Where do I live?'), tr('Na Záhorí… ', 'In Záhorie… '), tr('Kto mi hýbe cestou?', 'Who is moving the road?')]),
  buddy: () => one([tr('Kamoš môj!', 'My best friend!'), tr('Požičaj euro…', 'Lend me a euro…'), tr('Počkaj na mňa!', 'Wait for me!'), tr('Poď si vypiť!', 'Come and have a drink!'), tr('Mám ťa rád!', 'I love you, man!')]),
  shove: () => one([tr('Čo na mňa zízaš?!', 'What are you staring at?!'), tr('Ty si mi vypil pivo!', 'You drank my beer!')]),
  /** Someone whose bicycle or scooter is being taken, first words and later ones. */
  robbed: () => one([tr('Hej! To je moje!', 'Hey! That is mine!'), tr('Zlodej!', 'Thief!'), tr('Čo robíš?! Pusti!', 'What are you doing?! Let go!')]),
  chase: () => one([tr('Vráť mi to!', 'Give it back!'), tr('Stoj, zlodej!', 'Stop, thief!'), tr('Chyťte zlodeja!', 'Catch the thief!')]),
  lost: () => one([tr('Však ja si ťa nájdem!', 'I will find you!'), tr('No nič, idem pešo…', 'Oh well, I will walk…')]),
  jog: () => one([tr('Uf… ešte jedno kolo!', 'Phew… one more round!'), tr('Od pondelka behám!', 'I have been running since Monday!'), tr('Dobrý! Nestíham!', 'Hello! No time!'), tr('Po tých jaterniciach treba!', 'After all those sausages one has to!')]),
  way: () => one([tr('Z cesty!', 'Out of the way!'), tr('Cink-cink!', 'Ding-ding!'), tr('Uhni, prosím ťa!', 'Move over, please!')]),
  home: () => one([tr('Už svitá… idem domov.', 'It is getting light… I am off home.'), tr('Idem spať.', 'Off to bed.')]),
  ape: () => one([tr('Ježišmária, opica!', 'Good heavens, an ape!'), tr('Volajte zoo do Bratislavy!', 'Call the zoo in Bratislava!'), tr('To je od Čermáka, tam býva plno.', 'That one is from Čermák, the place is full of them.'), tr('Už nikdy nepijem!', 'I will never drink again!'), tr('Má starosta nového poslanca?', 'Has the mayor got a new councillor?'), tr('Banán nemám, choď do Jednoty!', 'I have no banana, go to the Jednota!')]),
  muscles: () => one([tr('Jój, ty musíš jesť veľa halušiek!', 'Wow, you must eat a lot of halušky!'), tr('Nebude ti zima, synku?', 'Will you not be cold, son?'), tr('Svaly má, ale drevo porúbať nepríde.', 'Muscles, yes, but he never comes to chop my wood.'), tr('Taký som bol aj ja. Pred vojnou.', 'I looked like that too. Before the war.'), tr('Daj si sveter, prechladneš!', 'Put a sweater on, you will catch a cold!')]),
  dance: () => one([tr('To mu dal Pán Boh do kolien?', 'Is that the Lord\'s gift to the knees?'), tr('Zavolajte doktora! Alebo kapelu!', 'Call a doctor! Or the band!'), tr('Takto sme tancovali za Husáka.', 'That is how we danced under Husák.'), tr('Nahraj to na internet!', 'Put it on the internet!'), tr('Ešte raz! Ale pomalšie, ja mám kĺby.', 'Once more! But slower, I have joints.'), tr('Toto na omši nerob.', 'Do not do that at mass.')]),
  muscleKid: () => one([tr('Ujo, môžem si chytiť?', 'Can I touch them?'), tr('Zdvihneš aj traktor?', 'Can you lift a tractor?')]),
  apeKid: () => one([tr('Mami, opica!', 'Mum, an ape!'), tr('Môžem si ju nechať?', 'Can I keep it?'), tr('Dáš si banán?', 'Do you want a banana?')]),
  snore: () => 'Zzz…',
};
