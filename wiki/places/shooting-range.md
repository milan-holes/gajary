---
title: "Shooting range"
type: place
summary: "Strelnica Gajary by the wood in the east: where it is, what was measured from the air, what is invented, and how shooting there works."
updated: 2026-12-27
tracks: [src/world/ShootingRange.ts, src/gameplay/Range.ts, src/gameplay/RangeRules.ts, src/entities/Guns.ts, src/ui/Sights.ts, scripts/build_range.py, scripts/overture.py, scripts/gajary_overture_range.json, public/data/range.json]
---

# Shooting range

Wish of the user of 2026-12-27. The range is real: home of the club ŠSK Gajary, whose [website](https://ssk-gajary.webnode.sk/) gives the place as N 48.4677292 E 16.9614092. That is 2.8 km east of the church and 1.7 km beyond the old edge
of the map, so the world has a third part: x from 1120 to 2960, z from -760 to 800. One gets there by car over the real farm roads (3.6 km from the church), or by fast travel (🎯).

## Data

`scripts/build_range.py` writes `public/data/range.json` (roads, woods, streams, buildings) from an extract of Overture Maps; `joinRange` adds it when the game starts. The pieces shared with the [Morava](morava.md#data) are in `scripts/overture.py`.

| What | State |
|---|---|
| Place, length and depth of the roof over the firing line (46.7 × 7 m), its direction | Measured on the state orthophoto of 2020-08-22 (0.25 m), within about half a metre |
| Rows of targets 23, 48 and 98 m from the edge of the roof, so 25, 50 and 100 m from the firing line | Measured there |
| Lines of the embankments on three sides, trees on them, yard, sheds behind the roof | Measured there |
| Height of the embankments (5 m behind, 2.8 m beside) | Estimated from their shadows |
| Roads, woods, streams, outlines of the farm buildings | Measured (OSM) |
| Table, chair and plank beds at the stands; French target C 200 | Known from notices of the club, read in web search results; their look is a **guess** |
| Ten stands, doors, counter, rack, all signs | **Guess** |
| Heights of the farm buildings, single trees, share of pines | **Guess** |

The page of the club itself could not be opened from the cloud session (host not allowed), so it is known only from search results. No names of its members are kept here.

## Shooting

F at one of the ten stands, Space or 1–5 for another gun, F again pays €5 and begins. €5 is what the club asked for one discipline at its match in 2019, by the same search results.

| Gun | Target | Shots |
|---|---|---|
| 9 mm pistol | 25 m | 10 |
| Percussion revolver .44 | 25 m | 6 |
| Small-bore rifle .22 | 50 m | 10 |
| Percussion muzzle-loader | 50 m | 5 |
| Hunting rifle with a scope | 100 m | 5 |

That muzzle-loaders are shot at 50 and 100 m and pistols in matches is known; that a visitor may borrow a gun, and which, is **invented**. The guns are of a kind, not of a make.

- The camera sits where the eye is and looks through a narrow view at the true distance; nothing about the target is enlarged but by that. The mouse moves the sights (`Range.look`), the hand wanders (`wander`), Shift holds the breath for three
  seconds, after that it gets worse. Drink makes it worse too.
- Each gun has spread, kick and loading time; black powder leaves a cloud. A hole that touches a line counts for the better ring. 70, 85 and 95 % of the points pay €10, €30 and €60. The best series of each gun is kept in the setting `bestShots`.
- A rail keeps everybody out of the line of fire. The police do not mind shots here.
