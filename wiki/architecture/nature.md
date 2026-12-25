---
title: "Swimming, fishing and animals"
type: architecture
summary: "Ponds one can swim and fish in, fish, stray dogs, chickens, pigeons, swallows and ducks: rules, places, drawing cost, and what is invented."
updated: 2026-12-25
tracks: [src/world/Lakes.ts, src/entities/WaterLife.ts, src/gameplay/Fishing.ts, src/entities/Animals.ts, src/entities/Shapes.ts]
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

## Fishing

Near a bank F casts (`fishingSpot` in `main.ts`), F again within 1.6 s of the bite lands the fish, too early only winds the line in; walking away ends it. `Fishing.ts` holds the rules and
`SPECIES`: seven kinds that live in Slovak ponds, and an old boot. Which fish really live there was not looked up: **guess**. Money is paid by weight.

`WaterLife` draws rod, line, float and catch, rings on the water, and up to 26 fish in the nearest pond as dark backs; now and then one leaps.

## Animals

Kinds, numbers and places are **invented**; nobody counted them. They live only within about 95 m of the player.

| Animal | Where | Behaviour |
|---|---|---|
| 9 stray dogs | One by the church, the others spread over the streets | Walk along the verge, sniff, lie down, bark; F strokes one and it follows for a minute; every third follows by itself; run from cars and blows |
| 62 flocks of chickens with a cock | Free ground beside or behind houses, at least 110 m apart | Peck by day, run from people, dogs and cars; cocks crow at dawn |
| 8 flocks of pigeons | Squares, shops, school, stadium | Fly up and land elsewhere |
| 12 swallows | Above the player by day | Circle |
| 18 ducks | Špek, fire-water basin, Habán | Swim away |

No animal can be hurt. Every shape is one instanced mesh (`Copies` in `Shapes.ts`), ten for all animals and two for the fish, so the whole menagerie cost about five draw calls in the measured
views. Voices come from `SoundEngine.playAnimal`.

See also [People](people-and-play.md) and [World building](world-building.md).
