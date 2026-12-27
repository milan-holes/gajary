import { app, later, restart } from '../offline';

/** Seconds a running mission, match or chase may put the question off. */
const PATIENCE = 600;

/** Asks once for every new version: restart into it now, or go on playing. The game stands still meanwhile. */
export class UpdateWindow {
  private readonly root = document.getElementById('update-modal')!;
  private waited = 0;

  constructor(private readonly onClose: () => void) {
    document.getElementById('btn-update-later')!.addEventListener('click', () => this.close());
    document.getElementById('btn-update-now')!.addEventListener('click', () => {
      (document.getElementById('btn-update-now') as HTMLButtonElement).disabled = true;
      restart();
    });
  }

  public isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  /** Every frame of play. `calm`: nothing goes on that a question would spoil. */
  public update(dt: number, calm: boolean): void {
    if (!app.fresh) return void (this.waited = 0);
    this.waited += dt;
    // A moment to arrive first
    if (this.waited > (calm ? 2 : PATIENCE)) this.open();
  }

  private open(): void {
    document.exitPointerLock?.();
    this.waited = 0;
    this.root.classList.remove('hidden');
    // Not a button: whoever is just jumping would answer with the space bar
    this.root.querySelector<HTMLElement>('.update-card')!.focus();
  }

  public close(): void {
    this.root.classList.add('hidden');
    later();
    this.onClose();
  }
}
