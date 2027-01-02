---
title: "Plot fences from the cadastre"
type: data
summary: "Where fence and garden wall lines come from, how phantom fences are pruned, how gates and doors are decided, and how Street View overrides work."
updated: 2027-01-02
tracks: [scripts/derive_plot_fences.py, scripts/place_fences.py, scripts/build_gajary_map.py, scripts/gajary_fences_seen.json]
---

# Plot fences from the cadastre

Fences stand on the plot boundaries of the state cadastre ([source](../sources/state-survey-data.md)): 6,744 lines with 1,512 gates (2026-12-30, yard fences
included). Earlier versions invented fences between houses, which the user noticed as "walls are off".

- `extract` reads the cadastre file into `gajary_parcels.json`; `fences` writes `gajary_plot_fences.json`.
- **Gate:** where the ground along the line is least green in the orthophoto. Estimated.
- **Low front fence** before a set-back house: only where a line shows in the orthophoto. The threshold was set on the open lawns in
  the pictures of 1. mája and Gagarinova (`SHOWS`).
- **Kind of fence:** a **guess** from the street's usual look (`streets` in `src/towns/gajary.ts`), drawn by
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

A boundary is not always a fence. On 2026-12-31 a July 2026 Street View audit (48 ephemeral views across all 15 named streets; no images stored) caught hundreds of cadastre lines where reality is open. `prune_phantom_fences` in `build_gajary_map.py` now drops fences intersecting `farmland`, `meadow`, or `water` (7), fences on unbuilt parcels > 12 m from any building (696), giant field-edge front lines > 45 m and > 14 m from any house (17), and verified open frontages in `scripts/gajary_fences_seen.json` (60: Harmónia clinic, Hlavná 84–86, Gráfova Zmrzlina, COOP Jednota Záhradná, Pivovar 39–45, 1. mája north lawns, Na Riadku open green, Skuteckého 76/96/#511, Hlavná far-east fields, KOVIAN north parking).

That file was never committed and was lost; on 2027-01-02 it was worked back from the finished map (26 fronts, 3 added, of which one was seen and the others only keep a line of the old map, 46 places without a fence), without the numbers of the panoramas and mostly with a radius of 0.5 m, so it fits only these outlines. A build from it gives the same 5,978 fences as before. The build now stops when the file is missing instead of silently losing the fences.

`apply_seen_fences` applies `scripts/gajary_fences_seen.json` (23 verified street fronts updated, 1 added with `panoId` and date): exact `kind` (including `railing` on a low plinth), `wallColor`, `h`, `gate`, `gateW`, `colour`, and explicit pedestrian `door` position or `false` when no separate *bránka* exists. Unverified fences still fall back to street profiles (now tuned to July 2026 Gajary gate colours) and remain a **guess**. To remove or fix another fence, add it to `scripts/gajary_fences_seen.json` or an `open` area ([Correcting the map](../guides/correcting-the-map.md)).

## Places other than Gajary

`derive_plot_fences.py` runs there with `gardens=True`, called by `place_survey.py fences`. Since 2027-01-02 (87 pictures of [Lamač and Dúbravka](../sources/street-view.md#lamač-and-dúbravka-2027-01-02)):

- a plot without a house that ends at the wall of exactly one house is its **front garden**, not a public verge, and is fenced towards the street;
- a line just inside a street or pavement moves back to its edge, at most 1.7 m, and is not lost;
- the aerial photo no longer decides whether a low fence stands. Of 16 lines it refused, 14 stood there; of 8 it accepted, 7.

Of 16 further views in Stupava and Rača, lines and reality agreed but for two stretches in Stupava, now removed by hand: an error of some percent is left everywhere. That the rule holds in places not looked at is **estimated**.

`scripts/place_fences.py` then sets what was seen (`fences` and `ways` in `scripts/places/<id>.json`, explained at its head; `streets` sets the kind for a whole street where most houses have the same). All other fences on the street get a kind from a mix of 38 seen ones, mostly bars on a low wall, then boards, walls and wire: **estimated** for Lamač, a **guess** elsewhere. Gates stand where the ground is least green, as in Gajary.
