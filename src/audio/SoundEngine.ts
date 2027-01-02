import { tr } from '../i18n';
import { Samples, type Loop, type Play, type Sound } from './Samples';
import { TEMPO, eighth, type Hit } from './Tunes';

/** What is driven: it decides how the engine sounds. */
export type Motor = 'car' | 'bike' | 'heavy' | 'boat' | 'cutter' | 'rotor';

/** Speeds at which the gearbox changes up, m/s. */
const GEARS = [0, 6, 12, 19, 28, 60];

/** Revolutions, 0 idle … 1 screaming, at this speed: they fall with every change of gear. */
export function revs(speed: number): number {
  const v = Math.min(59, Math.abs(speed)), g = Math.max(0, GEARS.findIndex((_, i) => v < (GEARS[i + 1] ?? Infinity)));
  const k = Math.min(1, (v - GEARS[g]) / (GEARS[g + 1] - GEARS[g]));
  return g === 0 ? k * 0.75 : 0.35 + k * 0.5;
}

/** The last station plays what the player has put together, see ui/Playlist.ts. */
export const OWN = 3;
export const STATIONS: readonly (readonly [string, string])[] = [['Vypnuté', 'Off'], ['Rádio Záhorie FM', 'Rádio Záhorie FM'], ['Bratislava Beats FM', 'Bratislava Beats FM'], ['Môj playlist', 'My playlist']];

/** What one hears of the surroundings, each 0 … 1. */
export interface Around { village: number; night: number; wind: number; pub: number; crowd: number }

