---
title: "Data pipeline"
type: data
summary: "Which script makes which file, in which order to run them, what they need, and which inputs are hand-made."
updated: 2026-12-25
tracks: [scripts/build_gajary_map.py, scripts/derive_aerial_attributes.py, scripts/derive_graves.py]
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
derive_graves.py ─ gajary_graves.json ─────┘
```

Normal rebuild, needed after every change to the builder or its inputs:

```
uv run --with shapely --with numpy scripts/build_gajary_map.py
```

Without shapely the builder uses the stored result in `gajary_lidar_buildings.json`.

| Script | Run it when | Needs |
|---|---|---|
| `derive_aerial_attributes.py` | OSM data or aerial imagery changes. Roof colours, trees | pillow, numpy, shapely, network |
| `derive_plot_fences.py extract`, then `fences` | Houses, `open` areas or the cadastre change. See [Plot fences](plot-fences.md) | cadastre zip, orthophoto |
| `derive_graves.py` | A newer orthophoto appears | orthophoto, scipy |
| `lidar_buildings.py` | Imported by the builder. See [Buildings](buildings.md) | shapely, numpy |

**Order matters for fences:** they depend on the finished map and the map contains them. After adding an `open` area run the builder,
`derive_plot_fences.py fences`, and the builder again.

## Hand-made knowledge inside the builder

`build_gajary_map.py` also holds what people and agents read from pictures: `OBSERVED` and `OBSERVED_AT` (single houses), `TWO_STOREY`,
`SPLITS`, `STREET_POLES`, `SEEN_TREES`, `SEEN_LOCKERS`, `PROPS`, `STOP_LOOKS`, `BEDS`, `SURFACES`, `GARAGE_DOORS`,
`EXTRA_BARRIERS`. How to use them: [Correcting the map](../guides/correcting-the-map.md).

## Traps

- OSM repeats a node without its tags when a way uses it. The builder must not let that copy win.
- The cemetery was once closed off by a wall and thujas invented in code. Before adding a structure by hand, look whether the data has it.
