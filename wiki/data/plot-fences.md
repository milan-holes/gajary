---
title: "Plot fences from the cadastre"
type: data
summary: "Where fence and garden wall lines come from, how gates and low fronts are decided, and how to remove a wrong fence."
updated: 2026-12-30
tracks: [scripts/derive_plot_fences.py, scripts/build_gajary_map.py]
---

# Plot fences from the cadastre

Fences stand on the plot boundaries of the state cadastre ([source](../sources/state-survey-data.md)): 6,744 lines with 1,512 gates (2026-12-30, yard fences
included). Earlier versions invented fences between houses, which the user noticed as "walls are off".

- `extract` reads the cadastre file into `gajary_parcels.json`; `fences` writes `gajary_plot_fences.json`.
- **Gate:** where the ground along the line is least green in the orthophoto. Estimated.
- **Low front fence** before a set-back house: only where a line shows in the orthophoto. The threshold was set on the open lawns in
  the pictures of 1. mája and Gagarinova (`SHOWS`).
- **Kind of fence:** a **guess** from the street's usual look (`PROFILES` in `src/world/StreetDetails.ts`), drawn by
  [PlotFences](../architecture/world-building.md).

**Closed at the house line:** where the lawn before a house is open, the yard still closes from the corner of the house to the neighbour or the plot
boundary (`close_yards` in the builder: 340 yards, 2.3 km). Four street pictures show it (Gagarinova 36, Štefánikova 12, 1. mája 15, Mládežnícka 21);
everywhere else it is estimated, although the aerial photo shows gates at many of these places. Houses in `OBSERVED` are left out, their fences
stand in `EXTRA_BARRIERS`.

**Tidied** (`tidy_fences` in the builder): cadastre and lidar outlines differ by up to a metre, so one boundary could stand twice or cut a corner of a house. The user saw fences going
through each other. On 2026-12-25 this went from 79 crossings to 2, from 187 doubles to 8 and from 5 fences through houses to none:

- what lies inside a house or along its wall is cut away;
- a line that runs beside a longer one, or beside a barrier placed after a picture, within 0.9 m is dropped; street fronts stay, they carry the gates;
- where two cross, stubs shorter than 3 m are dropped.

Since 2026-12-27 no street fence runs along the front of a house within 1.9 m, each [garage and gate](ways-in.md) has a gate in the fence before it, and yards whose street fence had no gate got one (estimated). `keep_ways_free` cuts closed fences that ran along a service lane (nine).

All gates can be [opened in the game](../architecture/minigames.md#gates).

73 fences were opened by hand of a script so that every house can be reached: [the west quarter](pipeline.md#the-west-quarter).

**Parking spaces are no gardens:** the 28 spaces behind the block of flats by the community hall (map id 1463401347) are plots of 2.5 by 5 m, and each had a fence until 2026-12-30, when the user reported it. `parking_stalls` now makes painted spaces of them; the asphalt between them and which are taken is a **guess**. The orthophoto is older than the block, so only the wall between forecourt and garden, visible there, was left. No other plots of this kind have fences.

A boundary is not always a fence. To remove one, add an `open` area: see
[Correcting the map](../guides/correcting-the-map.md). The builder also drops every fence whose middle lies in an `open` area, once more at the end for remains of cutting; that
removed two lines across the turning place at Garáže.
