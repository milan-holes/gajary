import { released, releases, upcoming, type Change } from '../changelog';
import { tr } from '../i18n';
import { onSettings, setSettings, settings } from '../settings';

/** Window with the list of changes. The buttons that open it carry a dot until the newest version has been looked at. */
export class News {
  private readonly root = document.getElementById('news-modal')!;

  constructor(private readonly onClose: () => void) {
    document.getElementById('btn-close-news')!.addEventListener('click', () => this.close());
    this.root.addEventListener('click', (e) => e.target === this.root && this.close());
    document.addEventListener('click', (e) => e.target instanceof Element && e.target.closest('.open-news') && this.open());
    onSettings((changed) => {
      this.mark();
      if (changed.includes('lang') && this.isOpen()) this.draw();
    });
    this.mark();
  }

  private mark(): void {
    for (const b of document.querySelectorAll('.open-news')) b.classList.toggle('unseen', settings.seenNews !== released);
  }

  public isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  public open(): void {
    document.exitPointerLock?.();
    this.draw();
    this.root.classList.remove('hidden');
    setSettings({ seenNews: released });
  }

  public close(): void {
    this.root.classList.add('hidden');
    this.onClose();
  }

  private draw(): void {
    const section = (title: string, date: string, changes: readonly Change[]): HTMLElement => {
      const s = document.createElement('section'), h = document.createElement('h4'), ul = document.createElement('ul');
      h.textContent = date ? `${title} · ${new Date(`${date}T12:00:00`).toLocaleDateString(settings.lang === 'en' ? 'en-GB' : 'sk-SK')}` : title;
      for (const c of changes) {
        const li = document.createElement('li');
        li.textContent = `${c.type === 'feat' ? '✨' : '🔧'} ${tr(c.sk, c.en)}`;
        ul.appendChild(li);
      }
      s.append(h, ul);
      return s;
    };
    document.getElementById('news-body')!.replaceChildren(
      ...(upcoming.length ? [section(tr('Pripravuje sa', 'Coming next'), '', upcoming)] : []),
      ...releases.map((r) => section(`${tr('Verzia', 'Version')} ${r.version}`, r.date, r.changes)),
    );
  }
}
