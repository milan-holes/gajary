---
title: "Releasing"
type: guide
summary: "Every deploy is a release: where changes are written down, how a version is made, how the game shows the changelog, and what to check."
updated: 2026-12-27
tracks: [scripts/release.mjs, src/changelog.ts, src/ui/News.ts]
---

# Releasing

The user wants a release with a changelog for every deploy, and the changelog in the game (2026-12-25).

## One source

`changelog.json` holds everything in both languages. From it come the window "Čo je nové" (`News.ts`), `CHANGELOG.md` and the notes of the GitHub release. `next` is what has not been
released yet; the game shows it as "in preparation". A red dot on the button shows a version the player has not looked at (setting `seenNews`).

## Steps

1. While working: an entry in `next` for each change a player notices.
2. When the user asks for a deploy: `npm run check`, then `npm run release -- --dry-run`, then `npm run release`. New features raise the middle number, fixes the last; `-- major` or a version forces it.
3. The script prints the commands for commit, tag and GitHub release. It runs none of them.
4. `npm run build` and deploy. Sending reports with pictures needs `GITHUB_REPORT_TOKEN` in the settings of the Vercel project. The build warns while `next` still holds entries.

Commits follow Conventional Commits; the rules are in `AGENTS.md`. The entries of the changelog are written for players and are not made from commit messages.
