---
title: "World building"
type: architecture
summary: "How map data becomes roads, houses, fences, signs and colliders; which file draws what; how collisions and floors work."
updated: 2026-12-25
tracks: [src/world/GajaryWorld.ts, src/world/Footprint.ts, src/world/HeroLandmarks.ts, src/world/StreetDetails.ts, src/world/Fences.ts, src/world/PlotFences.ts, src/world/RoadSigns.ts, src/world/Kit.ts, src/world/Decorations.ts, src/world/HouseDetails.ts, src/world/Ponds.ts, src/world/SeenPlaces.ts, src/textures.ts]
---

# World building

`GajaryWorld.build()` runs these steps, then hands everything to [StaticScene](rendering-performance.md) for baking.

| Step | Draws | File |
|---|---|---|
| Areas, water, roads | Fields, canal, carriageways | `GajaryWorld.ts` |
| Buildings | Walls on the exact outline, fitted roofs, windows, numbers | `Footprint.ts` (`addBuilding`) |
| Landmarks | Shop fronts, fire station tower, chapel, kiosk, signs | `HeroLandmarks.ts` |
| Street details | Pavements, poles and wires, crossings, traffic signs, mirrors | `StreetDetails.ts`, `RoadSigns.ts` |
| Fences | Mapped and seen barriers; plot boundaries | `Fences.ts`, `PlotFences.ts` |
| Places | [Rooms](../places/enterable-buildings.md), [cemetery](../places/cemetery.md), [stadium](../places/stadium.md), [bus stops](bus-line-260.md), playground, beds, house decorations | `Interiors.ts`, `Cemetery.ts`, `Stadium.ts`, `BusStops.ts`, `Decorations.ts` |
| House details | Downpipes, plinths, sills, meter boxes, door canopies, paved strips, roof windows, balconies, aerials | `HouseDetails.ts` |
| Ponds | Shore, water, reeds; a collider along the shore | `Ponds.ts` |
| Single places | What street or aerial photos show at one spot: signs, transformer tower, company yard, gazebo, decorated bicycles | `SeenPlaces.ts` |
| Service zones, ramps, packages | Gameplay points | `GajaryWorld.ts` |

## Buildings

Every building gets walls and roof from the map data. `HERO_BUILDING_IDS` (only the chapel on Hlavná) are drawn entirely by
hand; `OWN_FRONT_IDS` (both COOP shops, Pizzeria Kino, the fire station) get a front of their own on the measured walls;
`ENTERABLE_IDS` have their walls drawn with real openings in `Interiors.ts`.

Roofs come as `wings`, fitted by [the pipeline](../data/buildings.md). `addCutRoof` cuts a roof piece to the outline and carries the
wall up to it. Before that, gable walls were missing on 389 buildings.

`addBuilding` reports each street front as a `HouseFront`; `decorateHouses` uses it for window boxes, letterboxes, benches and
bins. What a house gets depends only on its id, so it never changes between visits. `detailHouses` works the same way: the details are a **guess** unless the map data names them (`bays`, `base`, `balcony`, `skylight`).

## Helpers

- Add everything to a `Kit` **before** its `build()`. What comes later is silently lost; that hid the flower wall and the solar panels for a while.
- `Kit` collects many small coloured parts into three meshes (solids, glass, plants). Use it for anything small and still.
- `MapIndex` finds the nearest road or building quickly (`nearestRoad`).
- `StreetDetails.PROFILES` holds pavement side, verge and usual fences per street.
- `textures.ts` paints all textures on canvases; there are no image files.

## Collisions and floors

- `colliders` are outlines in a 40 m grid. `resolveCircleCollision(x, z, radius, height)` pushes a circle out of them.
- A jump clears anything lower than 2.2 m. Things lower than 0.4 m stop wheels but not feet.
- `floorHeight(x, z)` gives ramps, stage, steps and stand rows. `roomAt(x, z)` tells in which room a point lies.
- `addWall` makes a thin solid strip; it is passed to every builder that needs one.
