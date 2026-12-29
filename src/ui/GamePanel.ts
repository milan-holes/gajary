import { rich } from './Rich';

/** The strip at the top of the screen that a running minigame writes into. */
export interface PanelState {
  title: string;
  line: string;
  note: string;
  /** Marker and half width of the mark for the hand that trembles, -1 … 1. */
  gauge?: { mark: number; zone: number; ready: boolean };
}

export class GamePanel {
  private readonly root = document.getElementById('game-panel')!;
  private readonly texts = ['title', 'line', 'note'].map((k) => [k as 'title' | 'line' | 'note', document.getElementById(`game-${k}`)!] as const);
  private readonly now = { title: '', line: '', note: '' };
  private readonly gauge = document.getElementById('game-gauge')!;
  private readonly zone = document.getElementById('game-zone')!;
  private readonly mark = document.getElementById('game-mark')!;

  public show(s: PanelState | null): void {
    this.root.classList.toggle('hidden', s === null);
    if (!s) return;
    for (const [k, e] of this.texts) if (this.now[k] !== s[k]) rich(e, (this.now[k] = s[k]));
    this.gauge.classList.toggle('hidden', !s.gauge);
    if (!s.gauge) return;
    const { mark, zone, ready } = s.gauge;
    this.zone.style.left = `${50 - zone * 50}%`;
    this.zone.style.width = `${zone * 100}%`;
    this.mark.style.left = `${50 + mark * 50}%`;
    this.gauge.classList.toggle('in', ready && Math.abs(mark) <= zone);
    this.gauge.classList.toggle('wait', !ready);
  }
}
