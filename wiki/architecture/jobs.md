---
title: "Jobs: pizza and refuse"
type: architecture
summary: "Two jobs one can start and stop at any time: pizza from the Kino on a moped, and emptying real households' bins into a bin lorry."
updated: 2026-12-29
tracks: [src/gameplay/jobs/*.ts, src/entities/GarbageTruck.ts]
---

# Jobs: pizza and refuse

Wish of the user of 2026-12-29. `Jobs.ts` runs one at a time; F starts it at its place, X ends it. A job takes no mission away, but does not start during one. Numbers are in `JobRules.ts` and all invented.

## Pizza

In front of the Pizzeria Kino stand a table with boxes and a red Babetta with a case (place estimated). Three pizzas go to real addresses 130 to 850 m away, with [directions](interface.md#directions). Each cools from the moment it is taken; the
tip follows the heat and the way. The bell of the house is the door: the customer steps out on free ground beside it. Any vehicle will do. This is not the mission `pizza_kino`, which goes to three fixed places.

## Dustman

- **Bins:** about 900 for 1267 addresses with a street, "almost each house" as the user wished: beside the carriageway, never on it, on other asphalt, in a building or before a neighbour's gate. They are instanced and drawn within 130 m. They stand outside on Wednesdays from
  5 to 13 o'clock, and always during a round. The real days are **not known**: a guess.
- **The lorry** (`GarbageTruck.ts`, vehicle kind `garbage`) has a lift at the back. It waits near the fire station (place a **guess**). It is an ordinary vehicle and can be stolen too.
- **A round** is ten bins, each the nearest to the last (`chain`). Stop, get out, take the bin (one walks slower with it), hook it in at the back; the lift tips and shakes it. The mate Fero, an invented person, rides on the step and carries the empty bin back.
