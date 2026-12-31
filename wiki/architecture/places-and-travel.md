---
title: "Four places and the way between them"
type: architecture
summary: "Gajary, Kostolište, Jakubov and Malacky: one map each, one file for what is true of one place only, and how the player gets from one to another by road, bus and map."
updated: 2026-12-31
tracks: [src/towns/*.ts, src/gameplay/Travel.ts, src/world/landmarks/*.ts, tests/browser/towns.test.ts, tests/unit/towns.test.ts]
---

# Four places and the way between them

Wish of the user on 2026-12-31: Kostolište, Jakubov and the town of Malacky as precise as Gajary, the bus through Kostolište to Malacky, trains, and code in which differences apply to one place only.

## One file per place

`src/towns/<id>.ts` holds a `Town`: map file, edges, starting places, fast travel, clinic, bench, meeting points, busy streets, look of streets, roads to neighbours, garages and hospitals, bridges over the railway, and `landmarks`, buildings with a model of their own by their id in the map.
The code that draws and runs a place asks `world.town`; no other file names a place in an `if`. The one switch is `home`: only in Gajary are there missions, feasts, jobs, football, rooms one can enter, gossips and everything else made by hand.

How to add one more: [Another village](../guides/another-village.md).

## One map at a time

All four count metres from the same point, so what stands at a fixed spot in Gajary can never get in the way elsewhere. Only one map is in memory: a change of place loads the page anew. Money, crowns and settings are saved as always; the rest of the journey (hour, health, stars, vehicle with plate and damage, bus line) goes through the session storage as a `Trip`. `unpack` takes it only once, so that a reload shows the start screen.

- **Road:** a main road that leads on is open (`world.exits`, a blue board with the distance), all others end at a [roadblock](world-building.md#roadblocks). 5 m behind the edge `exitAt` starts the journey, with or without a vehicle.
- **Bus:** [260 and 240](bus-line-260.md) keep their passenger.
- **Map:** the big map lists the other places too, and `fastTravel` to a point that lies in another place (`townAt`) goes there.
- **Start screen:** four buttons; the place is a setting. An invitation to [cards, chess or football](playing-with-friends.md) always leads to Gajary, where the tables and the pitch are. [Other players](online.md) are met in every place, because all share the same coordinates.

The clock moves on by the kilometres between two maps: 2 km Gajary to Kostolište, 1 km on to Malacky, 3 km to Jakubov (**estimated** from coordinates).

## Landmarks

`church()` draws a church from the axis of its nave, its tower and a few heights. Position, axis and tower come from the outline and the aerial photograph, heights and windows are **estimated**.

| Building | Known | From |
|---|---|---|
| Kostolište, St Martin | White tower on the south side, green cap | Aerial photograph; tower 17th century, rebuilt 1775 ([e-obce.sk](https://www.e-obce.sk/obec/kostoliste/4-kulturne_dedicstvo.html)) |
| Jakubov, Sts Philip and James | Nave from north-west to south-east, orange spire at its north-west end | Aerial photograph |
| Malacky, Franciscan church | Wide hall with an orange roof, no tower; pilasters and windows of the front are a **guess** | Aerial photograph; 1653 ([e-obce.sk](https://www.e-obce.sk/obec/malacky/4-kulturne_dedicstvo.html)) |
| Malacky, Holy Trinity | White tower with dark cap in the west | Aerial photograph |
| Malacky, synagogue | Striped front, two towers, horseshoe arches | Two photographs, looked at only |
| Malacky, château | Four wings round a yard, red roof | Aerial photograph; rows of windows are a **guess** |

## Size

Malacky has 7,943 buildings and 716 vehicles. A step of the simulation takes as long as in Gajary (1.9 and 2.2 ms), 385 draw calls against 393 at the starting place (2026-12-31, headless). The aerial photograph is coarse everywhere and fine only where somebody goes, see [Rendering](rendering-performance.md).
