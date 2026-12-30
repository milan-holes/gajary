---
title: "Jobs: pizza, refuse and weeds"
type: architecture
summary: "Three jobs one can start and stop at any time: pizza from the Kino on a moped, emptying real households' bins into a bin lorry, and clearing weeds with a brush cutter."
updated: 2026-12-30
tracks: [src/gameplay/jobs/*.ts, src/entities/GarbageTruck.ts]
---

# Jobs: pizza, refuse and weeds

Wishes of the user of 2026-12-29 and 2026-12-30. `Jobs.ts` runs one at a time; F starts it at its place, X ends it. A job takes no mission away, but does not start during one. Numbers are in `JobRules.ts` and `WeedRules.ts` and all invented.

## Pizza

In front of the Pizzeria Kino stand a table with boxes and a red Babetta with a case (place estimated). Three pizzas go to real addresses 130 to 850 m away, with [directions](interface.md#directions). Each cools from the moment it is taken; the
tip follows the heat and the way. The bell of the house is the door: the customer steps out on free ground beside it. Any vehicle will do. This is not the mission `pizza_kino`, which goes to three fixed places.

## Dustman

- **Bins:** about 900 for 1267 addresses with a street, "almost each house" as the user wished: beside the carriageway, never on it, on other asphalt, in a building or before a neighbour's gate. They are instanced and drawn within 130 m. They stand outside on Wednesdays from
  5 to 13 o'clock, and always during a round. The real days are **not known**: a guess.
- **The lorry** (`GarbageTruck.ts`, vehicle kind `garbage`) has a lift at the back. It waits near the fire station (place a **guess**). It is an ordinary vehicle and can be stolen too.
- **A round** is ten bins, each the nearest to the last (`chain`). Stop, get out, take the bin (one walks slower with it), hook it in at the back; the lift tips and shakes it. The mate Fero, an invented person, rides on the step and carries the empty bin back.

## Weeds

Tall grass, nettles and thistles (*burina*) stand on 16 verges. `overgrown` finds the places on the map: beside a named road, at least 34 clumps on bare ground, off every carriageway and path, on the road's side of the fence, off the canal banks, not in front of a gate, 105 m apart.
The verges are those of the map; that these very ones are overgrown is **invented**. The bare ground lies 5 cm high (`pavingHeight` 0.05), so "not paved" means at most 0.06.

- F in the weeds takes the brush cutter, F again, X or the cross of the panel puts it away; it goes by itself when nothing is left to cut. One walks slowly and the head swings by itself; `cuts` says which clumps the line reaches, `POWER` how many it gets through in a second. A place takes about a quarter of a minute.
- €1 for each clump, €40 for a place that is 93 % clear, now and then something found in the grass. Then the directions lead to the next place.
- They grow back within four days of the game (`mown` in the settings, by place and day). In winter they are dry and low and nobody pays for them. The map shows the ripe ones.
