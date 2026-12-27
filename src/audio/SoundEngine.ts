import { tr } from '../i18n';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private radioStation = 0; // 0 = off, 1 = Záhorie Synth FM, 2 = Bratislava Club FM
  private noise: AudioBuffer | null = null;
  private radioTimer = 0;
  private quiet = false;
  private radioStep = 0;

  private readonly stationNames = ['', 'Rádio Záhorie FM', 'Bratislava Beats FM'];

  /** Silence while the page is in the background. */
  public sleep(hidden: boolean): void {
    if (hidden) void this.ctx?.suspend();
    else void this.ctx?.resume();
  }

  /** The game stands still behind a map or a window: no engine and no siren until it goes on, instead of one tone that never ends. */
  public hush(): void {
    if (!this.ctx || this.quiet) return;
    this.quiet = true;
    for (const g of [this.engineGain, this.sirenGain]) {
      g?.gain.cancelScheduledValues(this.ctx.currentTime);
      g?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();

    // Continuous engine hum oscillator
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    gain.gain.value = 0.0;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    this.engineOsc = osc;
    this.engineGain = gain;

    // Continuous police siren oscillator
    const sOsc = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sOsc.type = 'triangle';
    sOsc.frequency.value = 650;
    sGain.gain.value = 0.0;
    sOsc.connect(sGain);
    sGain.connect(this.ctx.destination);
    sOsc.start();
    this.sirenOsc = sOsc;
    this.sirenGain = sGain;
  }

  public cycleRadio(): string {
    this.init();
    this.radioStation = (this.radioStation + 1) % this.stationNames.length;
    this.radioStep = 0;
    return this.getRadioName();
  }

  public get station(): number {
    return this.radioStation;
  }

  /** The station of the last visit. */
  public tune(station: number): void {
    this.radioStation = Math.max(0, Math.min(this.stationNames.length - 1, Math.round(station)));
  }

  public getRadioName(): string {
    return this.stationNames[this.radioStation] || tr('Vypnuté', 'Off');
  }

  public update(dt: number, time: number, inVehicle: boolean, speed: number, wantedLevel: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.quiet = false;

    if (this.engineOsc && this.engineGain) {
      const targetGain = inVehicle ? 0.045 + Math.min(0.05, Math.abs(speed) * 0.0016) : 0;
      const targetFreq = 48 + Math.abs(speed) * 3.8;
      this.engineGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.08);
      this.engineOsc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.06);
    }

    if (this.sirenOsc && this.sirenGain) {
      if (wantedLevel > 0) {
        const wail = 640 + Math.sin(time * 5.2) * 230;
        this.sirenOsc.frequency.setTargetAtTime(wail, this.ctx.currentTime, 0.04);
        this.sirenGain.gain.setTargetAtTime(0.032, this.ctx.currentTime, 0.1);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      }
    }

    // Procedural upbeat GTA car radio groove
    if (this.radioStation > 0 && inVehicle) {
      this.radioTimer -= dt;
      if (this.radioTimer <= 0) {
        const bpm = this.radioStation === 1 ? 116 : 128;
        this.radioTimer = 60 / bpm / 2;
        this.playRadioStep(this.radioStation, this.radioStep++);
      }
    }
  }

  private playRadioStep(station: number, step: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const bassNotes =
      station === 1
        ? [110, 110, 130.8, 146.8, 98, 98, 130.8, 123.5]
        : [130.8, 0, 155.6, 174.6, 116.5, 0, 155.6, 146.8];
    const leadNotes =
      station === 1
        ? [440, 0, 523.2, 587.3, 659.3, 587.3, 523.2, 493.9]
        : [523.2, 622.3, 0, 698.5, 784, 0, 622.3, 587.3];

    const bn = bassNotes[step % bassNotes.length];
    if (bn > 0) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(bn, now);
      g.gain.setValueAtTime(0.04, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(now);
      o.stop(now + 0.19);
    }

    if (step % 2 === 0) {
      const ln = leadNotes[(step / 2) % leadNotes.length];
      if (ln > 0) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = station === 1 ? 'sine' : 'square';
        o.frequency.setValueAtTime(ln, now);
        g.gain.setValueAtTime(station === 1 ? 0.025 : 0.015, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        o.connect(g);
        g.connect(this.ctx.destination);
        o.start(now);
        o.stop(now + 0.23);
      }
    }
  }

  public playHorn(): void {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const freq of [392, 494]) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(now);
      o.stop(now + 0.34);
    }
  }

  /** Dull thump of a kicked ball. */
  public playKick(): void {
    this.blip('sine', 170, 60, 0.12, 0.12);
  }

  /** Fist on a jacket, or only air. */
  public playPunch(hit: boolean, force = 1): void {
    if (hit) {
      this.blip('triangle', 190 / Math.sqrt(force), 48, 0.2 * Math.min(1.2, force), 0.11 * force);
      this.blip('square', 90, 40, 0.06 * Math.min(1.2, force), 0.07);
      this.hiss(0.05 * Math.min(1.2, force), 0.06, 700, 300);
    } else this.blip('sine', 420, 160, 0.025, 0.12);
  }

  /** Somebody falls to the ground. */
  public playThud(): void {
    window.setTimeout(() => {
      this.blip('sine', 95, 34, 0.26, 0.2);
      this.hiss(0.07, 0.18, 420, 160);
    }, 480);
  }

  /** Handcuffs close: two quick ratchets. */
  public playHandcuffs(): void {
    for (const at of [0, 60, 110, 330, 390, 440]) window.setTimeout(() => {
      this.blip('square', 2300, 1500, 0.02, 0.03);
      this.hiss(0.04, 0.03, 5200, 3000);
    }, at);
  }

  /** An electric doorbell: ding, dong. */
  public playDoorbell(): void {
    this.blip('sine', 988, 980, 0.06, 0.55);
    window.setTimeout(() => this.blip('sine', 784, 778, 0.06, 0.8), 330);
  }

  /** Iron hinges and the latch. */
  public playGate(open: boolean): void {
    this.blip('square', 1300, 900, 0.018, 0.04);
    window.setTimeout(() => this.blip('sawtooth', open ? 310 : 420, open ? 460 : 260, 0.012, 0.42), 60);
    if (!open) window.setTimeout(() => this.blip('square', 240, 90, 0.05, 0.07), 540);
  }

  /** Beer going down, and the glass on the table. */
  public playDrink(): void {
    for (let i = 0; i < 4; i++) window.setTimeout(() => this.blip('sine', 210, 330, 0.045, 0.09), i * 170);
    window.setTimeout(() => this.blip('triangle', 900, 500, 0.04, 0.06), 780);
  }

  /** Countdown of a race: three low ones and a high one. */
  public playBeep(go: boolean): void {
    this.blip('square', go ? 1040 : 520, go ? 1040 : 520, 0.04, go ? 0.5 : 0.18);
  }

  /** The referee. */
  public playWhistle(): void {
    for (const at of [0, 190]) window.setTimeout(() => {
      this.blip('square', 2350, 2300, 0.022, 0.16);
      this.blip('square', 2430, 2380, 0.018, 0.16);
    }, at);
  }

  /** Water: a stroke is soft, a jump into it loud. */
  public playSplash(volume: number): void {
    this.hiss(0.1 * volume, 0.35 + volume * 0.3, 900, 350);
    if (volume > 0.6) this.blip('sine', 260, 70, 0.05 * volume, 0.25);
  }

  /** Line running off the reel. */
  public playReel(): void {
    for (let i = 0; i < 7; i++) window.setTimeout(() => this.blip('square', 1500, 1200, 0.008, 0.02), i * 45);
  }

  /** Animals, quieter with distance in metres. All voices are made of a few gliding tones. */
  public playAnimal(what: 'grunt' | 'rustle' | 'yap' | 'squeak' | 'bark' | 'whine' | 'cluck' | 'crow' | 'flutter' | 'quack' | 'chirp', distance: number): void {
    const v = Math.max(0, 1 - distance / 70) ** 2;
    if (v < 0.02) return;
    const pitch = 0.88 + Math.random() * 0.24;
    const later = (ms: number, tone: () => void) => window.setTimeout(tone, ms);
    if (what === 'bark') for (const at of [0, 230]) later(at, () => {
      this.blip('sawtooth', 430 * pitch, 170 * pitch, 0.07 * v, 0.11);
      this.hiss(0.05 * v, 0.09, 900, 500);
    });
    else if (what === 'grunt') for (const at of [0, 180, 420]) later(at, () => {
      this.blip('sawtooth', 95 * pitch, 62 * pitch, 0.08 * v, 0.14);
      this.hiss(0.07 * v, 0.12, 420, 200);
    });
    else if (what === 'rustle') for (let i = 0; i < 6; i++) later(i * 90, () => this.hiss(0.05 * v, 0.07, 2600, 1300));
    else if (what === 'yap') for (const at of [0, 160, 330]) later(at, () => this.blip('sawtooth', 820 * pitch, 460 * pitch, 0.035 * v, 0.09));
    else if (what === 'squeak') for (const at of [0, 90]) later(at, () => this.blip('sine', 2600 * pitch, 3400 * pitch, 0.02 * v, 0.06));
    else if (what === 'whine') this.blip('sine', 900 * pitch, 520 * pitch, 0.03 * v, 0.35);
    else if (what === 'cluck') for (const at of [0, 130, 300]) later(at, () => this.blip('triangle', 620 * pitch, 380 * pitch, 0.03 * v, 0.07));
    else if (what === 'quack') for (const at of [0, 190]) later(at, () => this.blip('sawtooth', 340 * pitch, 230 * pitch, 0.035 * v, 0.13));
    else if (what === 'flutter') for (let i = 0; i < 7; i++) later(i * 55, () => this.hiss(0.045 * v, 0.045, 1400, 700));
    else if (what === 'crow') [[0, 520, 700, 0.16], [190, 720, 760, 0.16], [380, 700, 980, 0.2], [600, 980, 480, 0.7]].forEach(([at, a, b, s]) => later(at, () => this.blip('sawtooth', a * pitch, b * pitch, 0.03 * v, s)));
    else for (let i = 0; i < 3 + Math.random() * 3; i++) later(i * 95, () => this.blip('sine', 3100 * pitch, 4200 * pitch, 0.012 * v, 0.06));
  }

  private makeNoise(ctx: AudioContext): AudioBuffer {
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return noise;
  }

  /** A burst of filtered noise. */
  private hiss(volume: number, seconds: number, from: number, to: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const { ctx } = this, now = ctx.currentTime;
    this.noise ??= this.makeNoise(ctx);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noise;
    f.type = 'bandpass';
    f.frequency.setValueAtTime(from, now);
    f.frequency.exponentialRampToValueAtTime(to, now + seconds);
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + seconds);
    s.connect(f).connect(g).connect(ctx.destination);
    s.start(now, Math.random() * 0.3);
    s.stop(now + seconds + 0.02);
  }

  private falling: GainNode | null = null;

  /** Rain, 0 … 1; softer under a roof. */
  public setRain(level: number): void {
    if (!this.ctx || this.ctx.state !== 'running' || (!this.falling && level <= 0)) return;
    const { ctx } = this;
    if (!this.falling) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
      s.buffer = this.noise ??= this.makeNoise(ctx);
      s.loop = true;
      f.type = 'highpass';
      f.frequency.value = 1100;
      this.falling = ctx.createGain();
      this.falling.gain.value = 0;
      s.connect(f).connect(this.falling).connect(ctx.destination);
      s.start();
    }
    this.falling.gain.setTargetAtTime(level * 0.028, ctx.currentTime, 0.4);
  }

  /** A rocket goes up `distance` metres away. */
  public playWhizz(distance: number): void {
    const near = Math.max(0, 1 - distance / 160);
    if (near > 0) this.hiss(0.05 * near, 0.7, 900, 3200);
  }

  /** It bursts: the bang comes later than the light. */
  public playBang(distance: number, size: number): void {
    const near = Math.max(0.05, 1 - distance / 650) * size;
    window.setTimeout(() => {
      this.hiss(0.2 * near, 0.5, 900, 90);
      this.blip('sine', 110, 38, 0.2 * near, 0.35);
      if (Math.random() < 0.4) for (let i = 0; i < 9; i++) window.setTimeout(() => this.hiss(0.04 * near, 0.04, 3600, 1800), 350 + Math.random() * 700);
    }, (distance / 340) * 1000);
  }

  /** The kľakanica: a long falling wail with breath in it, louder the nearer she is. */
  public playWail(distance: number): void {
    const v = Math.max(0.12, 1 - distance / 60);
    this.blip('sine', 520, 190, 0.07 * v, 2.6);
    this.blip('triangle', 527, 183, 0.045 * v, 2.8);
    this.hiss(0.06 * v, 2.4, 1500, 260);
  }

  /** Bells of the church at midnight. */
  public playBells(): void {
    for (let i = 0; i < 12; i++) window.setTimeout(() => {
      const f = [196, 233, 262][i % 3];
      for (const [k, v] of [[1, 0.05], [2.02, 0.03], [2.76, 0.018], [5.4, 0.008]]) this.blip('sine', f * k, f * k * 0.998, v, 1.9 / Math.sqrt(k));
    }, i * 720);
  }

  /** Two-tone chime before a stop is announced. */
  public playChime(): void {
    this.blip('sine', 740, 740, 0.05, 0.35);
    window.setTimeout(() => this.blip('sine', 554, 554, 0.05, 0.5), 260);
  }

  /** Bell of a bicycle or a scooter. */
  /** Willow whip through the air. */
  /** One swish of the willow whip. */
  public playLash(): void {
    this.hiss(0.1, 0.13, 3600, 1100);
  }

  /** A girl squeals and laughs. */
  public playSqueal(): void {
    for (const [at, from, to] of [[90, 900, 1500], [260, 1250, 1020], [360, 1180, 960], [450, 1120, 900]]) window.setTimeout(() => this.blip('triangle', from, to, 0.03, 0.1), at);
  }

  public playSwish(): void {
    for (const at of [0, 380, 760]) window.setTimeout(() => this.hiss(0.07, 0.16, 3200, 900), at);
  }

  /** Several people cry out at once. */
  public playScream(): void {
    for (const [at, f] of [[0, 760], [140, 980], [330, 640], [620, 880]]) window.setTimeout(() => {
      const pitch = f * (0.92 + Math.random() * 0.16);
      this.blip('sawtooth', pitch * 0.8, pitch * 1.35, 0.022, 0.16);
      window.setTimeout(() => this.blip('sawtooth', pitch * 1.35, pitch * 0.85, 0.026, 0.5), 130);
      this.hiss(0.012, 0.45, 2600, 1500);
    }, at);
  }

  /** Many men groan at once. */
  public playHeave(): void {
    this.blip('sawtooth', 118, 96, 0.05, 0.42);
    this.blip('triangle', 148, 121, 0.06, 0.4);
    this.hiss(0.02, 0.3, 700, 380);
  }

  /** One note of the fairground organ, `semitone` above C4. */
  public playOrgan(semitone: number, distance: number): void {
    const f = 261.6 * 2 ** (semitone / 12), volume = 0.028 * Math.max(0, 1 - distance / 62) ** 1.5;
    if (volume < 0.0008) return;
    this.blip('triangle', f, f * 0.999, volume, 0.32);
    this.blip('square', f * 2, f * 2, volume * 0.16, 0.2);
  }

  /** One note of a band on the podium, generated like everything here: no recording, no real song. */
  public playBand(part: 'kick' | 'snare' | 'hat' | 'bass' | 'keys' | 'guitar' | 'lead' | 'voice', semitone: number, distance: number): void {
    const near = Math.max(0, 1 - distance / 95) ** 1.7, low = 130.8 * 2 ** (semitone / 12), high = low * 2;
    if (near < 0.01) return;
    if (part === 'kick') this.blip('sine', 130, 42, 0.13 * near, 0.16);
    else if (part === 'snare') this.hiss(0.055 * near, 0.13, 1900, 900);
    else if (part === 'hat') this.hiss(0.016 * near, 0.04, 8200, 7600);
    else if (part === 'bass') this.blip('triangle', low, low, 0.1 * near, 0.24);
    else if (part === 'keys') this.blip('square', high, high, 0.011 * near, 0.17);
    else if (part === 'guitar') this.blip('sawtooth', high, high * 0.998, 0.015 * near, 0.3);
    else if (part === 'lead') {
      this.blip('square', high, high, 0.026 * near, 0.24);
      this.blip('sine', high * 2, high * 2, 0.02 * near, 0.2);
    } else this.voice(high, 0.16 * near);
  }

  /** A sung "la": a buzzing tone with vibrato through the two resonances of an open mouth. */
  private voice(f: number, volume: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const { ctx } = this, now = ctx.currentTime, long = 0.42, o = ctx.createOscillator(), wave = ctx.createOscillator(), deep = ctx.createGain(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * 0.97, now);
    o.frequency.linearRampToValueAtTime(f, now + 0.05);
    wave.frequency.value = 5.6;
    deep.gain.value = f * 0.011;
    wave.connect(deep).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(volume, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0005, now + long);
    for (const [at, q] of [[780, 6], [1250, 8]]) {
      const b = ctx.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = at;
      b.Q.value = q;
      o.connect(b).connect(g);
    }
    g.connect(ctx.destination);
    for (const s of [o, wave]) {
      s.start(now);
      s.stop(now + long + 0.02);
    }
  }

  /** The chain of the roller coaster catching the train, link by link. */
  public playClack(distance: number): void {
    const volume = 0.05 * Math.max(0, 1 - distance / 70) ** 1.6;
    if (volume > 0.001) this.blip('square', 210, 90, volume, 0.035);
  }

  public playBell(): void {
    for (const at of [0, 130]) window.setTimeout(() => this.blip('sine', 2350, 2300, 0.05, 0.4), at);
  }

  private blip(type: OscillatorType, from: number, to: number, volume: number, seconds: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, now);
    o.frequency.exponentialRampToValueAtTime(to, now + seconds);
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(now);
    o.stop(now + seconds + 0.02);
  }

  public playCrash(intensity = 0.6): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(115, now);
    o.frequency.exponentialRampToValueAtTime(32, now + 0.2);
    g.gain.setValueAtTime(0.09 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(now);
    o.stop(now + 0.24);
  }

  /** The gun of the tank, or its shell going off `distance` metres away: a crack, then a long low rumble. */
  public playCannon(distance: number, shell = false): void {
    const near = Math.max(0.12, 1 - distance / 220);
    window.setTimeout(() => {
      this.hiss(0.34 * near, 0.09, 2600, 500);
      this.hiss(0.42 * near, shell ? 1.1 : 0.6, 420, 60);
      this.blip('sine', shell ? 92 : 128, 27, 0.4 * near, shell ? 0.75 : 0.4);
    }, (distance / 340) * 1000);
  }

  /** A gun at the shooting range; black powder booms longer. The second sound comes back from the wood. */
  public playShot(loud: number, smoke: boolean): void {
    this.hiss(0.36 * Math.min(1.3, loud), 0.06, 5200, 900);
    this.hiss(0.34 * loud, smoke ? 0.55 : 0.26, smoke ? 700 : 1500, 90);
    this.blip('sine', smoke ? 120 : 170, 34, 0.3 * loud, smoke ? 0.34 : 0.16);
    window.setTimeout(() => this.hiss(0.07 * loud, 0.7, 620, 120), 420);
  }

  public playPickup(): void {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [587.3, 880].forEach((f, idx) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, now + idx * 0.08);
      g.gain.setValueAtTime(0.07, now + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.22);
      o.connect(g);
      g.connect(this.ctx!.destination);
      o.start(now + idx * 0.08);
      o.stop(now + idx * 0.08 + 0.24);
    });
  }

  public playMissionComplete(): void {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [523.2, 659.3, 784.0, 1046.5].forEach((f, i) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, now + i * 0.11);
      g.gain.setValueAtTime(0.08, now + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.36);
      o.connect(g);
      g.connect(this.ctx!.destination);
      o.start(now + i * 0.11);
      o.stop(now + i * 0.11 + 0.38);
    });
  }
}
