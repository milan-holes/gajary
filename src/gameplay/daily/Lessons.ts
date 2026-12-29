import { gendered } from '../../entities/Characters';
import { Humanoid, villagerLook } from '../../entities/Humanoid';
import { tr } from '../../i18n';
import type { Hint } from '../../ui/Icons';
import { SOUTH } from '../../world/SchoolRooms';
import type { Actor } from '../feasts/Scene';
import { isWeekend } from '../league/LeagueRules';
import { DailyScene, type DailyHost } from './DailyScene';
import { atSchool, child, schoolTime } from './SchoolKids';

type Pt = [number, number];
/** A room with a blackboard, in the frame of the school: its corner, how far it reaches, and the desks from there (world/School.ts, world/SchoolRooms.ts). */
export interface ClassRoom { id: string; x0: number; x1: number; z0: number; z1: number; desks: number[]; subject: 'maths' | 'slovak' | 'science' | 'history' | 'small' }
const [SX, SZ] = SOUTH, ROWS = [2.6, 4.4, 6.2], THREE_DEEP = [2.3, 3.9, 5.5];
export const CLASSROOMS: readonly ClassRoom[] = [
  { id: 'north', x0: 35.1, x1: 43.6, z0: 9.1, z1: 16.85, desks: THREE_DEEP, subject: 'slovak' },
  { id: 'science', x0: 17.5, x1: 26.1, z0: 9.1, z1: 16.85, desks: [2.4, 4.4], subject: 'science' },
  ...([[17.5, 'maths'], [26.3, 'history'], [35.1, 'small']] as const).map(([x, subject]) => ({ id: `south${x}`, x0: x + SX, x1: x + 8.5 + SX, z0: 9.1 + SZ, z1: 16.5 + SZ, desks: THREE_DEEP, subject })),
];

/** Towards the blackboard: +X of the school. */
const AHEAD = Math.atan2(0.9595, 0.2818);

/** All chairs of a room, front row last. */
export const chairs = (r: ClassRoom): Pt[] => r.desks.flatMap((d) => ROWS.flatMap((z) => [-0.3, 0.3].map((e): Pt => [r.x0 + d - 0.55, r.z0 + z + e])));

const one = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** What is said in a lesson: the teacher, the class. */
function words(subject: ClassRoom['subject']): { teacher: string[]; class: string[] } {
  switch (subject) {
    case 'maths': return {
      teacher: [tr('Keď má Jožo päť jabĺk a tri zje, čo má Jožo?', 'If Jožo has five apples and eats three, what does Jožo have?'), tr('Kto mi povie Pytagorovu vetu? Nie, Mišo, nie po záhorácky.', 'Who can tell me Pythagoras\' theorem? No, Mišo, not in dialect.')],
      class: [tr('Brucho má!', 'A stomach ache!'), tr('Ja som mal štyri. Aj ty?', 'I got four. You too?')],
    };
    case 'slovak': return {
      teacher: [tr('Vybrané slová po b: by, aby, byť, bystrý, Bystrica…', 'Say the special words after b: by, aby, byť, bystrý, Bystrica…'), tr('V diktáte ste mali viac chýb než slov.', 'Your dictation had more mistakes than words.')],
      class: [tr('Kobyla, býk, bylina!', 'Kobyla, býk, bylina!'), tr('Píše sa tam ypsilon?', 'Is that written with a y?')],
    };
    case 'science': return {
      teacher: [tr('Kostra sa volá Fero a nikto mu nebude dávať čiapku.', 'The skeleton is called Fero and nobody puts a cap on him.'), tr('Bocian je sťahovavý vták. Suseda nie je, tá len chodí po dedine.', 'The stork is a migratory bird. The neighbour is not, she only walks round the village.')],
      class: [tr('Paní učiteľka, on zjedol magnet!', 'Miss, he ate the magnet!'), tr('Môžem na záchod?', 'May I go to the toilet?')],
    };
    case 'history': return {
      teacher: [tr('Bunkre za dedinou sú z rokov 1936 až 1938. Zapíšte si to.', 'The bunkers behind the village are from 1936 to 1938. Write that down.'), tr('Prvá písomná zmienka? Nie, nie na Facebooku.', 'The first written mention? No, not on Facebook.')],
      class: [tr('Dedo hovoril, že si to pamätá!', 'Grandpa said he remembers that!'), tr('Koľko je do zvonenia?', 'How long till the bell?')],
    };
    default: return {
      teacher: [tr('Ruky na lavicu, ústa na zámok.', 'Hands on the desk, mouths shut.'), tr('M ako mama, mama má Emu.', 'M for mama, mama has Ema.')],
      class: [tr('Ema má mamu!', 'Ema has a mum!'), tr('Mne vypadol zub!', 'I have lost a tooth!')],
    };
  }
}

/** A lesson behind one door: a class at its desks and a teacher at the board. Who sits there, what is taught and the timetable are invented. */
export class Lesson extends DailyScene {
  private teacher: Actor | null = null;
  private pupils: Actor[] = [];
  /** The chair nobody has taken, for whoever drops in. */
  private readonly spare: { x: number; z: number };
  private readonly board: { x: number; z: number }[];
  private readonly say_: ReturnType<typeof words>;
  private sat = 0;

