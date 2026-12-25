# Wiki log

What happened to the wiki and what was decided, oldest first. Append with `python3 scripts/wiki.py log`; never rewrite old entries.
The last five: `grep "^## \[" wiki/log.md | tail -5`.

## [2026-12-25] ingest | Base wiki

First 30 pages, digested from the code, docs/STREETVIEW_AUDIT.md, the map data, the pipeline scripts, the pages of gajary.sk read on 2026-12-25 and the work of 2026-12-24/25. Old to-do lists of the audit were checked against the code; what is really missing is in open-gaps.md.

## [2026-12-25] ingest | Karpathy: LLM wiki

Pattern adopted: schema in AGENTS.md, three skills, hooks for Claude Code, Codex and Antigravity through scripts/wiki.py.

## [2026-12-25] decision | The Street View audit is closed

docs/STREETVIEW_AUDIT.md stays unchanged as a record; new findings go into the wiki.

## [2026-12-25] code | Missions, west quarter, characters, installed app

Missions can be stopped and skipped. The west of Pivovar with the ponds Habán added from OSM, lidar and cadastre; 73 fences opened so that every building can be reached. Buildings cross-checked (scripts/check_buildings.py), overlaps removed, house details and single places added. Eight characters with a name. Builds can be installed, played offline and update themselves (offline-app.md).
