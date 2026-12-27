import { touchOn } from '../settings';
import { CARD, RING, targetPicture } from '../world/ShootingRange';

export interface SightState {
  scope: boolean;
  /** Share of the picture's height that one ring takes up. */
  ring: number;
  /** 1 right after a shot, then 0. */
  kick: number;
  smoke: number;
  /** 0 … 1 while the next round is loaded. */
  load: number;
  /** Holes in the card, metres from the middle; the last one is the newest. */
  holes: { x: number; y: number; points: number }[];
  left: number;
}

/** Sights over the picture, and the card as the spotting telescope shows it. */
export class Sights {
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly card = targetPicture();
  private shown = false;

  constructor() {
    this.canvas.id = 'sights';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.className = 'hidden';
    document.getElementById('game-container')!.after(this.canvas);
  }

  public show(s: SightState | null): void {
    if (this.shown !== (s !== null)) this.canvas.classList.toggle('hidden', !(this.shown = s !== null));
    if (!s) return;
    const [w, h] = [window.innerWidth, window.innerHeight], k = Math.min(1.5, window.devicePixelRatio || 1), { ctx, canvas } = this;
    if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) [canvas.width, canvas.height] = [Math.round(w * k), Math.round(h * k)];
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const [x, y] = [w / 2, h / 2], up = s.kick * h * 0.05;
    if (s.smoke > 0) {
      const cloud = ctx.createRadialGradient(x, y + h * 0.1, h * 0.05, x, y, h * 0.75);
      cloud.addColorStop(0, `rgba(226, 224, 216, ${0.96 * s.smoke})`);
      cloud.addColorStop(1, `rgba(226, 224, 216, ${0.35 * s.smoke})`);
      ctx.fillStyle = cloud;
      ctx.fillRect(0, 0, w, h);
    }
    if (s.scope) this.scope(x, y - up, Math.min(w, h) * 0.43, w, h);
    else this.irons(x, y - up, h * s.ring);
    this.spotting(s, h);
  }

  /** Black tube with a cross of hairs. */
  private scope(x: number, y: number, r: number, w: number, h: number): void {
    const { ctx } = this;
    ctx.fillStyle = '#050505';
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.arc(x, y, r, 0, Math.PI * 2, true);
    ctx.fill();
    const edge = ctx.createRadialGradient(x, y, r * 0.86, x, y, r);
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(1, 'rgba(0,0,0,0.9)');
    ctx.fillStyle = edge;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
    for (const [width, from] of [[1.4, 0], [5, 0.38]]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = '#0a0a0a';
      ctx.beginPath();
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        ctx.moveTo(x + a * r * from, y + b * r * from);
        ctx.lineTo(x + a * r, y + b * r);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#e02d1b';
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, 7);
    ctx.fill();
  }

  /** Front post in the notch of the rear sight. Its tip points at the middle of the picture, where the bullet goes. */
  private irons(x: number, y: number, ring: number): void {
    const { ctx } = this, w = Math.max(9, ring * 1.1), deep = ring * 9;
    ctx.fillStyle = 'rgba(12, 13, 15, 0.9)';
    ctx.fillRect(x - w / 2, y, w, deep);
    ctx.fillStyle = '#ff6a3d';
    ctx.fillRect(x - w / 2, y, w, Math.max(3, w * 0.28));
    ctx.fillStyle = 'rgba(18, 19, 22, 0.82)';
    for (const e of [-1, 1]) ctx.fillRect(e > 0 ? x + w * 1.05 : x - w * 1.05 - w * 4, y + w * 0.35, w * 4, deep);
    ctx.fillRect(x - w * 5, y + w * 3.2, w * 10, deep - w * 2.85);
  }

  private spotting(s: SightState, h: number): void {
    // Top left, where the mission card is hidden meanwhile; with the gamepad the radar is in that corner
    const { ctx, card } = this, touch = touchOn(), tall = touch ? 104 : Math.min(250, h * 0.4), wide = (tall * CARD.w) / CARD.h, x = touch ? 142 : 24, y = touch ? 16 : 62, k = wide / CARD.w;
    ctx.fillStyle = 'rgba(12, 18, 27, 0.82)';
    ctx.beginPath();
    ctx.roundRect(x - 8, y - 8, wide + 16, tall + 40, 10);
    ctx.fill();
    ctx.drawImage(card, x, y, wide, tall);
    s.holes.forEach((o, i) => {
      if (Math.abs(o.x) > CARD.w / 2 || Math.abs(o.y) > CARD.h / 2) return;
      ctx.beginPath();
      ctx.arc(x + wide / 2 + o.x * k, y + tall / 2 - o.y * k, Math.max(3, RING * 0.24 * k), 0, 7);
      ctx.fillStyle = i === s.holes.length - 1 ? '#ff4a2e' : '#39c46a';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    });
    // Rounds left
    for (let i = 0; i < s.left; i++) {
      ctx.fillStyle = i === 0 && s.load > 0 ? 'rgba(217, 164, 65, 0.35)' : '#d9a441';
      ctx.fillRect(x + i * 11, y + tall + 10, 6, 15);
    }
  }
}
