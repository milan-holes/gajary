---
title: "Correcting the map"
type: guide
summary: "Which list to change when a house, fence, tree, sign or paved area is wrong, and how to rebuild and check."
updated: 2027-01-02
---

# Correcting the map

Change the inputs in `scripts/build_gajary_map.py`, then rebuild. Never edit `gajary-map.json`.

| Wrong thing | Change |
|---|---|
| Colour, wall height, roof form, windows, door of a house | `OBSERVED[id]`, or `OBSERVED_AT` with a point for buildings without an OSM id. `eave` is a height measured in a picture and beats lidar |
| Door on the street although it is in the yard, or the other way round | `door` in `OBSERVED`: 0 a picture shows none on the street, 1 it shows one |
| Cadastral lines without fences over a larger area | `NO_FENCES`, a polygon; works with a normal rebuild |
| House has two storeys | `TWO_STOREY` |
| One roof drawn as two houses | `ONE_ROOF` in `scripts/lidar_buildings.py`, with the positions in the raw list |
| Roof hipped instead of gabled, or the ridge wrong | `FORMS` in the same file |
| Several roof planes, wrong ridge, colour or outline, seen from the air | `SEEN_ROOFS` in the builder: `wings` as in the [map format](../data/map-format.md), `pts`, `rest` for a part split off, `None` removes a building |
| One outline, two different houses | `SPLITS` |
| Fence where there is none | `SURFACES` with kind `open`, then the three-step rebuild below |
| Fence, wall, hedge or gate missing | `EXTRA_BARRIERS` (`panel` with colour, height and `frame`, `wall`, `hedge`, `railing`, `mesh`, `gate`) |
| Fence keeps people out of a house or path | `scripts/gajary_fence_openings.json`, a point on the fence |
| Windows seen well in a picture: size, place, number | `scripts/gajary_windows_seen.json`, [measured](../../.agents/skills/streetview-check/references/measuring.md) |
| Number of windows, balcony, roof window, colour of the ground floor | `bays`, `balcony`, `skylight`, `base` in `OBSERVED` |
| Gable of another colour than the front, place and colour of the chimney | `gable`, `chimney` in `OBSERVED` |
| Fence with a gate that opens, seen in a picture | `SEEN_FENCES`; `open` in `SURFACES` takes the generated one away |
| Wall that a picture shows quite differently | `blank` in `OBSERVED`, then draw it in `src/world/SeenHouses.ts` |
| Tree, pole, statue, parcel locker | `SEEN_TREES`, `STREET_POLES`, `PROPS`, `SEEN_LOCKERS` |
| Paved or gravel ground | `SURFACES` |
| Flower bed, bus stop | `BEDS`, `STOP_LOOKS` |
| Street too wide or beside its place | `scripts/gajary_road_adjustments.json`; joined ways share their end points, move them together |
| Pavement side, usual fences of a street | `streets` in `src/towns/gajary.ts` |
| Shop front, landmark | `src/world/HeroLandmarks.ts`, church `Church.ts`, municipal office `TownHall.ts`; a single sign or object: `src/world/SeenPlaces.ts` |

Write next to each entry what it was read from (picture, orthophoto, the user). The id of a building is in the map file; search by
`street` and `num`.

## Rebuild

```
uv run --with shapely --with numpy scripts/build_gajary_map.py
```

After changing an `open` area:

```
uv run --with shapely --with numpy scripts/build_gajary_map.py
uv run --with shapely --with numpy --with pillow scripts/derive_plot_fences.py fences <orthophoto.png> <orthophoto.json>
uv run --with shapely --with numpy scripts/build_gajary_map.py
```

The orthophoto is not in the repository. Without it, skip the middle step: the builder drops fences inside `open` areas by itself.

## Check

Compare in the game with key B where a [street picture](../sources/street-view.md) exists, run the checks in [Testing](testing.md), and update
[Real or guessed](../reality-status.md) if the kind of evidence changed. Background: [Pipeline](../data/pipeline.md).
