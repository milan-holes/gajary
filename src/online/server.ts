/** What a build may say about the server, see `.env.example`. */
interface Told {
  VITE_SERVER_URL?: string;
  VITE_ONLINE_URL?: string;
  VITE_ONLINE?: string;
}

/** An address as people type it: without the slash at the end, and with https:// if they have left that out. */
export function tidy(typed: string | undefined): string {
  const s = (typed ?? '').trim().replace(/\/+$/, '');
  if (!s || /^https?:\/\//i.test(s)) return s;
  return `${/^(localhost|127\.|\[::1\])/.test(s) ? 'http' : 'https'}://${s}`;
}

export interface Where {
  /** Whether playing with others is offered. */
  online: boolean;
  /** Address of the online part; empty is the one of the game. */
  play: string;
  /** Where reports and the league table are asked for, best first; empty is the address of the game. */
  api: string[];
}

/**
 * Where the server is. Without a word about it everything is asked at the address the game came from. `VITE_SERVER_URL` moves all of it somewhere else and switches
 * online play on; `VITE_ONLINE_URL` moves only that part, and `VITE_ONLINE` has the last word on whether it is offered.
 */
export function whereabouts(told: Told): Where {
  const server = tidy(told.VITE_SERVER_URL), alone = (told.VITE_ONLINE_URL ?? '').trim(), none = alone === 'off', play = none ? '' : tidy(alone) || server;
  const said = (told.VITE_ONLINE ?? '').trim();
  return { online: !none && (said ? said === 'on' : play !== ''), play, api: server ? [server, ''] : [''] };
}

export const SERVER = whereabouts({ VITE_SERVER_URL: import.meta.env.VITE_SERVER_URL, VITE_ONLINE_URL: import.meta.env.VITE_ONLINE_URL, VITE_ONLINE: import.meta.env.VITE_ONLINE });

/** Asks the server, and the address of the game if the server does not answer or says no. */
export async function askServer(path: string, ask: typeof fetch = fetch, places: string[] = SERVER.api): Promise<Response | null> {
  for (const at of places) {
    const r = await ask(`${at}${path}`).catch(() => null);
    if (r?.ok) return r;
  }
  return null;
}
