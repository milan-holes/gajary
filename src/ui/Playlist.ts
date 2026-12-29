import { rich } from './Rich';
import { OWN } from '../audio/SoundEngine';
import { MOST, readLinks, YouTube, type Song } from '../audio/YouTube';
import { tr } from '../i18n';
import { onSettings, setSettings, settings, touchOn } from '../settings';
import { button, el } from './Dom';

const PLACES = ['right', 'top', 'left', 'bottom'] as const;

/** The player's own radio station: songs from YouTube, heard in the car and on foot. The picture has to stay visible, that is a condition of YouTube. */
export class Playlist {
  private readonly box = el('div', 'tube hidden');
  private readonly title = el('span', 'tube-title');
  private readonly toggle = button('tube-pause', 'mini-btn', '{pause}', () => this.tube.pause(this.playing));
  private readonly tube: YouTube;
  private now = 0;
  private playing = false;
  private started = false;
  /** Songs one after the other that could not be played. */
  private wrong = 0;
  private place: number;
  private note = '';

  constructor(private readonly banner: (title: string, text: string) => void) {
    const screen = el('div', 'tube-screen'), at = el('div'), bar = el('div', 'tube-bar');
    screen.append(at);
    bar.append(button('tube-back', 'mini-btn', '{back}', () => this.step(-1)), this.toggle, button('tube-next', 'mini-btn', '{next}', () => this.tube.skip() || this.step(1)),
      button('tube-move', 'mini-btn', '{move}', () => this.moveTo(this.place + 1)), button('tube-off', 'mini-btn', '{close}', () => setSettings({ radio: 0 })));
    this.box.append(screen, this.title, bar);
    document.body.append(this.box);
    this.place = touchOn() ? 1 : 0;
    this.moveTo(this.place);
    this.tube = new YouTube(at, {
      playing: (on, title) => {
        this.playing = on;
        this.wrong = 0;
        rich(this.toggle, on ? '{pause}' : '{play}');
        if (on && title) this.named(title);
      },
      over: (wrong) => {
        if (wrong && ++this.wrong >= Math.max(1, settings.playlist.length)) {
          this.banner(tr('NEDÁ SA PREHRAŤ', 'CANNOT BE PLAYED'), tr('Toto video YouTube mimo svojej stránky neprehrá.', 'YouTube does not play this video outside its own page.'));
          return setSettings({ radio: 0 });
        }
        this.step(1);
      },
    });
    this.tube.loud(settings.music);
    // A click into the picture takes the keys away from the game: give them back once it has arrived
    window.addEventListener('blur', () => setTimeout(() => {
      const a = document.activeElement;
      if (a instanceof HTMLIFrameElement && this.box.contains(a)) a.blur();
    }, 400));
    onSettings((changed) => {
      if (changed.includes('music')) this.tube.loud(settings.music);
      if (this.started && changed.includes('radio')) this.tuned();
      if (changed.includes('playlist') && !settings.playlist.length && settings.radio === OWN) setSettings({ radio: 0 });
      this.label();
    });
  }

  private get on(): boolean {
    return settings.radio === OWN;
  }

  /** The game has begun: from now on it may play. */
  public start(): void {
    this.started = true;
    if (this.on) this.tuned();
  }

  private tuned(): void {
    if (!this.on) {
      this.box.classList.add('hidden');
      return this.tube.stop();
    }
    if (settings.playlist.length) return this.play(this.now);
    this.banner(tr('MÔJ PLAYLIST', 'MY PLAYLIST'), tr('Zatiaľ je prázdny. Pridaj videá z YouTube v nastaveniach (O), záložka Hudba.', 'It is empty so far. Add videos from YouTube in the settings (O), tab Music.'));
  }

  private step(by: number): void {
    this.play(this.now + by);
  }

  private play(n: number): void {
    const list = settings.playlist;
    if (!list.length || !this.on || !this.started) return;
    this.now = ((n % list.length) + list.length) % list.length;
    this.box.classList.remove('hidden');
    this.label();
    this.tube.play(list[this.now]).catch(() => {
      this.banner(tr('YOUTUBE NEODPOVEDÁ', 'YOUTUBE DOES NOT ANSWER'), tr('Skontroluj internet alebo blokovanie reklám.', 'Check the connection or your ad blocker.'));
      setSettings({ radio: 0 });
    });
  }

