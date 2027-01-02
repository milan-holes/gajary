---
title: "Map file format"
type: data
summary: "What is in public/data/gajary-map.json: lists, counts, special values, and id ranges of buildings."
updated: 2027-01-02
tracks: [src/types.ts, public/data/gajary-map.json]
---

# Map file format

`public/data/gajary-map.json` (2.3 MB) is the map of the village. The river west of it has a file of its own, `morava.json`, see [Morava](../places/morava.md#data); so has the land east of it, `range.json`, see [Shooting range](../places/shooting-range.md#data). It is made by [the pipeline](pipeline.md); never edit it by
hand. The exact fields are in `src/types.ts` (`GajaryMapData`). Points are `[x, z]` in metres, see
[Coordinates](../architecture/runtime.md#coordinates). The [other places](other-places.md) use the same format and add `lines`, `rails`, `railPlatforms`, `signals` and `meta.place`. `overhead` holds what stands over a street that goes through a house: outline, underside, top and colours ([why](other-places.md#streets-through-houses)). Boroughs, Stupava and Marianka also have `terrain` (heights of the ground every 16 m, in centimetres above `low`), `beyond` (tall houses of the neighbour as boxes) and `rows` of vineyards (direction, radians), surfaces of kind `paver`, see [Hills and far houses](../architecture/hills-and-skyline.md). An entry of `lines` may carry `boards`, the signs on the front of the bus out and back. Playable area: x from -1340 to 1120, z from -1050 to 800.

| List | Count (2026-12-27) | Note |
|---|---|---|
| `roads` | 221 | 15 named streets; `widthSource` tells how the width is known; on other maps `up` and `open` lift a road ([Bridges](../architecture/bridges.md)) |
| `buildings` | 3,729 | 3,480 lidar, 144 OSM, 105 aerial; 2,206 sheds, 1,455 houses |
| `plotFences` | ~5,980 | [Cadastre lines](plot-fences.md); `front` low or high on the street side, `gate` in metres along the line, plus optional Street View–verified `kind`, `wallColor`, `h`, `gateW`, `colour`, `door` (`number \| false`), `doorColor` |
| `barriers` | 88 | Fences, walls, hedges from OSM, pictures or orthophoto |
| `stalls` | 28 | Single [parking spaces](plot-fences.md) of the block of flats, four corners each |
| `trees` | 8,600 | `[x, z, crown radius, kind?, height?]`; kind 0 broadleaf, 1 conifer, 2 thuja |
| `surfaces` | 62 | Paved ground. Kind `open` draws nothing, it only keeps generated fences, poles and trees away; `sand` is a beach ([Trnávka](../places/trnavka.md)) |
| `spek` | 1 | Dam, gaps, footbridges and concrete panels of [Špek](../places/spek.md) |
| `graves` | 1,186 slabs | [Cemetery](../places/cemetery.md) |
| `busStops`, `parkedBus` | 8, 3 | [Line 260](../architecture/bus-line-260.md) |
| `pois`, `beds`, `props`, `benches`, `crossings`, `powerPoles`, `streetPoles`, `parkings`, `areas`, `waterways` | 42, 20, 5, 16, 8, 85, 14, 9, 28, 10 | `areas` of kind `water` are ponds; their `holes` are islands, and `level` (metres above the sea) is there where a water has one [of its own](../architecture/hills-and-skyline.md#several-levels-of-water) |

## Buildings

- `id` is the OpenStreetMap id. Ids from 7000000000 up are ours, for buildings OSM lacks; they can change when the lidar input
  changes, so prefer matching by a point (`OBSERVED_AT`) for those.
- `num` is the number in the street, `reg` the one in the register of the village (súpisné číslo).
- `h` is the wall (eave) height; roofs come on top as `wings`: four corners, ridge height above the eave, flags.
- `bays`, `base`, `balcony`, `skylight`, `gable` (colour of the walls under the ridge ends), `chimney` (x, z, colour) are set only where a picture shows them: number of window bays, colour of the ground floor, balcony, roof window.
- `facade`, `storeys`, `ends` and `accent` of other places say what walls are of, how many floors there are, which way a slab with blank ends runs and what colour its balconies have, see [Walls of towns](../architecture/world-building.md#walls-of-towns).
- `windows` lists measured windows as side, middle, sill, width, height, kind, with `frame` and `plinth` of their walls; a width of 0 marks a wall seen blind: [Windows](../architecture/world-building.md#windows-and-doors).
- `ways` lists garages, gates and front doors as side, middle, width, kind; `seen` the street walls the photo shows clearly: [Garages, gates and paths](ways-in.md).
- `front` and `cold` list sides of the outline, by number: those with a named street straight ahead, and those with a neighbour's property within 0.9 m. They decide
  [where windows and doors go](../architecture/world-building.md#windows-and-doors). `door` is 0 or 1 where a picture shows the street side.
- `blank` (`sides` or `all`) marks walls whose windows are drawn by hand after a picture.
- `source` and `heightSource` say where outline and height come from; `floors` is a height reckoned from the number of floors, see [Towers](other-places.md#towers-and-what-stands-at-their-feet).
