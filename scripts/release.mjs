#!/usr/bin/env node
/**
 * Releases. `changelog.json` is the only place changes are written down, in both languages; from it come the window in the game, `CHANGELOG.md` and the
 * notes of the GitHub release.
 *
 *   npm run release                 next version by the kind of changes: feat → minor, fix → patch
 *   npm run release -- major        or minor, patch, 2.0.0
 *   npm run release -- --dry-run    only say what would happen
 *   npm run release -- notes        print the notes of the newest release
 *   npm run release -- changelog    write CHANGELOG.md anew
 *
 * It changes files only. Commit, tag and GitHub release are printed as commands, because nobody commits here without being asked.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (name) => path.join(root, name);

/** The version after `version`: `how` is major, minor, patch, or a version of its own. */
export function nextVersion(version, how) {
  if (/^\d+\.\d+\.\d+$/.test(how)) return how;
  const [a, b, c] = version.split('.').map(Number);
  if (how === 'major') return `${a + 1}.0.0`;
  if (how === 'minor') return `${a}.${b + 1}.0`;
  if (how === 'patch') return `${a}.${b}.${c + 1}`;
  throw new Error(`Unknown step "${how}": major, minor, patch or a version`);
}

/** What the changes ask for. */
export const stepFor = (changes) => (changes.some((c) => c.type === 'feat') ? 'minor' : 'patch');

/** Move everything that was waiting into a release. */
export function release(log, date, how = stepFor(log.next)) {
  if (!log.next.length) throw new Error('Nothing to release: "next" in changelog.json is empty. Every deploy needs at least one entry.');
  const version = nextVersion(log.releases[0].version, how), newer = (a, b) => a.localeCompare(b, 'en', { numeric: true }) > 0;
  if (!newer(version, log.releases[0].version)) throw new Error(`${version} is not newer than ${log.releases[0].version}`);
  return { next: [], releases: [{ version, date, changes: log.next }, ...log.releases] };
}

const HEADS = [['feat', 'New'], ['fix', 'Fixed and improved']];

/** Notes of one release in English. */
export const notes = (changes) => HEADS.map(([type, head]) => [head, changes.filter((c) => c.type === type)]).filter(([, list]) => list.length).map(([head, list]) => `### ${head}\n\n${list.map((c) => `- ${c.en}`).join('\n')}`).join('\n\n');

export const markdown = (log) => `# Changelog\n\nGenerated from \`changelog.json\` by \`npm run release\`. Do not edit by hand.\n\n${[...(log.next.length ? [['Unreleased', '', log.next]] : []), ...log.releases.map((r) => [r.version, ` (${r.date})`, r.changes])].map(([name, date, changes]) => `## ${name}${date}\n\n${notes(changes)}`).join('\n\n')}\n`;

/** One entry per line, as in the file. */
export function format(log) {
  const list = (changes, pad) => (changes.length ? `[\n${changes.map((c) => `${pad}  ${JSON.stringify(c).replace(/^{/, '{ ').replace(/}$/, ' }').replace(/":"/g, '": "').replace(/","(sk|en)"/g, '", "$1"')}`).join(',\n')}\n${pad}]` : '[]');
  return `{\n  "next": ${list(log.next, '  ')},\n  "releases": [\n${log.releases.map((r) => `    {\n      "version": "${r.version}",\n      "date": "${r.date}",\n      "changes": ${list(r.changes, '      ')}\n    }`).join(',\n')}\n  ]\n}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const words = process.argv.slice(2), dry = words.includes('--dry-run'), how = words.find((w) => !w.startsWith('--'));
  const log = JSON.parse(fs.readFileSync(at('changelog.json'), 'utf8'));
  try {
    if (how === 'notes') console.info(notes(log.releases[0].changes));
    else if (how === 'changelog') fs.writeFileSync(at('CHANGELOG.md'), markdown(log));
    else {
      const now = new Date(), date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const done = release(log, date, how), { version, changes } = done.releases[0];
      console.info(`${log.releases[0].version} → ${version}, ${changes.length} changes\n\n${notes(changes)}\n`);
      if (dry) console.info('Dry run: nothing written.');
      else {
        for (const name of ['package.json', 'package-lock.json']) {
          const p = JSON.parse(fs.readFileSync(at(name), 'utf8'));
          p.version = version;
          if (p.packages?.['']) p.packages[''].version = version;
          fs.writeFileSync(at(name), `${JSON.stringify(p, null, 2)}\n`);
        }
        fs.writeFileSync(at('changelog.json'), format(done));
        fs.writeFileSync(at('CHANGELOG.md'), markdown(done));
        console.info(`Next, once the user has agreed:\n  git commit -am "chore(release): v${version}"\n  git tag v${version}\n  git push && git push --tags\n  npm run release -- notes | gh release create v${version} --title "v${version}" --notes-file -\n  npm run build, then deploy`);
      }
    }
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
