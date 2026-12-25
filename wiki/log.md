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

## [2026-12-25] code | Match, school, fights, Špek, roadblocks, reports, tests and ESLint

Eleven wishes of the user. Špek rebuilt from OSM and orthophoto as basin, pond, channel and dam with footbridges. School and gym can be entered. Six-a-side match. Drunks in the park, fights. Two photographed corners of 1. mája and Mládežnícka corrected. Police roadblocks on all 25 ways out. Report buttons to GitHub issues. Unit and browser tests and ESLint in the repository; they found four fast-travel points inside walls.

## [2026-12-25] code | Ground heights, swimming, fishing, animals, drunks at midnight

Everything stood 5 to 17 cm too low, bicycles most visibly; heights now come from the drawn scenery (Paving.ts). Ponds can be swum and fished in. Dogs, chickens, pigeons, swallows, ducks. The mission box can be hidden. Setting for drunks after midnight, off by default. Lint and test commands in AGENTS.md.

## [2026-12-25] code | Scooters, riders, stealing, first-person view

Electric scooters parked and ridden, villagers on bicycles and scooters (Riders.ts), both can be stolen from under them. Traffic holds its lane and overtakes riders. First-person view on foot, in the water, on two wheels, in vehicles and in the bus (setting `camera`, key C; Cockpit.ts). Seen through the rider's eyes the hands had missed the handlebars of bicycle and motorbike; they now reach for them.
