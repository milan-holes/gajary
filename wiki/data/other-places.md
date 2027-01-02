---
title: "Maps of the other places"
type: data
summary: "How build_place.py and place_survey.py make the maps of all places but Gajary, and what in them is measured, estimated or guessed."
updated: 2027-01-02
tracks: [scripts/build_place.py, scripts/place_survey.py, scripts/place_parts.py, scripts/place_passages.py, scripts/vineyard_rows.py, scripts/places/*.json, public/data/kostoliste-map.json, public/data/jakubov-map.json, public/data/malacky-map.json, public/data/stupava-map.json, public/data/marianka-map.json, public/data/stare-mesto-map.json, public/data/petrzalka-map.json, public/data/koliba-map.json, public/data/nove-mesto-map.json, public/data/ruzinov-map.json, public/data/trnavka-map.json, public/data/raca-map.json, public/data/vajnory-map.json, public/data/vrakuna-map.json, public/data/podunajske-biskupice-map.json, public/data/devin-map.json, public/data/devinska-nova-ves-map.json]
---

# Maps of the other places

`scripts/build_place.py` has the steps `fetch <id>` (Overture Maps 2026-12-16.0: OpenStreetMap, Microsoft outlines, state register of addresses), `materials <id>` (what walls are of, see [Walls of towns](../architecture/world-building.md#walls-of-towns)), `levels <id>` ([bridges](../architecture/bridges.md)), `aerial <id>` (colour and form of roofs, trees) and `map <id>` (the file the game loads; needs no network). The format is that of [Gajary](map-format.md), with `lines`, `rails`, `railPlatforms` and `signals` added.

`scripts/place_survey.py` adds what the [state surveys](../sources/state-survey-data.md) know: `roofs <id> <folder>` (lidar), `plots <id> <zip>` (cadastre), `fences <id>` (fences on the plot boundaries, paved ground before the walls). It calls the rules worked out for Gajary (`lidar_buildings.py`, `derive_plot_fences.py`, `derive_ways_in.py`, `build_gajary_map.py`) with other files and without what somebody has seen of single houses there. The numbers of buildings follow the roofs, so after a change of the roofs run `build_place.py bare`, then `fences`, then `map`.

| | Kostolište | Jakubov | Malacky | Stupava | Marianka |
|---|---|---|---|---|---|
| Buildings | 2,042 | 2,330 | 11,786 | 10,665 | 3,882 |
| Numbered houses with a measured height | 80 % | 86 % | 95 % | 91 % | 91 % |
| Pieces of fence | 3,512 | 3,112 | 12,861 | 14,765 | 7,194 |
| Trees | 4,045 | 2,357 | 15,293 | 35,805 | 15,433 |
| Bus stops | 10 | 6 | 55 | 28 | 10 |

Of the boroughs of Bratislava, Staré Mesto and Petržalka have 17,355 and 6,617 buildings, 81 % and 85 % of them with a measured height (Záhorská Bystrica 5,785 and 85 %, Lamač with Dúbravka 9,150 and 87 %, Karlova Ves 6,630 and 77 %, Koliba 9,381 and 87 %, Nové Mesto 6,299 and 88 %, Ružinov 7,626 and 87 %, Trnávka 7,943 and 86 %, Devín 2,708 and 82 %, Devínska Nová Ves 6,174 and 88 %, Rača 10,468 and 81 %, Vajnory 5,064 and 86 %, Vrakuňa 8,440 and 80 %, Podunajské Biskupice 8,219 and 78 %, Jarovce 2,556 and 82 %, Rusovce 3,916 and 86 %, Čunovo 1,594 and 82 %). `tram_lines.py` adds the [trams](../architecture/trams.md). Three more steps exist for them: `build_terrain.py` ([hills](../architecture/hills-and-skyline.md)) and `beyond`, which also lays paving on squares and around pedestrian streets (`surfaces` of kind `paver`; **estimated**: 9 m to each side, less the lawns), and `parts`, below.

Runways, taxiways and aprons of an airfield become `surfaces` of concrete; islands of more than 40 m² in a lake or river are `holes` of its area.

### Towers and what stands at their feet

The survey gives every outline only its **highest** point. Where it joined a tower and the terrace, garage or mall beside it into one outline, all of it stood as high as the tower. `scripts/place_parts.py` (2027-01-01) cuts such outlines along the parts OpenStreetMap knows, and gives the low ones a height of 3.05 m a floor (4.2 m in shops and offices up to four floors) and 1 m for the roof: **estimated**, `heightSource: 'floors'`. It acts only where height and floors contradict each other clearly, and never on churches, `keep` or `whole` (the main station, whose low and high parts the survey already has).

### Highest points of small houses

On a flat roof the highest point is the chimney or the aerial. Four small houses of 10.3 to 12.4 m by the survey were seen in Street View on 2027-01-02: two floors, walls of 6.5 to 7 m. `lower_masts` in `place_looks.py` therefore gives flat-roofed houses over 8.2 m that stand alone 6.8 m and two floors (**estimated** for each not seen), and scraps of roof beside them the height of the house. `masts` in the config is the largest footprint and height it touches: 230 m² and 16 m in Kostolište, Jakubov and Gajary, 170 m² and 11 m in Malacky, Trnávka and Rača, where real houses of three floors exist, 220 m² and 14 m in Stupava and Marianka, where all lone ones seen had two floors. Lowered: 4 houses in Gajary, 18 in Kostolište, 25 in Jakubov, 95 in Malacky, 40 in Trnávka, 105 in Rača, 133 in Stupava, 65 in Marianka. The same error is likely in every place without `masts`; Karlova Ves was left out because houses on its slopes do show three floors on the valley side.

Checked on 2027-01-01 against floors and heights in OpenStreetMap, buildings that differ by more than 7 m and 45 %:

| Borough | Before | After | Within 3 m, before and after |
|---|---|---|---|
| Staré Mesto | 1,401 | 663 | 33 %, 49 % |
| Petržalka | 335 | 90 | 70 %, 78 % |
| Karlova Ves | 308 | 79 | 56 %, 70 % |
| Lamač | 71 | 26 | 72 %, 78 % |
| Záhorská Bystrica | 1 | 0 | 88 %, 91 % |

The same floors corrected the houses, so the table shows what is left, not an independent proof. In Staré Mesto most of the rest are old houses with high rooms and steep roofs, where 3 m a floor is too little and the survey is probably right (**guess**). Independent: [Eurovea Tower](https://www.teraz.sk/regiony/slovensko-ma-prvy-mrakodrap/659948-clanok.html) 168 m and Nivy Tower 125 m are the same in the game as [published](https://en.wikipedia.org/wiki/List_of_tallest_buildings_in_Bratislava), [Aupark Tower](https://en.wikipedia.org/wiki/Aupark_Tower) up to 93 m instead of 96. The exhibition hall deck of Incheba was set to 4 m by hand, **estimated** from the aerial photo.

`scripts/places/<id>.json` is the only input made by hand: edges, points the bus passes, street-name normalisations (`streetNames`), corrections (`buildings`, supporting `wallColor`, `roofColor`, `roof`, `kind`, and observed `h` heights that set `heightSource: "observed"` and drop `wings` on `flat` roofs), and `keep`, the landmarks whose outline stays that of their model. `fences` and `ways` hold fences and entrances [seen in Street View](plot-fences.md#places-other-than-gajary). `windows` holds windows [measured in Street View](../architecture/world-building.md#windows-and-doors), written by `streetview_views.py measure`; form at the head of `scripts/place_windows.py`. `unfenced` lists circles where no plot fence or stale barrier is kept (petrol station forecourts, Kostolište's churchyard, Jakubov's cultural hall square, and the entrance of Šport aréna Malacky where OSM still carried the old sawmill wall). `without` leaves out classes of road (the motorway at Stupava), and `boards` of a line says what stands on the front of the bus. `levelled` lists rectangles whose lidar pieces belong to a landmark, `drawn` buildings left out of the far boxes. `pieces` replaces one outline by others traced from the aerial photo (Panorama City, two towers the survey took for one block), or by none where a tree was taken for a house. `ground` adds traced concrete or sand. `notPlaces` lists names that are not shown; `unnamed` holds fingerprints of firms named after private people, which `fetch` drops so that they never enter the repository.

Since 2027-01-02, from [Street View](../sources/street-view.md#devínska-nová-ves-and-záhorská-bystrica-2027-01-02): `noFences` drops barriers of the map at points where none stands, `piped` cuts brooks where they run underground (circles), `plant` adds trees the aerial photo missed, `newFlat` gives houses newer than the survey flat roofs, `tiled` gives low flat roofs in the red of tiles a gable, `garages` turns rows of small flat houses without a street into garages. Brooks are also cut where they ran through a house, in every place.

`river` may name two rivers, each with a square in which its water lies (Devín). `noTrees` lists circles of bare rock, or a turntable, `noBarriers` bridges whose railings belong to a model, and an empty list in `pieces` takes a building away. A piece may carry `h`, `roof` and `roofColor` of its own. `<id>_rows.json`, written by `vineyard_rows.py`, holds the direction of the rows of each vineyard (`rows` of an area) and how sure it is; under 0.15 the vineyard gets none.

## Streets through houses

An outline covers the ground below an arch, a slab block on pillars or a canopy as well. Until 2027-01-01 a street drawn through it ended at the wall: some 1,500 crossings of lanes and 80 of streets with a name or houses on them of named streets, most of them in Bratislava. `place_passages.py` now cuts the way out of the outline and puts what stands above it into `overhead`; [`Overhead.ts`](../../src/world/Overhead.ts) draws it without a wall to walk into.

- From 6.5 m of height there is a floor above: the passage is 4.2 m high (**estimated**), the windows over it and pillars under free corners are made up (**guess**).
- Lower ones without a house number are canopies with a roof half a metre thick (**estimated**); a lower house in the middle of a named street is simply opened.
- A lane that ends inside, or runs on for more than 32 m, is cut at the wall: a hall or a garage (**guess**).
- A house above 60 m is a tower and a lane into it goes down to its garage, so it is cut at the wall too. Houses that `src/` knows by number, `keep`, `whole` and what was corrected by hand (`buildings`) are left alone.

Trees come from crowns in the aerial photo, so many trunks stood in the street or in a house. Each now goes to the nearest free spot within 3.5 m; one further in is dropped.

## Traced twice

Large halls come from the map and from more than one pass of the lidar, lying over each other so that their roofs flicker. `drop_hidden()` (2027-01-01) leaves out what is without name and number, at least 92 % inside another building and no higher; of two outlines that are alike the one of the map stays, with the lower of two heights, because masts and chimneys count in one pass and not in the other (**estimated**). In Devínska Nová Ves 109 went, in Staré Mesto 60, in Karlova Ves 27; the maps of the other places still have theirs until they are built again.

## How sure it is

- **Measured:** outlines, heights of ridges, form of about half the roofs, plot boundaries, streets, house numbers, stops, tracks, platforms.
- **From the aerial photograph (Esri):** colours, form of the other roofs, trees, paved ways to doors and garages.
- **Estimated:** eaves (bounded by realistic roof pitch per building kind so wide halls do not collapse to 1.8 m walls), heights of the houses the lidar has no outline of, gates, which house is a block of flats (walls above 9.5 m, or above 8 m and 300 m²), width of streets (clamped to ≥ 4.2 m on residential roads and narrowed where real houses stand closer than default width), where the name boards stand.
- **Guess:** colours of walls, windows and kind of fence where nobody looked. That a home is fenced towards the street is **estimated** by a [rule checked in Street View](plot-fences.md#places-other-than-gajary).

## Differences to Gajary

- **Fences only at homes.** A town divides verges, squares, church grounds and lawns between blocks into plots too. Drawn as in Gajary, Malacky had 93 km of fence that belongs to nobody, the mistake the user reported at the [flats in Gajary](plot-fences.md). `private()` keeps a line only where one side is the plot of a house or a garden or shed beside one, and `unfenced` removes stray fences or stale barriers around public squares and new buildings.
- **Halls and tower blocks.** Roofs with dozens of small steps are simplified until wings can be fitted (`calm()`). Multi-entrance flat-roofed apartment blocks keep flat roofs when carved by address, tall unmatched lidar annexes inherit their neighbour's kind instead of becoming 30 m sheds, lidar tree canopies (`g ≥ 0.45`, < 85 m²) and road-blocking ML footprints are dropped, and trees are kept off drivable roads and paved walkways.
- **Synagogue.** OpenStreetMap leaves out its front with the towers; the outline is that of the lidar.

## What is missing

Looks of single houses from the street, and heights of houses newer than the survey. Street View may not be copied by a program ([why](../sources/street-view.md)); the [report mode](../architecture/interface.md#noting-what-differs-from-reality) lets players compare on the spot.
