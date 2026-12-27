import { describe, expect, it, vi } from 'vitest';
import { harmless, report } from '../../api/report';
import { fitting } from '../../src/ui/ReportSender';
import { findingBody, findingUrl, type Finding } from '../../src/ui/Report';

const env = { GITHUB_REPORT_TOKEN: 'not-a-real-token', GITHUB_REPORT_REPO: 'somebody/village' };
const jpeg = (size = 400) => { const b = new Uint8Array(size); b.set([0xff, 0xd8, 0xff]); return new Blob([b], { type: 'image/jpeg' }); };

/** GitHub as far as the report needs it; `recent`: ages of the last reports in hours. */
const github = (recent: number[] = [], broken = '') => vi.fn((url: string, o: RequestInit) => {
  const what = url.replace('https://api.github.com/repos/somebody/village/', '');
  if (broken && what.startsWith(broken) && o.method === 'POST') return Promise.resolve(new Response('{}', { status: 500 }));
  if (o.method === 'DELETE') return Promise.resolve(new Response(null, { status: 204 }));
  if (o.method === 'GET') return Promise.resolve(Response.json(recent.map((h) => ({ created_at: new Date(Date.now() - h * 3_600_000).toISOString() }))));
  return Promise.resolve(Response.json({ sha: `sha-${what.split('/').pop()}`, number: 12, html_url: 'https://github.com/somebody/village/issues/12' }, { status: 201 }));
});
const post = (pictures: Blob[], { title = 'Skutočnosť: Hlavná 1', body = 'Dom je žltý.', origin = 'https://game.example' } = {}) => {
  const form = new FormData();
  form.set('title', title);
  form.set('body', body);
  for (const p of pictures) form.append('picture', p, 'picture.jpg');
  return new Request('https://game.example/api/report', { method: 'POST', body: form, headers: { origin, host: 'game.example' } });
};
const send = (r: Request, gh = github(), e: Record<string, string> = env) => report(r, e, gh as unknown as typeof fetch).then(async (a) => ({ status: a.status, body: (await a.json()) as Record<string, unknown>, calls: gh.mock.calls.map(([u, o]) => ({ path: `${o.method} ${u.split('village/')[1]}`, body: o.body ? (JSON.parse(o.body as string) as Record<string, unknown>) : null })) }));

describe('a report with pictures', () => {
  it('becomes an issue that shows them, away from every branch', async () => {
    const { status, body, calls } = await send(post([jpeg(), jpeg()]));
    expect(status).toBe(201);
    expect(body).toEqual({ url: 'https://github.com/somebody/village/issues/12', number: 12 });
    const ref = calls.find((c) => c.path === 'POST git/refs')!.body!;
    expect(ref.ref).toMatch(/^refs\/reports\/\d{4}-\d\d-\d\d-[0-9a-f]{8}$/);
    const issue = calls.find((c) => c.path === 'POST issues')!.body!;
    expect(issue.labels).toEqual(['reality']);
    expect(issue.body).toContain('Dom je žltý.');
    expect(String(issue.body).match(/!\[[^\]]+\]\(https:\/\/raw\.githubusercontent\.com\/somebody\/village\/sha-commits\/(game|photo-1)\.jpg\)/g)).toHaveLength(2);
  });

  it('works without pictures, and says when it is switched off', async () => {
    const { calls } = await send(post([]));
    expect(calls.some((c) => c.path.includes('git/'))).toBe(false);
    expect(await (await report(new Request('https://game.example/api/report'), {})).json()).toEqual({ ready: false });
    expect(await (await report(new Request('https://game.example/api/report'), env)).json()).toEqual({ ready: true });
    expect((await send(post([jpeg()]), github(), {})).status).toBe(503);
  });

  it('refuses other pages, other files, floods and too much at once', async () => {
    expect((await send(post([], { origin: 'https://elsewhere.example' }))).status).toBe(403);
    expect((await send(post([new Blob(['<svg onload="x()"/>'.repeat(20)])]))).status).toBe(400);
    expect((await send(post(Array.from({ length: 8 }, () => jpeg())))).status).toBe(400);
    expect((await send(post([jpeg(4_400_000)]))).status).toBe(413);
    expect((await send(post([], { body: 'x'.repeat(9001) }))).status).toBe(400);
    const flood = await send(post([jpeg()]), github(Array.from({ length: 15 }, () => 0.2)));
    expect(flood.status).toBe(429);
    expect(flood.calls).toHaveLength(1);
    expect((await send(post([]), github(Array.from({ length: 15 }, () => 5)))).status).toBe(201);
  });

  it('calls nobody by name, and takes the pictures back if the issue fails', async () => {
    expect(harmless('Hej @somebody <!-- x -->')).toBe('Hej @\u200bsomebody &lt;!-- x -->');
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { status, calls } = await send(post([jpeg()]), github([], 'issues'));
    expect(status).toBe(502);
    expect(calls.at(-1)!.path).toMatch(/^DELETE git\/refs\/reports\//);
    // The key must never get into a log
    expect(JSON.stringify(quiet.mock.calls)).not.toContain(env.GITHUB_REPORT_TOKEN);
    quiet.mockRestore();
  });

  it('makes the pictures smaller until they fit', async () => {
    const smaller = vi.fn((_: Blob, most?: number) => Promise.resolve(jpeg(most! * 100)));
    expect((await fitting([jpeg(1000)], 5000, smaller))[0].size).toBe(1000);
    expect(smaller).not.toHaveBeenCalled();
    const out = await fitting([jpeg(300_000), jpeg(300_000)], 250_000, smaller);
    expect(out.map((p) => p.size)).toEqual([120_000, 120_000]);
  });

  it('asks to add the pictures only where GitHub’s form opens', () => {
    const f: Finding = { id: 5, made: '2026-12-27T20:00:00Z', kind: 'look', text: 'Sivý štít', sent: false, pictures: 2, x: 1, z: 2, y: 0, lat: 48.4, lon: 16.9, heading: 10, street: 'Hlavná', address: 'Hlavná 1', building: 7 };
    expect(findingBody(f, true)).not.toContain('gajary-5-hra.jpg');
    expect(findingBody(f, true)).toContain('"building":7');
    expect(new URL(findingUrl(f)).searchParams.get('body')).toContain('gajary-5-hra.jpg');
  });
});
