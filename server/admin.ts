/** Who has played: `npm run players`. Also throws players out, bans, renames and deletes them. */
const key = process.env.ONLINE_ADMIN_KEY ?? '', base = process.env.ONLINE_SERVER ?? 'http://localhost:8080';
const [what = 'list', id = '', ...rest] = process.argv.slice(2);

async function ask(query: string, method: 'GET' | 'POST'): Promise<unknown> {
  const r = await fetch(`${base}/online/players${query}`, { method, headers: { authorization: `Bearer ${key}` } });
  const body: unknown = await r.json();
  if (!r.ok) throw new Error(`${r.status} ${JSON.stringify(body)}`);
  return body;
}

try {
  if (what === 'list') {
    const list = (await ask('', 'GET')) as { id: number; name: string; hero: string; first: string; last: string; visits: number; minutes: number; online: boolean; banned?: boolean }[];
    console.table(list.map((r) => ({ id: r.id, name: r.name, hero: r.hero, now: r.online ? 'online' : r.banned ? 'banned' : '', visits: r.visits, minutes: r.minutes, first: r.first.slice(0, 16).replace('T', ' '), last: r.last.slice(0, 16).replace('T', ' ') })));
    console.info(`${list.length} players, ${list.filter((r) => r.online).length} online now`);
  } else if (['kick', 'ban', 'unban', 'rename', 'delete'].includes(what) && Number(id)) {
    console.info(await ask(`?do=${what}&id=${Number(id)}&name=${encodeURIComponent(rest.join(' '))}`, 'POST'));
  } else console.info('npm run players [-- list | kick ID | ban ID | unban ID | rename ID NEW NAME | delete ID]');
} catch (err) {
  console.error(err instanceof Error ? err.message : err, `\nServer: ${base} (ONLINE_SERVER), key: ONLINE_ADMIN_KEY`);
  process.exitCode = 1;
}
