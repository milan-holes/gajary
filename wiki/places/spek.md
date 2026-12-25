---
title: "Špek"
type: place
summary: "The waters in the north of the village: fire-water basin, overgrown pond, channel, dam with footbridges; what is measured and what is guessed."
updated: 2026-12-25
tracks: [src/world/Ponds.ts, src/world/Water.ts, scripts/gajary_osm_water.json]
---

# Špek

Špek is a group of waters north of the village, now used for fishing. It is **not one river-like strip**, as the game showed it before 2026-12-25, but several
waters side by side. The user pointed this out.

| Part | Source | In the game |
|---|---|---|
| Požiarna nádrž, the open fire-water basin | OSM way 309772096 | Open water with a promenade of concrete panels in the south-west |
| Špek, long pond grown over with duckweed and reeds | OSM way 356449701 and its neighbours | Duckweed, lilies, reeds |
| Channel beside the Zohorský kanál | Orthophoto | Narrow water behind the dam |
| Dam between basin and channel | Orthophoto | Grass, stones, a path on top; walkers only |
| Sluice in the west with two footbridges | Orthophoto | Drawn with railings, can be walked over |
| Third footbridge in the east | **Guess**: the path goes on behind the gap, trees hide the spot | The same kind of bridge |
| Woods around | Edge from the orthophoto | Single trunks are spread evenly, not measured |

The orthophoto is the state one of 2020, so water levels and plants may differ today. Two fishing sites were read as background:
[kamnaryby.sk](https://www.kamnaryby.sk/revir/spek), [prelovca.sk](https://www.prelovca.sk/rybarske-reviry/lovny/spek1-0860-1-1/) (read 2026-12-25). Depth, railings and
planks are estimated.

Lines of dam, bridges, panels and woods stand in `SPEK`, `SPEK_WAYS` and `WOODS` in `scripts/build_gajary_map.py`. `NO_FENCES` keeps cadastral lines along the shore from
becoming walls. `Water.ts` holds the shader of all open water. [A test](../guides/testing.md) walks over every bridge. One can [swim and fish](../architecture/nature.md) here.

See also [Village](village.md) and [Map file format](../data/map-format.md).
