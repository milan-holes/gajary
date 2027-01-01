---
title: "Bratislava, borough by borough"
type: guide
summary: "Evaluation, nothing built: size and slope of all 17 boroughs, which data exist, what the engine lacks (hills, trams, Danube bridges), and a suggested order."
updated: 2027-01-01
---

# Bratislava, borough by borough

The user asked on 2027-01-01 whether the whole city can be mapped, loading one district at a time. **Yes, as 17 places of the kind the game already has; not as one map.** Nothing of it is built.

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
- **Heights and roofs:** the [state lidar](../sources/state-survey-data.md) has the squares: `-580000_-1280000`, `-580000_-1300000`, `-600000_-1280000`, `-560000_-1280000`, `-560000_-1300000` (157 MB together). `-600000_-1300000` is empty. How many buildings they match has not been tried.
- **Engine:** one map at a time, roads that lead into the next place ([Six places](../architecture/places-and-travel.md)), and [streaming in cells of 240 m](../architecture/rendering-performance.md#radius-based-streaming-and-memory-cap-2026-12-31).

## What is missing

1. **Hills.** The ground is flat; `Relief` adds only single ridges. Staré Mesto, its castle and most of the north need real terrain under roads, houses, people and vehicles. The largest piece of work.
2. **Colliders, gates and traffic are not streamed:** they stay loaded for the whole map. A borough larger than Malacky (Ružinov, perhaps Nové Mesto) should be cut in two.
3. **City things:** trams on streets, bridges over the Danube, motorways on several levels, underpasses, tower blocks as more than boxes, trolleybuses.
4. **Handwork:** landmarks, signs and rooms, as everywhere else. This, not the map, decides how long a borough takes.

## Suggested order

1. **Petržalka**: flat, a third of Malacky in buildings, known to everybody for its blocks.
2. **Terrain**, tried on a small steep borough such as Devín with its castle.
3. **Staré Mesto** with castle, cathedral, Old Town, the SNP bridge.
4. The flat boroughs, then the hilly ones.

Bratislava does not touch Malacky's map: between them lie Lozorno, [Stupava](../places/stupava.md) and others. Since 2027-01-01 the map of [Marianka](../places/marianka.md) reaches the edge of Záhorská Bystrica, so the first borough can be joined there by road and bus 299. A train or a motorway sign can jump over them, as the clock does between the present places.

See also [Another village with this engine](another-village.md).
