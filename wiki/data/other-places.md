---
title: "Maps of the other places"
type: data
summary: "How build_place.py and place_survey.py make the maps of all places but Gajary, and what in them is measured, estimated or guessed."
updated: 2027-01-01
tracks: [scripts/build_place.py, scripts/place_survey.py, scripts/places/*.json, public/data/kostoliste-map.json, public/data/jakubov-map.json, public/data/malacky-map.json, public/data/stupava-map.json, public/data/marianka-map.json, public/data/stare-mesto-map.json, public/data/petrzalka-map.json]
---

# Maps of the other places

`scripts/build_place.py` has the steps `fetch <id>` (Overture Maps 2026-12-16.0: OpenStreetMap, Microsoft outlines, state register of addresses), `aerial <id>` (colour and form of roofs, trees) and `map <id>` (the file the game loads; needs no network). The format is that of [Gajary](map-format.md), with `lines`, `rails`, `railPlatforms` and `signals` added.

`scripts/place_survey.py` adds what the [state surveys](../sources/state-survey-data.md) know: `roofs <id> <folder>` (lidar), `plots <id> <zip>` (cadastre), `fences <id>` (fences on the plot boundaries, paved ground before the walls). It calls the rules worked out for Gajary (`lidar_buildings.py`, `derive_plot_fences.py`, `derive_ways_in.py`, `build_gajary_map.py`) with other files and without what somebody has seen of single houses there. The numbers of buildings follow the roofs, so after a change of the roofs run `build_place.py bare`, then `fences`, then `map`.

| | Kostolište | Jakubov | Malacky | Stupava | Marianka |
|---|---|---|---|---|---|
| Buildings | 2,042 | 2,330 | 11,786 | 10,665 | 3,882 |
| Numbered houses with a measured height | 80 % | 86 % | 95 % | 91 % | 91 % |
| Pieces of fence | 3,247 | 2,982 | 11,969 | 13,343 | 6,508 |
| Trees | 4,045 | 2,357 | 15,293 | 35,805 | 15,433 |
| Bus stops | 10 | 6 | 55 | 28 | 10 |

Of the boroughs of Bratislava, Staré Mesto and Petržalka have 17,034 and 6,404 buildings, 89 % and 92 % of them with a measured height (Záhorská Bystrica 5,777 and 85 %, Lamač with Dúbravka 9,103 and 88 %, Karlova Ves 6,587 and 83 %), 8,288 and 1,860 pieces of fence. Two steps exist for them: `build_terrain.py` ([hills](../architecture/hills-and-skyline.md)) and `beyond`, which also lays paving on squares and around pedestrian streets (`surfaces` of kind `paver`; **estimated**: 9 m to each side, less the lawns).

`scripts/places/<id>.json` is the only input made by hand: edges, points the bus passes, street-name normalisations (`streetNames`), corrections (`buildings`, supporting `wallColor`, `roofColor`, `roof`, `kind`, and observed `h` heights that set `heightSource: "observed"` and drop `wings` on `flat` roofs), and `keep`, the landmarks whose outline stays that of their model. `unfenced` lists circles where no plot fence or stale barrier is kept (petrol station forecourts, Kostolište's churchyard, Jakubov's cultural hall square, and the entrance of Šport aréna Malacky where OSM still carried the old sawmill wall). `without` leaves out classes of road (the motorway at Stupava), and `boards` of a line says what stands on the front of the bus. `levelled` lists rectangles whose lidar pieces belong to a landmark, `drawn` buildings left out of the far boxes. `notPlaces` lists names that are not shown; `unnamed` holds fingerprints of firms named after private people, which `fetch` drops so that they never enter the repository.

## How sure it is

- **Measured:** outlines, heights of ridges, form of about half the roofs, plot boundaries, streets, house numbers, stops, tracks, platforms.
- **From the aerial photograph (Esri):** colours, form of the other roofs, trees, paved ways to doors and garages.
- **Estimated:** eaves (bounded by realistic roof pitch per building kind so wide halls do not collapse to 1.8 m walls), heights of the houses the lidar has no outline of, gates, which house is a block of flats (walls above 9.5 m, or above 8 m and 300 m²), width of streets (clamped to ≥ 4.2 m on residential roads and narrowed where real houses stand closer than default width), where the name boards stand.
- **Guess:** colours of walls, windows, kind of fence, and that a home is fenced at all.

## Differences to Gajary

- **Fences only at homes.** A town divides verges, squares, church grounds and lawns between blocks into plots too. Drawn as in Gajary, Malacky had 93 km of fence that belongs to nobody, the mistake the user reported at the [flats in Gajary](plot-fences.md). `private()` keeps a line only where one side is the plot of a house or a garden or shed beside one, and `unfenced` removes stray fences or stale barriers around public squares and new buildings.
- **Halls and tower blocks.** Roofs with dozens of small steps are simplified until wings can be fitted (`calm()`). Multi-entrance flat-roofed apartment blocks keep flat roofs when carved by address, tall unmatched lidar annexes inherit their neighbour's kind instead of becoming 30 m sheds, lidar tree canopies (`g ≥ 0.45`, < 85 m²) and road-blocking ML footprints are dropped, and trees are kept off drivable roads and paved walkways.
- **Synagogue.** OpenStreetMap leaves out its front with the towers; the outline is that of the lidar.

## What is missing

Looks of single houses from the street, and heights of houses newer than the survey. Street View may not be copied by a program ([why](../sources/street-view.md)); the [report mode](../architecture/interface.md#noting-what-differs-from-reality) lets players compare on the spot.
