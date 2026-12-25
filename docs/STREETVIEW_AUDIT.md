# GTA: Gajary — 1:1 Google Street View Audit & Street Coverage Tracker

> **Village:** Gajary, okres Malacky, Bratislavský kraj, Slovakia (`48.4667° N, 16.9240° E`)  
> **Official Named Streets Audited:** **15 / 15** (100% of Gajary's official street registry)  
> **Stored Individual Street View Reference Frames:** **16 high-res PNGs stored permanently** in `references/streetview/frames/` + indexed in `references/streetview/manifest.json` (100% = all 15 streets covered, viewable live in-game via **`[B]` 1:1 Compare** with camera snap + Ghost Overlay!)  
> **Google Street View Source Imagery:** Captured **7/2026**  
> **Current Game Baseline:** 189 roads, 3,474 building footprints, 14 mapped barriers, 9 parking lots, 66 mapped power poles, and Esri World Imagery aerial ground (`public/data/gajary-map.json`).

---

## Village life pass: interiors, bus, decorations, phones (2026-12-25, newest)

**Measured or documented**
- Bus: stop positions and the streets used by line 260 come from OpenStreetMap; ARRIVA runs it. The stops are served in order; `src/entities/BusLine.ts` drives them.
- Cemetery: 1,186 grave slabs located on the state orthophoto (`scripts/derive_graves.py` → `scripts/gajary_graves.json`), with the paths.
- Positions of the football pitch, stand, flower beds and playground. The culture house has a hall, library and kitchen in the municipality's own texts.

**Guessed, please correct from local knowledge**
- Room layouts and all furniture of the culture house, Dom smútku and the Matelko pub; seats of the stand (`src/world/Interiors.ts`).
- Decorations at house fronts (`src/world/Decorations.ts`): chosen per house id, not surveyed.
- Headstone shapes. No names of real people are shown on the graves.
- Bus departure times. Beyond the edge of the map the bus only skips time on the clock.

**Performance** (draw calls / thousand triangles, averaged over eight directions)

| Place | Before | Medium | Low |
|---|---|---|---|
| Church | 1308 / 1929 | 356 / 321 | 207 / 181 |
| Levárska | 878 / 1526 | 330 / 295 | 191 / 182 |
| Stadium | 799 / 1396 | 276 / 249 | 154 / 161 |

High quality: 844 / 785 at the church (four directions). The frame rate on a real phone has not been measured.
Presets are in `src/settings.ts`, texts in `src/i18n.ts`.

## Walls and plot fences pass (2026-12-25)

- **Missing walls:** on 389 buildings the wall stopped at eave height although the roof above it was higher, because the outline lay 10 to 30 cm outside the roof piece. `addCutRoof` in `src/world/Footprint.ts` now follows the roof as far as it reaches, roofs that stick out past the walls are cut to them, and `cover` in `scripts/lidar_buildings.py` closes narrower strips. In a test that shoots rays from inside every attic, buildings with an opening fell from 283 to 50, mostly sheds with slits of a few centimetres.
- **Stray walls:** outlines with a paper-thin tail along the neighbour are cleaned (`drop_whiskers`).
- **Fences and garden walls** now stand on the plot boundaries of the state cadastre instead of being invented between houses. Source: ÚGKK SR, INSPIRE cadastral parcels, register C, CC BY 4.0 (`https://opendata.skgeodesy.sk/static/INSPIRE/Cadastral_parcels/BratislavskyC.zip`, file `814482.gml`). The credit on the start screen has to stay. `scripts/derive_plot_fences.py` makes `scripts/gajary_plot_fences.json`: about 17 km along the streets with 1,169 gates, 86 km between plots.
- **From the orthophoto:** the gate stands where the ground is least green, and a low fence in front of a set-back house is drawn only where a line shows. The cut-off is set from the open lawns in the frames of 1. mája and Gagarinova.
- **Still assumed:** what kind of fence it is (mesh, concrete, wood, plastered wall), its height and colour, except where a photo shows it.
- **No fence there in a photo?** Add an `open` polygon to `SURFACES` in `scripts/build_gajary_map.py`, then run the builder, `derive_plot_fences.py fences`, and the builder again.

---

## Photo validation pass (2026-12-25)

The game was rendered from all 16 stored frame positions and compared side by side. The 932 camera positions in `dense-manifest.json` were used as a second check of the streets. That file holds positions and dates only, no pictures.

- **Streets:** nine ways (Mládežnícka, Záhorácka, Záhradná, Štefánikova, part of Továrenská, two unnamed) are re-centred on the state orthophoto, with 19 connected ways moved at the shared junctions. Camera positions outside the carriageway fell from 48 to 28 of 932. The rest are mainly on Štúrova, eastern Záhradná and Štefánikova, where the automatic fit was no better than the old line.
- **Buildings:** the long block behind Gráfova 1 had its ridge across instead of along, which made it 2.3 m high instead of 5.8 m; one more ridge (i725) had the same fault. Na Riadku 97B is split into the white south end and the grey rest (`SPLITS`).
- **From the photos** (all in `scripts/build_gajary_map.py`): `STREET_POLES`, `SEEN_TREES` (conifers and thujas too), `SURFACES` (forecourts, gravel, places without fences), `SEEN_LOCKERS`, `PROPS`, hedges in `EXTRA_BARRIERS`. Positions come from projecting the photo onto the ground: about 1 m near the camera, several metres beyond 20 m.
- **Hlavná** no longer gets an invented sidewalk where the mapped footway runs further back.
- **Still different in the photos:** exact window sizes and spacing, shrubs and flower beds, driveway paving, wood or concrete pole type, chimneys, and parked cars.

---

## Lidar building pass (2026-12-25)

Building outlines, heights and roofs now come from the Slovak national lidar survey instead of hand-drawn outlines and estimates. Where this section and the older geography pass below disagree, this one is right.

- **Source:** roofs traced from the survey by Freemap Slovakia (`https://download.freemap.sk/lidar-budovy/`, CC BY). Credit: **LLS: ÚGKK SR**. Mean roof heights come from Freemap's open zoom-15 surface and terrain tiles, roof colours and ridge checks from the state orthophoto. Credit: **Ortofotomozaika SR, GKÚ, NLC**. Both credits are shown on the start screen and have to stay there.
- **Result:** 3,471 buildings: 3,260 from lidar, 131 newer than the survey (OSM outline, moved to the orthophoto where possible), 80 aerial detections. The Microsoft height predictions are no longer used for lidar buildings: they did not correlate with the measured walls (r = 0.03).
- **Walls and roofs:** every roof is fitted to its walls. Wings that miss a strip are stretched over it and cut to the outline (`cover` in `scripts/lidar_buildings.py`, `addCutRoof` in `src/world/Footprint.ts`). Before that, 460 of 2,482 pitched roofs left more than 3 m² of wall top bare; what is left now are strips up to about 35 cm wide.
- **One roof, several houses:** a roof shared by several house numbers, and 13 roofs the survey split along the ridge (`pairs` in `scripts/gajary_lidar_raw.json`, checked by eye), are fitted as one roof.
- **Flat or pitched:** for roofs without a shape tag, a visible lit and a dark half decides. On tagged roofs this finds 84 % of the gables and mistakes 7 % of the flat ones. L-shaped houses count as pitched.
- **School and kindergarten fences** follow the lines visible in the lidar shading and orthophoto.
- **House numbers:** 1,179 of 1,182 stand on a building. Hlavná 153, Záhradná 92 and 1079 are missing on purpose: neither the lidar nor the orthophoto shows a house there any more.
- **Wall heights:** ridge height minus roof slope, with the slope read from the lidar shading (`t` in `scripts/gajary_lidar_raw.json`), mixed with the height from roof shadows in the orthophoto (`e`). Deep houses are raised and narrow ones lowered a little, a trend both the photos and the shadows show. On 19 walls measured in the stored frames, the method is off by 0.34 m (median) with no overall bias; those photos also helped set the depth correction, before it the median was 0.39 m.
- **Wall colours:** 463 houses carry a colour read from the strip of wall visible in the aerial images (`scripts/gajary_wall_colours.json`). White, light or tinted is reliable, the exact shade is not. Houses with no readable wall draw from the same measured mix.

**Checking against the stored Street View frames**

- The 90° field of view of the frames is **vertical**, not horizontal. With that corrected, the stored camera positions are right and the map outlines fall on the houses in the photos. The compare view in the game (`B`) uses it too.
- Three stored headings were wrong and are fixed from the compass in the picture: `1-maja-02`, `tovarenska-01` and `sportova-15` all look west (270°). Older notes below that rely on them describe the wrong side of the street.
- Because of both mistakes, several observed colours sat on the wrong house. `OBSERVED` and `OBSERVED_AT` in `scripts/build_gajary_map.py` are reassigned, and `eave` there is a height measured in the photo.
- Photographed fences and gates are `panel` entries in `EXTRA_BARRIERS`, placed by projecting the photo onto the ground.
- Google's image lookup refuses automated browsers. That is not worked around here. New views need photos taken by hand, or live viewing with your own Google key in the Street View panel.

Rebuild with `uv run --with shapely --with numpy scripts/build_gajary_map.py`. Without shapely the script uses the stored result in `scripts/gajary_lidar_buildings.json`.

---

## Earlier geography pass (2026-12-25)

The December 25 geography pass compared the existing OSM map with aerial imagery and an independent building dataset. All 15 official street names and existing OSM addresses were retained.

- 387 additional missing footprints, including courtyard outbuildings and several residential buildings, were imported from [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints), Slovakia tile `120231000`, release `2026-02-03`. Candidates were screened for overlap with OSM buildings and roads, then checked against Esri World Imagery. The detections are stored in `scripts/gajary_building_supplement.json`. They have no invented address or business name.
- The supplement includes 219 matched building mean-height estimates. The compiler uses these to estimate eave height for applicable buildings, accounting for the pitched roof. Street View observations and OSM height/level tags take priority.
- All 1,947 roofs were resampled from aerial imagery and the tree positions were recalculated against the revised building and road geometry.
- Carriageway widths were assessed from longitudinal aerial cross-sections, checked against the 16 stored Street View references. The 59 way-specific widths and 12 local centerline adjustments are stored in `scripts/gajary_road_adjustments.json`. This includes the narrower residential sections of Záhorácka and Záhradná and the wider III/1114 section of Pivovar. Connected ways retain their shared junctions.
- The church now uses the surveyed wall footprint and a longitudinal gable roof. Its 60 m tower and 15 m nave are based on the [municipality's information board](https://www.gajary.sk/tabula-2.html). Additional facade observations and raised-basement house details were taken from the stored Street View frames.
- Actual OSM house numbers are now displayed on the street-facing facade of eligible buildings, and the map labels all 15 named streets. Number-plate mounting locations and facade styles are approximate.

The government INSPIRE Buildings WFS was checked and returned HTTP 503. Consequently, the additional footprints and height estimates use the aerial dataset. A future survey or available cadastral data would improve these further.

This status supersedes the historical match percentages and checklists further down, which were approximate visual assessments.

| What | Source | Confidence |
|---|---|---|
| Building outlines | National lidar roofs; walls assumed 0.3 m inside the roof edge | Measured |
| Street centerlines, house numbers | OpenStreetMap, aerial comparison | Georeferenced, with local deviations |
| Carriageway widths | Esri aerial cross-sections and stored Street View frames | Approximate per-way measurements |
| Crossings, bus stops, `GAJARY` boundary signs, edge-of-village power poles | OpenStreetMap | Real |
| Ridge height, flat or pitched, ridge direction, roof colour | National lidar and state orthophoto | Measured, some errors on small or shaded roofs |
| Tree positions | Detected in the same imagery | Approximate; under-detects in the leafless eastern half |
| Wall colour, height and roof form of selected buildings | Street View frames and aerial image (`OBSERVED` in `scripts/build_gajary_map.py`) | Observed or visually estimated |
| Wall colour of 463 other houses | Wall strip in the aerial images | Approximate |
| Wall colour of the rest | Drawn from the measured mix | **Guess** |
| Eave heights | Lidar ridge and slope, roof shadows, photos where one exists | Derived; about 0.3-0.4 m typical error, up to 0.8 m |
| Fence and garden wall lines | State cadastre plot boundaries | Surveyed lines; a few may have no fence in reality |
| Gate positions | Least green spot on the street side in the orthophoto | Approximate |
| Fence types, street poles, windows | Usual style per street; real ones only around the 16 frames | **Plausible, not surveyed** |

To correct a building, add its OSM id to `OBSERVED` and rebuild:

```
python3 scripts/derive_aerial_attributes.py   # only when OSM data or imagery changes; needs pillow numpy shapely
uv run --with shapely --with numpy scripts/build_gajary_map.py
```

Known gaps: only 16 of 155 planned Street View frames are stored; some small buildings and recent construction may still be missing. Many private facades, gates, windows and heights remain approximate. Google answers "no imagery" to the automated browser, so the remaining frames need to be taken by hand.

---

## 0. Stored Street View Reference Frame Library (`references/streetview/frames/`)

Every frame below is permanently saved on disk until each street reaches ~1:1 visual parity with reality. Press **`B`** inside the running game (`http://localhost:5173/`) to open the **1:1 Reality Check Overlay**, snap your 3D camera to any frame's exact GPS & heading, toggle **Ghost Overlay**, and step with `[` / `]`.

| Frame ID | Street | Stored File | Snapped GPS & Heading | Real Address (`7/2026`) | Honest 1:1 Visual Notes |
|---|---|---|---|---|---|
| `hlavna-11` | **Hlavná** | `references/streetview/frames/hlavna-11.png` | `48.46588, 16.92507` • `290°` | `88 1114` (Obecný úrad / COOP) | Footprint/rotation fixed (0° error); road & COOP/Kostol sightline close; refine central Hlavná unmarked asphalt & `"Mäsiarstvo u Býka"` / gravel parking bays |
| `hlavna-13` | **Hlavná** | `references/streetview/frames/hlavna-13.png` | `48.46634, 16.92340` • `50°` | `125 1114` (Kostol Zvestovania Pána) | Church OBB aligned, dark spire & 4 square bastions match; add arched gate crucifix & roadside boxwood hedge |
| `skuteckeho-08` | **Skuteckého** | `references/streetview/frames/skuteckeho-08.png` | `48.46715, 16.92465` • `115°` | `64 Skuteckého` (DHZO / Zdravotné) | Exact OSM footprints & hose tower live; chamfered corner roof cap fixed; refine north-only sidewalk asymmetry |
| `grafova-01` | **Gráfova** | `references/streetview/frames/grafova-01.png` | `48.46688, 16.92335` • `300°` | `1 Gráfova` (Pizzeria Kino) | Pizzeria Kino rotation fixed (now parallel to Gráfova, exact 20×6.3m footprint); add cobblestone forecourt & `STAVEBNINY` at `#94` |
| `sportova-15` | **Športová** | `references/streetview/frames/sportova-15.png` | `48.47120, 16.92546` • `270°` | `42 Športová` (Kovian / North) | KOVIAN & 3-story panelák aligned to OSM footprints; refine long white barbed-wire masonry wall |
| `levarska-07` | **Levárska** | `references/streetview/frames/levarska-07.png` | `48.47087, 16.93114` • `225°` | `1310 Levárska` | Unmarked asphalt, concrete fences, PA horn & convex mirror live; refine sidewalk set behind utility poles |
| `na-riadku-06` | **Na Riadku** | `references/streetview/frames/na-riadku-06.png` | `48.47197, 16.92133` • `30°` | `95 Na riadku` (ŠK Gajary) | Stadium & road layout match; still need `"GAJARANE"` painted masonry wall, `"ŠK GAJARY 1932"` gate & triangular islands |
| `zahradna-05` | **Záhradná** | `references/streetview/frames/zahradna-05.png` | `48.46810, 16.93000` • `350°` | `47 Záhradná` (East COOP) | East COOP aligned to exact OSM footprint + Z-Box + textile bins; still need `Ts-1` transformer tower & `#47` fire bay doors |
| `zahoracka-04` | **Záhorácka** | `references/streetview/frames/zahoracka-04.png` | `48.46685, 16.92985` • `190°` | `25 Záhorácka` | Narrow `4.5 m` unmarked asphalt & corrugated fences live; still need flat-roof concrete garages w/ red steel doors |
| `tovarenska-01` | **Továrenská** | `references/streetview/frames/tovarenska-01.png` | `48.46404, 16.92847` • `270°` | `1 Továrenská` | Narrow uncurbed asphalt & masonry walls live; still need `#15` canal culvert bridge w/ blue railing & `Zeda s.r.o.` JCB |
| `1-maja-02` | **1. mája** | `references/streetview/frames/1-maja-02.png` | `48.46979, 16.92376` • `270°` | `19 1. mája` | `1970s dvojdomy` facade & north privet hedges live; refine north-only sidewalk asymmetry & sunken garage aprons |
| `pivovar-02` | **Pivovar** | `references/streetview/frames/pivovar-02.png` | `48.46814, 16.91551` • `180°` | `4 Pivovar` | Narrow asphalt, yield sign & `"PIVOVAR"` plaque live; still need mint-green corner house & flower-adorned bicycles |
| `mladeznicka-03` | **Mládežnícka** | `references/streetview/frames/mladeznicka-03.png` | `48.47121, 16.92380` • `90°` | `21 Mládežnícka` | Narrow uncurbed asphalt & corrugated fences live; refine `dlhé vidiecke domy` gable-front orientation |
| `sturova-04` | **Štúrova** | `references/streetview/frames/sturova-04.png` | `48.46967, 16.92077` • `85°` | `64 Štúrova` | Unmarked curving asphalt, wood fences & PA horn live; refine diverse 1–2 story mixed houses |
| `gagarinova-04` | **Gagarinova** | `references/streetview/frames/gagarinova-04.png` | `48.46648, 16.93530` • `20°` | `34 Gagarinova` | Unmarked asphalt & grey pavers live; refine tight street-front gable houses with roller shutters |
| `stefanikova-04` | **Štefánikova** | `references/streetview/frames/stefanikova-04.png` | `48.46840, 16.93455` • `330°` | `12 Štefániková` | Unmarked asphalt, grey pavers & north convex mirror live; refine lime-green modern corner building at `#94 Gráfova` |

---

## 1. Master Street Coverage Matrix (All 15 Official Streets)

Legend:
- **GSV Coverage:** Whether Google Street View has panoramas directly on that street (`Full` = all checked points covered; `Partial` = some segments covered, others snap to adjacent street or have no pano).
- **3D Layout:** OSM road centerline + exact building footprints already loaded in-game.
- **1:1 Visual Match:** Current visual fidelity vs. real Google Street View (`0%` = placeholder, `100%` = 1:1 photo-accurate).

| # | Street | Length | ~Bldgs | GSV Coverage (`7/2026`) | 3D Layout | Current Visual Coverage | 1:1 Match | Priority |
|---|---|---:|---:|---|---|---|---|---|
| 1 | **Hlavná** (III/1114) | 1,640 m | 75 | **Full** (West, Center, East) | 100% OSM | Sun-bleached marked asphalt, tan pavers, zebra crosswalks, **Kostol**, **Obecný úrad + Pošta + mannequin**, **COOP Center**, **Hostinec Čermák**, **Kaplnka**, gantry, trailer, fences, LED poles | **~85%** | **P0** |
| 2 | **Skuteckého** | 1,387 m | 92 | **Partial** (West/Center covered; East near school `48.46635,16.92680` = **No GSV**) | 100% OSM | Unmarked grey asphalt, grey pavers, **DHZO + steel hose tower**, **Spoločenský dom**, **Zdravotné stredisko + Zmrzlina kiosk**, **3-story panelák**, poles/wires, fences | **~80%** | **P0** |
| 3 | **Športová** | 1,312 m | 72 | **Full** (South, Mid `#18`, North `#42`) | 100% OSM | Unmarked light asphalt, **ŠK Gajary stadium**, **3-story panelák**, **KOVIAN s.r.o. + totem**, priority diamond, concrete/masonry fences, poles/wires | **~80%** | **P0** |
| 4 | **Gráfova** | 546 m | 40 | **Partial** (`#1` direct; east junction snaps to Skuteckého / Športová) | 100% OSM | Unmarked grey asphalt, **Pizzeria Kino w/ pergola**, churchyard wall, convex mirrors, masonry fences, poles/wires | **~75%** | **P0** |
| 5 | **Levárska** (III/1102) | 1,183 m | 42 | **Partial** (`#1310` direct; west end snaps to `18 Športová`) | 100% OSM | Unmarked grey asphalt, grey pavers, **Cemetery panel wall + arborvitae**, convex mirror, concrete/corrugated fences, PA horns, poles/wires | **~70%** | **P1** |
| 6 | **Na Riadku** | 684 m | 19 | **Full** (`#13` & `#95`) | 100% OSM | Unmarked asphalt, bus stop, masonry walls, poles/wires, blue street plaque | **~60%** | **P1** |
| 7 | **Záhradná** | 1,046 m | 88 | **Full** (`#75` & `#47`) | 100% OSM | Unmarked asphalt, **East COOP Jednota + Z-Box + textile bins**, wood/concrete fences, yield sign, poles/wires | **~65%** | **P1** |
| 8 | **Záhorácka** | 826 m | 60 | **Partial** (`#25` direct; north point snaps to `38 Záhradná`) | 100% OSM | Narrow 1-lane unmarked asphalt (`4.5m`), corrugated/wood fences, yield sign, poles/wires | **~60%** | **P1** |
| 9 | **Továrenská** | 489 m | 24 | **Full** (`#1` & `#15`) | 100% OSM | Narrow unmarked asphalt (`4.5m`), concrete/wood fences, canal, poles/wires | **~55%** | **P1** |
| 10 | **1. mája** | 320 m | 19 | **Full** (`#19`) | 100% OSM | Unmarked asphalt, grey pavers, **1970s `dvojdomy` facade archetype**, north privet hedges, poles/wires | **~75%** | **P2** |
| 11 | **Pivovar** | 778 m | 41 | **Full** (`#4` & `#31`) | 100% OSM | Narrow unmarked asphalt (`4.5m`), concrete/wood fences, yield sign, blue `"PIVOVAR"` plaque, poles/wires | **~55%** | **P2** |
| 12 | **Mládežnícka** | 394 m | 46 | **Full** (`#21`) | 100% OSM | Narrow unmarked asphalt (`4.5m`), corrugated/wood fences, poles/wires | **~55%** | **P2** |
| 13 | **Štúrova** | 690 m | 60 | **Partial** (`#64` direct; west end snaps to `51 Na riadku`) | 100% OSM | Unmarked asphalt, wood/stone fences, PA horns, poles/wires | **~55%** | **P2** |
| 14 | **Gagarinova** | 698 m | 53 | **Partial** (`#34` direct; south junction snaps to `3 1114 / Hlavná`) | 100% OSM | Unmarked asphalt, grey pavers, masonry/wood fences, yield sign, poles/wires | **~60%** | **P2** |
| 15 | **Štefánikova** | 653 m | 48 | **Partial** (`#12` direct; north corner snaps to `94 Gráfova`) | 100% OSM | Unmarked asphalt, grey pavers, fences, poles/wires, convex mirror at north corner | **~60%** | **P2** |
| — | *Unnamed roads / tracks* | 27,404 m | ~700+ | **Mostly No GSV** (field tracks, cul-de-sacs, WWII bunker paths) | 100% OSM | Gravel/asphalt ribbons + 2 WWII pillboxes (`LV/147`, `LV/238`) | **~35%** | **P2** |

### Summary Verdict
- **Geometry coverage:** **15 / 15 official streets (100%)** are mapped with exact real-world OpenStreetMap coordinates and building footprints.
- **Google Street View coverage:** **15 / 15 official streets** audited against `7/2026` Street View.
- **Phase 1 & Phase 2 Status:** **COMPLETED** — Village-wide 1:1 street realism (sun-bleached asphalt, unmarked residential roads, per-street paver sidewalks, street-front fences, concrete utility poles + overhead wires + *obecný rozhlas*, zebra crosswalks, Slovak traffic signs & convex mirrors, `1. mája` `dvojdomy`) and all **P0 Core Hero Landmarks** are now live (~70–85% parity in central Gajary, ~55–75% across outer streets). Remaining Phase 3 micro-props are tracked below.

---

## 2. Systemic Village-Wide Gaps (Needed Across All 15 Streets for 1:1)

Before hand-modeling individual buildings, fixing these **6 village-wide visual rules** immediately lifts every street in Gajary from ~25% to ~65%+ reality parity:

1. **Authentic Sun-Bleached Asphalt & Unmarked Residential Streets**
   - *Current:* Dark charcoal asphalt (`#333840` / `#3d424b`), uniform width, curbs only on tertiary roads.
   - *1:1 Reality:* Sun-bleached light/medium warm-grey weathered asphalt (`#7B7974`–`#9B9890`) with darker tar patches. **Only `Hlavná` (III/1114)** and the **north curve of `Športová`** have white lane markings. All other residential streets are unmarked 1–2 lane asphalt!
2. **Per-Street Curb, Sidewalk & Grass Verge Profiles**
   - *1:1 Reality:*
     - Tan/sand interlocking pavers (`#C4B79E`) on central `Hlavná` (Obecný úrad / Church Park).
     - Grey interlocking zigzag pavers (`#9E9C96`) on `1. mája` (north side only), `Skuteckého` (north civic side), `Levárska` (south/east side behind grass verge), `Gagarinova`, `Štefánikova`, and bus bays.
     - Uncurbed flush asphalt + wide dry grass/gravel verges on `Mládežnícka`, `Pivovar`, `Záhorácka`, `Záhradná`, `Továrenská`, `Na Riadku`, and most of `Športová`.
3. **Street-Front Fences & Driveway Gates (Biggest Visual Missing Element!)**
   - *Current:* Zero fences — houses float directly on grass.
   - *1:1 Reality:* Almost every yard along Gajary's streets has a distinct street-front fence:
     - Prefab grey concrete panel fences (`Levárska`, `Športová`, `Továrenská`, `Hlavná`)
     - Solid white/cream plastered masonry walls (`42 Športová`, `1 Továrenská`, `Gráfova`, `Na Riadku`)
     - Split-face concrete plinths with dark brown wooden slats/pickets (`Hlavná`, `Štúrova`, `Továrenská`)
     - Corrugated galvanized metal fences (`Levárska`, `Mládežnícka`, `Záhorácka`)
     - Open unfenced lawns + trimmed privet hedges (`1. mája` north side)
4. **Concrete Utility Poles, Overhead Power Lines & Village PA Horns (*Obecný rozhlas*)**
   - *Current:* Modern lamp posts only on 5 streets, zero utility poles/wires.
   - *1:1 Reality:* Tall grey concrete utility poles (`#ABA8A0`) with overhead wires, cobra-head lamps, utility meter cabinets at property lines, and iconic pole-mounted **village PA loudspeaker horns** (*obecný rozhlas* confirmed on `Štúrova #64`, `Levárska #1310`, `Športová #18`, `Hlavná`). Modern tapered galvanized LED poles appear on central `Hlavná`.
5. **District-Specific Architectural Styles (Not Random Everywhere)**
   - *1:1 Reality:* Different streets have completely different housing eras:
     - `1. mája`: Uniform **1970s–80s 1.5-story `dvojdomy`** (semi-detached, sunken basement garages, clinker brick plinths, steep gable roofs, glass-block stairwells).
     - `Mládežnícka`, `Gagarinova`, `Záhorácka`, `Gráfova`: Classic single-story **`dlhé vidiecke domy`** (narrow gable-end toward street, attic vent windows, roller shutters, stone plinths).
     - `Pivovar`, `Štúrova`, `Levárska`, `Športová`: Mixed village houses + 1970s split-levels + modern 2-story flat-roofed villas & dark-hipped bungalows with solar panels.
     - `Skuteckého` & `Športová (North)`: **3-story apartment blocks (`paneláky`)**!
6. **Real Slovak Road Signage & Micro-Props**
   - Yield (`Daj prednosť v jazde`) triangles at every side-street junction, yellow priority-road diamonds (`Športová #42`), zebra crosswalks with flashing orange beacons (`Hlavná` center), **red-and-white convex traffic mirrors** (`Levárska #1310`, `Gráfova / Štefánikova`), blue Slovak street name plaques (`Pivovar`, etc.), wheelie bins, and parked trailers/caravans.

---

## 3. Street-by-Street 1:1 Reality Specifications & Gap Checklists

### 1. Hlavná (Road III/1114) — `1,640 m` | GSV: **Full** (`7/2026`)
- **Checked GSV Points:** West `48.468329, 16.916059` (`213 1114`), Center `48.465780, 16.925384` (`105 1114`), East `48.463545, 16.936357` (East village exit).
- **Already Covered in Game:**
  - Exact 1,640 m OSM road & building footprints.
  - Custom **Kostol Zvestovania Pána** matched to real Street View (butter-yellow `#DEC366`, dark slate-grey octagonal spire, white clock dials, off-white fortified wall with terracotta coping & 4 square corner bastion chapels).
  - Real `GAJARY` entry signs with green coat-of-arms shield, `Gajary, Kostol` / `Záhorácka` / `Gagarinova` bus stops, `AlzaBox` & `Z-Box`, `Lekáreň Harmónia` medkit zone, `COOP Jednota` & `Hostinec Čermák` signs.
- **1:1 Gaps Still Needed:**
  - [ ] Custom **Obecný úrad Gajary (Hlavná 67/105)**: 2-story symmetrical 8-bay butter-yellow (`#EBE09A`) facade, triangular central pediment, white pilasters, ground-floor wrought-iron window grilles, Slovak & municipal flagpoles, attached grey/cream **Pošta Gajary** wing with yellow `POŠTA` canopy, and the iconic **flower-skirt mannequin sculpture** in the round corner planter.
  - [ ] Custom **COOP Jednota Center**: cream 1-story store (`#EFE3CE`), crisp white flat cantilevered canopy, glazed clerestory corner, reddish-brown hipped roof with 5 eyebrow dormers, steps & bike racks.
  - [ ] Custom **Hostinec U Čermáka (Hlavná 53)**: white-and-maroon stucco (`#6E2B2A`), roadside timber pergola terrace under dark-red pitched roof, bike racks.
  - [ ] Painted **zebra crosswalks** with flashing orange beacons in front of Obecný úrad / COOP.
  - [ ] Tan interlocking paver sidewalks (`#C4B79E`), lollipop globosa maples along verges, steel-truss overhead gantry in east sector, east exit W-beam metal guardrails.
  - [ ] West corner lot detail: farm trailer painted **`"STAVEBNÝ POZEMOK"`** + landscaped roundabout/island at `Na Riadku` junction + corner blue-grey tiled house with 5 tall conical conifers at `Športová` junction.
  - [ ] Custom **Kaplnka Panny Márie** at east entrance (terracotta-pink `#D68C78` square chapel, dark red-brown pyramid roof, black iron gate + white wayside cross).

### 2. Gráfova — `546 m` | GSV: **Partial** (`7/2026`)
- **Checked GSV Points:** `48.466901, 16.923371` (`1 Gráfova` — direct), `48.467078, 16.925097` (snapped to `62 Skuteckého`), plus `94 Gráfova` (observed via Štefánikova north junction).
- **Already Covered in Game:**
  - OSM road + footprints, `Pizzeria Kino` black sign, `Drogéria` sign, church perimeter wall on south side.
- **1:1 Gaps Still Needed:**
  - [ ] Custom **Pizzeria Kino (Gráfova 1A)**: bare medium-grey rendered former cinema hall (`#9E9B95`), dark pitched roof, cobblestone forecourt, **wooden pergola terrace**, and black `PIZZERIA KINO` signboard.
  - [ ] Unmarked light-grey 2-lane asphalt (no raised curbs), trimmed boxwood hedges & church park grass verges.
  - [ ] Red-and-white **KOVIAN directional totem** at Gráfova/Športová corner.
  - [ ] **`STAVEBNINY – SKLAD`** depot at `94 Gráfova` (large red wall lettering, `"PREDAJŇA JE OPROTI CEZ CESTU"` sign, gated yard opposite cemetery wall) + **2 red/white convex traffic mirrors** & staked young street trees.

### 3. Skuteckého — `1,387 m` | GSV: **Partial** (`7/2026`; **No GSV** on eastern school stretch `48.466350, 16.926800`)
- **Checked GSV Points:** `48.467144, 16.924669` (`64 Skuteckého`, plus `62` & `56 Skuteckého` — full), `48.466350, 16.926800` (**No Street View imagery available** — use satellite + official photos for ZŠ Gajary courtyard).
- **Already Covered in Game:**
  - OSM road & footprints, clay tennis court, signs for `DHZO Gajary`, `ZŠ Gajary`, `Spoločenský dom`, `Zdravotné stredisko`, `Kaviareň Fontána`.
- **1:1 Gaps Still Needed:**
  - [ ] Custom **DHZO Gajary Fire Station**: red garage bay doors + iconic **tall steel-lattice fire-hose drying tower** behind the churchyard wall!
  - [ ] Custom **Spoločenský dom / Kultúrny dom (Skuteckého 440)**: 2-story pale cream/yellow mid-century cultural hall (`#E6DEC1`) with mustard-ochre window bands (`#B6A868`), glazed stairwell tower, exterior concrete stairs with metal railings, grey zigzag paver plaza.
  - [ ] Custom **Zdravotné stredisko**: 2-story clinic with bike racks + adjacent **Zmrzlina / fast-food kiosk** (umbrella tables & drink cooler).
  - [ ] **3-story white/grey modern apartment block** set behind lawn & playground.
  - [ ] Asymmetric road profile: paved concrete-paver sidewalk + curb on **north civic side** only; dry grass/pebble verges + grass-grid parking bays on **south residential side** (including ivy-clad white house with orange hipped roof).

### 4. Levárska (Road III/1102) — `1,183 m` | GSV: **Partial** (`7/2026`)
- **Checked GSV Points:** `48.468421, 16.926112` (snapped to `18 Športová`), `48.470894, 16.931200` (`1310 Levárska` — direct).
- **Already Covered in Game:**
  - OSM road & footprints, `RAJA PNEU` Pay & Spray zone, Cemetery gravestones + `Dom smútku`, North `GAJARY` welcome sign.
- **1:1 Gaps Still Needed:**
  - [ ] Uncurbed unmarked 2-lane light-grey asphalt + wide dry grass verges + interlocking paver sidewalk running *behind* utility poles on the south/east side.
  - [ ] Signature **prefab concrete panel fences** and **corrugated galvanized metal fences** with sliding driveway gates lining both sides.
  - [ ] Custom **Cemetery frontage**: low grey rendered concrete-panel perimeter wall (`#B8B6B0`) with square pilasters, wide crushed-grey gravel parking lot, modern white flat-roofed **Dom smútku** framed by tall dark-green arborvitae evergreens.
  - [ ] **Red-and-white convex traffic mirror** & pole-mounted **obecný rozhlas** PA horn at `1310 Levárska`.

### 5. Športová — `1,312 m` | GSV: **Full** (`7/2026`)
- **Checked GSV Points:** South Hlavná junction, mid `18 Športová`, north `42 Športová` (`48.471196, 16.925459`). Note: `48.467200, 16.925800` snapped 1 block south to `56 Skuteckého`.
- **Already Covered in Game:**
  - OSM road & footprints, **ŠK Gajary Football Stadium** (beige/maroon clubhouse, cobalt-blue grandstand roof, `ŠK GAJARY 1932` sign, goals & floodlights), parked Zetor tractor, `Matelko` & `Kovian` signs.
- **1:1 Gaps Still Needed:**
  - [ ] Road markings ONLY on the **north curve/roundabout junction (`#42`)** with yellow priority-road diamond + curved-route sign; narrow unmarked 1.5–2 lane uncurbed asphalt elsewhere.
  - [ ] Custom **3-story grey prefab panelák apartment block** with balconies across from the football stadium.
  - [ ] Custom **KOVIAN, s.r.o.** modern dark-grey 2-story industrial/commercial hall at north end + red-and-white **KOVIAN totem** at `#18`.
  - [ ] Long **white plastered masonry walls** (with barbed-wire top near `#42`), prefab concrete fences, and red/black yard gates.

### 6. Na Riadku — `684 m` | GSV: **Full** (`7/2026`)
- **Checked GSV Points:** `48.468557, 16.915754` (`13 Na riadku`), `48.471931, 16.921292` (`95 Na riadku`).
- **Already Covered in Game:**
  - OSM road & footprints, `Gajary, Na Riadku` bus shelter, `Pohostinstvo Fabiš` sign.
- **1:1 Gaps Still Needed:**
  - [ ] **Futbalový štadión ŠK Gajary** west perimeter at `#95`: continuous white masonry stadium wall with **`"GAJARANE"` mural/graffiti**, blue/red gate painted **`"ŠK GAJARY 1932"`**, high mesh ball-stop fencing, and concrete-curbed **triangular landscaped traffic islands** at `#13` and `#95`.
  - [ ] Enhanced **`Na Riadku` bus stop (`#13`)**: barrel-roofed glass/metal shelter, covered bike rack, concrete platform over drainage culvert, red No Entry sign facing Hlavná/Pivovar.
  - [ ] Unmarked wide 2-lane light-grey asphalt, uncurbed wide grass/gravel verges with pines & weeping willows.

### 7. Záhradná — `1,046 m` | GSV: **Full** (`7/2026`)
- **Checked GSV Points:** `48.468599, 16.927252` (`75 Záhradná`), `48.468132, 16.929978` (`47 Záhradná`), plus `38 Záhradná` (via Záhorácka north snap).
- **Already Covered in Game:**
  - OSM road & footprints, East `COOP Jednota` sign + `AlzaBox` & `Z-Box` lockers.
- **1:1 Gaps Still Needed:**
  - [ ] Custom **East COOP Jednota** (`#47`): flat-roof white single-story grocery with red COOP logos, concrete ramp, bike rack, low metal pipe rail fronting the lawn, red/white **Packeta Z-Box** on gravel, and two white/lime-green textile recycling bins behind (`#38`).
  - [ ] **Brick/stucco tower transformer substation (`Ts-1`)** near `#75`!
  - [ ] Volunteer-fire-station-style bay with red/white/blue sectional doors & crest plaque attached to `#47`.
  - [ ] Unmarked 1.5–2 lane asphalt widening at the `#47` fork, yield signs, grass verges, and concrete-pillar fences.

### 8. Záhorácka — `826 m` | GSV: **Partial** (`7/2026`)
- **Checked GSV Points:** `48.466837, 16.929863` (`25 Záhorácka` — direct), `48.468310, 16.930060` (snapped north to `38 Záhradná`).
- **Already Covered in Game:**
  - OSM road & footprints, `Autoservis Čermák` Pay & Spray zone, `Hostinec Čermák` sign.
- **1:1 Gaps Still Needed:**
  - [ ] **Very narrow 1-lane unmarked asphalt** (narrower than standard residential!) with wide gravel/grass shoulder parking and zero curbs/sidewalks.
  - [ ] Mixed rural fences: grey vertical-slat metal, corrugated galvanized sheet metal, concrete block walls, OSB/wood panels, plus weathered flat-roof concrete garages with red-orange double steel doors.
  - [ ] **Drevovýroba Erik Zedníček** woodworking shop marker/yard southwest of `#25`.

### 9. Továrenská — `489 m` | GSV: **Full** (`7/2026`)
- **Checked GSV Points:** `48.464000, 16.929000` (`1 Továrenská`), `48.462551, 16.928900` (`15 Továrenská`).
- **Already Covered in Game:**
  - OSM road & footprints, `Záhumenický kanál` water strip.
- **1:1 Gaps Still Needed:**
  - [ ] **Culvert bridge over reed-lined drainage canal at `#15`**: galvanized W-beam guardrail on west/south side, **blue metal pedestrian railing** over orange conduit pipe on east side, reed banks!
  - [ ] **Zeda s.r.o. (`#15`)**: modern white low-slung bungalow/commercial yard with solar panels, **gabion stone walls**, grey slat gates, and parked yellow **JCB excavator** / trailer prop!
  - [ ] North residential section (`#1`): narrow 1–1.5 lane uncurbed asphalt, white/cream gable houses with grey diamond eternit/tile roofs, masonry yard walls, wire mesh & brown wooden picket fences.

### 10. 1. mája — `320 m` | GSV: **Full** (`7/2026`)
- **Checked GSV Points:** `48.469768, 16.923768` (`19 1. mája`).
- **Already Covered in Game:**
  - OSM road & footprints only.
- **1:1 Gaps Still Needed:**
  - [ ] Dedicated **1970s–80s `dvojdomy` building preset**: uniform 1.5-story gabled semi-detached houses with **clinker-brick plinths, sunken basement garages, glass-block stairwell strips, recessed loggia balconies**, white/cream/peach plaster, steep brown/terracotta roofs.
  - [ ] **Asymmetric curb/sidewalk profile**: raised concrete curbs on *both* sides, continuous grey interlocking-paver sidewalk (`zámková dlažba`) on the **north side only**, open unfenced lawns + twin concrete driveway strips on the **south side**.
  - [ ] Concrete & wooden utility poles with overhead wires along the south side.

### 11. Pivovar — `778 m` | GSV: **Full** (`7/2026`)
- **Checked GSV Points:** `48.468145, 16.915501` (`4 Pivovar`), `48.466176, 16.914992` (`31 Pivovar`).
- **Already Covered in Game:**
  - OSM road & footprints only.
- **1:1 Gaps Still Needed:**
  - [ ] **Narrow 1-lane unmarked asphalt** widening at Hlavná junction with yield sign (`Daj prednosť v jazde`).
  - [ ] Corner **mint-green flat-roofed building (`#4 Pivovar`)** with wrought-iron French balcony, blue `"Pivovar"` corner street plaque, and **decorative flower-adorned white & red bicycles** at the Hlavná entrance!
  - [ ] Mix of older traditional houses, 1970s split-level duplex (`#31`), modern flat-roofed white/orange duplex, precast concrete panel fences, and **Včelárstvo Irha** sign at `#31`.

### 12. Mládežnícka — `394 m` | GSV: **Full** (`7/2026`)
- **Checked GSV Points:** `48.471175, 16.923750` (`21 Mládežnícka`).
- **Already Covered in Game:**
  - OSM road & footprints only.
- **1:1 Gaps Still Needed:**
  - [ ] **Narrow 1-lane unmarked asphalt**, no curbs, no sidewalks, wide dry grass/gravel verges with concrete driveway aprons.
  - [ ] Traditional Slovak **`dlhé vidiecke domy`** (gable-end facing street with small attic loft windows, cream/yellow/weathered-white plaster, brown plinths, brown/orange metal yard gates) + corrugated grey metal & bright yellow perimeter walls along the south side.
  - [ ] Concrete utility poles, overhead wires, and freestanding grey meter boxes.

### 13. Štúrova — `690 m` | GSV: **Partial** (`7/2026`)
- **Checked GSV Points:** `48.469672, 16.920819` (`64 Štúrova` — direct), `48.470114, 16.918166` (snapped to `51 Na riadku`).
- **Already Covered in Game:**
  - OSM road & footprints only.
- **1:1 Gaps Still Needed:**
  - [ ] Unmarked curving 2-lane light-grey asphalt, raised concrete curbs + short paver strip on eastern curve (`#64`), uncurbed grass verges toward west end.
  - [ ] Diverse 1–2 story houses (cream/peach/yellow 1.5-story gabled + 2-story flat-roofed modernist peach house with concrete-pillar wooden fence), stone-pillar fences, dark metal driveway gates, and concrete utility poles with **PA horn** at `#64`.
  - [ ] Nearby **Rozličný Tovar – Cadro** shop marker on southwest approach.

### 14. Gagarinova — `698 m` | GSV: **Partial** (`7/2026`)
- **Checked GSV Points:** `48.466476, 16.935296` (`34 Gagarinova` — direct), `48.464207, 16.933592` (snapped to `3 1114 / Hlavná`).
- **Already Covered in Game:**
  - OSM road & footprints only.
- **1:1 Gaps Still Needed:**
  - [ ] Unmarked 1.5–2 lane asphalt with **concrete curbs and narrow concrete/brick sidewalks** running tight against street-front houses!
  - [ ] Traditional 1-story gable-front village houses set right on the sidewalk line (pastel green, peach, yellow, cream, white with stone plinths, attic vent windows, roller shutters), painted masonry yard walls, metal gates, and concrete utility poles.

### 15. Štefánikova — `653 m` | GSV: **Partial** (`7/2026`)
- **Checked GSV Points:** `48.468375, 16.934585` (`12 Štefániková` — direct), `48.470414, 16.930013` (snapped to `94 Gráfova` corner).
- **Already Covered in Game:**
  - OSM road & footprints only.
- **1:1 Gaps Still Needed:**
  - [ ] Unmarked 1.5–2 lane asphalt with concrete curbs + paved concrete/brick sidewalks + narrow grass strips.
  - [ ] Mix of 1–1.5 story traditional houses (half-hipped & gable roofs, basement windows at `#12`, stone window trim at `#851`) + modern 2-story **white/grey/lime-green corner building** at Gráfova junction.
  - [ ] Solid brown/black steel gates, perforated metal fencing, wooden & concrete utility poles, and **Pedikúra ANDREJKA** marker.

---

## 4. Recommended Phased Roadmap to Reach True 1:1 Reality

| Phase | Scope | Expected Realism Jump |
|---|---|---|
| **Phase 1: Village-Wide Street Realism** | ✅ **DONE** — Sun-bleached grey asphalt, unmarked residential roads, per-street sidewalk/paver profiles, procedural street-front fences along all 15 streets, concrete utility poles + overhead wires + *obecný rozhlas*, Slovak yield/priority/crosswalk signs, gantry & convex mirrors | **30% → 65%** across all 15 streets |
| **Phase 2: P0 Core Hero Landmarks** | ✅ **DONE** — Custom 3D models for **Obecný úrad + Pošta + flower mannequin** (`Hlavná`), **COOP Jednota** (`Hlavná` & `Záhradná`), **Hostinec U Čermáka**, **Pizzeria Kino**, **DHZO Gajary + steel hose tower**, **Spoločenský dom**, **Zdravotné stredisko + Zmrzlina kiosk**, **KOVIAN s.r.o. + totem**, **3-story paneláky** (`Skuteckého` & `Športová`), **Kaplnka Panny Márie**, **Cemetery frontage**, and **West `"STAVEBNÝ POZEMOK"` trailer** | **65% → 85%** across central Gajary |
| **Phase 3: Street-Specific Architectural Districts & Micro-Props** | Dedicated `1. mája` 1970s `dvojdomy` style, `Továrenská` canal culvert bridge + `Zeda s.r.o.` excavator, `Na Riadku` `"GAJARANE"` stadium wall + islands, `Záhradná` `Ts-1` transformer tower, `Gráfova` `STAVEBNINY`, `Pivovar` flower bikes + mint corner house, and `Hlavná` `"STAVEBNÝ POZEMOK"` trailer | **85% → 95%+** true 1:1 Gajary feel |
| **Phase 4: Optional Photorealistic Facade Mapping** | Street-level photo-projected facades (via Google Street View Static API / Mapillary / user-contributed village photos) mapped directly onto OSM building front faces | **95% → 100%** photorealistic 1:1 |

## Second pass (2026-12-24)

**Measured or seen**
- 14 houses raised to two storeys (`TWO_STOREY` in `scripts/build_gajary_map.py`): the satellite looks from the south, so the visible strip of south wall grows with height (~0.33 m per metre). Every candidate was confirmed by eye.
- School wings, canteen, gym and Skuteckého 46: roof form, wall colour and height read from the aerial image the same way.
- Cemetery wall traced from the aerial image. School boundary follows the visible edge of the plot.
- Pizzeria Kino front and the "Malacky 8 / Kostolište 5" board: Gráfova 1 frame.

**Assumed, please correct from local knowledge**
- Fence type (green welded mesh), height and gate positions around the school, tennis court and kindergarten.
- Window and door types, gutters, chimneys and roof windows on houses no frame shows: varied by building id.
- "Deti" warning signs, main-road diamonds and car-park signs: placed where Slovak practice puts them, not surveyed.
- Parked cars, motorbikes and bicycles, apart from the dark Golf on Na Riadku and the white Rifter on Hlavná.
