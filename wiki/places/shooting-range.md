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
| Height of the embankments (5.6 m the mound behind, 2.9 m beside) | Estimated from shadows and photographs |
| Roads, woods, streams, outlines of the farm buildings | Measured (OSM) |
| Under the roof: grey block walls, timber frame, panels of chipboard, dark ledge in each booth, school tables, yellow line, way in at the right-hand end | Observed in the club's photographs |
| Double frames with numbers at 50 and 100 m, single boards on two posts at 25 m, green pole with a red flag, sign "POZOR STRELNICA NEVSTUPOVAŤ!" | Observed; the place of the sign is a **guess** |
| 30 booths, three to a bay | Three to a bay observed; ten bays estimated from a booth about 1.5 m wide |
| That all three rows stand complete, booths without a ledge, the man with the guns and his table | **Guess** or invented |
| Heights of the farm buildings, single trees, share of pines | **Guess** |

The club's [website](https://ssk-gajary.webnode.sk/) was read on 2026-12-27: notices of matches 2018 to 2023 and three [galleries](https://ssk-gajary.webnode.sk/fotogaleria/) (building 2014, first shots 2015, match 2016; 65 small pictures).
They show people, so they are references only: nothing of them is stored or shipped, and no names are kept here. Later changes to the building would not show in them.

## Shooting

F at one of the ten stands, Space or 1–5 for another gun, F again pays €5 and begins. €5 is what the club asked for one discipline at a match for the French target; at others it was €3.

| Gun | Target | Shots |
|---|---|---|
| 9 mm pistol | 25 m | 10 |
| Percussion revolver .44 | 25 m | 6 |
| Small-bore rifle .22 | 50 m | 10 |
| Percussion muzzle-loader | 50 m | 5 |
| Hunting rifle with a scope | 100 m | 5 |

Pistols and percussion revolvers at 25 m and percussion rifles at 50 m are real disciplines of the club, and so are rifles at 100 m, though lying down, which the game has not. Shooters bring their own guns: that one can borrow them is
**invented**, and so is the hunting rifle with a scope. The target is the French C 50 (rings of 25 mm); the larger C 200 for the oldest guns is not in the game. The guns are of a kind, not of a make.

- The rows stand behind each other, so the nearer boards of a lane are taken away while one shoots farther (`RangePlan.clear`); a test looks along every line.
- The camera sits where the eye is and looks through a narrow view at the true distance; nothing about the target is enlarged but by that. The mouse moves the sights (`Range.look`), the hand wanders (`wander`), Shift holds the breath for three
  seconds, after that it gets worse. Drink makes it worse too.
- Each gun has spread, kick and loading time; black powder leaves a cloud. A hole that touches a line counts for the better ring. 70, 85 and 95 % of the points pay €10, €30 and €60. The best series of each gun is kept in the setting `bestShots`.
- A rail keeps everybody out of the line of fire. The police do not mind shots here.