/** Every sound of the game. Recordings (Samples.ts) carry nearly all of it; only whistle, fairground organ and singing are still computed. */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private samples: Samples | null = null;
  private readonly loops = new Map<Sound, Loop>();
  private radioStation = 0; // 0 = off, 1 = Záhorie, 2 = Bratislava, 3 = the player's own
  private noise: AudioBuffer | null = null;
  private quiet = false;
  private step = 0;
  /** Time on the clock of the sound card at which the next eighth is due. */
  private due = 0;
  private wasDriving = false;
  private lastSpeed = 0;


  /** Silence while the page is in the background. */
  public sleep(hidden: boolean): void {
    if (hidden) void this.ctx?.suspend();
    else void this.ctx?.resume();
  }

  /** The game stands still behind a map or a window: no engine and no siren until it goes on, instead of one tone that never ends. */
  public hush(): void {
    if (!this.ctx || this.quiet) return;
    this.quiet = true;
    for (const name of ['engine-low', 'engine-high', 'siren', 'crowd'] as const) this.loops.get(name)?.level(0, 0.05);
  }

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.samples = new Samples(this.ctx);
    void this.samples.load(import.meta.env.BASE_URL);
  }

  private get on(): boolean {
    return this.ctx?.state === 'running';
  }

  private play(name: Sound, how?: Play): void {
    this.samples?.play(name, how);
  }

  /** Volume of something that never stops; it begins the first time it is heard. */
  private level(name: Sound, volume: number, seconds?: number, dull?: number): Loop | null {
    let l = this.loops.get(name) ?? null;
    if (!l) {
      if (volume <= 0 || !this.on) return null;
      l = this.samples!.loop(name, dull);
      if (!l) return null;
      this.loops.set(name, l);
    }
    l.level(volume, seconds);
    return l;
  }

  public cycleRadio(): string {
    this.init();
    this.radioStation = (this.radioStation + 1) % STATIONS.length;
    this.step = this.due = 0;
    return this.getRadioName();
  }

  public get station(): number {
    return this.radioStation;
  }

  /** The station of the last visit. */
  public tune(station: number): void {
    this.radioStation = Math.max(0, Math.min(STATIONS.length - 1, Math.round(station)));
  }

  public getRadioName(): string {
    return tr(...STATIONS[this.radioStation]);
  }

  /** `motor`: what the player drives, `null` on foot. `police`: metres to the nearest police car, `rescue` to an ambulance on its way. */
  public update(motor: Motor | null, speed: number, wantedLevel: number, police = 40, rescue = Infinity): void {
    if (!this.ctx || !this.on) return;
    this.quiet = false;
    this.engine(motor, speed);
    // Nearer and nearer: that is what makes one run
    const siren = wantedLevel > 0 ? 0.05 + 0.32 * Math.max(0, 1 - police / 170) ** 2 : 0, help = 0.24 * Math.max(0, 1 - rescue / 190) ** 2;
    this.level('siren', Math.max(siren, help), 0.25, 3200);
    if (motor && motor !== 'cutter' && this.radioStation > 0 && this.radioStation < OWN) this.radio();
    else this.due = 0;
  }

  /** When the next blade of the rotor beats, in the time of the audio clock. */
  private blade = 0;

  private engine(motor: Motor | null, speed: number): void {
    if (motor && !this.wasDriving) {
      this.play('car-door', { volume: motor === 'car' || motor === 'heavy' ? 0.4 : 0 });
      this.play('start', { volume: 0.35, rate: motor === 'cutter' ? 1.9 : motor === 'rotor' ? 0.8 : motor === 'bike' ? 1.4 : motor === 'heavy' ? 0.7 : 1, after: 0.25 });
    }
    this.wasDriving = motor !== null;
    // The engine of a helicopter always turns at the same speed; what one hears are the blades
    if (motor === 'rotor') {
      const now = this.ctx!.currentTime;
      if (this.blade < now) this.blade = now + 0.02;
      for (; this.blade < now + 0.15; this.blade += 0.086) this.play('kick', { volume: 0.13, rate: 0.62, after: this.blade - now, spread: 0.01 });
    }
    const r = motor === 'rotor' ? 0.7 + Math.abs(speed) * 0.003 : revs(speed), pitch = motor === 'cutter' ? 2.5 : motor === 'rotor' ? 1.5 : motor === 'bike' ? 1.75 : motor === 'heavy' ? 0.62 : motor === 'boat' ? 1.15 : 1;
    // Under load it is louder than rolling
    const load = Math.min(1, Math.max(0, (Math.abs(speed) - Math.abs(this.lastSpeed)) * 6)), loud = motor ? 0.16 + r * 0.12 + load * 0.06 : 0;
    this.lastSpeed = speed;
    this.level('engine-low', loud * Math.cos((r * Math.PI) / 2), 0.12)?.rate(pitch * (0.85 + r * 0.75));
    this.level('engine-high', loud * 0.8 * Math.sin((r * Math.PI) / 2), 0.12)?.rate(pitch * (0.6 + r * 0.55));
  }

  /** What there is to hear around the player. */
  public setAround(a: Around): void {
    if (!this.on) return;
    this.level('village', a.village * 0.16, 1.2);
    this.level('night', a.night * 0.07, 1.2);
    this.level('wind', a.wind * 0.12, 1.2, 1400);
    this.level('pub', a.pub * 0.22, 0.5);
    this.level('crowd', a.crowd * 0.3, 0.4);
  }

  /** A little ahead of time, so that the beat does not depend on the pictures. */
  private radio(): void {
    const now = this.ctx!.currentTime;
    if (this.due < now) this.due = now + 0.05;
    while (this.due < now + 0.2) {
      // Played by hand: never quite on the beat, never equally loud
      for (const h of eighth(this.radioStation, this.step)) this.hit({ ...h, volume: h.volume * (0.85 + Math.random() * 0.25) }, this.due - now + Math.random() * 0.012);
      this.step++;
      this.due += 30 / TEMPO[this.radioStation];
    }
  }

  private hit(h: Hit, after: number): void {
    if (h.what === 'kick' || h.what === 'snare' || h.what === 'hat') this.play(h.what, { volume: h.volume, after, spread: 0.02, echo: 0.08 });
    else this.samples?.note(h.what, h.midi, h.volume, h.seconds, after, 0.12);
  }

  public playHorn(distance = 0): void {
    this.init();
    const near = Math.max(0, 1 - distance / 90) ** 1.5;
    if (near < 0.02) return;
    this.play('horn', { volume: 0.5 * near, spread: 0.02 });
    this.play('horn', { volume: 0.3 * near, rate: 1.26, spread: 0.02 });
  }

  /** Foot against ball. */
  public playKick(): void {
    this.play('ball', { volume: 0.55, rate: 1.15, spread: 0.12 });
  }

  /** One step of the player. */
  public playStep(ground: 'road' | 'grass' | 'snow' | 'wood', running: boolean): void {
    this.play(`step-${ground}`, { volume: running ? 0.2 : 0.09, rate: running ? 1 : 0.9, spread: 0.1, echo: ground === 'wood' ? 0.2 : 0.08 });
  }

  /** Fist on a jacket, or only air. */
  public playPunch(hit: boolean, force = 1): void {
    if (!hit) return this.play('swoosh', { volume: 0.28, rate: 1.15, spread: 0.12 });
    this.play(force > 1.2 ? 'punch-hard' : 'punch', { volume: Math.min(0.95, 0.65 * force), spread: 0.1 });
  }

  /** The sole of a shoe in somebody's belly. */
  public playFoot(): void {
    this.play('foot', { volume: 0.8, spread: 0.1 });
  }

  /** What escapes somebody in a fight. */
  public playVoice(what: 'hurt' | 'effort' | 'down' | 'laugh', woman: boolean, volume = 0.45): void {
    this.play(`${what}-${woman ? 'f' : 'm'}`, { volume, spread: 0.07 });
  }

  /** Children laughing `distance` metres away: women's laughs, higher and quicker. */
  public playGiggle(distance: number): void {
    this.play('laugh-f', { volume: 0.3 * Math.max(0, 1 - distance / 45) ** 1.5, rate: 1.42, spread: 0.12, away: distance });
  }

  /** The round begins. */
  public playGong(): void {
    this.play('gong', { volume: 0.7, rate: 0.7, spread: 0, echo: 0.6 });
  }

  /** Somebody falls to the ground. */
  public playThud(): void {
    this.play('thud', { volume: 0.7, after: 0.45, spread: 0.1 });
  }

  /** Handcuffs close. */
  public playHandcuffs(): void {
    for (const after of [0, 0.35]) this.play('cuffs', { volume: 0.5, rate: 1.2, after });
  }

  /** An electric doorbell. */
  public playDoorbell(): void {
    this.play('doorbell', { volume: 0.4, spread: 0 });
  }

  /** Hinges and the latch. */
  public playGate(open: boolean): void {
    this.play('gate', { volume: 0.3, rate: open ? 1 : 1.12, seconds: 1.3 });
    if (!open) this.play('latch', { volume: 0.5, after: 0.6 });
  }

  /** Beer going down, and the glass on the table. */
  public playDrink(): void {
    for (let i = 0; i < 3; i++) this.play('gulp', { volume: 0.4, after: i * 0.36 });
    this.play('glass', { volume: 0.35, rate: 0.8, after: 1.15 });
  }

  /** Two glasses meet. */
  public playClink(): void {
    this.play('glass', { volume: 0.4 });
  }

  /** Cards on the table of the pub. */
  public playCard(what: 'draw' | 'play' | 'shuffle'): void {
    this.play(what === 'draw' ? 'card' : what === 'play' ? 'card-down' : 'shuffle', { volume: 0.6 });
  }

  /** A chessman is put down. */
  public playPiece(taken: boolean): void {
    this.play('piece', { volume: 0.55 });
    if (taken) this.play('piece', { volume: 0.35, rate: 0.85, after: 0.12 });
  }

  /** Countdown of a race: low ones and a high one. */
  public playBeep(go: boolean): void {
    this.samples?.note('piano', go ? 84 : 72, 0.4, go ? 1 : 0.3);
    if (go) this.samples?.note('piano', 79, 0.3, 1);
  }

  /** The referee: a pea whistle, two tones that flutter. */
  public playWhistle(): void {
    this.whistle(0, 0.16);
    this.whistle(0.22, 0.42);
  }

  private whistle(after: number, seconds: number): void {
    if (!this.on) return;
    const ctx = this.ctx!, at = ctx.currentTime + after, g = ctx.createGain(), pea = ctx.createOscillator(), deep = ctx.createGain();
    pea.frequency.value = 38 + Math.random() * 6;
    deep.gain.value = 130;
    pea.connect(deep);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.05, at + 0.02);
    g.gain.setValueAtTime(0.05, at + seconds - 0.05);
    g.gain.exponentialRampToValueAtTime(0.0004, at + seconds);
    for (const f of [2860, 3050]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      deep.connect(o.frequency);
      o.connect(g);
      o.start(at);
      o.stop(at + seconds);
    }
    pea.start(at);
    pea.stop(at + seconds);
    this.out(g, 0.5);
    this.hiss(0.05, seconds, 3000, 2900, after);
  }

  /** Water: a stroke is soft, a jump into it loud. */
  public playSplash(volume: number): void {
    if (volume < 0.4) this.play('swim', { volume: 0.25 + volume * 0.6 });
    else this.play('splash', { volume: Math.min(0.9, 0.55 * volume), spread: 0.12 });
  }

  /** A spray can: the ball rattles in it, or the paint comes out. */
  public playSpray(shake: boolean): void {
    if (shake) for (let i = 0; i < 5; i++) this.play('ratchet', { volume: 0.3, rate: 0.8, after: i * 0.09, spread: 0.2, echo: 0 });
    else this.hiss(0.09, 0.4, 5200, 4300);
  }

  /** Line running off the reel. */
  public playReel(): void {
    for (let i = 0; i < 7; i++) this.play('ratchet', { volume: 0.16, rate: 1.5, after: i * 0.045, spread: 0.08, echo: 0 });
  }

  /** Animals, quieter and duller with distance in metres. */
  public playAnimal(what: 'grunt' | 'rustle' | 'yap' | 'squeak' | 'bark' | 'whine' | 'cluck' | 'crow' | 'flutter' | 'quack' | 'chirp', distance: number): void {
    const volume = 0.6 * Math.max(0, 1 - distance / 70) ** 2, away = distance;
    if (volume < 0.012) return;
    if (what === 'bark') for (const after of [0, 0.3 + Math.random() * 0.15]) this.play('bark', { volume, away, after });
    else if (what === 'yap') for (const after of [0, 0.2, 0.42]) this.play('bark', { volume: volume * 0.7, away, after, rate: 1.7 });
    else if (what === 'squeak') this.play('chirp', { volume: volume * 0.3, away, rate: 1.8, seconds: 0.15 });
    else this.play(what, { volume: what === 'chirp' || what === 'flutter' || what === 'rustle' ? volume * 0.5 : volume, away, seconds: what === 'chirp' ? 1.2 : undefined });
  }

  private makeNoise(ctx: AudioContext): AudioBuffer {
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return noise;
  }

  private out(node: AudioNode, echo: number): void {
    const { samples, ctx } = this;
    if (!samples || !ctx) return;
    node.connect(samples.bus);
    const e = ctx.createGain();
    e.gain.value = echo;
    node.connect(e).connect(samples.echo);
  }

  /** A burst of filtered noise. */
  private hiss(volume: number, seconds: number, from: number, to: number, after = 0): void {
    if (!this.on) return;
    const ctx = this.ctx!, now = ctx.currentTime + after;
    this.noise ??= this.makeNoise(ctx);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noise;
    f.type = 'bandpass';
    f.frequency.setValueAtTime(from, now);
    f.frequency.exponentialRampToValueAtTime(to, now + seconds);
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + seconds);
    s.connect(f).connect(g);
    this.out(g, 0.3);
    s.start(now, Math.random() * 0.3);
    s.stop(now + seconds + 0.02);
  }

  /** Rain, 0 … 1; softer under a roof. */
  public setRain(level: number): void {
    this.level('rain', level * 0.3, 0.4);
  }

  private wheels: { gain: GainNode; tone: BiquadFilterNode } | null = null;

  /** Small hard wheels on asphalt, or metal on an edge: filtered noise, there is no recording of it. */
  public setWheels(speed: number, harsh: boolean): void {
    if (!this.on || (!this.wheels && speed <= 0)) return;
    const ctx = this.ctx!;
    if (!this.wheels) {
      this.noise ??= this.makeNoise(ctx);
      const s = ctx.createBufferSource(), tone = ctx.createBiquadFilter(), gain = ctx.createGain();
      s.buffer = this.noise;
      s.loop = true;
      tone.type = 'bandpass';
      tone.Q.value = 0.8;
      gain.gain.value = 0;
      s.connect(tone).connect(gain);
      this.out(gain, 0);
      s.start();
      this.wheels = { gain, tone };
    }
    const k = Math.min(1, speed / 11), now = ctx.currentTime;
    this.wheels.gain.gain.setTargetAtTime(k * (harsh ? 0.13 : 0.17), now, 0.04);
    this.wheels.tone.frequency.setTargetAtTime(harsh ? 1500 + k * 1300 : 260 + k * 420, now, 0.06);
  }

  private rotors: { gain: GainNode; pitch: AudioParam[]; tone: BiquadFilterNode } | null = null;

  /** Four small propellers: slightly different tones close together under a rush of air. */
  public setRotors(volume: number, effort: number): void {
    if (!this.on || (!this.rotors && volume <= 0)) return;
    const ctx = this.ctx!, now = ctx.currentTime;
    if (!this.rotors) {
      const gain = ctx.createGain(), tone = ctx.createBiquadFilter(), hum = ctx.createGain(), air = ctx.createBufferSource(), rush = ctx.createBiquadFilter();
      gain.gain.value = 0;
      tone.type = 'lowpass';
      hum.gain.value = 0.09;
      this.noise ??= this.makeNoise(ctx);
      air.buffer = this.noise;
      air.loop = true;
      rush.type = 'bandpass';
      rush.frequency.value = 1900;
      const pitch = [1, 1.027, 0.983, 1.051].map((k) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = 170 * k;
        o.detune.value = (k - 1) * 1200;
        o.connect(hum);
        o.start();
        return o.frequency;
      });
      hum.connect(tone).connect(gain);
      air.connect(rush).connect(gain);
      air.start();
      this.out(gain, 0);
      this.rotors = { gain, pitch, tone };
    }
    const { gain, pitch, tone } = this.rotors;
    gain.gain.setTargetAtTime(volume * 0.3, now, 0.15);
    tone.frequency.setTargetAtTime(650 + effort * 900, now, 0.1);
    for (const p of pitch) p.setTargetAtTime(165 + effort * 95, now, 0.12);
  }

  /** Wood on the ground: the tail before a jump, four wheels after it. */
  public playBoard(what: 'pop' | 'land'): void {
    this.play('piece', { volume: what === 'pop' ? 0.9 : 0.6, rate: what === 'pop' ? 0.75 : 0.5 });
    if (what === 'land') this.play('step-wood', { volume: 0.5, rate: 0.8 });
  }

  /** A rocket goes up `distance` metres away. */
  public playWhizz(distance: number): void {
    const near = Math.max(0, 1 - distance / 160);
    if (near > 0) this.hiss(0.08 * near, 0.7, 900, 3200);
  }

  /** It bursts: the bang comes later than the light. */
  public playBang(distance: number, size: number): void {
    const near = Math.max(0.05, 1 - distance / 650) * size;
    this.play('firework', { volume: Math.min(1, 0.6 * near), after: distance / 340, away: distance * 0.4, spread: 0.18, echo: 0.6 });
  }

  /** The kľakanica, louder the nearer she is. */
  public playWail(distance: number): void {
    this.play('wail', { volume: 0.7 * Math.max(0.12, 1 - distance / 60), away: distance, echo: 0.8 });
  }

  /** Bells of the church at midnight: a big one and two smaller. */
  public playBells(): void {
    for (let i = 0; i < 12; i++) this.play('bell', { volume: 0.5, rate: [0.42, 0.5, 0.56][i % 3], after: i * 0.95, spread: 0, echo: 0.7 });
  }

  /** Two notes before a stop is announced. */
  public playChime(): void {
    this.samples?.note('piano', 78, 0.35, 0.9);
    this.samples?.note('piano', 73, 0.35, 1.3, 0.26);
  }

  /** One swish of the willow whip. */
  public playLash(): void {
    this.play('swoosh', { volume: 0.4, rate: 1.6 });
    this.play('whip', { volume: 0.35, after: 0.08 });
  }

  /** A girl squeals and laughs. */
  public playSqueal(): void {
    this.play('laugh-f', { volume: 0.45, rate: 1.15, after: 0.12 });
  }

  public playSwish(): void {
    for (const after of [0, 0.38, 0.76]) this.play('swoosh', { volume: 0.35, rate: 1.4, after });
  }

  /** Several people cry out at once. */
  public playScream(): void {
    for (const [after, rate] of [[0, 1], [0.16, 1.12], [0.4, 0.94]]) this.play('scream', { volume: 0.32, rate, after });
  }

  /** Many men groan at once. */
  public playHeave(): void {
    for (const [after, rate] of [[0, 0.85], [0.03, 1], [0.06, 0.92]]) this.play('effort-m', { volume: 0.35, rate, after });
  }

  /** The stand: joy, or a groan because it nearly went in. */
  public playCrowd(what: 'goal' | 'groan', distance: number): void {
    const near = Math.max(0, 1 - distance / 130);
    if (what === 'goal') {
      this.play('applause', { volume: 0.55 * near, away: distance * 0.5 });
      for (const [after, rate] of [[0.05, 1], [0.2, 1.2], [0.5, 0.9]]) this.play('trumpet', { volume: 0.2 * near, rate, after, away: distance * 0.5 });
      this.play('scream', { volume: 0.18 * near, rate: 0.9, away: distance * 0.5 });
    } else for (const [after, rate] of [[0, 0.75], [0.05, 0.85], [0.09, 0.68]]) this.play('down-m', { volume: 0.2 * near, rate, after, away: distance * 0.5 });
  }

  /** Clapping in time, one beat. */
  public playClap(distance: number): void {
    for (let i = 0; i < 5; i++) this.play('snare', { volume: 0.12 * Math.max(0, 1 - distance / 90), after: Math.random() * 0.05, spread: 0.2, away: distance * 0.5 });
  }

  /** Scissors. */
  public playSnip(): void {
    if (!this.on) return;
    const ctx = this.ctx!, now = ctx.currentTime;
    for (const [at, f] of [[0, 5200], [0.07, 6800]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(f, now + at);
      o.frequency.exponentialRampToValueAtTime(f * 0.6, now + at + 0.03);
      g.gain.setValueAtTime(0.018, now + at);
      g.gain.exponentialRampToValueAtTime(0.0002, now + at + 0.045);
      o.connect(g);
      this.out(g, 0.15);
      o.start(now + at);
      o.stop(now + at + 0.06);
    }
  }

  /** One note of the fairground organ, `semitone` above C4: two reeds that beat against each other. */
  public playOrgan(semitone: number, distance: number): void {
    const f = 261.6 * 2 ** (semitone / 12), volume = 0.05 * Math.max(0, 1 - distance / 62) ** 1.5;
    if (volume > 0.001) this.reed(f, volume, 0.34);
  }

  private reed(f: number, volume: number, seconds: number): void {
    if (!this.on) return;
    const ctx = this.ctx!, now = ctx.currentTime, g = ctx.createGain(), dull = ctx.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = Math.min(6000, f * 5);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(volume, now + 0.03);
    g.gain.setValueAtTime(volume, now + seconds * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0004, now + seconds + 0.06);
    for (const [k, part] of [[1, 0.5], [1.006, 0.5], [2.003, 0.2]]) {
      const o = ctx.createOscillator(), v = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = f * k;
      v.gain.value = part;
      o.connect(v).connect(dull);
      o.start(now);
      o.stop(now + seconds + 0.08);
    }
    dull.connect(g);
    this.out(g, 0.5);
  }

  /** One note of a band on the podium: recorded instruments, no real song. */
  public playBand(part: 'kick' | 'snare' | 'hat' | 'bass' | 'keys' | 'guitar' | 'lead' | 'voice', semitone: number, distance: number): void {
    const near = Math.max(0, 1 - distance / 95) ** 1.7, midi = 48 + semitone, { samples } = this;
    if (near < 0.01 || !samples) return;
    if (part === 'kick') this.play('kick', { volume: 0.6 * near, spread: 0.02 });
    else if (part === 'snare') this.play('snare', { volume: 0.5 * near });
    else if (part === 'hat') this.play('hat', { volume: 0.18 * near });
    else if (part === 'bass') samples.note('bass', 29 + ((midi - 29 + 24) % 12), 0.65 * near, 0.4);
    else if (part === 'keys') samples.note('piano', midi + 12, 0.2 * near, 0.35);
    else if (part === 'guitar') samples.note('guitar', midi + 12, 0.25 * near, 0.5);
    else if (part === 'lead') this.reed(261.6 * 2 ** (semitone / 12), 0.07 * near, 0.24);
    else this.voice(261.6 * 2 ** (semitone / 12), 0.2 * near);
  }

  /** A sung "la": a buzzing tone with vibrato through the resonances of an open mouth, and breath. */
  private voice(f: number, volume: number): void {
    if (!this.on) return;
    const ctx = this.ctx!, now = ctx.currentTime, long = 0.42, o = ctx.createOscillator(), wave = ctx.createOscillator(), deep = ctx.createGain(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * 0.96, now);
    o.frequency.linearRampToValueAtTime(f, now + 0.05);
    wave.frequency.value = 5.2 + Math.random();
    deep.gain.value = f * 0.011;
    wave.connect(deep).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(volume, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0005, now + long);
    for (const [at, q] of [[750, 6], [1200, 8], [2600, 9]]) {
      const b = ctx.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = at;
      b.Q.value = q;
      o.connect(b).connect(g);
    }
    this.out(g, 0.6);
    for (const s of [o, wave]) {
      s.start(now);
      s.stop(now + long + 0.02);
    }
  }

  /** The chain of the roller coaster catching the train, link by link; also a puck on a stick. */
  public playClack(distance: number): void {
    this.play('piece', { volume: 0.5 * Math.max(0, 1 - distance / 70) ** 1.6, rate: 0.8, spread: 0.12 });
  }

  /** Bell of a bicycle or a scooter. */
  public playBell(): void {
    this.play('bike-bell', { volume: 0.5 });
  }

  public playCrash(intensity = 0.6): void {
    this.play('crash', { volume: Math.min(1, 0.25 + intensity * 0.75), spread: 0.1, seconds: intensity < 0.4 ? 0.4 : undefined, echo: 0.5 });
  }

  /** The gun of the tank, or its shell going off `distance` metres away. */
  public playCannon(distance: number, shell = false): void {
    const near = Math.max(0.12, 1 - distance / 220), after = distance / 340;
    this.play('cannon', { volume: near, rate: 0.6, after, away: distance * 0.3, echo: 0.8 });
    if (shell) this.play('thunder', { volume: 0.8 * near, after, away: distance * 0.3, seconds: 2 });
  }

  /** A gun at the shooting range; black powder booms longer. The second sound comes back from the wood. */
  public playShot(loud: number, smoke: boolean): void {
    this.play('shot', { volume: Math.min(1, 0.8 * loud), rate: smoke ? 0.75 : 1.05, echo: 0.6 });
    this.play('shot', { volume: 0.12 * loud, rate: 0.7, after: 0.42, away: 90, echo: 1 });
  }

  /** Something is picked up. */
  public playPickup(): void {
    this.init();
    this.play('coins', { volume: 0.55 });
  }

  /** Money goes into the till. */
  public playTill(): void {
    this.play('till', { volume: 0.4 });
  }

  public playMissionComplete(): void {
    this.init();
    this.play('won', { volume: 0.55, spread: 0, echo: 0.3 });
  }

  public playLost(): void {
    this.play('lost', { volume: 0.5, spread: 0, echo: 0.3 });
  }
}
