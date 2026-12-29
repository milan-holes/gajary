---
title: "Cemetery"
type: place
summary: "Village cemetery on Levárska: 1,186 graves measured from the air, paths, wall, gates, opening hours; the Jewish cemetery."
updated: 2026-12-29
tracks: [src/world/Cemetery.ts, scripts/gajary_graves.json]
---

# Cemetery

The village cemetery lies on Levárska beside [Dom smútku](enterable-buildings.md). `scripts/derive_graves.py` found 1,186 slabs in the state
orthophoto, each with place, width and shade; all lie square to the main path. `Cemetery.ts` draws kerb, slab, headstone, lanterns and flowers.

- **Measured:** places, widths, shades, paths, the outer wall, the white cross on the forecourt.
- **Guess:** shape and height of the headstones.
- **No names:** the stones stay blank on purpose, see [Decisions](../decisions.md).

One can light a [candle or lay flowers](village-days.md#cemetery-and-torch) on every grave.

Until 2026-12-25 the game had 48 invented gravestones, a green overlay and a wall with thujas made up in code; these were removed.

Real opening hours (municipality): April to October 7 to 21, November to March 8 to 18. The game leaves the gates open.

The Jewish cemetery (Židovský cintorín) is only an outline in the map data, north-east of the village at about (707, -978).
