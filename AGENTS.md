# GTA: Gajary

Browser game (Three.js, TypeScript, Vite) set in the real Slovak village of Gajary. The goal is a **1:1 copy of reality**:
streets, buildings, names. Claude Code, Codex and Antigravity all work on it, sometimes at the same time. This file is
the single set of instructions for all three (`CLAUDE.md` only imports it).

## Commands

- `npm run dev`: game on port 5173. A server is often already running there and belongs to the user: use it, never stop it.
- `npm run typecheck` and `npm run lint`: after every code change. Fix findings instead of switching rules off.
- `npm test`: unit tests without a browser, 30 s. `npm run test:browser`: plays the real game in headless Chromium, 40 s. Run both before
  calling a change finished, and add a test for new behaviour. `npm run check` runs everything. Details: [Testing](wiki/guides/testing.md).
- `npm run build`: writes `dist/`. Only when asked; for a test build pass another `--outDir`.
- `uv run --with shapely --with numpy scripts/build_gajary_map.py`: rebuild `public/data/gajary-map.json`. Never edit that file by hand.
- `npm start`: the built game with its online part on port 8080. `npm run players`: who has played online, kick, ban, delete.
- `npm run release`: new version from the entries in `changelog.json`. Details: [Releasing](wiki/guides/releasing.md).
- `python3 scripts/wiki.py check`: health of the wiki.

## Rules

- Prefer measured data to invention. Say plainly what is measured, observed or guessed, in code comments and in the wiki.
- Google Maps / Street View API (**free usage tier only**): official API calls using `VITE_GOOGLE_MAPS_API_KEY` from `.env` /
  `.env.local` are allowed for live viewing and reality validation, strictly within Google's free tier (never incur charges):
  - Maps Embed API (`maps/embed/v1/streetview`) and Street View Metadata API (`/streetview/metadata`) are free and unlimited;
    always query `/metadata` before any Static API call.
  - Street View Static API (`/streetview` images) has a 10,000 requests/month free cap: use only for targeted, hard-capped
    spot-checks (never bulk-fetch whole towns; keep dev audits well below the cap, ≤ 1,000 pictures a month in all, leaving headroom
    for live players). Per Google Maps Platform ToS, never save, cache, commit or ship Static API images — inspect ephemerally
    and record only `pano_id` and derived factual notes (storeys, roof shape, colours, fences, signs).
  - No scraping, no bulk download, no way around automated-browser refusal. Do not run `scripts/capture_streetview_frames.mjs`.
    The user will not take photos by hand, so do not suggest it.
- Pictures from gajary.sk are references only and are never shipped. No names of private people in the game or the wiki.
- Never print, copy or commit `.env`. Keep the map credits on the start screen (`.splash-credits` in `index.html`).
- Player-facing texts need both languages: `tr('slovensky', 'English')` or `data-en`. Signs inside the village stay Slovak.
- Another agent may be editing: look at a file again right before changing it, and build on what you find.
- Commit or push only when asked.
- Players online are real people: never print, copy or commit `server/data/`, and store nothing more about them than the wiki page
  [Online play](wiki/architecture/online.md) lists.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/): `type(scope): what it does`, in English, imperative, lower case, no full
stop, at most 72 characters. Types: `feat`, `fix`, `perf`, `refactor`, `docs`, `test`, `build`, `ci`, `chore`, `style`, `revert`. The scope is optional
(`map`, `online`, `fight`, `wiki`, …). A change that breaks something for players or for the server gets `!` before the colon and a
`BREAKING CHANGE:` line at the end. One subject per commit; the body says why.

    feat(online): show other players on the radar
    fix(map): give the houses on Štúrova their second floor

## Releases

Every deploy is a new release with a changelog; the changelog is shown in the game.

1. With every change a player can notice, add an entry to `next` in `changelog.json`: type `feat` or `fix`, one sentence in Slovak and in English,
   written for players. Not for refactoring, tests or the wiki.
2. Before a deploy, and only when asked: `npm run release`. It raises the version, writes `CHANGELOG.md` and prints the commands for commit
   (`chore(release): vX.Y.Z`), tag and GitHub release. Then `npm run build` and deploy.
3. Never deploy a build that warns about unreleased changes.

## The wiki

The wiki follows [Karpathy's LLM wiki pattern](raw/2026-12-25-karpathy-llm-wiki.md): knowledge is worked out once, written
down, and kept current, so that no agent has to discover it again. Agents write it; the user reads it and picks the sources.

| Layer | Where | Who changes it |
|---|---|---|
| Sources | `raw/`, `references/`, `docs/STREETVIEW_AUDIT.md`, the code and scripts | `raw/`: only new files. The audit is a closed record: new findings go into the wiki. |
| Wiki | `wiki/` | Agents |
| Schema | this file, skills in `.agents/skills/` | Agents, after agreeing with the user |

**Before a task:** the hook prints the index at session start; without it, read `wiki/index.md`. Open the pages that fit, or
run `python3 scripts/wiki.py search <words>`. If a page and the code disagree, the code is right: correct the page.

**After a task:** if you changed what a page describes, correct the page, run `python3 scripts/wiki.py stamp <page>` and add a
log entry when the change is worth remembering. Stamp only pages you have really compared with the files they track.
Record decisions and preferences of the user in [decisions](wiki/decisions.md).

**Workflows:** `wiki-ingest` (new source), `wiki-query` (question; good answers become pages), `wiki-lint` (health check),
`place-research` (gather real data, traditions, known places and 1:1 validation for another city or village), `streetview-check` (compare a built place with Street View and correct the game).
Claude Code and Antigravity: `/wiki-ingest`, `/streetview-check`. Codex: `$wiki-ingest`, `$streetview-check`.

### Page format

```
---
title: "Bus line 260"
type: architecture
summary: "One line for the index: what the reader finds here."
updated: 2026-12-25
tracks: [src/entities/BusLine.ts, src/world/BusStops.ts]
---
```

- `type` is one of `overview`, `architecture`, `data`, `place`, `guide`, `source`. `tracks` lists the repository files the page
  describes (globs allowed); it is how stale pages are found. Leave it out when there are none.
- English, short, one subject per page. Slovak names keep their accents. Split a page when it passes about 150 lines.
- Relative Markdown links between pages and to files. Every page is linked from at least one other page.
- Say where a fact comes from: link the source page or the file. Mark each claim that is not measured as observed, estimated or
  **guess**. Write dates out (2026-12-25), never "recently".
- When a new source contradicts a page, write down both claims and which one holds and why. Do not silently overwrite.
- Explain why and how things fit together; do not repeat what the code says line by line.
- `wiki/index.md` and `wiki/.tracked.json` are generated by `scripts/wiki.py`; `wiki/log.md` is append-only.
