---
title: "Swimming, fishing and animals"
type: architecture
summary: "Ponds one can swim and fish in, fish, stray dogs, chickens, pigeons, swallows and ducks, and the wild animals of the woods: rules, places, drawing cost, and what is invented."
updated: 2027-01-01
tracks: [src/world/Lakes.ts, src/entities/WaterLife.ts, src/entities/FishModels.ts, src/gameplay/Fishing.ts, src/entities/Animals.ts, src/entities/Shapes.ts, src/entities/Wildlife.ts]
---

# Swimming, fishing and animals

## Water

`Lakes` knows every pond of the map: is a point in the water, how far is the bank, how deep is it. Outlines are measured (OSM, see [Špek](../places/spek.md)); the depth is a
**guess**: 60 cm per metre from the bank, down to 1.6 m.

**Canals** are part of it since 2026-12-25 (`canals`): 3.2 m wide as drawn and at most 0.85 m deep, both a **guess**, so one wades instead of swimming. Under roads and paths they run in a pipe. Both
banks carry the same colliders as a pond (`closeCanals` in `GajaryWorld.ts`).

- Only the player gets in, on foot or with a vehicle, which then [goes down](vehicles.md#water). The colliders along the bank carry `wet: 'shore'`, the railings of bridges `wet: 'rail'`; `resolveCircleCollision` skips the first for a
  player who may enter and both for one who swims. Everybody else asks without that and stops.
- From 1.05 m the player swims (`Humanoid.swim`): crawl when moving, treading water otherwise. Shift or the run button is faster.
- Whoever comes from land onto a bridge stays dry; whoever is in the water already swims below it (`PlayerAndPeds.depth`).

- The [Morava](../places/morava.md) (`RIVER`) is deeper, up to 3.2 m, and has a `current` that carries swimmers and boats; both a **guess**. Boats use the water mode `boat` of `resolveCircleCollision`: banks stop them, water does not.

- In winter the ponds [freeze](winter-and-night.md#ice): no water, no fishing, no ducks.
- Islands are `holes` of a water (`AreaData`): `under`, the shore, the sheets of water and ice and the big map know them.
- On hilly maps a lake of more than 150,000 m² ([Zlaté piesky](../places/trnavka.md), Veľký Draždiak, the winter harbour) lies on the level `build_terrain.py` gives it, like the Danube, not on the slope of its banks. A river that is mapped with its banks has no ditch along its middle line (`Lakes.broadly`), and the Little Danube through [Vrakuňa](../places/vrakuna.md) flows, is as deep as the Morava (**guess**) and never freezes (**guess**). By the dam of [Čunovo](../places/cunovo.md) waters lie on [several levels](hills-and-skyline.md#several-levels-of-water). Bridges over both arms of the Danube, and there also over the Morava (the [cycle bridge](../places/devinska-nova-ves.md)), carry a dry deck (`Lakes.bridges`).

## Fishing

Near a bank F casts up to 12 m out (`Lakes.cast`). `Fishing.ts` holds the rules, free of drawing:

1. **Wait.** In the last 2.2 s before the bite the float trembles (`nibbling`), then it goes under. F within 1.6 s hooks the fish; too early only winds the line in.
2. **Fight** (since 2026-12-26; before, the fish was simply out). Holding F, E, Q, the left mouse button or the use button winds in. The panel shows the tension of the line. Winding while a strong fish runs tears the line
   after 0.7 s above `LIMIT`, 3.5 s of slack lose it. With a free reel the line never tears, so that every fish can be landed: small ones by winding alone in about 8 s, a catfish of 30 kg by giving way in about 20 s.
3. **Landing.** The catch is held up for 3.2 s. Money is paid by weight. X stops at any time; walking away ends it too, but during the fight the player stands still.

`SPECIES`: seven kinds that live in Slovak ponds, and an old boot. Which fish really live there was not looked up: **guess**. Forces, speeds and times of the fight are a **guess** as well. The length of a fish follows
from its weight by Fulton's condition factor with usual values (`lengthOf`): a carp of 5 kg is about 66 cm long.

`FishModels.ts` has the shape and colours of each kind, the bending rod with guides, the reel and the float. `WaterLife` moves them: line through the guides, rod bent by the tension, shadow of the hooked fish; it returns the
`RodPose` with which `Humanoid` holds the rod, winds and shows the catch. It also draws rings on the water and up to 26 fish in the nearest pond as dark backs; now and then one leaps.

## Animals

Kinds, numbers and places are **invented**; nobody counted them. They live only within about 95 m of the player.

| Animal | Where | Behaviour |
|---|---|---|
| 9 stray dogs | One by the church, the others spread over the streets | Walk along the verge, sniff, lie down, bark; F strokes one and it follows for a minute; every third follows by itself; run from cars and blows |
| 62 flocks of chickens with a cock | Free ground beside or behind houses, at least 110 m apart | Peck by day, run from people, dogs and cars; cocks crow at dawn. Heard within 16 m only, one at a time, and not because of cars: before 2026-12-30 one heard them everywhere (the user) |
| 7 flocks of pigeons | Squares, shops, school | Fly up and land elsewhere, never on the football ground or in a shop |
| 12 swallows | Above the player by day | Circle |
| 18 ducks | Špek, fire-water basin, Habán | Swim away |

### Woods and banks

`Wildlife.ts`, a wish of the user of 2026-12-27. Roe deer (a buck with two does), a red stag, a sow with four piglets, or a fox: at most three such groups at a time, which come into being 50 to 92 m from the player and go beyond 135 m.
They live inside the woods of the map by the [Morava](../places/morava.md) and by the [shooting range](../places/shooting-range.md), and only where trees really stand (`cover`), because the outlines also hold clearings.

- They notice a walker at 13 to 24 m, somebody who stands still later, a runner or a car earlier; when one starts, the whole group runs. A shell scares all within 120 m.
- A sow with young ones does not run: within 8 m she charges, and a hit costs health.
- Three hamsters live at each of the named ponds and vanish in their burrows when one comes near. The user wanted them by the water; in reality the European hamster lives in dry fields. In winter they sleep.

No animal can be hurt. Every shape is one instanced mesh (`Copies` in `Shapes.ts`), ten for the animals of the village, twelve for the wild ones and two for the fish; the village ones together cost about five draw calls in the measured
views. Voices come from `SoundEngine.playAnimal`.

See also [People](people-and-play.md) and [World building](world-building.md).
