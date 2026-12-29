import { FEASTS, daysUntil, feastNow, feastOn, hours, type Feast } from '../gameplay/Calendar';
import { tr } from '../i18n';
import { picture } from './Rich';

/** When a feast comes round, in words. */
export function when(f: Feast, day: number, hour: number): string {
  if (feastNow(day, hour) === f) return tr('práve teraz', 'right now');
  const n = daysUntil(f, day, hour);
  if (n === 0) return `${tr('dnes o', 'today at')} ${f.from}:00`;
  return n === 1 ? tr('zajtra', 'tomorrow') : tr(`o ${n} ${n < 5 ? 'dni' : 'dní'}`, `in ${n} days`);
}

/** The window with the customs of the village, and the button in the bar at the top that always shows the next one. */
export class CalendarPanel {
  private readonly root = document.getElementById('calendar-modal')!;
  private readonly button = document.getElementById('btn-calendar')!;
  private shown = '';

  /** `go`: move on to the feast, in time and place. */
  constructor(private readonly now: () => { day: number; hour: number }, private readonly go: (f: Feast) => void, private readonly onClose: () => void) {
    this.button.addEventListener('click', () => this.open());
    document.getElementById('btn-close-calendar')!.addEventListener('click', () => this.close());
    this.root.addEventListener('click', (e) => e.target === this.root && this.close());
  }

  public isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  public open(): void {
    document.exitPointerLock?.();
    this.draw();
    this.root.classList.remove('hidden');
  }

  public close(): void {
    this.root.classList.add('hidden');
    this.onClose();
  }

  /** What is on today, for the button. */
  public update(): void {
    const { day, hour } = this.now(), now = feastNow(day, hour), f = now ?? feastOn(day), on = now !== null, over = !on && hour >= f.to;
    const next = over ? feastOn(day + 1) : f;
    const text = `${tr(next.sk, next.en)} · ${on ? tr('práve teraz', 'right now') : over ? tr('zajtra', 'tomorrow') : `${f.from}:00`}`;
    if (text === this.shown) return;
    this.shown = text;
    // Narrow screens show the sign only, see style.css
    const words = document.createElement('i');
    words.textContent = text;
    this.button.replaceChildren(picture(next.icon), words);
    this.button.classList.toggle('on', on);
  }

  private draw(): void {
    const { day, hour } = this.now();
    const list = [...FEASTS].sort((a, b) => daysUntil(a, day, hour) - daysUntil(b, day, hour));
    document.getElementById('calendar-body')!.replaceChildren(...list.map((f) => {
      const s = document.createElement('section'), h = document.createElement('h4'), at = document.createElement('p'), what = document.createElement('p'), b = document.createElement('button');
      s.className = feastNow(day, hour) === f ? 'feast on' : 'feast';
      h.append(picture(f.icon), `${tr(f.sk, f.en)}`);
      const soon = document.createElement('small');
      soon.textContent = when(f, day, hour);
      h.append(soon);
      at.className = 'feast-at';
      at.textContent = `${tr(f.dateSk, f.dateEn)} · ${hours(f)} · ${tr(f.placeSk, f.placeEn)}`;
      what.textContent = tr(f.whatSk, f.whatEn);
      b.className = 'mini-btn';
      b.dataset.feast = f.id;
      b.textContent = feastNow(day, hour) === f ? tr('Ísť tam', 'Go there') : tr('Preskočiť na tento deň', 'Skip to that day');
      b.addEventListener('click', () => {
        this.close();
        this.go(f);
      });
      s.append(h, at, what, b);
      return s;
    }));
  }
}
