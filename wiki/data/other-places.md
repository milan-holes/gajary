---
title: "Maps of the other places"
type: data
summary: "How build_place.py and place_survey.py make the maps of Kostolište, Jakubov and Malacky, and what in them is measured, estimated or guessed."
updated: 2026-12-31
tracks: [scripts/build_place.py, scripts/place_survey.py, scripts/places/*.json, public/data/kostoliste-map.json, public/data/jakubov-map.json, public/data/malacky-map.json]
---

# Maps of the other places

`scripts/build_place.py` has the steps `fetch <id>` (Overture Maps 2026-12-16.0: OpenStreetMap, Microsoft outlines, state register of addresses), `aerial <id>` (colour and form of roofs, trees) and `map <id>` (the file the game loads; needs no network). The format is that of [Gajary](map-format.md), with `lines`, `rails`, `railPlatforms` and `signals` added.

`scripts/place_survey.py` adds what the [state surveys](../sources/state-survey-data.md) know: `roofs <id> <folder>` (lidar), `plots <id> <zip>` (cadastre), `fences <id>` (fences on the plot boundaries, paved ground before the walls). It calls the rules worked out for Gajary (`lidar_buildings.py`, `derive_plot_fences.py`, `derive_ways_in.py`, `build_gajary_map.py`) with other files and without what somebody has seen of single houses there. The numbers of buildings follow the roofs, so after a change of the roofs run `build_place.py bare`, then `fences`, then `map`.

| | Kostolište | Jakubov | Malacky |
|---|---|---|---|
| Buildings | 2,088 | 2,407 | 12,182 |
| Numbered houses with a measured height | 80 % | 86 % | 95 % |
| Pieces of fence | 3,252 | 2,989 | 11,960 |
| Trees | 4,045 | 2,357 | 15,582 |
| Bus stops | 10 | 6 | 55 |

`scripts/places/<id>.json` is the only input made by hand: edges, points the bus passes, corrections (`buildings`), and `keep`, the landmarks whose outline stays that of their model. `unfenced` lists circles where no fence is guessed, the forecourts of petrol stations. `notPlaces` lists names that are not shown; `unnamed` holds fingerprints of firms named after private people, which `fetch` drops so that they never enter the repository.

## How sure it is

- **Measured:** outlines, heights of ridges, form of about half the roofs, plot boundaries, streets, house numbers, stops, tracks, platforms.
- **From the aerial photograph (Esri):** colours, form of the other roofs, trees, paved ways to doors and garages.
- **Estimated:** eaves, heights of the houses the lidar has no outline of, gates, which house is a block of flats (walls above 9.5 m, or above 8 m and 300 m²), width of streets, where the name boards stand.
- **Guess:** colours of walls, windows, kind of fence, and that a home is fenced at all.

## Differences to Gajary

- **Fences only at homes.** A town divides verges, squares, church grounds and lawns between blocks into plots too. Drawn as in Gajary, Malacky had 93 km of fence that belongs to nobody, the mistake the user reported at the [flats in Gajary](plot-fences.md). `private()` keeps a line only where one side is the plot of a house or a garden or shed beside one.
- **Halls.** Roofs with dozens of small steps are simplified until wings can be fitted (`calm()`).
- **Synagogue.** OpenStreetMap leaves out its front with the towers; the outline is that of the lidar.

## What is missing

Looks of single houses from the street, and heights of houses newer than the survey. Street View may not be copied by a program ([why](../sources/street-view.md)); the [report mode](../architecture/interface.md#noting-what-differs-from-reality) lets players compare on the spot.
