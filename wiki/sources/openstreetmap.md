---
title: "Source: OpenStreetMap"
type: source
summary: "Extract of 2026-12-22 for Gajary: what is taken from it, licence, and how it is corrected."
updated: 2026-12-26
tracks: [scripts/gajary_osm_raw.json, scripts/gajary_osm_west.json, scripts/gajary_road_adjustments.json, scripts/gajary_osm_water.json]
---

# Source: OpenStreetMap

`scripts/gajary_osm_raw.json` is an Overpass extract, state of the data 2026-12-22 21:51 UTC, 12,435 elements, licence ODbL. Credit "OpenStreetMap
contributors" with a link stands on the start screen and must stay.

`scripts/gajary_osm_west.json` adds 1,197 elements of the west quarter, state 2026-12-25 13:28 UTC. See [the west quarter](../data/pipeline.md#the-west-quarter).

`scripts/gajary_osm_water.json` holds the six ways of [Špek](../places/spek.md), fetched on 2026-12-25, because the first extract lacked them.

`scripts/gajary_overture_morava.json` is the land by the river, from Overture Maps 2026-12-16.0, which carries OSM data under the same licence. Overture was taken because its files could be reached from the cloud session of that day. See [Morava](../places/morava.md).

Used for: roads and their names, house numbers, building use and names, points of interest, bus stops, crossings, village signs, power
poles, benches, water, bunkers. Building shapes only for 145 houses newer than the [lidar survey](state-survey-data.md).

Corrections are kept apart in `scripts/gajary_road_adjustments.json` (widths and shifted lines of 66 ways), so a newer extract can replace the
raw file. After replacing it, compare building ids used in `scripts/build_gajary_map.py` and `src/world/`, then follow
[the pipeline](../data/pipeline.md).
