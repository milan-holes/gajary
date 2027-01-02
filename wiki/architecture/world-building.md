---
title: "World building"
type: architecture
summary: "How map data becomes roads, houses, fences, signs and colliders; which file draws what; how collisions and floors work."
updated: 2027-01-02
tracks: [src/world/Paving.ts, src/world/GajaryWorld.ts, src/world/RegionStreamer.ts, src/world/Footprint.ts, src/world/Overhead.ts, src/world/HeroLandmarks.ts, src/world/StreetDetails.ts, src/world/Fences.ts, src/world/PlotFences.ts, src/world/Hedge.ts, src/world/RoadSigns.ts, src/world/Kit.ts, src/world/Decorations.ts, src/world/HouseDetails.ts, src/world/Ponds.ts, src/world/SeenPlaces.ts, src/textures.ts, src/world/RoadBlocks.ts, src/world/SeenHouses.ts, src/world/Water.ts, src/world/Church.ts, src/world/TownHall.ts, src/world/Lettering.ts, scripts/place_looks.py, scripts/place_windows.py]
---

# World building

`GajaryWorld.build(progress, streamAt?)` runs these steps, then hands static scenery to [StaticScene](rendering-performance.md) for baking. When `streamAt` is passed (browser gameplay), regular buildings, plot fences (`planPlotFences` / `buildPlotFenceMeshes`) and per-house details/decorations are handed to [`RegionStreamer`](rendering-performance.md#radius-based-streaming-and-memory-cap-2026-12-31) instead of baking the whole town upfront; all colliders, gates and gate bells are still registered globally.

| Step | Draws | File |
|---|---|---|
| Areas, water, roads | Fields, canal, carriageways; waters on [several levels](hills-and-skyline.md#several-levels-of-water) | `GajaryWorld.ts` |
| Bridges | Slabs, pillars, railings and banks of everything that passes over something else ([Bridges](bridges.md)) | `Decks.ts` |
| Buildings | Walls on the exact outline, fitted roofs, windows, numbers | `Footprint.ts` (`addBuilding`) |
| Passages | What stands over a street that goes through a house, and canopies ([why](../data/other-places.md#streets-through-houses)) | `Overhead.ts` |
| Landmarks | Shop fronts, fire station tower, chapel, kiosk, signs; [church](../places/landmarks.md); municipal and post office | `HeroLandmarks.ts`, `Church.ts` (inside: `ChurchInterior.ts`), `TownHall.ts` |
| Street details | Pavements, poles and wires, crossings, traffic signs, name plates (one picture for each street), mirrors | `StreetDetails.ts`, `RoadSigns.ts` |
| Fences | Mapped and seen barriers; plot boundaries (with optional Street View–verified `kind`, `wallColor`, `railing`, `door`); [gates that open](minigames.md#gates); boards and pickets take the seen `colour`, their wall and posts `wallColor` | `Fences.ts`, `PlotFences.ts`, `Gates.ts` |
| Places | [Rooms](../places/enterable-buildings.md), [cemetery](../places/cemetery.md), [stadium](../places/stadium.md), [bus stops](bus-line-260.md), playground, beds, house decorations | `Interiors.ts`, `Cemetery.ts`, `Stadium.ts`, `BusStops.ts`, `Decorations.ts` |
| Shops | Both COOP shops and the butcher from inside, with their walls | `Shops.ts` |
| Lettering | Boards with Slovak text, outside or lit in rooms; used by the football ground and the shops. Several texts stand side by side, or one under the other when that makes the letters clearly bigger; letters are never squeezed below three quarters of their width | `Lettering.ts` |
| House details | Downpipes, plinths, sills, meter boxes, door canopies, paved strips, roof windows, balconies, aerials | `HouseDetails.ts` |
| Ponds | Shore, water, reeds; a collider along the shore; dam and bridges of [Špek](../places/spek.md) | `Ponds.ts`, `Water.ts` |
| Roadblocks | Barriers, cones and boards at the edge of the map | `RoadBlocks.ts` |
| Photographed houses | Walls of single houses on 1. mája and Mládežnícka as the pictures show them | `SeenHouses.ts` |
| FUČO | Roofs of the corner row, tower, letters and door of the [barber](../places/village-days.md#fučo-barber-studio); `addBuilding` leaves these roofs out | `Fuco.ts` |
| Crossing before KOVIAN | Fronts, saddle roofs that are not even, island, painted kerbs, totem and flags [on Športová](../places/kovian-crossing.md); `addBuilding` leaves the roofs of `SADDLES` out | `Sportova.ts`, `Islands.ts` |
| Single places | What street or aerial photos show at one spot: signs, transformer tower, company yard, gazebo, decorated bicycles | `SeenPlaces.ts` |
| Service zones, ramps, packages | Gameplay points | `GajaryWorld.ts` |

## Buildings

Every building gets walls and roof from the map data. `HERO_BUILDING_IDS` are drawn entirely by
hand; `OWN_FRONT_IDS` (both COOP shops, Pizzeria Kino, the fire station) get a front of their own on the measured walls;
`ENTERABLE_IDS` have their walls drawn with real openings in `Interiors.ts`; the stand and the open shed among them are left out of `addBuilding` altogether and built in [`Stadium.ts`](../places/stadium.md).

Roofs come as `wings`, fitted by [the pipeline](../data/buildings.md). `addCutRoof` cuts a roof piece to the outline and carries the
wall up to it. Before that, gable walls were missing on 389 buildings.

In the [other places](places-and-travel.md) `TownPlaces` changes single buildings: colour of walls and roof (`skins`), no drawn walls at all (`bare`), no sign from the map point (`signed`). Where a room runs through two buildings, the wall
between them begins above it (`headroom`).

Front doors and gate posts carry a bell push (`world.bells`, `hangBells`), and the benches are returned for the [gossipers](minigames.md#gossipers).

`addBuilding` reports each street front as a `HouseFront`; `decorateHouses` uses it for window boxes, letterboxes, benches and
bins. What a house gets depends only on its id, so it never changes between visits. `detailHouses` works the same way: the details are a **guess** unless the map data names them (`bays`, `base`, `balcony`, `skylight`). `blank` in the map data keeps generated windows off walls that `SeenHouses.ts` draws.

## Windows and doors

Only 16 street pictures exist, so most windows stay a **guess**. The rules below are counted in those pictures; the user had found houses without windows, with too many, and with doors on the street that do not exist.

- **Measured windows come first.** `windows` of a building (`addWindow`, filled by [`place_windows.py`](../../scripts/place_windows.py)) gives side, place, sill, size and kind of each window read from a street picture. Such a wall has these and no generated ones, nor the usual attic window; other walls follow the rules below. Each is a cut-out of the painted tile, so it has panes, lights up at night and needs no draw call of its own. Kinds: window, `balcony` (slab and railing stick out), `loggia`.
- Generated windows outside houses were stretched as wide as their bay, up to 4.6 m; since 2027-01-02 they keep the 3.1 m of their picture with plain wall between, as on houses.
- `frontBays`: street fronts of 9 to 12.4 m have two windows, one of 13.7 m has three. Other lengths follow from that (estimated).
- `wallSide`: walls on the boundary to a neighbour have no windows (`cold`), street and yard walls do. Since 2026-12-26 a wall is `cold` only where the property of **somebody else** begins within 0.9 m. Cadastre plots are joined to the numbered house
  they share the longest border with (borders measured, ownership estimated). Before, the line between a house and its own garden counted too, and 66 houses had no window at all. A house with nothing but cold walls keeps windows in its most open one.
- `splitWalls` cuts a wall where a neighbour's building begins, so that windows and doors go only into the free piece. Until 2026-12-27 the middle of a wall decided for all of it: 157 walls lost windows, 259 had some that looked into a wall.
- Three blind walls on a house with a number are more likely a boundary drawn wrong: open walls get windows until a third of the free wall has them (77 walls, estimated).
- A shed gets its door where one can step out: not before a fence or a building (`MapIndex.fenceNear`). Before, 134 doors were blocked.
- A building with a front modelled by hand (`ownFrontOf`) gets generated windows on its other walls.
- Every gable has a small window, as in all four pictures that show one.
- The door is in the longest yard wall, near the street. A house with nothing but its street front and `cold` walls gets it in the most open of the others (estimated). It stands on the street only where a garden path leads to the wall, a picture shows it (`door: 1`) or no other wall is free.
- Garages, gates through the house and doors at a garden path come from `ways` in the map data ([how they are read](../data/ways-in.md)). Windows of the ground floor share what a gate leaves of the wall (`HouseFront.low`). `seen` lists walls whose ground the photo shows clearly: no garage is guessed there.
- A shed towards a street that is neither garage nor entrance gets small windows instead of a blind wall (**guess**).
- Sheds get a plank door and a small window towards the yard, long ones a window every 5 m, halls bands of windows: which wall has them is a **guess**. `tests/unit/windows.test.ts` finds every inhabited building without a window.

Walls with a [shop front](shopping-centres.md#shop-windows) have panes and a door of their own on the ground floor. Until 2027-01-02 the windows beside gates and doors were stretched to fill the piece of wall that was left.

## Roadblocks

Roads to a neighbouring place (`town.links`) are open and have a blue board instead, see [Thirteen maps](places-and-travel.md). Both stand `SETBACK` metres inside the edge; where the map has the street in pieces, the setback goes on along the straightest next one.

`planRoadBlocks` finds every place where a drivable road leaves the map and puts a police roadblock 13 m before it: 25 on 2026-12-25. Named streets get two cars and two officers, paved
lanes one of each, field tracks only a barrier. They are invented. Roads that go on into the land by the [Morava](../places/morava.md) and to the [shooting range](../places/shooting-range.md) have none; those at the far edges do, and there only main roads get cars and officers. 

## Helpers

- Add everything to a `Kit` **before** its `build()`. What comes later is silently lost; that hid the flower wall, the solar panels and once the whole front of the municipal office. Such a front gets a `Kit` of its own.
- `Kit` collects many small coloured parts into three meshes (solids, glass, plants). Use it for anything small and still.
- `MapIndex` finds the nearest road or building quickly (`nearestRoad`).
- `streets` and `plain` of a town file (`src/towns/`) hold pavement side, verge and usual fences per street. Outside Gajary the map already names the [kind of every street fence](../data/plot-fences.md#places-other-than-gajary), so the usual ones of the town file count only for a few without one.
- A building whose `ways` name a door has that door alone; the guessed one on the street side is left out, for shops and blocks too.
- `textures.ts` paints all textures on canvases; there are no image files.

## Collisions and floors

- `colliders` are outlines in a 12 m grid. `resolveCircleCollision(x, z, radius, height)` pushes a circle out of them. `holes` in one are left free, for the [flat](../places/home-market-fields.md#flat) inside a block and for the [rooms of other places](places-and-travel.md#rooms).
- A jump clears what it really gets over: things up to 0.3 m above the soles, in practice low garden fences (1.25 m). Higher ones are
  [climbed](people-and-play.md#climbing). Things lower than 0.4 m stop wheels but not feet.
- `Paving` reads every flat surface up to 32 cm from the finished scenery before it is baked, packing triangles into a `Float32Array` and 8 m cells into one `Int32Array`. `pavingHeight(x, z)` is what vehicles stand on, 5 cm (the aerial photo) where nothing is paved.
- A building in `town.landmarks` is drawn by [its own model](places-and-travel.md#landmarks) and keeps its outline as wall.
- `Relief` adds everything that rises from the flat ground, see [Morava](../places/morava.md#autocross).
- `floorHeight(x, z)` adds ramps, stage, steps and stand rows; people and animals stand on it.
- Colliders with `wet` belong to ponds, see [Swimming](nature.md). `roomAt(x, z)` tells in which room a point lies.
- `edges` and `edgeAt` give what a [skateboard](skate-and-drone.md#on-wheels) can slide along; `towerAt` is the height of the church tower, for the drone.
- `addWall` makes a thin solid strip; it is passed to every builder that needs one.

## Walls of towns

Each kind of wall is one painted tile (`textures.ts`), one storey high: `glass` (curtain wall), `grid` (large panes in a frame), `bands` (ribbons of windows) `loggia` (three bays, the middle one a loggia) and `frame` (bare concrete of a building never finished) came after [comparing Bratislava with Street View](../sources/street-view.md#staré-mesto-and-petržalka-2027-01-01). Loggias are painted, they do not stick out.

- `facade` in the map data wins: observed in a picture, or glass where OpenStreetMap says so. Offices of 45 m and more without either are glass too (**estimated**: almost all of those looked at are).
- Flats without it follow their floors: five or more low ones make a prefabricated block with loggias and plain windows at its narrow ends; floors over 3.8 m make an old town house with narrow windows. Both are **estimated** rules.
- `storeys` comes from a picture, from OpenStreetMap, or from the usual height of a floor of that kind in the same borough (flats: 3.97 m in Staré Mesto, attic included, 3.26 m in Petržalka). All of it is worked out by `scripts/place_looks.py`, last step but one of `build_place.py map`. A look may also set `kind`, and `wings` or `dormer` for a roof read off a picture (Kostka museum in Stupava).
- `ends` is the direction of a long slab: its two narrow walls are blank, offices keep one column of windows there. `accent` is the colour of its balconies, a number in `ACCENTS`; the wall carries it in whole steps of 512 in the texture coordinate, which a repeating picture does not see, so that it costs no further draw call.
- Where the config says `"blocks": true` (Ružinov, Nové Mesto, Trnávka, Rača, Karlova Ves, Malacky and Stupava), `blocks()` in `place_looks.py` takes houses that touch and are as tall as one block with one plaster, one accent and one direction. That blocks look like that is observed; which one has which colour, and which one in five keeps windows at its ends, is a **guess** unless a part of it was seen. The other boroughs still have the old rule. `"modern": true` (Malacky, Stupava, Marianka) gives flats with high floors wide windows instead of the narrow ones of an old town.
- A wall above a lower neighbour has windows from the next whole floor on, everywhere.
- Wall colours called "green" or "navy" in OpenStreetMap become pale plaster; colours seen in pictures are set paler than they look there, because light and texture darken them in the game.

## Floors of a house

`floorPlan` in `Footprint.ts` divides the measured wall height into storeys. Rooms in the village are about 2.6 m high, so a storey of a house takes
at most 2.95 m; the rest becomes a raised cellar (up to 1.5 m, with its small windows) and a plain strip under the eaves. Before 2026-12-25 two
floors were pulled over 7 to 8 m, which made most tall houses look wrong. The height is measured, the division is estimated.

- A raised ground floor gets steps along the wall where there are 7 m to the middle of the street; otherwise the door stays at street level.
- Flat roofs of houses reach 0.3 m past the walls, as the survey sees their edge; the second chimney is a **guess**.
- Balconies on the first floor stand on about four in ten tall houses, fixed per house id: a **guess** (`HouseDetails.ts`).
- Clipped hedges are uneven leafy bodies (`Hedge.ts`), in the plots as well as in the parks.

Roads, paths, crowns and hedges say how much snow they take, and crowns change colour with the season: see [weather](weather.md#how-it-is-drawn).
