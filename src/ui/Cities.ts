import { tr } from '../i18n';
import { distance } from '../gameplay/Travel';
import { onSettings, settings } from '../settings';
import { TOWNS, type Town, type TravelPlace } from '../towns';
import { picture } from './Rich';

/** Places of one kind under one heading: the boroughs of a city together, all villages and towns of Záhorie before them. */
export function groups(towns: readonly Town[] = Object.values(TOWNS)): { city: string | null; towns: Town[] }[] {
  const all = new Map<string | null, Town[]>([[null, []]]);
  for (const t of towns) {
    const key = t.city ?? null;
    all.set(key, [...(all.get(key) ?? []), t]);
  }
  return [...all].map(([city, list]) => ({ city, towns: list }));
}

export interface CitiesHost {
  here: () => Town;
  travel: (x: number, z: number, label: string, yaw?: number) => void;
  onClose: () => void;
}

/** Window with every place of the game: one tap and the player is there. */
export class Cities {
  private readonly root = document.getElementById('cities-modal')!;
  private readonly body = document.getElementById('cities-body')!;

  constructor(private readonly host: CitiesHost) {
    document.getElementById('btn-close-cities')!.addEventListener('click', () => this.close());
    this.root.addEventListener('click', (e) => e.target === this.root && this.close());
    onSettings((changed) => changed.includes('lang') && this.isOpen() && this.draw());
  }

  public isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  public open(): void {
    document.exitPointerLock?.();
    this.draw();
    this.root.classList.remove('hidden');
    this.body.scrollTop = 0;
  }

  public close(): void {
    this.root.classList.add('hidden');
    this.host.onClose();
  }

  private go(t: Town, p: TravelPlace): void {
    this.close();
    this.host.travel(p.x, p.z, `${t.name} — ${tr(p.sk, p.en)}`, p.yaw);
  }

  private draw(): void {
    const here = this.host.here(), button = (cls: string, click: () => void, ...inside: (Node | string)[]) => {
      const b = document.createElement('button');
      b.className = cls;
      b.append(...inside);
      b.addEventListener('click', click);
      return b;
    };
    this.body.replaceChildren(...groups().map(({ city, towns }) => {
      const s = document.createElement('section'), h = document.createElement('h4');
      h.textContent = city ? tr(`${city} — mestské časti`, `${city} — boroughs`) : 'Záhorie';
      s.append(h, ...towns.map((t) => {
        const row = document.createElement('div'), far = document.createElement('small'), name = document.createElement('b'), spots = document.createElement('div');
        row.className = `city-row${t === here ? ' here' : ''}`;
        spots.className = 'city-spots';
        name.textContent = city ? t.name.replace(`${city} – `, '') : t.name;
        far.textContent = t === here ? tr('Si tu', 'You are here') : `${new Intl.NumberFormat(settings.lang === 'en' ? 'en-GB' : 'sk-SK', { maximumFractionDigits: 0 }).format(distance(here.id, t.id))} km`;
        const main = button('city-name', () => this.go(t, t.spawns[0]), picture(t.icon), name, far);
        main.dataset.town = t.id;
        spots.append(...t.spawns.slice(0, 3).map((p) => button('city-spot', () => this.go(t, p), tr(p.sk, p.en))));
        row.append(main, spots);
        return row;
      }));
      return s;
    }));
  }
}
