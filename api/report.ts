/**
 * Takes a note about a place that differs from reality, with its pictures, and makes a GitHub issue of it. Runs as a function on Vercel and, through
 * `server/report.ts`, in `npm start` and `npm run dev`. Without `GITHUB_REPORT_TOKEN` it says so, and the game opens GitHub's own form instead.
 *
 * GitHub has no way to attach a file to an issue from a program. The pictures become a commit of their own under `refs/reports/…`: no branch, so nothing is
 * built from it, nobody's clone gets it, and deleting that one ref takes the pictures away again.
 *
 * On purpose without imports from the project: Vercel compiles this file by itself.
 */
export type Env = Record<string, string | undefined>;

const API = 'https://api.github.com', LABEL = 'reality';
/** Vercel takes 4.5 MB in one request. */
const MOST_BYTES = 4_300_000, MOST_PICTURES = 7, TITLE = 200, TEXT = 9000;
/** Reports of everybody together: whoever wants to fill the list with rubbish does not get far. */
const PER_HOUR = 15, PER_DAY = 60;

const answer = (status: number, body: unknown): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

/** The text is a stranger's: it must not call anybody by @name, and nothing may be hidden in it. */
export const harmless = (s: string): string => s.replace(/@(?=[\w-])/g, '@\u200b').replace(/<!--/g, '&lt;!--').replace(/\r/g, '');

const isJpeg = (b: Uint8Array): boolean => b.length > 100 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

/** Only the game itself may ask from a browser: at this address, or at one of those in `ONLINE_ORIGINS`. */
function sameSite(req: Request, env: Env): boolean {
  const origin = req.headers.get('origin'), host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (origin && (env.ONLINE_ORIGINS ?? '').split(',').some((o) => o.trim().replace(/\/+$/, '') === origin)) return true;
  try {
    return origin !== null && new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function report(req: Request, env: Env, ask: typeof fetch = fetch): Promise<Response> {
  const token = env.GITHUB_REPORT_TOKEN, repo = env.GITHUB_REPORT_REPO || 'milan-holes/gajary';
  if (req.method === 'GET') return answer(200, { ready: Boolean(token) });
  if (req.method !== 'POST') return answer(405, { error: 'method' });
  if (!token) return answer(503, { error: 'off' });
  if (!sameSite(req, env)) return answer(403, { error: 'origin' });
  if (Number(req.headers.get('content-length')) > MOST_BYTES) return answer(413, { error: 'size' });

  const form = await req.formData().catch(() => null);
  const title = form?.get('title'), text = form?.get('body');
  if (!form || typeof title !== 'string' || typeof text !== 'string' || !title.trim() || !text.trim() || title.length > TITLE || text.length > TEXT) return answer(400, { error: 'text' });
  const files = form.getAll('picture');
  if (files.length > MOST_PICTURES) return answer(400, { error: 'pictures' });
  const pictures: Uint8Array[] = [];
  for (const f of files) {
    const bytes = typeof f === 'string' ? new Uint8Array() : new Uint8Array(await f.arrayBuffer());
    if (!isJpeg(bytes)) return answer(400, { error: 'pictures' });
    pictures.push(bytes);
  }
  if (pictures.reduce((n, p) => n + p.length, 0) > MOST_BYTES) return answer(413, { error: 'size' });

  const github = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
    const r = await ask(`${API}/repos/${repo}/${path}`, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'gta-gajary', 'x-github-api-version': '2022-11-28' },
    });
    // Status and place are enough to find the reason; the answer itself stays out of the log
    if (!r.ok) throw new Error(`GitHub ${r.status} on ${method} ${path.split('?')[0]}`);
    return (r.status === 204 ? null : await r.json()) as T;
  };

  let ref = '';
  try {
    const recent = await github<{ created_at: string }[]>('GET', `issues?labels=${LABEL}&state=all&sort=created&direction=desc&per_page=${PER_DAY}`);
    const since = (hours: number) => recent.filter((i) => Date.now() - Date.parse(i.created_at) < hours * 3_600_000).length;
    if (since(1) >= PER_HOUR || since(24) >= PER_DAY) return answer(429, { error: 'many' });

    let shown = '';
    if (pictures.length) {
      const id = `${new Date().toISOString().slice(0, 10)}-${crypto.randomUUID().slice(0, 8)}`;
      const name = (i: number) => (i ? `photo-${i}.jpg` : 'game.jpg');
      const blobs = await Promise.all(pictures.map((p) => github<{ sha: string }>('POST', 'git/blobs', { content: Buffer.from(p).toString('base64'), encoding: 'base64' })));
      const tree = await github<{ sha: string }>('POST', 'git/trees', { tree: blobs.map((b, i) => ({ path: name(i), mode: '100644', type: 'blob', sha: b.sha })) });
      const commit = await github<{ sha: string }>('POST', 'git/commits', { message: `Pictures of report ${id}`, tree: tree.sha, parents: [] });
      await github('POST', 'git/refs', { ref: `refs/reports/${id}`, sha: commit.sha });
      ref = `reports/${id}`;
      shown = `\n\n${pictures.map((_, i) => `![${name(i)}](https://raw.githubusercontent.com/${repo}/${commit.sha}/${name(i)})`).join('\n')}\n\n<sub>Pictures: \`refs/${ref}\`</sub>`;
    }
    const issue = await github<{ html_url: string; number: number }>('POST', 'issues', { title: harmless(title.trim()), body: harmless(text.trim()) + shown, labels: [LABEL] });
    return answer(201, { url: issue.html_url, number: issue.number });
  } catch (e) {
    console.error('report:', e instanceof Error ? e.message : e);
    if (ref) await github('DELETE', `git/refs/${ref}`).catch(() => undefined);
    return answer(502, { error: 'github' });
  }
}

export const GET = (req: Request): Promise<Response> => report(req, process.env);
export const POST = (req: Request): Promise<Response> => report(req, process.env);
