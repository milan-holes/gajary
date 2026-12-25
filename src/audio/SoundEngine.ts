import { tr } from '../i18n';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private radioStation = 0; // 0 = off, 1 = Záhorie Synth FM, 2 = Bratislava Club FM
  private radioTimer = 0;
  private radioStep = 0;

  private readonly stationNames = ['', 'Rádio Záhorie FM', 'Bratislava Beats FM'];

  /** Silence while the page is in the background. */
  public sleep(hidden: boolean): void {
    if (hidden) this.ctx?.suspend();
    else this.ctx?.resume();
  }

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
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

  public getRadioName(): string {
    return this.stationNames[this.radioStation] || tr('Vypnuté', 'Off');
  }

  public update(dt: number, time: number, inVehicle: boolean, speed: number, wantedLevel: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;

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

  /** Two-tone chime before a stop is announced. */
  public playChime(): void {
    this.blip('sine', 740, 740, 0.05, 0.35);
    window.setTimeout(() => this.blip('sine', 554, 554, 0.05, 0.5), 260);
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
