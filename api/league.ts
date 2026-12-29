/**
 * The real table of the league ŠK Gajary plays in, read from the public page of Futbalnet. Runs as a function on Vercel and, through `server/league.ts`, in `npm start` and
 * `npm run dev`. The answer is kept for an hour by the server, so that the page is asked once an hour at most however many play; without an answer the game shows the
 * table it was built with (`src/gameplay/league/Live.ts`).
 *
 * On purpose without imports from the project: Vercel compiles this file by itself.
 */
export const PAGE = 'https://sportnet.sme.sk/futbalnet/z/obfz-bratislava-vidiek/s/meva-sport-vii-liga-seniori-s7v/tabulky/';
const HOUR = 3600;

export interface Standing { name: string; played: number; won: number; drawn: number; lost: number; scored: number; against: number; points: number }

/** The table stands as data in a script of the page. Only numbers and names of clubs are taken. Empty if the page has changed its form. */
export function readTable(html: string): Standing[] {
  const text = html.replace(/\\"/g, '"'), out: Standing[] = [];
  const row = /"key":"part-results-[^"]*","name":"([^"<>\\]{2,80})"[^[\]]{0,600}?"played":(\d{1,3}),"won":(\d{1,3}),"draw":(\d{1,3}),"lost":(\d{1,3}),"score":"(\d{1,3}):(\d{1,3})","points":(-?\d{1,3})/g;
  for (const m of text.matchAll(row)) {
    const [played, won, drawn, lost, scored, against, points] = m.slice(2).map(Number);
    if (out.some((r) => r.name === m[1])) break;
    out.push({ name: m[1], played, won, drawn, lost, scored, against, points });
  }
  return out.length >= 4 && out.length <= 24 && out.some((r) => r.name.includes('Gajary')) ? out : [];
}

let kept: { rows: Standing[]; at: number } | null = null;
export const forget = (): void => void (kept = null);

export async function league(req: Request, ask: typeof fetch = fetch, now = Date.now()): Promise<Response> {
  if (req.method !== 'GET') return Response.json({ error: 'method' }, { status: 405 });
  const headers = (seconds: number) => ({ 'cache-control': `public, max-age=${Math.min(seconds, 600)}, s-maxage=${seconds}, stale-while-revalidate=86400`, 'x-content-type-options': 'nosniff' });
  if (!kept || now - kept.at > HOUR * 1000) {
    const rows = await ask(PAGE, { headers: { 'user-agent': 'league-table/1.0', accept: 'text/html' }, signal: AbortSignal.timeout(8000) }).then(async (r) => (r.ok ? readTable(await r.text()) : [])).catch(() => []);
    if (rows.length) kept = { rows, at: now };
    // An old table is better than none
    else if (!kept) return Response.json({ error: 'source' }, { status: 502, headers: headers(300) });
  }
  return Response.json({ rows: kept.rows, at: new Date(kept.at).toISOString().slice(0, 10) }, { headers: headers(HOUR) });
}

export const GET = (req: Request): Promise<Response> => league(req);
