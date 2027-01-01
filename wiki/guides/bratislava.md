---
title: "Bratislava, borough by borough"
type: guide
summary: "All 17 boroughs are built: size and slope of each, which data exist, what the engine still lacks, and how such a part of a city is added."
updated: 2027-01-01
---

# Bratislava, borough by borough

The user asked on 2027-01-01 whether the whole city can be mapped, loading one district at a time. **Yes, as 17 places of the kind the game already has; not as one map.** On the same day the user asked for it: [Staré Mesto](../places/stare-mesto.md) and [Petržalka](../places/petrzalka.md) were first. [Záhorská Bystrica](../places/zahorska-bystrica.md), [Lamač with Dúbravka](../places/lamac.md) on one map, and [Karlova Ves](../places/karlova-ves.md) followed, then Nové Mesto on two maps, [Koliba](../places/koliba.md) for the hills and [Nové Mesto](../places/nove-mesto.md) for the plain, and Ružinov on two, [Ružinov](../places/ruzinov.md) and [Trnávka](../places/trnavka.md). [Devín](../places/devin.md) and [Devínska Nová Ves](../places/devinska-nova-ves.md) came after them, then [Rača](../places/raca.md) and [Vajnory](../places/vajnory.md), then [Vrakuňa](../places/vrakuna.md) and [Podunajské Biskupice](../places/podunajske-biskupice.md), and last the villages on the right bank, [Jarovce](../places/jarovce.md), [Rusovce](../places/rusovce.md) and [Čunovo](../places/cunovo.md). All 17 boroughs are built, on 18 maps.

## Size

Counted on 2027-01-01 in Overture Maps 2026-12-16.0 inside the borough outlines given there; heights of the ground from the Terrarium elevation tiles (zoom 13), 2nd to 98th percentile at the buildings. Malacky was 12,182 by the same source.

| Borough | Buildings | Ground, m above sea | Buildings on a slope over 5 % |
|---|---|---|---|
| Petržalka | 4,082 | 131 to 146 | 10 % |
| Ružinov | 19,731 | 130 to 140 | 1 % |
| Podunajské Biskupice (built-up part only) | 8,966 | 130 to 135 | 0 % |
| Vrakuňa | 5,438 | 130 to 135 | 0 % |
| Vajnory | 3,985 | 128 to 138 | 1 % |
| Jarovce, Rusovce, Čunovo | 1,818, 2,653, 1,238 | 127 to 135 | 1 to 3 % |
| Staré Mesto | 8,842 | 140 to 252 | 58 % |
| Nové Mesto | 12,406 | 132 to 318 | 42 % |
| Rača | 9,420 | 132 to 287 | 22 % |
| Karlova Ves | 3,836 | 144 to 254 | 79 % |
| Dúbravka | 4,282 | 180 to 332 | 66 % |
| Lamač | 2,120 | 177 to 291 | 50 % |
| Devín | 2,201 | 139 to 266 | 77 % |
| Devínska Nová Ves | 4,755 | 142 to 191 | 37 % |
| Záhorská Bystrica | 5,059 | 158 to 264 | 42 % |

Together some 101,000 buildings and 61,000 addresses, about eight times Malacky. At the size of Malacky's file (0.58 kB a building) the maps would take about 58 MB, 14 MB compressed (**estimated**); a player loads only the borough they are in.

## What exists

- **Streets, outlines, addresses, tram tracks:** Overture, as for the [other places](../data/other-places.md). Only 31 % of the buildings have a height there.
- **Heights and roofs:** the [state lidar](../sources/state-survey-data.md) has the squares: `-580000_-1280000`, `-580000_-1300000`, `-600000_-1280000`, `-560000_-1280000`, `-560000_-1300000` (157 MB together). `-600000_-1300000` is empty. They match 89 % of the buildings in Staré Mesto and 92 % in Petržalka.
- **Engine:** one map at a time, roads that lead into the next place ([Six places](../architecture/places-and-travel.md)), and [streaming in cells of 240 m](../architecture/rendering-performance.md#radius-based-streaming-and-memory-cap-2026-12-31).

## What is missing

1. ~~Hills~~: built, see [Hills and far houses](../architecture/hills-and-skyline.md).
2. **Colliders, gates and traffic are not streamed:** they stay loaded for the whole map. A borough larger than Malacky should be cut in two, as Nové Mesto and Ružinov were.
3. **City things:** ~~trams~~ (built, see [Trams](../architecture/trams.md)), ~~motorways on several levels~~ (built, see [Bridges](../architecture/bridges.md)), dug underpasses, tower blocks as more than boxes, trolleybuses.
4. **Handwork:** landmarks, signs and rooms, as everywhere else. This, not the map, decides how long a borough takes.

## What could follow

No borough is left. The largest gap inside them is a comparison with Street View, see [Open gaps](../open-gaps.md).

## Adding a borough

As [another village](another-village.md), and in addition:

1. `build_terrain.py <id> <lidar folder>` before `map`, if it has hills, and `build_place.py parts <id>`, so that a [terrace beside a tower](../data/other-places.md#towers-and-what-stands-at-their-feet) is not as high as the tower.
2. `beyond` in `scripts/places/<id>.json` names the neighbours whose tall houses one sees; run `build_place.py beyond <id>` after **every** `map`.
3. `city: 'Bratislava'` in the town file puts it under the right heading of the list.
4. `tests/unit/<id>.test.ts` with two lines, so that its checks run beside the others.

5. **Bus lines:** on streets with two one-way sides every point of `out` and `back` has to lie nearer to the right one, or there is `no way`. The first and last lie up to 60 m outside the map.
6. **Links:** give `within` where other streets leave the map close to the road that leads on. Two carriageways of one street meet in one exit.
7. **Rivers narrower than the Danube:** `river` names it and `broad` (m²) lowers the size from which `build_terrain.py` gives a water its own level; Vrakuňa uses 90,000 for the Little Danube.
8. **Several levels of water:** `waters` gives single ones a height of their own, see [Hills and far houses](../architecture/hills-and-skyline.md#several-levels-of-water).
9. **Vineyards:** `vineyard_rows.py <id>` before `map`; without it they are only ground.

The maps are 1.8 to 12.4 MB, 1.1 to 3 MB compressed. After outlines have changed, run `bare`, `place_survey.py fences` and `map` in this order: the fences count the walls of houses, and `map` alone fails or puts them at the wrong wall. The extracts they are made of take 220 MB of the repository (counted 2027-01-01, all places together); keeping them elsewhere is worth a thought.

See also [Another village with this engine](another-village.md).
