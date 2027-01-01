---
title: "Hills and far houses"
type: architecture
summary: "How a flat world gets real hills on the way to the screen, where the heights come from, and how the neighbouring borough stands on the horizon."
updated: 2027-01-01
tracks: [src/world/Land.ts, src/world/Skyline.ts, src/world/GroundTiles.ts, scripts/build_terrain.py]
---

# Hills and far houses

Needed for [Staré Mesto](../places/stare-mesto.md), where 58 % of the houses stand on a slope.

## Only the picture is lifted

Walking, driving, walls, rooms and people are reckoned on a plain, as in Gajary. `Land` lifts each corner of each thing by the height of the land under it in the vertex shader (a small texture of heights). So no other part of the game has to know about hills, and a place without any pays nothing.

- The ground itself is cut into squares of 420 m (`GroundTiles.ts`), so that only what is in view is drawn.
- Large faces lying on the ground are cut along the lines where the land bends (`cutUp`, 16 m squares of two triangles each), or they would sink into it.
- Things higher than 0.3 m are raised as a whole by the foot of their house (`seat`), so that walls stay straight.
- Rooms, pitches, platforms and the castle yard get a level circle (`Level`), as builders do; a bridge without a level of its own keeps the height of its bank (`Deck`); all others are [lifted](bridges.md).
- Materials with shaders of their own need `Object.assign(shader.uniforms, LAND)`; tree crowns and lit walls had stayed in the valley without it.
- **Not reckoned:** a slope neither slows a car nor makes a ball roll.

## Where the heights come from

A rock without houses is missing in both sources below. `heights` in `scripts/places/<id>.json` gives single measured points, each of which pulls the ground within some 25 m to itself; the [castle of Devín](../places/devin.md) stands on 37 of them. No land lies below the level of the river. `broad` in the same file says from how many square metres a water gets a level of its own (150,000 if not given, 90,000 for the Little Danube in [Vrakuňa](../places/vrakuna.md)). `crag()` and `scar()` in `src/world/landmarks/Crag.ts` lay bare rock and faces of sand on such slopes.

### Several levels of water

`river` is one level for the whole map. By a dam that is not enough: `waters` in the same file is a list of `[x, z, metres above the sea]`, each for the water at that point. `build_terrain.py` lays the ground under it there, with banks 1.6 m higher (**estimated**), and the map carries it on as `level`. `GajaryWorld` draws every level as a sheet of its own; waters without one (canals, the wild water of [Čunovo](../places/cunovo.md)) follow the ground. Until 2027-01-01 they lay at the level of the river on every map that has one, and so under the grass.

A room levels the ground round its house (`levelsOf`). It leaves the bed of such a water alone (`beds` of `Land`); without that the gallery Danubiana stood in a meadow instead of the Danube.

`scripts/build_terrain.py <id> <lidar folder>` writes `scripts/places/<id>_terrain.json`. Beside houses the state lidar gives the ground: height of the roof above the sea minus height above the ground, **measured**. Between them the coarse Terrarium model is moved to fit, **estimated** to some 2 m. The tiles ask for a credit, which stands on the start screen. Since 2027-01-01 Stupava and Marianka are built on theirs too; the terrace of the altar and grotto in Marianka is levelled by hand (`levels`, **guess**). Malacky, Kostolište, Jakubov and Gajary lie in the plain and have none.

## The other bank

`build_place.py beyond <id>`, run after `map`, puts the tall houses of the neighbouring borough into the map as plain boxes (between 183 and 1,357). `Skyline` draws them instanced, together with the houses of the own map too far away to be loaded. That is why one sees Petržalka from the castle although its map is not in memory.

## Time to load

A borough is two or three times as much to build as Malacky. On 2027-01-01 the start of Staré Mesto went from 21.8 to 14.0 s in the headless browser without a graphics card (Malacky 7.2 s): outlines looked up in cells (`inAny`), numbers instead of strings as keys (`cellKey`, `RoadNet`), and a `cutUp` that makes nothing new for things it does not cut.
