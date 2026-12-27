import { findingBody, findingTitle, type FindingKind } from './Report';
import { shrink, type Saved } from './SurveyStore';

const AT = '/api/report';
/** All pictures of one report together; the server takes a little more. */
const ROOM = 3_900_000;

/** Whether this server can make the issue itself. Pages hosted as plain files cannot. */
export async function canSend(): Promise<boolean> {
  try {
    const r = await fetch(AT, { cache: 'no-store' });
    return r.ok && ((await r.json()) as { ready?: unknown }).ready === true;
  } catch {
    return false;
  }
}

/** Pictures as large as fit into one report. */
export async function fitting(pictures: Blob[], room = ROOM, smaller = shrink): Promise<Blob[]> {
  let out = pictures;
  for (const [most, quality] of [[1600, 0.72], [1200, 0.72], [900, 0.65]] as const) {
    if (out.reduce((n, p) => n + p.size, 0) <= room) return out;
    out = await Promise.all(pictures.map(async (p) => (await smaller(p, most, quality)) ?? p));
  }
  return out;
}

/** Makes the GitHub issue, pictures included; null if that did not work. */
export async function sendFinding(f: Saved & { kind: FindingKind }): Promise<{ url: string; number: number } | null> {
  try {
    const form = new FormData();
    form.set('title', findingTitle(f));
    form.set('body', findingBody(f, true));
    for (const p of await fitting([...(f.shot ? [f.shot] : []), ...f.photos])) form.append('picture', p, 'picture.jpg');
    const r = await fetch(AT, { method: 'POST', body: form });
    const { url, number } = (await r.json()) as { url?: unknown; number?: unknown };
    return r.ok && typeof url === 'string' && url.startsWith('https://github.com/') ? { url, number: Number(number) } : null;
  } catch {
    return null;
  }
}
