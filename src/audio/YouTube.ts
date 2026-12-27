/** Videos the player listens to while playing: reading links, and YouTube's own player. */
export interface Song {
  /** Id of the video, or of a whole playlist. */
  id: string;
  list: boolean;
  /** As YouTube gave it once the video had played; empty before. */
  title: string;
}

/** Most entries of one list. */
export const MOST = 100;
const VIDEO = /^[\w-]{11}$/, LIST = /^(PL|UU|OL|LL|FL|RD)[\w-]{10,60}$/;

/** What a pasted link points to; `null` if it is none of YouTube's. */
export function readLink(text: string): Song | null {
  const t = text.trim();
  if (VIDEO.test(t)) return { id: t, list: false, title: '' };
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, ''), [first, second] = url.pathname.split('/').filter(Boolean);
  if (host !== 'youtube.com' && host !== 'youtu.be' && host !== 'youtube-nocookie.com') return null;
  const id = host === 'youtu.be' ? first : ['shorts', 'embed', 'live', 'v'].includes(first) ? second : url.searchParams.get('v');
  if (id && VIDEO.test(id)) return { id, list: false, title: '' };
  const list = url.searchParams.get('list');
  return list && LIST.test(list) ? { id: list, list: true, title: '' } : null;
}

/** All links in a piece of text, without what is there already. */
export function readLinks(text: string, there: readonly Song[]): { songs: Song[]; bad: number } {
  const songs: Song[] = [];
  let bad = 0;
  for (const part of text.split(/[\s,]+/).filter(Boolean)) {
    const s = readLink(part);
    if (!s) bad++;
    else if (![...there, ...songs].some((o) => o.id === s.id) && there.length + songs.length < MOST) songs.push(s);
  }
  return { songs, bad };
}

/** What a browser has stored may be anything. */
export const tidySongs = (saved: unknown): Song[] => (Array.isArray(saved) ? (saved as Partial<Song>[]) : []).flatMap((s) =>
  (typeof s?.id === 'string' && (s.list === true ? LIST : VIDEO).test(s.id) ? [{ id: s.id, list: s.list === true, title: String(s.title ?? '').slice(0, 120) }] : [])).slice(0, MOST);

/** The part of YouTube's player that is used here. */
interface Video {
  loadVideoById(id: string): void;
  loadPlaylist(o: { list: string; listType: 'playlist' }): void;
  playVideo(): void;
  pauseVideo(): void;
  setVolume(v: number): void;
  nextVideo(): void;
  getVideoData(): { title?: string };
  getPlaylist(): string[] | null;
  getPlaylistIndex(): number;
}
interface Api {
  Player: new (at: HTMLElement, o: { host: string; width: string; height: string; playerVars: Record<string, string | number>; events: Record<string, (e: { data: number }) => void> }) => Video;
}
declare global {
  interface Window { YT?: Api; onYouTubeIframeAPIReady?: () => void }
}

let api: Promise<Api> | null = null;

/** YouTube's script is only fetched when the player wants to hear something. */
const load = (): Promise<Api> => (api ??= new Promise<Api>((done, fail) => {
  const s = document.createElement('script'), late = setTimeout(() => fail(new Error('late')), 15000);
  window.onYouTubeIframeAPIReady = () => {
    clearTimeout(late);
    done(window.YT!);
  };
  s.onerror = () => fail(new Error('blocked'));
  s.src = 'https://www.youtube.com/iframe_api';
  document.head.append(s);
}).catch((e: unknown) => {
  api = null;
  throw e;
}));

export interface Heard {
  playing(on: boolean, title: string): void;
  /** The song is over; `wrong`: it could not be played at all. */
  over(wrong: boolean): void;
}

const [ENDED, PLAYING, PAUSED] = [0, 1, 2];

/** One player in the page, for one song after the other. */
export class YouTube {
  private video: Video | null = null;
  private making: Promise<void> | null = null;
  private song: Song | null = null;
  private volume = 60;

  constructor(private readonly at: HTMLElement, private readonly heard: Heard) {}

  /** Fails if YouTube cannot be reached. */
  public async play(song: Song): Promise<void> {
    this.song = song;
    await (this.making ??= this.make().catch((e: unknown) => {
      this.making = null;
      throw e;
    }));
    // Somebody may have gone on to the next one meanwhile
    if (this.song !== song) return;
    if (song.list) this.video!.loadPlaylist({ list: song.id, listType: 'playlist' });
    else this.video!.loadVideoById(song.id);
  }

  private async make(): Promise<void> {
    const { Player } = await load();
    await new Promise<void>((ready) => {
      const v: Video = new Player(this.at, {
        host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, origin: location.origin },
        events: {
          onReady: () => {
            this.video = v;
            v.setVolume(this.volume);
            ready();
          },
          onStateChange: (e) => {
            if (e.data === PLAYING) this.heard.playing(true, v.getVideoData().title ?? '');
            else if (e.data === PAUSED) this.heard.playing(false, '');
            else if (e.data === ENDED && !this.goesOn(v)) this.heard.over(false);
          },
          onError: () => (this.goesOn(v) ? v.nextVideo() : this.heard.over(true)),
        },
      });
    });
  }

  /** Inside one of YouTube's own playlists, before its last video. */
  private goesOn(v: Video): boolean {
    return Boolean(this.song?.list) && v.getPlaylistIndex() < (v.getPlaylist()?.length ?? 0) - 1;
  }

  /** The next video of one of YouTube's own playlists; false if there is none. */
  public skip(): boolean {
    if (!this.video || !this.goesOn(this.video)) return false;
    this.video.nextVideo();
    return true;
  }

  public pause(on: boolean): void {
    if (on) this.video?.pauseVideo();
    else this.video?.playVideo();
  }

  public loud(volume: number): void {
    this.volume = Math.round(volume * 100);
    this.video?.setVolume(this.volume);
  }

  /** Nothing more is wanted, not even a song still on its way. */
  public stop(): void {
    this.song = null;
    this.video?.pauseVideo();
  }
}
