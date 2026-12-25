---
title: "Source: LLM wiki pattern"
type: source
summary: "Karpathy's idea file this wiki follows, and how it was put into practice for Codex, Claude Code and Antigravity."
updated: 2026-12-25
tracks: [raw/2026-12-25-karpathy-llm-wiki.md, scripts/wiki.py, .claude/settings.json, .codex/hooks.json, .agents/hooks.json]
---

# Source: LLM wiki pattern

[The stored copy](../../raw/2026-12-25-karpathy-llm-wiki.md) of
[Andrej Karpathy's gist](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f), fetched on 2026-12-25. Its idea: instead of searching raw
documents again for every question, agents keep a linked wiki that grows with every source and every good answer. Three layers (sources, wiki,
schema), three operations (ingest, query, lint), two special files (index, log).

## How it is done here

| Pattern | Here |
|---|---|
| Schema | [AGENTS.md](../../AGENTS.md). Codex and Antigravity read it directly, Claude Code through `CLAUDE.md` |
| Operations | Skills in `.agents/skills/` (Codex, Antigravity); `.claude/skills/` links to the same folders |
| Index | Generated from the frontmatter, so three agents cannot let it drift |
| Lint | `scripts/wiki.py check` for what a program can find, the skill `wiki-lint` for the rest |
| Search | `scripts/wiki.py search`, without accents |

Added to the pattern: pages list the files they **track**. Their hashes are stored when somebody checks the page, so a change in the code shows
which pages may be wrong.

## Hooks

All three tools call the same `scripts/wiki.py hook`. Settings: `.claude/settings.json`, `.codex/hooks.json`, `.agents/hooks.json`.

| Moment | What happens |
|---|---|
| Session start | The index, the last log entries and the number of open points go to the agent |
| Before a file is written | Changing an existing file in `raw/` is refused |
| End of a turn | If pages went stale during this session, the agent is asked once to bring them up to date |

Claude Code and Codex share field names; Antigravity uses camelCase and other answers. The script tells them apart by `hookEventName`.
Errors never block work. `WIKI_HOOKS=off` turns the hooks off. Codex runs project hooks only after the project is trusted and the hooks are
approved with `/hooks`, again after every change to them; Antigravity needs a trusted workspace.

Formats were taken on 2026-12-25 from the tools' documentation: [Codex hooks](https://developers.openai.com/codex/hooks),
[Codex skills](https://developers.openai.com/codex/skills), [Antigravity hooks](https://antigravity.google/docs/hooks),
[Antigravity skills](https://antigravity.google/docs/skills), [Claude Code memory](https://code.claude.com/docs/en/memory).
