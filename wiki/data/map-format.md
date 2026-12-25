---
title: "Map file format"
type: data
summary: "What is in public/data/gajary-map.json: lists, counts, special values, and id ranges of buildings."
updated: 2026-12-25
tracks: [src/types.ts, public/data/gajary-map.json]
---

# Map file format

`public/data/gajary-map.json` (2 MB) is the only map file the game loads. It is made by [the pipeline](pipeline.md); never edit it by
hand. The exact fields are in `src/types.ts` (`GajaryMapData`). Points are `[x, z]` in metres, see
[Coordinates](../architecture/runtime.md#coordinates). Playable area: x from -880 to 1120, z from -1050 to 760.

| List | Count (2026-12-25) | Note |
|---|---|---|
| `roads` | 189 | 15 named streets; `widthSource` tells how the width is known |
| `buildings` | 3,474 | 3,263 lidar, 131 OSM, 80 aerial; 2,074 sheds, 1,350 houses |
| `plotFences` | 6,311 | [Cadastre lines](plot-fences.md); `front` low or high on the street side, `gate` in metres along the line |
| `barriers` | 53 | Fences, walls, hedges from OSM, pictures or orthophoto |
| `trees` | 6,754 | `[x, z, crown radius, kind?, height?]`; kind 0 broadleaf, 1 conifer, 2 thuja |
| `surfaces` | 24 | Paved ground. Kind `open` draws nothing, it only keeps generated fences, poles and trees away |
| `graves` | 1,186 slabs | [Cemetery](../places/cemetery.md) |
| `busStops`, `parkedBus` | 8, 1 | [Line 260](../architecture/bus-line-260.md) |
| `pois`, `beds`, `props`, `benches`, `crossings`, `powerPoles`, `streetPoles`, `parkings`, `areas`, `waterways` | 42, 15, 5, 14, 8, 66, 11, 9, 16, 6 | |

## Buildings

- `id` is the OpenStreetMap id. Ids from 7000000000 up are ours, for buildings OSM lacks; they can change when the lidar input
  changes, so prefer matching by a point (`OBSERVED_AT`) for those.
- `h` is the wall (eave) height; roofs come on top as `wings`: four corners, ridge height above the eave, flags.
- `source` and `heightSource` say where outline and height come from.
