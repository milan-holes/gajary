---
title: "Data pipeline"
type: data
summary: "Which script makes which file, in which order to run them, what they need, and which inputs are hand-made."
updated: 2027-01-02
tracks: [scripts/extend_west.py, scripts/check_buildings.py, scripts/build_gajary_map.py, scripts/derive_aerial_attributes.py, scripts/derive_graves.py]
---

# Data pipeline

```
gajary_osm_raw.json ───────────────┐
gajary_lidar_raw.json ─ lidar_buildings.py ─ gajary_lidar_buildings.json ┤
gajary_building_supplement.json ───┤
gajary_road_adjustments.json ──────┼─ build_gajary_map.py ─ public/data/gajary-map.json
gajary_wall_colours.json ──────────┤
derive_aerial_attributes.py ─ gajary_aerial_attributes.json ┤
derive_plot_fences.py ─ gajary_plot_fences.json ┤
gajary_parcels.json (yard lines) ───┤
derive_ways_in.py ─ gajary_ways_in.json ┤
derive_graves.py ─ gajary_graves.json ─────┘

extend_west.py ─ gajary_osm_west.json, gajary_lidar_west.json ─ the same way as the two raw files
gajary_osm_water.json (Špek, own extract) ─ build_gajary_map.py
```

Normal rebuild, needed after every change to the builder or its inputs:

```
uv run --with shapely --with numpy scripts/build_gajary_map.py
```

`--stored` reuses the stored lidar result and takes about 45 s; enough when only roads, fences, areas or colours changed.
It is not enough after a change to `lidar_buildings.py`.

Without shapely the builder uses the stored result in `gajary_lidar_buildings.json`.

| Script | Run it when | Needs |
|---|---|---|
| `derive_aerial_attributes.py` | OSM data or aerial imagery changes. Roof colours, trees | pillow, numpy, shapely, network |
| `derive_plot_fences.py extract`, then `fences` | Houses, `open` areas or the cadastre change. See [Plot fences](plot-fences.md) | cadastre zip, orthophoto |
| `derive_ways_in.py` | Houses, walls or streets change. See [Garages, gates and paths](ways-in.md) | pillow, numpy, shapely, network |
| `derive_graves.py` | A newer orthophoto appears | orthophoto, scipy |
| `extend_west.py` | Only if the west extract has to be made anew; its photo and roof functions also serve the [other places](other-places.md) | Overpass extract, Freemap lidar square, network |
| `check_buildings.py` | After a rebuild. Compares with OSM and lists missing, overlapping and doubled buildings; changes nothing | shapely, numpy |
| `lidar_buildings.py` | Imported by the builder. See [Buildings](buildings.md) | shapely, numpy |

**Order matters for fences:** they depend on the finished map and the map contains them. After adding an `open` area run the builder,
`derive_plot_fences.py fences`, and the builder again.

## The river

`uv run --with shapely scripts/build_morava.py` makes `public/data/morava.json` from the stored extract `gajary_overture_morava.json` and the village map, whose roads it continues; run it again after a road at the western edge
has changed. `--extract` fetches the area anew. What is measured in it: [Morava](../places/morava.md#data).

## The west quarter

The first extracts ended at x = -860, so the western part of Pivovar and the ponds Habán were missing. On 2026-12-25 they were added from an own
OSM extract (13:28 UTC), 276 lidar roofs, 599 cadastral plots and 1,504 trees. Existing data was not touched, so building ids stayed.
The lidar square is in the Slovak grid (EPSG:8353); it was fitted to game coordinates on 1,479 common points, median error 2 mm. West of
x = -818 fence gates were decided on the Esri picture, because the state orthophoto extract ends there.

`gajary_fence_openings.json` holds 73 places where a fence was opened because a house or path behind it could not be reached. They are
**estimated**: the shortest way through, not a gate seen anywhere. `drop_doubles` removes a shed drawn twice and clips overlapping neighbours.

## Steps the builder adds itself

- `close_yards` closes yards behind an open front lawn: a fence at the house line, from the house corner to the neighbour. **Estimated**, see [Plot fences](plot-fences.md).
- `lower_masts` (from `place_looks.py`) lowers small flat-roofed houses whose measured height is that of a chimney or an aerial, see [Heights](other-places.md#highest-points-of-small-houses); houses corrected by hand are left alone. In `OBSERVED` a height is `eave`, never `h`: the survey overwrites `h`.
- `place_windows.apply` sets windows measured in a picture from `gajary_windows_seen.json`; still empty for Gajary on 2027-01-02.
- `tidy_fences` removes fences inside houses, doubles and stubs; `prune_phantom_fences` drops fences on farmland/meadow/water, unbuilt lots, field edges, and verified open zones in `gajary_fences_seen.json`; `apply_seen_fences` applies Street View–verified materials, colours, gates, and yard doors. See [Plot fences](plot-fences.md).
- `clear_barriers` ends hand-placed fences and hedges at the walls of buildings.
- `wall_sides` marks which walls look on a street and which on a neighbour (`front`, `cold`); `properties` finds out which plots belong to the same house. See [Windows and doors](../architecture/world-building.md#windows-and-doors).
- `ways_in`, `clear_fronts`, `gates_before`, `keep_ways_free`, `yards_reached`: garages and gates in walls and fences, see [Garages, gates and paths](ways-in.md).
- `paint_annexes` colours the walls of annexes. See [Buildings](buildings.md).

## Hand-made knowledge inside the builder

`build_gajary_map.py` also holds what people and agents read from pictures: `OBSERVED` and `OBSERVED_AT` (single houses), `TWO_STOREY`,
`SPLITS`, `SEEN_ROOFS`, `WAYS_SEEN`, `STREETS` (entrance on another street than the register says), `STREET_POLES`, `SEEN_TREES`, `SEEN_LOCKERS`, `PROPS`, `STOP_LOOKS`, `BEDS`, `SURFACES`, `GARAGE_DOORS`,
`EXTRA_BARRIERS`, and for [Špek](../places/spek.md) `SPEK`, `SPEK_WAYS`, `WOODS`, `NO_FENCES`. `lidar_buildings.py` holds
`CHANGED` (places that are something else by now), `LOOK` (kind and wall of single buildings), `ONE_ROOF` (split outlines under one roof) and `FORMS` (roof forms), read off the aerial photo. How to use them: [Correcting the map](../guides/correcting-the-map.md).

## Traps

- OSM repeats a node without its tags when a way uses it. The builder must not let that copy win.
- The cemetery was once closed off by a wall and thujas invented in code. Before adding a structure by hand, look whether the data has it.
