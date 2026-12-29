import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '../..'), read = (name: string) => fs.readFileSync(path.join(root, name), 'utf8');

/** All files of the project the server loads, beginning with `server/main.ts`. */
function loaded(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const [, from] of read(file).matchAll(/from '(\.[^']+)'/g)) loaded(path.join(path.dirname(file), from), seen);
  return seen;
}

describe('the container', () => {
  // The last stage, which is what runs in the end
  const copied = [...read('Dockerfile').split(/^FROM /m).at(-1)!.matchAll(/^COPY (?!--from)(\S+) /gm)].map((m) => m[1]);
  const ignored = read('.dockerignore').split('\n');

  it('holds every file the server loads', () => {
    const files = [...loaded('server/main.ts')];
    expect(files.length).toBeGreaterThan(5);
    expect(files.filter((f) => !copied.some((c) => f === c || f.startsWith(`${c}/`)))).toEqual([]);
  });

  it('gets neither secrets nor player records', () => {
    for (const line of ['server/data', '**/.env', '**/.env.*']) expect(ignored).toContain(line);
  });
});
