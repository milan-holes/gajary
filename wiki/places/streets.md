---
title: "Streets"
type: place
summary: "All 15 named streets: length, look, landmarks, stored street picture, and what is still missing on each."
updated: 2026-12-31
---

# Streets

Looks were read from Street View images of July 2026 ([source](../sources/street-view.md)); lengths from OpenStreetMap. Only Hlavná and the northern
bend of Športová have lane markings. Pavements and usual fences are coded in `PROFILES` in `src/world/StreetDetails.ts`.

| Street | Length | Look | Picture |
|---|---:|---|---|
| Hlavná (III/1114) | 1,640 m | Main street, marked, sand-coloured pavers on both sides | `hlavna-11`, `hlavna-13` |
| Skuteckého | 1,387 m | Civic side in the north with pavement, houses in the south | `skuteckeho-08` |
| Športová | 1,312 m | Narrow, plastered walls and concrete fences | `sportova-15` |
| Levárska (III/1102) | 1,183 m | Concrete and sheet-metal fences, pavement behind the poles | `levarska-07` |
| Záhradná | 1,046 m | No kerbs, wood and concrete fences | `zahradna-05` |
| Záhorácka | 826 m | One lane (4.5 m), sheet-metal fences, garages | `zahoracka-04` |
| Pivovar | 2,169 m | One lane, mint-green corner house at Hlavná; the west with the ponds Habán was added on 2026-12-25, look there unknown | `pivovar-02` |
| Gagarinova | 698 m | Kerbs, narrow pavements, houses right on them | `gagarinova-04` |
| Štúrova | 690 m | Winding, wooden fences, mixed houses | `sturova-04` |
| Na Riadku | 684 m | Wide, stadium wall, bus stop on a green island | `na-riadku-06` |
| Štefánikova | 653 m | Kerbs, pavements, grass strips | `stefanikova-04` |
| Gráfova | 546 m | Pizzeria Kino, church side | `grafova-01` |
| Továrenská | 489 m | Narrow, masonry walls, canal in the south | `tovarenska-01` |
| Mládežnícka | 394 m | One lane, long village houses with the gable to the street | `mladeznicka-03` |
| 1. mája | 320 m | Semi-detached houses of the 1970s and 80s, open lawns, hedges | `1-maja-02` |

OpenStreetMap has exactly these 15 names; compared again on 2026-12-25, no street is missing.

Unnamed roads and field tracks add about 27 km, mostly without Street View.

## The two photographed corners

Rebuilt on 2026-12-25 in `src/world/SeenHouses.ts` after the user said they differ from reality. There is one picture of each street, so only these spots are **observed**:

- **1. mája:** gable of number 15 (strip of glass bricks, red side door above the cellar with steps, small windows), gable of 8, brown pickets, driveways with three cars, flower bowl, brick edge,
  dish on 17. The gables of the other pairs on the north side copy number 15: **estimated**, because the pairs are one series.
- **Mládežnícka:** roofs of 7, 13, 14, 15 with its lean-to, 17, 32 and 34 (one roof), 40 and the sheds beside 37, and of Športová 33A, were read on 2026-12-27 from [Esri aerial photos](../sources/state-survey-data.md#esri-world-imagery-over-gajary) (`SEEN_ROOFS`). Garages beside 11, 29, 35 and 37 and at 28 and the gates of 1, 8 and 14 were [read there too](../data/ways-in.md). 21 has a blank cream wall, then coping, brown door, white pillar, orange and grey gate; 23 a weathered gable with one dark hatch and no flowers.

## The corner of Skuteckého and Mládežnícka

Rebuilt on 2026-12-27 after issue 5 with two street pictures of July 2026 from the user, compared by eye and not stored. **Observed:** Skuteckého 90 (white front with three windows, bare grey gable with two small holes, brick chimney, two roof windows),
grey concrete wall with a hedge behind it, low brick fence with railing, orange pillars, brown gate, loudspeaker post, line pole and cabinet; walls and roofs of Mládežnícka 2 and 4 (red tiles on 4, which the aerial photo still shows darker).
**Measured** on the orthophoto within about half a metre: the line of wall, fence and gate, chimneys, pole and the concrete path. **Estimated:** heights, damp patches, the place of the loudspeaker post along the wall.
`gable`, `chimney` in `OBSERVED` and `SEEN_FENCES` were added for it.

## Seen on other pictures

Added on 2026-12-25 from the other pictures, also **observed**: Gagarinova 17 (one window and a small one in the gable), 36 (two windows, juniper), 38
(weathered gable), grey gate between 36 and 38; Štefánikova 12 (gable with one window, framed brown gate, cellar windows); Hlavná 217 (flower garden instead
of a fence); Pivovar 2 (caravan, which the survey took for a building); Levárska (sheet-metal fence without a gap); Továrenská 2 (hipped roof, low railing);
Záhorácka 25 (roof sloping sideways, pillars in the block wall). Positions are good to about half a metre.

Added on 2026-12-31 from a reality report and July 2026 Street View (`pano cFMaAIcPAUL1uppdVOyYmA`), **observed**: **Štúrova 25** (`69871402`) and rear half **27** (`69870414`) — 2-storey semi-detached house (`h = 6.4 m`, shared terracotta gabled roof `rise = 3.6 m`, pale plaster `#e6e5e0`), symmetric front in `SeenHouses.ts` (central taupe band, white left / dark-brown right basement garages with ramp curbs, twin balconies, outer slit windows, twin attic gable windows), and open front driveway without phantom cadastre fences.

All other houses of both streets are measured in outline, height and roof, but their windows, doors and fences are still a guess.

## Known peculiarities

- **1. mája, Továrenská, Športová:** the stored pictures `1-maja-02`, `tovarenska-01` and `sportova-15` all look **west** (270°). Older notes
  assumed other directions and describe the wrong side of the street.
- **1. mája, fences:** older notes put hedges on the north side only and open lawns in the south. The picture shows open lawns on both sides, and
  the fence threshold was set accordingly. The later reading holds.
- **Štúrova, eastern Záhradná, Štefánikova:** the street line fits worst here.
- **Na Riadku 97B** is one outline but two houses: white in the south, grey in the north.
- **Štefánikova** is spelt "Štefániková" in one address from Google. The official name has a short *a*.

Missing objects by street are listed in [Open gaps](../open-gaps.md); buildings in [Landmarks](landmarks.md).
