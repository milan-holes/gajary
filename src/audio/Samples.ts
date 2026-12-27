import LIST from './samples.json';

export type Sound = keyof typeof LIST.sounds;
export type Instrument = keyof typeof LIST.notes;

export interface Play {
  volume?: number;
  /** Speed and pitch, 1 as recorded. */
  rate?: number;
  /** How much the pitch may differ from one time to the next, so that nothing sounds twice the same. */
  spread?: number;
  /** Seconds from now. */
  after?: number;
  /** Metres away: far sounds are dull. The volume is up to the caller. */
  away?: number;
  /** Cut off after so many seconds. */
  seconds?: number;
  /** Share that goes through the echo of the street. */
  echo?: number;
}

/** What sounds on until it is told to stop. */
export interface Loop {
  level(volume: number, seconds?: number): void;
  rate(rate: number, seconds?: number): void;
}

/** A loop without a click: the end is blended into the beginning. MP3 adds a little silence at both ends, which is cut away. */
export function seamless(data: Float32Array, rate: number, blend = 0.12): Float32Array<ArrayBuffer> {
  const loud = (i: number) => Math.abs(data[i]) > 0.002;
  let from = 0, to = data.length;
  while (from < to && !loud(from)) from++;
  while (to > from && !loud(to - 1)) to--;
  const n = Math.min(Math.floor(blend * rate), Math.floor((to - from) / 4)), out = new Float32Array(Math.max(1, to - from - n));
  out.set(data.subarray(from, from + out.length));
  // Equal power, or it would dip in the middle
  for (let i = 0; i < n; i++) {
    const k = i / n;
    out[i] = data[from + i] * Math.sqrt(k) + data[to - n + i] * Math.sqrt(1 - k);
  }
  return out;
}

/** The recorded note to bend for this one, and by how much. */
export function nearestNote(instrument: Instrument, midi: number): { key: number; rate: number } {
  const key = LIST.notes[instrument].reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));
  return { key, rate: 2 ** ((midi - key) / 12) };
}

export const FILES: string[] = [
  ...Object.entries(LIST.sounds).flatMap(([name, n]) => Array.from({ length: n }, (_, i) => `${name}-${i + 1}`)),
  ...Object.entries(LIST.notes).flatMap(([name, keys]) => keys.map((k) => `${name}-${k}`)),
];

/** Recordings instead of computed tones: loads them, and plays them through one mixer with a little echo. public/sounds/CREDITS.md says who made them. */
export class Samples {
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly last = new Map<string, number>();
  /** Everything goes in here. */
  public readonly bus: GainNode;
  public readonly echo: GainNode;

  constructor(private readonly ctx: AudioContext) {
    this.bus = ctx.createGain();
    // Loud things together must not crackle
    const press = ctx.createDynamicsCompressor();
    press.threshold.value = -14;
    press.ratio.value = 5;
    press.attack.value = 0.004;
    press.release.value = 0.22;
    this.bus.connect(press).connect(ctx.destination);
    const room = ctx.createConvolver();
    room.buffer = this.street();
    this.echo = ctx.createGain();
    this.echo.gain.value = 0.35;
    this.echo.connect(room).connect(this.bus);
  }

  /** The echo between houses: a few early reflections, then a short dull tail. */
  private street(): AudioBuffer {
    const { ctx } = this, n = Math.floor(ctx.sampleRate * 0.9), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let dull = 0;
      for (let i = 0; i < n; i++) {
        const t = i / ctx.sampleRate;
        dull += (Math.random() * 2 - 1 - dull) * (0.5 - 0.35 * Math.min(1, t * 2));
        d[i] = dull * Math.exp(-t * 6.5) * 0.4;
      }
      for (const t of [0.013, 0.029, 0.047, 0.083]) d[Math.floor((t + c * 0.004) * ctx.sampleRate)] += 0.5 * Math.exp(-t * 9);
    }
    return b;
  }

  /** `base`: folder of the recordings. What is not there yet stays silent. */
  public async load(base: string): Promise<void> {
    const queue = [...FILES];
    await Promise.all(Array.from({ length: 6 }, async () => {
      for (let name = queue.shift(); name; name = queue.shift()) try {
        const r = await fetch(`${base}sounds/${name}.mp3`);
        if (r.ok) this.buffers.set(name, await this.ctx.decodeAudioData(await r.arrayBuffer()));
      } catch {
        // Offline before the first visit was complete: that one sound is missing
      }
    }));
  }

  private get awake(): boolean {
    return this.ctx.state === 'running';
  }

  /** One of the recordings of this sound, never the same twice in a row. */
  public play(name: Sound, { volume = 1, rate = 1, spread = 0.05, after = 0, away = 0, seconds, echo = 0.25 }: Play = {}): void {
    if (!this.awake || volume < 0.004) return;
    const n = LIST.sounds[name], before = this.last.get(name) ?? 0;
    const i = n === 1 ? 1 : 1 + ((before + Math.floor(Math.random() * (n - 1))) % n);
    this.last.set(name, i);
    this.start(`${name}-${i}`, volume, rate * (1 + (Math.random() * 2 - 1) * spread), after, away, seconds, echo);
  }

  /** One note, `after` seconds from now. */
  public note(instrument: Instrument, midi: number, volume: number, seconds: number, after = 0, echo = 0.3): void {
    if (!this.awake || volume < 0.004) return;
    const { key, rate } = nearestNote(instrument, midi);
    this.start(`${instrument}-${key}`, volume, rate, after, 0, seconds, echo);
  }

  private start(file: string, volume: number, rate: number, after: number, away: number, seconds: number | undefined, echo: number): void {
    const buffer = this.buffers.get(file);
    if (!buffer) return;
    const { ctx } = this, at = ctx.currentTime + after, s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buffer;
    s.playbackRate.value = rate;
    g.gain.setValueAtTime(volume, at);
    let end = at + buffer.duration / rate;
    if (seconds !== undefined && at + seconds < end) {
      g.gain.setValueAtTime(volume, at + seconds * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0005, at + seconds + 0.08);
      end = at + seconds + 0.1;
    }
    let out: AudioNode = s.connect(g);
    if (away > 12) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = Math.max(500, 14000 * Math.exp(-away / 60));
      out = out.connect(f);
    }
    out.connect(this.bus);
    if (echo > 0) {
      const e = ctx.createGain();
      e.gain.value = echo;
      out.connect(e).connect(this.echo);
    }
    s.start(at);
    s.stop(end);
  }

  /** Sounds on and on, silent at first. `null` as long as the recording has not been loaded. */
  public loop(name: Sound, dull?: number): Loop | null {
    const raw = this.buffers.get(`${name}-1`);
    if (!raw) return null;
    const { ctx } = this, data = seamless(raw.getChannelData(0), raw.sampleRate), b = ctx.createBuffer(1, data.length, raw.sampleRate);
    b.copyToChannel(data, 0);
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b;
    s.loop = true;
    g.gain.value = 0;
    if (dull) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = dull;
      s.connect(f).connect(g);
    } else s.connect(g);
    g.connect(this.bus);
    s.start(0, Math.random() * b.duration);
    return {
      level: (volume, seconds = 0.15) => g.gain.setTargetAtTime(volume, ctx.currentTime, seconds),
      rate: (rate, seconds = 0.08) => s.playbackRate.setTargetAtTime(rate, ctx.currentTime, seconds),
    };
  }
}
