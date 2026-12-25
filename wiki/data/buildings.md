---
title: "Buildings from lidar"
type: data
summary: "How outlines, roofs, wall heights and colours are derived, how exact they are, and known faults."
updated: 2026-12-25
tracks: [scripts/lidar_buildings.py, scripts/gajary_lidar_raw.json, scripts/gajary_lidar_west.json, scripts/gajary_wall_colours.json]
---

# Buildings from lidar

Outlines, ridge heights and roof forms come from the national lidar survey ([source](../sources/state-survey-data.md)). OpenStreetMap
supplies what lidar cannot: names, house numbers, use, and buildings newer than the survey.

## Method

- **Outline:** the traced roof edge, drawn in by an assumed 0.3 m. Outlines are cleaned of paper-thin tails (`drop_whiskers`).
- **Roof:** fitted to the walls as pieces. `cover` stretches pieces over strips they miss. 33 roofs the survey had split along the
  ridge or a hip become one house (`pairs` in the raw file and `ONE_ROOF`, the second checked by eye on the aerial photo); a roof over several
  house numbers is fitted as one. The unused half keeps its number, so the ids after it do not move.
- **Form by hand:** `FORMS` corrects 14 roofs the height ratio reads wrongly (tall hipped or low gabled ones). Halls OpenStreetMap only calls
  "building" are `industrial` through `LOOK`, so they get no living-room windows; that use is estimated.
- **Colour:** grey roofs look blue in the haze and are brought back to grey; clearly green and teal sheet metal stays (`neutral`).
- **Wings:** an unnumbered part leaning on a house takes the render of the house, and windows when it is two storeys high (`paint_annexes`). Estimated.
- **Flat or pitched:** where the survey has no shape, a lit and a dark half decide. Finds 84 % of gables, mistakes 7 % of flat roofs.
- **Wall height:** ridge height minus slope, mixed with the height from roof shadows, corrected for depth. Median error 0.34 m on 19
  walls measured in [street pictures](../sources/street-view.md), no overall bias.
- **Wall colour:** `OBSERVED` first, then 463 colours read from the strip of south wall visible from the air, then a draw from the
  measured mix.

## Result (2026-12-25)

3,726 buildings, no overlap of more than 1 m² (16 before neighbours were clipped), no house number used twice. House walls: median 3.7 m. All house numbers in
OSM but three stand on a building. Hlavná 153, Záhradná 92 and 1079 are left out on purpose: no survey shows a house there any more. Five more OSM outlines without a number (14 to 80 m²) have no roof in the survey and are
left out. Ten corners still reach 1 to 4 m² into a carriageway. `check_buildings.py` prints both lists.

**West of x = -860** wall heights are less certain: the mean roof height comes from the usual slope, not from the surface model. Gable or flat was
decided by the lit and dark half where the survey is silent, right in 81 % of 134 test roofs.

Rays cast from inside every attic found openings in 283 buildings before the wall fix and 50 after, mostly sheds with slits of a few
centimetres.

## Superseded

The [audit](../sources/streetview-audit.md) still describes 387 Microsoft footprints and their predicted heights. Only 80 detections are
left, and the predicted heights are no longer used for lidar buildings.
