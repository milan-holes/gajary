---
title: "Buildings from lidar"
type: data
summary: "How outlines, roofs, wall heights and colours are derived, how exact they are, and known faults."
updated: 2026-12-25
tracks: [scripts/lidar_buildings.py, scripts/gajary_lidar_raw.json, scripts/gajary_wall_colours.json]
---

# Buildings from lidar

Outlines, ridge heights and roof forms come from the national lidar survey ([source](../sources/state-survey-data.md)). OpenStreetMap
supplies what lidar cannot: names, house numbers, use, and buildings newer than the survey.

## Method

- **Outline:** the traced roof edge, drawn in by an assumed 0.3 m. Outlines are cleaned of paper-thin tails (`drop_whiskers`).
- **Roof:** fitted to the walls as pieces. `cover` stretches pieces over strips they miss. 13 roofs the survey had split along the ridge
  are joined (`pairs`), and a roof over several house numbers is fitted as one.
- **Flat or pitched:** where the survey has no shape, a lit and a dark half decide. Finds 84 % of gables, mistakes 7 % of flat roofs.
- **Wall height:** ridge height minus slope, mixed with the height from roof shadows, corrected for depth. Median error 0.34 m on 19
  walls measured in [street pictures](../sources/street-view.md), no overall bias.
- **Wall colour:** `OBSERVED` first, then 463 colours read from the strip of south wall visible from the air, then a draw from the
  measured mix.

## Result (2026-12-25)

3,474 buildings, none with an invalid outline, 16 overlaps of more than 1 m². House walls: median 3.7 m. 1,179 of 1,182 house numbers
stand on a building. Hlavná 153, Záhradná 92 and 1079 are left out on purpose: no survey shows a house there any more.

Rays cast from inside every attic found openings in 283 buildings before the wall fix and 50 after, mostly sheds with slits of a few
centimetres.

## Superseded

The [audit](../sources/streetview-audit.md) still describes 387 Microsoft footprints and their predicted heights. Only 80 detections are
left, and the predicted heights are no longer used for lidar buildings.
