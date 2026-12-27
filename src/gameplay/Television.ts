import * as THREE from 'three';
import { settings } from '../settings';
import { STATIONS, onAir, type Figure, type Picture } from './Shows';

const W = 640, H = 360;
/** Television speaks Slovak, never the dialect. */
const say = (sk: string, en: string): string => (settings.lang === 'en' ? en : sk);

export interface Outlook { sky: string; hour: number; clock: string }

/** The screen in the living room: three stations, drawn a few times a second. */
export class Television {
  public station = 0;
  public readonly mesh: THREE.Mesh;
  private readonly canvas = document.createElement('canvas');
  private readonly t: CanvasRenderingContext2D;
  private readonly picture: THREE.CanvasTexture;
  private since = 9;
  private time = 0;
  /** Seconds of snow after changing the channel. */
  private snow = 0;

  constructor(w: number, h: number) {
    [this.canvas.width, this.canvas.height] = [W, H];
    this.t = this.canvas.getContext('2d')!;
    this.picture = new THREE.CanvasTexture(this.canvas);
    this.picture.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.picture }));
  }

  public get now(): string {
    const s = STATIONS[this.station], { show } = onAir(s, this.time + this.station * 7);
    return `${s.name} — ${say(show.title, show.en)}`;
  }

  public zap(step: number): void {
    this.station = (this.station + step + STATIONS.length) % STATIONS.length;
    [this.snow, this.since] = [0.35, 9];
  }

  /** `near`: somebody can see it. */
  public update(dt: number, near: boolean, on: boolean, out: Outlook): void {
    this.time += dt;
    this.snow -= dt;
    this.since += dt;
    this.mesh.visible = near && on;
    if (!this.mesh.visible || this.since < 0.1) return;
    this.since = 0;
    this.draw(out);
    this.picture.needsUpdate = true;
  }

  private draw(out: Outlook): void {
    const { t } = this, station = STATIONS[this.station], { show, shot, at } = onAir(station, this.time + this.station * 7);
    if (this.snow > 0) {
      for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) {
        const g = Math.floor(Math.random() * 200);
        t.fillStyle = `rgb(${g},${g},${g})`;
        t.fillRect(x, y, 8, 8);
      }
      return;
    }
    if (shot < 0) this.title(station.colour, station.name, say(show.title, show.en), at);
    else {
      const s = show.shots[shot], weather = s.on === 'weather' ? this.forecast(out) : null;
      this.scene(s.on, out);
      const n = s.who?.length ?? 0;
      s.who?.forEach((f, i) => this.figure(f, s.on === 'weather' ? 540 : W / 2 + (i - (n - 1) / 2) * 190, i === s.says ? Math.abs(Math.sin(at * 9)) : 0, at + i));
      if (s.on === 'studio' || s.on === 'court') this.box(0, 285, W, 75, s.on === 'court' ? '#6b4224' : '#20344f');
      this.caption(weather ?? say(s.said, s.en));
    }
    // Sign of the station and the time, as on every channel
    t.textAlign = 'right';
    t.font = '900 22px Arial, sans-serif';
    this.box(W - 24 - t.measureText(station.name).width, 14, t.measureText(station.name).width + 14, 30, station.colour);
    t.fillStyle = '#fff';
    t.textBaseline = 'middle';
    t.fillText(station.name, W - 17, 30);
    t.textAlign = 'left';
    t.font = '700 18px Arial, sans-serif';
    t.strokeStyle = 'rgba(0,0,0,.6)';
    t.lineWidth = 4;
    t.strokeText(out.clock, 16, 28);
    t.fillText(out.clock, 16, 28);
  }

  private box(x: number, y: number, w: number, h: number, c: string): void {
    this.t.fillStyle = c;
    this.t.fillRect(x, y, w, h);
  }

  private round(x: number, y: number, rx: number, ry: number, c: string): void {
    this.t.fillStyle = c;
    this.t.beginPath();
    this.t.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    this.t.fill();
  }

  private title(colour: string, station: string, name: string, at: number): void {
    const { t } = this;
    this.box(0, 0, W, H, colour);
    for (let i = 0; i < 9; i++) {
      t.fillStyle = `rgba(255,255,255,${0.05 + (i % 3) * 0.03})`;
      t.beginPath();
      const x = ((i * 97 + at * 60) % (W + 200)) - 100;
      t.moveTo(x, 0); t.lineTo(x + 60, 0); t.lineTo(x - 40, H); t.lineTo(x - 100, H);
      t.fill();
    }
    t.fillStyle = '#fff';
    t.textAlign = 'center';
    t.textBaseline = 'middle';
    t.font = '900 46px Arial, sans-serif';
    t.fillText(name, W / 2, H / 2 - 6, W - 60);
    t.font = '700 20px Arial, sans-serif';
    t.fillText(station, W / 2, H / 2 + 48);
  }

  private forecast(out: Outlook): string {
    const sky = { clear: ['jasno', 'clear skies'], clouds: ['oblačno', 'cloudy'], rain: ['dážď', 'rain'], snow: ['sneh', 'snow'] }[out.sky] ?? ['premenlivo', 'changeable'];
    return say(`Na Záhorí dnes ${sky[0]}. Dáždnik si pre istotu vezmite aj tak.`, `Today in Záhorie: ${sky[1]}. Take an umbrella anyway.`);
  }

  private caption(text: string): void {
    const { t } = this;
    t.font = '700 23px Arial, sans-serif';
    const lines: string[] = [''];
    for (const w of text.split(' ')) {
      const l = lines.length - 1;
      if (lines[l] && t.measureText(`${lines[l]} ${w}`).width > W - 70) lines.push(w);
      else lines[l] = `${lines[l]} ${w}`.trim();
    }
    const h = lines.length * 29 + 12;
    this.box(0, H - h - 10, W, h, 'rgba(8,12,20,.78)');
    t.fillStyle = '#fff';
    t.textAlign = 'center';
    t.textBaseline = 'middle';
    lines.forEach((l, i) => t.fillText(l, W / 2, H - h + 11 + i * 29));
  }

  /** Head and shoulders of somebody, `open` 0 … 1 is the mouth. */
  private figure(f: Figure, x: number, open: number, time: number): void {
    const y = 175 + Math.sin(time * 1.7) * 2;
    if (f.woman) this.round(x, y + 12, 47, 62, f.hair);
    this.round(x, y + 150, 80, 88, f.top);
    this.box(x - 14, y + 35, 28, 40, '#d9a886');
    this.round(x, y, 37, 47, '#ecc0a0');
    this.t.fillStyle = f.hair;
    this.t.beginPath();
    this.t.ellipse(x, y - 14, 40, 38, 0, Math.PI, 0);
    this.t.fill();
    if (f.beard) this.round(x, y + 30, 25, 20, f.hair);
    for (const s of [-1, 1]) {
      this.round(x + s * 14, y - 2, 6, time % 3.4 < 0.15 ? 1 : 5, '#fff');
      this.round(x + s * 14, y - 2, 2.6, time % 3.4 < 0.15 ? 1 : 3.4, '#2a2320');
    }
    this.round(x, y + 24, 10, 1.5 + open * 7, '#8a2f35');
    if (!f.hat) return;
    this.box(x - 34, y - 62, 68, 32, f.hat);
    this.box(x - 54, y - 33, 108, 9, f.hat);
  }

  private scene(on: Picture, out: Outlook): void {
    const { t } = this, night = out.hour < 6 || out.hour > 20;
    const outside = (ground: string) => {
      this.box(0, 0, W, 210, '#8fc4e8');
      this.box(0, 210, W, 150, ground);
      this.round(90, 60, 26, 26, '#ffe07a');
    };
    const barn = (x: number) => {
      this.box(x, 110, 150, 110, '#8f3130');
      t.fillStyle = '#5a2a24';
      t.beginPath(); t.moveTo(x - 14, 112); t.lineTo(x + 75, 56); t.lineTo(x + 164, 112); t.fill();
      this.box(x + 50, 150, 50, 70, '#e8dcc0');
    };
    switch (on) {
      case 'studio': this.box(0, 0, W, H, '#12233c'); for (let i = 0; i < 6; i++) this.box(20 + i * 104, 40 + (i % 2) * 14, 90, 130, i % 2 ? '#1d4a7a' : '#2a6aa8'); break;
      case 'court': this.box(0, 0, W, H, '#8a6a48'); for (let i = 0; i < 7; i++) this.box(10 + i * 92, 20, 78, 220, '#7a5a3a'); this.round(W / 2, 64, 30, 30, '#c9a449'); break;
      case 'letter': this.box(0, 0, W, H, '#6a3a5a'); for (let i = 0; i < 14; i++) this.round((i * 73) % W, (i * 47) % 200, 5, 5, '#e9c46a'); this.box(W / 2 - 42, 262, 84, 54, '#f6f1e2'); t.strokeStyle = '#b3202c'; t.lineWidth = 3; t.strokeRect(W / 2 - 42, 262, 84, 54); break;
      case 'party': this.box(0, 0, W, H, '#3a2a4a'); for (let i = 0; i < 12; i++) this.round(30 + i * 54, 36 + (i % 3) * 12, 9, 9, ['#ffcf62', '#e2541b', '#5fb0e0'][i % 3]); this.box(0, 250, W, 110, '#6b4a2f'); break;
      case 'kitchen': this.box(0, 0, W, H, '#e8dcc0'); this.box(0, 40, 200, 90, '#9a6a3c'); this.box(440, 40, 200, 90, '#9a6a3c'); this.box(250, 40, 140, 110, '#8fc4e8'); this.box(0, 240, W, 120, '#b98a55'); break;
      case 'farm': outside('#6f9a48'); barn(420); for (let i = 0; i < 3; i++) { this.round(70 + i * 90, 215, 34, 20, '#f4f1e8'); this.round(62 + i * 90, 210, 12, 9, '#2a2320'); this.round(108 + i * 90, 203, 13, 11, '#f4f1e8'); this.box(48 + i * 90, 228, 7, 22, '#2a2320'); this.box(86 + i * 90, 228, 7, 22, '#2a2320'); } break;
      case 'yard': outside('#b59a6c'); barn(40); this.box(470, 150, 150, 70, '#e7e4d8'); this.box(470, 130, 150, 24, '#a73c42'); break;
      case 'tractor': case 'field':
        outside('#7a5a38');
        for (let i = 0; i < 9; i++) this.box(0, 222 + i * 16, W, 5, '#5f4429');
        { const x = on === 'field' ? ((this.time * 55) % (W + 260)) - 130 : 150; this.box(x - 10, 150, 110, 40, '#2f7a3a'); this.box(x - 40, 105, 58, 85, '#3a8a46'); this.box(x - 30, 114, 38, 34, '#bfe0f0'); this.box(x + 72, 118, 7, 34, '#2a2320'); this.round(x - 18, 200, 38, 38, '#1c1d20'); this.round(x - 18, 200, 16, 16, '#e9c46a'); this.round(x + 82, 212, 24, 24, '#1c1d20'); this.round(x + 82, 212, 10, 10, '#e9c46a'); }
        break;
      case 'street': outside('#5a5e63'); if (night) this.box(0, 0, W, 210, '#16203a'); for (let i = 0; i < 4; i++) { this.box(20 + i * 160, 120, 130, 90, ['#e7d9b8', '#d8b8a0', '#cfd8c8', '#e8e4da'][i]); t.fillStyle = '#8a4a3a'; t.beginPath(); t.moveTo(10 + i * 160, 122); t.lineTo(85 + i * 160, 76); t.lineTo(160 + i * 160, 122); t.fill(); this.box(40 + i * 160, 146, 26, 30, night ? '#ffe07a' : '#4a5a6a'); this.box(100 + i * 160, 146, 26, 30, '#4a5a6a'); } break;
      case 'weather': {
        this.box(0, 0, W, H, '#2a6aa8');
        // Outline of the country, very roughly, with its west marked
        t.fillStyle = '#6fae5a';
        t.beginPath();
        for (const [i, [x, y]] of ([[60, 190], [85, 120], [150, 95], [215, 60], [280, 75], [350, 55], [440, 90], [430, 150], [345, 160], [270, 200], [190, 235], [105, 250]] as const).entries()) if (i) t.lineTo(x, y); else t.moveTo(x, y);
        t.fill();
        const sun = out.sky === 'clear' || out.sky === 'clouds';
        for (const [x, y] of [[95, 165], [230, 120], [370, 110]]) {
          if (sun) this.round(x, y, 17, 17, '#ffe07a');
          if (out.sky !== 'clear') { this.round(x + 8, y + 8, 22, 12, '#eef2f5'); this.round(x + 20, y, 14, 12, '#eef2f5'); }
          if (out.sky === 'rain' || out.sky === 'snow') for (let i = 0; i < 4; i++) this.box(x - 6 + i * 10, y + 24 + ((this.time * 30 + i * 7) % 14), out.sky === 'rain' ? 3 : 5, out.sky === 'rain' ? 9 : 5, out.sky === 'rain' ? '#bfe0ff' : '#ffffff');
        }
      }
    }
  }
}
