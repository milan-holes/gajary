---
title: "Plot fences from the cadastre"
type: data
summary: "Where fence and garden wall lines come from, how gates and low fronts are decided, and how to remove a wrong fence."
updated: 2026-12-25
tracks: [scripts/derive_plot_fences.py]
---

# Plot fences from the cadastre

Fences stand on the plot boundaries of the state cadastre ([source](../sources/state-survey-data.md)): 6,848 lines with 1,289 gates (2026-12-25, with the
west quarter). Earlier versions invented fences between houses, which the user noticed as "walls are off".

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

All gates can be [opened in the game](../architecture/minigames.md#gates).

73 fences were opened by hand of a script so that every house can be reached: [the west quarter](pipeline.md#the-west-quarter).

A boundary is not always a fence. To remove one, add an `open` area: see
[Correcting the map](../guides/correcting-the-map.md). The builder also drops every fence whose middle lies in an `open` area; that
removed two lines across the turning place at Garáže.
