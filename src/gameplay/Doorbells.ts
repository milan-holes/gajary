import type { Speech } from '../entities/PlayerAndPeds';
import { tr } from '../i18n';

/** A bell push that can be rung: beside a front door, or on the post of a gate. */
export interface Bell {
  x: number;
  z: number;
  /** Height of the answer. */
  y: number;
  gate: boolean;
  /** From the bell away from its door: 1 to the right as seen by a caller, -1 to the left. */
  away?: 1 | -1;
}

/** Nobody is at home, a dog, somebody friendly or not, or the police after too much of it. */
export type Reply = 'nobody' | 'dog' | 'home' | 'sleepy' | 'angry' | 'police';

/** Within this many metres one can press the button. */
const ARM = 1.35;

/** Always the same for the same house: is anybody in, and do they keep a dog? */
const lot = (b: Bell): number => {
  const v = Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** Who answers the `rings`-th ring in a row at this hour. The people behind the doors are invented. */
export function reply(bell: Bell, rings: number, hour: number): Reply {
  const l = lot(bell), night = hour < 6 || hour >= 22;
  if (l < 0.25) return 'nobody';
  if (rings >= 5) return 'police';
  if (rings >= 3) return 'angry';
  if (l < 0.45) return 'dog';
  return night ? 'sleepy' : 'home';
}

const one = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

function words(what: Reply): string {
  switch (what) {
    case 'nobody': return tr('…nikto nie je doma', '…nobody is at home');
    case 'dog': return tr('Hav! Hav! Hav!', 'Woof! Woof! Woof!');
    case 'home': return one([
      tr('Kto je tam?', 'Who is there?'), tr('Už idem, už idem!', 'Coming, coming!'), tr('Nič nekupujeme!', 'We are not buying anything!'), tr('Pošta? Polož to do schránky.', 'Post? Put it in the letterbox.'),
      tr('Muž je v krčme, skús tam.', 'My husband is in the pub, try there.'), tr('Vajcia budú až v piatok.', 'No eggs before Friday.'), tr('Vyzuj sa, keď ideš dnu!', 'Shoes off if you come in!'), tr('Práve obedujeme!', 'We are just having lunch!'),
    ]);
    case 'sleepy': return one([tr('Vieš, koľko je hodín?!', 'Do you know what time it is?!'), tr('Ľudia tu spia!', 'People are asleep here!'), tr('Kto to zvoní o takomto čase?', 'Who rings at this hour?')]);
    case 'angry': return one([tr('Prestaň zvoniť!', 'Stop ringing!'), tr('Ešte raz a pustím psa!', 'Once more and I let the dog out!'), tr('To sú zase tie deti!', 'Those kids again!')]);
    case 'police': return tr('Volám políciu!', 'I am calling the police!');
  }
}

export class Doorbells {
  private rung: { bell: Bell; count: number; quiet: number }[] = [];
  private pending: { bell: Bell; what: Reply; wait: number }[] = [];
  private said: { at: Speech; left: number }[] = [];

  constructor(private readonly bells: Bell[]) {}

  /** The button within reach. */
  public near(x: number, z: number): Bell | null {
    let best: Bell | null = null, dist = ARM;
    for (const b of this.bells) {
      if (Math.abs(b.x - x) > dist || Math.abs(b.z - z) > dist) continue;
      const d = Math.hypot(b.x - x, b.z - z);
      if (d < dist) [best, dist] = [b, d];
    }
    return best;
  }

  /** Press the button. The answer takes a moment. */
  public ring(bell: Bell, hour: number): Reply {
    let r = this.rung.find((q) => q.bell === bell);
    if (!r) this.rung.push((r = { bell, count: 0, quiet: 0 }));
    r.count++;
    r.quiet = 0;
    const what = reply(bell, r.count, hour);
    this.pending = this.pending.filter((p) => p.bell !== bell);
    this.pending.push({ bell, what, wait: what === 'dog' ? 0.7 : what === 'nobody' ? 3.5 : 1.3 + Math.random() * 1.4 });
    // They have called: the next caller starts from the beginning
    if (what === 'police') r.count = 0;
    return what;
  }

  /** `answer` is told who has just answered. */
  public update(dt: number, answer: (what: Reply, bell: Bell) => void): void {
    for (const r of this.rung) r.quiet += dt;
    this.rung = this.rung.filter((r) => r.quiet < 40);
    for (const s of this.said) s.left -= dt;
    this.said = this.said.filter((s) => s.left > 0);
    for (const p of this.pending) {
      p.wait -= dt;
      if (p.wait > 0) continue;
      this.said = this.said.filter((s) => s.at.x !== p.bell.x || s.at.z !== p.bell.z);
      this.said.push({ at: { x: p.bell.x, y: p.bell.y, z: p.bell.z, text: words(p.what) }, left: 3.2 });
      answer(p.what, p.bell);
    }
    this.pending = this.pending.filter((p) => p.wait > 0);
  }

  public speeches(): Speech[] {
    return this.said.map((s) => s.at);
  }
}
