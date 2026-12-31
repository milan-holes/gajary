---
title: "Maps of the other places"
type: data
summary: "How build_place.py makes the maps of Kostolište, Jakubov and Malacky, what in them is measured, estimated or guessed, and what the state surveys would add."
updated: 2026-12-31
tracks: [scripts/build_place.py, scripts/places/*.json, public/data/kostoliste-map.json, public/data/jakubov-map.json, public/data/malacky-map.json]
---

# Maps of the other places

`scripts/build_place.py` has three steps: `fetch <id>` (Overture Maps 2026-12-16.0: OpenStreetMap, Microsoft outlines, state register of addresses), `aerial <id>` (colour and form of roofs, trees), `map <id>` (the file the game loads; needs no network). The format is that of [Gajary](map-format.md), with `lines`, `rails`, `railPlatforms` and `signals` added.

| | Kostolište | Jakubov | Malacky |
|---|---|---|---|
| Buildings | 1,511 | 1,547 | 7,943 |
| Trees | 4,045 | 2,357 | 15,582 |
| Bus stops | 10 | 6 | 55 |

`scripts/places/<id>.json` is the only input made by hand: edges, points the bus passes, corrections. `notPlaces` lists names that are not shown; `unnamed` holds fingerprints of firms named after private people, which `fetch` drops so that they never enter the repository.

## How sure it is

- **Measured:** outlines, streets, house numbers, stops, tracks, platforms.
- **From the aerial photograph (Esri):** colours and rough form of roofs, trees. Some metres off for tall things.
- **Estimated:** heights of nearly all houses (only a few have a tag), width of streets, where the name boards stand.
- **Guess:** colours of walls, windows, doors, fences.

## What is missing

Heights from the [state lidar](../sources/state-survey-data.md) and [plot fences](plot-fences.md) from the cadastre, both of which Gajary has. The servers could not be reached from the cloud session of 2026-12-31. Street View may not be copied by a program ([why](../sources/street-view.md)); the [report mode](../architecture/interface.md#noting-what-differs-from-reality) lets players compare on the spot.