  constructor(host: DailyHost, private readonly room: ClassRoom, private readonly n: number) {
    const [mx, mz] = atSchool((room.x0 + room.x1) / 2, (room.z0 + room.z1) / 2);
    super(host, { x: mx, z: mz }, 17);
    const all = chairs(room), [sx, sz] = atSchool(...all[1]);
    this.spare = { x: sx, z: sz };
    this.board = [-1.5, 1.2].map((e) => { const [x, z] = atSchool(room.x1 - 0.75, (room.z0 + room.z1) / 2 + e - 0.6); return { x, z }; });
    this.say_ = words(room.subject);
  }

  /** Whoever is at a lesson never meets the player on the way there. */
  public override readonly sudden: boolean = false;

  public due(hour: number): boolean {
    return schoolTime(hour) && hour >= 8 && hour < 14.5 && !isWeekend(this.host.day);
  }

  /** Inside a building one sees them only from the room itself. */
  public override away(me: { x: number; z: number }): number {
    return super.away(me) * 4;
  }

  protected people(): void {
    const { room, n } = this, small = room.subject === 'small';
    this.pupils = [];
    chairs(room).forEach(([x, z], i) => {
      // One chair in three stays empty, and the one for the guest
      if (i === 1 || (i * 5 + n * 3) % 7 < 2) return;
      const k = 40 + n * 20 + i, body = child(k, false, (small ? 1.15 : 1.36) + ((k * 7) % 5) * 0.045), at = atSchool(x, z), a = this.actor(body, at[0], at[1], AHEAD, 'sit');
      const habit = (k * 3) % 7;
      a.pose = (b, t) => {
        const turn = Math.floor(t / 5 + k) % 4;
        if (habit === 6 && !small) b.slump(0.8);
        else if (habit < 3 && turn === 1) b.handUp(t);
        else if (turn !== 3) b.write(t);
      };
      this.pupils.push(a);
    });
    const woman = n % 3 !== 1;
    this.teacher = this.actor(new Humanoid({ ...villagerLook(1420 + n * 3), build: woman ? 'f' : 'm', hairStyle: woman ? 'bun' : 'short', lower: woman ? 'skirt' : 'trousers', glasses: n % 2 === 0, height: woman ? 1.68 : 1.8, beard: !woman }), this.board[0].x, this.board[0].z, AHEAD + Math.PI, 'chat');
  }

  protected step(dt: number): void {
    const t = this.teacher;
    if (this.held) this.sat += dt;
    if (!t || t.away) return;
    // To the board and back, and in between a word to the class
    const slot = Math.floor(this.time / 7), to = this.board[slot % 2], writes = slot % 3 === 1;
    if (!this.go(t, to.x, to.z, 0.9, dt)) return void (t.pose = undefined);
    t.act = writes ? 'stand' : 'chat';
    t.pose = writes ? (b, time) => b.chalk(time) : undefined;
    const yaw = writes ? AHEAD : AHEAD + Math.PI;
    t.yaw += Math.atan2(Math.sin(yaw - t.yaw), Math.cos(yaw - t.yaw)) * Math.min(1, dt * 5);
  }

  public override get busy(): boolean {
    return this.held;
  }

  public override leave(): void {
    this.free();
  }

  private nearSpare(x: number, z: number): boolean {
    return this.cast.length > 0 && Math.hypot(this.spare.x - x, this.spare.z - z) < 1.1;
  }

  private talker(x: number, z: number): Actor | null {
    return this.cast.find((a) => !a.away && Math.hypot(a.x - x, a.z - z) < 1.7) ?? null;
  }

  public prompt(x: number, z: number): Hint | null {
    if (this.nearSpare(x, z)) return { use: 'school', text: tr('Sadnúť si do lavice', 'Sit down at the desk') };
    const who = this.talker(x, z);
    return who ? { use: 'talk', text: who.child ? tr('Pozdraviť žiakov', 'Say hello to the pupils') : tr('Ospravedlniť sa za meškanie', 'Apologise for being late') } : null;
  }

  public use(x: number, z: number): boolean {
    if (this.held) {
      this.free();
      return true;
    }
    if (this.nearSpare(x, z)) {
      this.sat = 0;
      this.hold(this.spare.x, this.spare.z, AHEAD, (body, time) => { body.sit(time, 0.47); if (Math.floor(time / 4) % 3) body.write(time); else body.handUp(time); });
      if (this.teacher) this.say(this.teacher, tr(gendered('Vy ste nový? Alebo ste z roku 1998 ešte neodišli?', 'Vy ste nová? Alebo ste z roku 1998 ešte neodišli?'), 'Are you new? Or did you never leave in 1998?'), 4.5);
      this.host.sound('chime');
      return true;
    }
    const who = this.talker(x, z);
    if (!who) return false;
    this.say(who, who.child
      ? one([tr('Dobrý deň!', 'Good day!'), tr('Pst, píšeme písomku!', 'Shh, we are writing a test!'), tr('Nemáte ťahák?', 'Do you have a crib sheet?')])
      : one([tr('Rodičovské je až v utorok.', 'Parents\' evening is not until Tuesday.'), tr('Prosím, vyrušujete. A prezujte sa.', 'Please, you are disturbing us. And change your shoes.')]));
    return true;
  }

  protected lines(): { who: Actor; text: string }[] {
    const [a, b] = this.pupils.filter((p) => !p.away), { teacher: t, say_: s } = this;
    if (!t || !a || !b) return [];
    return [{ who: t, text: s.teacher[0] }, { who: a, text: s.class[0] }, { who: t, text: s.teacher[1] }, { who: b, text: s.class[1] }];
  }
}