  private label(): void {
    this.title.textContent = settings.playlist[this.now] ? name(settings.playlist[this.now]) : '';
    for (const [id, sk, en] of [['back', 'Predošlá', 'Previous'], ['pause', 'Pauza', 'Pause'], ['next', 'Ďalšia', 'Next'], ['move', 'Presunúť inam', 'Move elsewhere'], ['off', 'Vypnúť', 'Turn off']] as const) {
      const b = this.box.querySelector<HTMLElement>(`#tube-${id}`)!;
      b.title = tr(sk, en);
      b.setAttribute('aria-label', b.title);
    }
  }

  private moveTo(n: number): void {
    this.box.classList.remove(...PLACES);
    this.place = n % PLACES.length;
    this.box.classList.add(PLACES[this.place]);
  }

  private named(title: string): void {
    const song = settings.playlist[this.now];
    // A whole playlist keeps its own name: it has none, so the first video stands for it
    if (song && !song.title) setSettings({ playlist: settings.playlist.map((s) => (s === song ? { ...s, title } : s)) });
    this.title.textContent = title;
  }

  /** The tab in the settings. */
  public draw(body: HTMLElement): void {
    const list = settings.playlist, add = el('div', 'invite-link'), input = el('input');
    Object.assign(input, { id: 'song-link', type: 'text', placeholder: 'https://www.youtube.com/watch?v=…', autocomplete: 'off', inputMode: 'url' });
    input.setAttribute('aria-label', tr('Odkaz na video alebo playlist z YouTube', 'Link to a video or playlist on YouTube'));
    const put = () => {
      const { songs, bad } = readLinks(input.value, list);
      this.note = bad ? tr('Toto nie je odkaz na video z YouTube.', 'This is not a link to a YouTube video.') : songs.length ? '' : input.value.trim() ? tr('To už v zozname je.', 'That is in the list already.') : '';
      if (songs.length) {
        input.value = '';
        setSettings({ playlist: [...list, ...songs] });
      } else {
        const note = document.getElementById('song-note');
        if (note) note.textContent = this.note;
      }
    };
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') put();
    });
    add.append(input, button('song-add', 'mini-btn', tr('Pridať', 'Add'), put, list.length >= MOST));
    const note = el('p', 'warn app-line', this.note);
    note.id = 'song-note';
    this.note = '';
    const songs = el('ol', 'songs');
    list.forEach((s, i) => {
      const li = el('li', this.on && i === this.now ? 'on' : '');
      const play = button(`song-${i}`, 'song', `${name(s)}`, () => {
        this.now = i;
        if (this.on) this.play(i);
        else setSettings({ radio: OWN });
      });
      const move = (by: number) => {
        const next = [...list];
        [next[i], next[i + by]] = [next[i + by], next[i]];
        if (this.now === i) this.now += by;
        else if (this.now === i + by) this.now = i;
        setSettings({ playlist: next });
      };
      const up = button(`song-up-${i}`, 'mini-btn', '↑', () => move(-1), i === 0), away = button(`song-off-${i}`, 'mini-btn', '{close}', () => {
        const mine = this.on && this.now === i;
        if (i < this.now) this.now--;
        setSettings({ playlist: list.filter((_, k) => k !== i) });
        if (mine) this.play(this.now);
      });
      up.setAttribute('aria-label', tr('Posunúť vyššie', 'Move up'));
      away.setAttribute('aria-label', tr('Odobrať', 'Remove'));
      li.append(play, up, away);
      songs.append(li);
    });
    body.append(add, note, songs);
    if (!list.length) body.append(el('p', 'app-line', tr('Vlož odkaz na video alebo celý playlist z YouTube. Hrá potom ako stanica „Môj playlist“ v aute aj pešo (kláves R).', 'Paste a link to a video or a whole playlist on YouTube. It then plays as the station "My playlist", in the car and on foot (key R).')));
    body.append(el('p', 'app-line hint', tr('Prehráva YouTube: spojí sa s ním, až keď pustíš prvú skladbu, a jeho okienko musí zostať viditeľné. Zoznam zostáva len v tomto prehliadači.', 'Played by YouTube: the game only connects to it when you start the first song, and its little window has to stay visible. The list stays in this browser.')));
  }
}

const name = (s: Song): string => s.title || (s.list ? `Playlist ${s.id.slice(0, 12)}…` : `youtu.be/${s.id}`);
