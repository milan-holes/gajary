---
title: "Crossing before KOVIAN"
type: place
summary: "Športová 33, 36, 38, 42 and the front of KOVIAN after four pictures of 2026: what is measured, what changed since the survey, how traffic passes the island."
updated: 2026-12-29
tracks: [src/world/Sportova.ts, src/world/Islands.ts]
---

# Crossing before KOVIAN

Where Športová bends west and its side branch goes on north. Source: four Street View pictures of July 2026, all from one point, sent by the user on 2026-12-29 (not stored in the repository).
`src/world/Sportova.ts` draws what is on the walls and on the ground; outlines, colours, walls and trees are in `scripts/build_gajary_map.py`.

## How the places were read

The standpoint, (135.9, -480.6), and the focal length were fitted to eight corners of KOVIAN and number 38 in the map; two of them (house 36) miss by 20 of 1,346 pixels, the others by 5 or less. A ray through
a picture point then meets a known wall or the ground. Along walls that gives about 0.4 m, on the ground 0.5 to 1 m. The gable of 33 came out with eaves of 3 m, as the lidar has them: a check that did not go into the fit.

## What is there

- **38**, block of flats (69871178): flat roof 9.3 m (lidar), two floors over a raised cellar, four balconies with brown boards, one of them faded, small cellar windows, spruce before it. The outline had swallowed the **white annex of 36**; it is now a building of its own.
- **36** (69871069): ridge 7.9 m, not in the middle: 6.7 m from the annex, long slope to the south. White half, salmon half standing forward, red chimney, dormer.
- **33** (308004697): ochre, ridge 3.4 m from the corner at the crossing. The hipped roof the survey gave does not fit the picture; the picture is newer and holds.
- **42** (69871664): cream street wall with a red-brown foot, pink gable, one ridge along the street; wall with a red gate, then light sheets, a brown gate and brown boards along the branch.
- **KOVIAN** (69871286 and two parts beside it): anthracite sheets, glazed ground floor, window bands, light panels, red line and cornice, glazed corner. The east end is as high as the rest (picture) although lidar and the orthophoto of 2020 show 4.5 m: it was **rebuilt since**.
- **Carriageway:** about 13 m wide with a red island between black and white kerbs; neither is on the orthophoto of 2020. Ten trees that stood on the grass then are gone.
- **West side:** old grey wall with stains (2.05 m), slabs with grass in the joints, line pole, a lower light wall with a tall hedge behind.

Estimated: depths, the ramp before the entrance, the south end of the island, thickness of everything. **Guess**: yard sides of 38 and 33, which flags hang there, the pictures on the totem (drawn anew, not copied).
The grass was dry in the picture; the game keeps its green.

## Traffic and the island

`ISLANDS` holds the outline and how far the lanes run apart; `lanesApart(x, z)` is added to the lane of cars, bicycles and the ambulance. The middle line of the road was moved onto the island in
`scripts/gajary_road_adjustments.json`. The island does not stop the player's car. A test in `tests/unit/lanes.test.ts` drives past it both ways.

See also [Streets](streets.md), [Landmarks](landmarks.md) and [Correcting the map](../guides/correcting-the-map.md).
