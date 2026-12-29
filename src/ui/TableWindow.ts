import { el } from './Dom';

/** What is shown in the window: cards, a chessboard, an invitation. */
export interface Table {
  readonly title: string;
  draw(body: HTMLElement): void;
  /** A key that is no button of its own; true if it did something. */
  key?(code: string): boolean;
  /** The player closes the window. */
  left(): void;
}

/** One window for everything one sits down to. The village stands still meanwhile. */
export class TableWindow {
  private readonly root = document.getElementById('table-modal')!;
  private readonly body = document.getElementById('table-body')!;
  private table: Table | null = null;

  constructor(private readonly onClose: () => void) {
    document.getElementById('btn-close-table')!.addEventListener('click', () => this.close());
  }

  public isOpen(): boolean {
    return this.table !== null;
  }

  public key(code: string): boolean {
    return this.table?.key?.(code) ?? false;
  }

  public shows(t: Table): boolean {
    return this.table === t;
  }

  public open(table: Table): void {
    if (this.table && this.table !== table) this.table.left();
    document.exitPointerLock?.();
    this.table = table;
    this.root.classList.remove('hidden');
    this.draw();
    this.body.scrollTop = 0;
  }

  public draw(): void {
    if (!this.table) return;
    const focus = document.activeElement?.id, at = this.body.scrollTop;
    document.getElementById('table-title')!.textContent = this.table.title;
    const page = el('div');
    this.table.draw(page);
    this.body.replaceChildren(...page.childNodes);
    this.body.scrollTop = at;
    if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  }

  public close(): void {
    const t = this.table;
    if (!t) return;
    this.table = null;
    this.root.classList.add('hidden');
    this.body.replaceChildren();
    t.left();
    this.onClose();
  }
}
