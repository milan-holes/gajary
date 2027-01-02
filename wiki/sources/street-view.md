---
title: "Source: Google Street View"
type: source
summary: "16 stored pictures, 932 camera positions of July 2026, free-tier-only rules, and what comparing each place with the game showed, Bratislava included."
updated: 2027-01-02
tracks: [references/streetview/manifest.json, references/streetview/dense-manifest.json, scripts/plan_streetview_frames.py, scripts/capture_streetview_frames.mjs, scripts/fetch_dense_gsv_metadata.py, scripts/streetview_check.py, scripts/streetview_views.py, scripts/streetview_game.mjs, .agents/skills/streetview-check/**/*.md, src/ui/StreetView.ts]
---

# Source: Google Street View

- [`scripts/streetview_check.py`](../../scripts/streetview_check.py) compares any place at no cost: `streets <id>` asks only the free Metadata API (coverage, dates, cameras beside our streets or inside our houses), `look` fetches one picture to look at and stops by itself at 1,000 a month (200 until 2027-01-02, when the user agreed to more). Free questions are asked again when the line breaks, a picture never is, so that the count stays true. First used on [Staré Mesto and Petržalka](#staré-mesto-and-petržalka-2027-01-01); then on [Ružinov and Nové Mesto](#ružinov-and-nové-mesto-2027-01-02); and on [the places around Gajary, Trnávka, Rača and Karlova Ves](#gajary-malacky-kostolište-jakubov-trnávka-rača-karlova-ves-2027-01-02); then on [Devínska Nová Ves and Záhorská Bystrica](#devínska-nová-ves-and-záhorská-bystrica-2027-01-02). The other 7 maps of boroughs are still to come.
- **How to do it:** the skill [`streetview-check`](../../.agents/skills/streetview-check/SKILL.md), with [what to look at and where to correct it](../../.agents/skills/streetview-check/references/what-to-check.md). [`streetview_views.py`](../../scripts/streetview_views.py) chooses cameras, fetches, lays the pairs side by side and deletes them; [`streetview_game.mjs`](../../scripts/streetview_game.mjs) takes the same views in the game.
- `references/streetview/manifest.json`: 155 planned views, 16 of them stored in `frames/` (not in git, never shipped).
- `references/streetview/dense-manifest.json`: 932 camera positions every 15 m with dates, no pictures. Good for checking street lines.

## Rules (free usage tier only)

Google refuses automated browsers. That is not worked around: no scraping, no bulk download, and `capture_streetview_frames.mjs` is not run
again.

Official Google Maps Platform API calls using `VITE_GOOGLE_MAPS_API_KEY` from `.env` / `.env.local` (never printed, copied or committed) are
allowed strictly within Google's free tier (per-SKU free caps, \$0 spend):

- **Maps Embed API** (`/maps/embed/v1/streetview`, used in [`src/ui/StreetView.ts`](../../src/ui/StreetView.ts)): free and unlimited for live viewing and in-game report comparison.
- **Street View Metadata API** (`/maps/api/streetview/metadata`, used in [`scripts/fetch_dense_gsv_metadata.py`](../../scripts/fetch_dense_gsv_metadata.py)): free and unlimited for road alignment checks, coverage checks, `pano_id` and capture dates.
- **Street View Static API** (`/maps/api/streetview` images, Essentials SKU): 10,000 free requests/month (paid after cap). Use only for targeted, hard-capped ephemeral spot-checks (always call `/metadata` first; at most 1,000 a month in all, leaving headroom for live players). Per Google Maps Platform ToS, never save, cache, commit or ship Static API images — record only `pano_id` and derived factual notes (storeys, roof shape, colours, fences, signs). Setting a hard daily quota cap in Google Cloud Console is recommended as a safety net.

For streets no open alternative exists: KartaView and Panoramax had nothing for Gajary on 2026-12-24. An earlier version said the same of
Wikimedia Commons; that was wrong, it has [photos of the church](web-pictures.md).

## Measuring in the pictures

- The field of view of 90° is **vertical**. With that, the stored positions are right and the map outlines fall on the houses.
- `1-maja-02`, `tovarenska-01` and `sportova-15` look west.
- Points on the ground are exact to about 1 m near the camera and several metres beyond 20 m.
- What was read from them sits in the builder's lists: [Pipeline](../data/pipeline.md). Per street: [Streets](../places/streets.md).

## What was learned from comparing (2026-12-25)

Still different: window sizes and spacing, shrubs, paving of driveways, wooden or concrete poles, chimneys, parked cars.

## Gajary fence & yard-door audit (2026-12-31)

- **Ephemeral Static spot-checks (48 images using existing July 2026 `panoId`s from `dense-manifest.json`; 0.48% of monthly free cap; deleted immediately):** audited all 15 named streets of Gajary for phantom fences, fence/wall materials & colours, and yard gates/doors (*brána* & *bránka*).
- **Findings applied:** pruned 780 non-existent fences (farmland/meadow/water, unbuilt lots, field edges, and verified open frontages) and recorded 24 verified fence/wall/gate specifications with `panoId`s in `scripts/gajary_fences_seen.json` ([Plot fences](../data/plot-fences.md)).

## Kostolište, Jakubov & Malacky validation (2026-12-31)

- **Metadata sweep (free, unlimited):** 1,095 unique outdoor panoramas across all three places (Kostolište 26/26 named streets, Jakubov 23/23, Malacky 110/111 — only Šikmá uncovered; latest imagery July 2026). Confirmed 0 fence hits, 0 building hits in Kostolište/Jakubov, 0 road offsets > 6.5 m in Kostolište/Jakubov, and only 3 industrial-siding offsets on Malacky's Továrenská (6.6–11.5 m).
- **Ephemeral Static spot-checks (24 images, 0.24% of monthly free cap; deleted immediately):** verified facade/roof colours and open squares for 15+ landmarks recorded in [Malacky](../places/malacky.md) and [Kostolište and Jakubov](../places/kostoliste-jakubov.md). Note: `source=outdoor` can still return user photospheres (`CAoS...` IDs, sometimes interiors); always filter for 22-character Google car `pano_id`s.

## Staré Mesto and Petržalka (2027-01-01)

- **Metadata sweep (free):** 3,604 panoramas on 379 of 386 named streets of Staré Mesto and 3,190 on 147 of 148 of Petržalka, the newest of August 2026. The streets lie right: 25 or more cameras in Staré Mesto and 7 in Petržalka stand over 2.5 m beside ours, mostly by 3 to 6 m. Worth a look: Hlboká cesta near (12978, 34496), 11 m off, and Uršulínska, where the camera drove through what we have as a building.
- **Pictures: 101 of the 200 a month** (63 pairs with the same view in the game, 38 more large buildings), looked at and deleted. What was seen stands with the number of each panorama under `looks` in `scripts/places/stare-mesto.json` and `petrzalka.json`.
- **Wrong everywhere, now right:** office towers were plaster with small windows (they are glass), blocks had no loggias, old houses one or two floors too many. See [Walls of towns](../architecture/world-building.md#walls-of-towns).
- **Wrong in single places, now right:** main station (low hall with ribbons of windows), Leberfinger (one floor, red roof), Galéria Petržalka (blank grey wall on its back), Koreničova 5 (four floors; the survey says 5.45 m), roof of Blumentál (grey-green) and walls of St Martin's (white).
- **Built on 2027-01-02:** [cars at the kerb and shop windows](../architecture/shopping-centres.md).
- **Still different:** coloured bands and accents on insulated blocks, balconies that stick out, stone walls and hedges along hillside streets, tall spruces in gardens, glass noise barriers on the motorway, dormers of Leberfinger, the transept and rose window of Blumentál.

## Ružinov and Nové Mesto (2027-01-02)

- **Metadata sweep (free):** 1,771 panoramas on all 152 named streets of Ružinov and 1,476 on 116 of 117 of Nové Mesto (none on Laborecká), the newest of August 2026 and March 2025. Our streets lie right; only on Sv. Vincenta near (17931, 34977) does the camera stand 21.6 m off.
- Two places where the camera stood in one of our houses: Ďatelinová near (17352, 35108) and (17393, 35103), where a path of the map data runs through a row of garages, and Odborárska 42 (15676, 31937). Not settled which of the two is out of place.
- **Pictures: 74** (35 and 39 pairs with the same view in the game), looked at and deleted; **175 of the 200 of January are used**. What was seen stands with the number of each panorama under `looks` in `scripts/places/ruzinov.json` and `nove-mesto.json`.
- **Wrong everywhere, now right** (rules in [Walls of towns](../architecture/world-building.md#walls-of-towns)): about eight of ten narrow ends of slabs are blank, often with one column of windows; blocks are white, grey or cream with balconies in one strong colour, where the game painted whole blocks pink and brown; walls of towers above a lower neighbour had no windows at all.
- **Wrong in single places, now right:** the department store Ružinov on Tomášikova, a bare concrete frame never finished; the two brick-red offices of the ministry on Drieňová; Tri Veže and its neighbour with white bands; frames of Rosum, Discovery Residence, The Mill and Olivia Residence; dark glass of Slovenská sporiteľňa; Jarabinková 8, seven floors where the survey, older than the house, says 7.6 m.
- **Still different:** round corners and curved roofs (Tri Veže, the pool Pasienky), balconies that stick out, blocks in two or three colours, open ground floors on posts, shops of one floor that the survey makes tall, walls of concrete panels round yards, mansard roofs, old plaster with narrow windows on Odbojárov.

## Gajary, Malacky, Kostolište, Jakubov; Trnávka, Rača, Karlova Ves (2027-01-02)

- **Metadata sweep (free):** Gajary 344 panoramas on all 15 streets, Kostolište 271 on 24 of 25, Jakubov 210 on 22 of 23: no camera beside our streets or in a house. Malacky 1,440 on 109 of 111: 5 to 8 m off on Továrenská, and in two houses, Sládkovičova 2 and Veľkomoravská 18. Trnávka 1,739 on all 111: 9.6 m off at Papánkovo námestie. Rača 1,630 on 116 of 118: up to 9 m off in Knižkova dolina and on Horská; on Oráčska the camera stands in three of our houses. Karlova Ves 1,602 on 113 of 123: up to 7 m off in Líščie údolie, Hany Meličkovej and Brodská. None of these spots is corrected yet.
- **Pictures: 22** (Gajary 2, Kostolište 4, Jakubov 3, Malacky 4, Trnávka 2, Rača 4, Karlova Ves 3), looked at and deleted; **197 of the 200 of January are used**. Few per place, so most of what follows is a rule drawn from them.
- **Main find:** small houses with flat roofs stood 3 to 5 m too tall, because the survey measured their chimney or aerial. See [Heights](../data/other-places.md#highest-points-of-small-houses).
- **Also right now:** Pivovar 56 in Gajary (one floor under a wide gable, not a cube of three floors) and Skuteckého 46 (its correction had stood in the script without effect); a strip of 148 m in Karlova Ves that stood 97.7 m high; blocks in Malacky and the three boroughs, which follow the rules of [Ružinov and Nové Mesto](#ružinov-and-nové-mesto-2027-01-02); the dormitory Ľudovíta Štúra, dark grey and white with red balconies, not glass.
- **Seen and still different:** blank gable of Športová 70, third floor set back on Borová 2, brick-coloured bays of Javorová, shop front of Sasinkova 1A, yellow side of Karolína, walls in two colours.
- **One more picture, for trying out the tools:** Hlavná 42 in Kostolište, the house of Pizzeria Žaba from the back: turquoise ground floor under the yellow one, a shallow roof, a balcony, and a wall of concrete panels with a brown gate on the road where the game has a lawn. Not corrected yet. **198 of the 200 of January are used.**

## Lamač and Dúbravka (2027-01-02)

- **Metadata sweep (free):** 2,131 panoramas on 132 of 133 streets (none in Kačínska dolina), the newest of May 2025. Beside our streets: Havelkova near (9558, 29873) 12.5 m, Tavaríkova osada near (8094, 32246) 6.7 m, Pri štadióne 5.1 m. Camera in one of our houses: M. Schneidra Trnavského (8529, 31400), Na barine (9213, 29872), Zhorínska (9870, 30550), Plánky (9421, 29485). Not corrected yet.
- **Pictures: 87** (42 of buildings, 45 along streets), and **16** more for the fences of Stupava and Rača, looked at and deleted; **418 of the 1,000 of January are used**. The panorama of each look stands in `scripts/places/lamac.json`.
- **Main find:** of some 2,300 houses only 202 had a fence towards the street. Front gardens that are plots of their own were taken for public verges, lines within a metre of a pavement were cut away, and the aerial photo refused fences that stand there. See [Fences of other places](../data/plot-fences.md#places-other-than-gajary). The rule now holds in all places but Gajary.
- **Also right now:** St Margaret stood with its tower at the wrong end; the ice rink was six flat blocks; the Holy Spirit church had no model; kinds, colours and heights of 30 fences; entrances or garages of 9 buildings; looks of 110.
- **Still different:** hedges and ivy, signs and advertising, blocks in several colours, houses of two colours, heights of some small houses on slopes, steps before the blocks on Bullova.
- **Could not be seen:** Sts Cosmas and Damian and St Rosalia, no panorama close by.

## Devínska Nová Ves and Záhorská Bystrica (2027-01-02)

- **Pictures: 98**: 41 views of Devínska Nová Ves and 29 of Záhorská Bystrica beside the same view in the game, 16 extra ones of landmarks, and 12 more of the four landmarks below; looked at and deleted. **516 of the 1,000 of January are used.** Panoramas stand in `looks` of `scripts/places/devinska-nova-ves.json` and `zahorska-bystrica.json`.
- **Landmarks of Lamač built again.** The user saw that the sail church, St Margaret, the culture house and the ice rink did not match their pictures. Their shapes had been read from one side by eye. Now the position of the camera is fitted from corners the map knows, heights are worked out from the picture, and every model is compared from 3 to 4 sides, 14 views in all.
- **Rules found:** Bystrický potok runs in a pipe under the centre (`piped`, where it dives is **estimated**); houses newer than the survey are white and grey cubes with flat roofs (`newFlat`, 168 houses); low terraces with red tiles were taken for flat roofs (`tiled`, 28 houses); rows of garages were houses with windows (`garages`).
- **Also right now:** the parish church of Záhorská Bystrica with white walls and ochre pilasters, its retaining wall, the fire station with two red doors and its hose tower, the ochre wall at Bratislavská 42, the round bank and the chapel in Eisnerova, the church wall in Hradištná, Kaufland, Lidl and Glavica as halls without windows, looks of about 100 buildings, some 300 fences.
- **Windows measured.** The user pointed out that windows still differed in size and place: they were spread evenly by rule. `streetview_views.py measure` now turns pixels into metres, fitting the camera to known corners first ([how](../../.agents/skills/streetview-check/references/measuring.md)). 50 windows on seven houses came from pictures already taken, none was paid or counted anew: Istrijská (8000001523), the museum, the bistro, 1110397945, 187203803, 282647272 and Hargašova 10. Fits were 1 to 5 pixels off, 7 at Hargašova 10, whose height is **estimated**; 282647272 is scaled to floors of 2.85 m (**estimated**). Found on the way: the office at Istrijská is 11.9 m tall, not 9.2 m, and the ridge at Hargašova 10 ran the wrong way. All other houses keep windows by [rule](../architecture/world-building.md#windows-and-doors).
- **Still different:** trees and hedges in front of most houses are fewer and smaller than in reality; conifers look like leafy trees; blocks in several colours and with balconies that stick out; the bent white roof of the kindergarten; the galleries of Sandberg; gabled porches of the terraces; walls without the rubble of the stone; cemeteries have no graves outside Gajary.

## Stupava and Marianka (2027-01-02)

- **Metadata sweep (free):** Stupava 1,172 panoramas on 137 of 142 streets, Marianka 568 on 52 of 53, the newest of June and May 2025. Beside our streets: Slovenská near (8330, 21297) 14.1 m, Športová near (10683, 24163) 10.9 m, Borinská near (10532, 23959) 8.6 m. Camera in one of our houses: Duklianska near (8299, 21169), Václava Honzu near (8432, 20860), Štúrova near (10295, 24830). None of these spots is corrected yet.
- **Pictures: 117** (114 pairs with the same view in the game, 3 single ones), looked at and deleted; **315 of the 1,000 of January are used**. The panorama of each finding stands under `looks` in `scripts/places/stupava.json` and `marianka.json`.
- **Main find:** again small houses with flat roofs 3 to 6 m too tall, and blocks as tall as the tip of their lift shaft. See [Heights](../data/other-places.md#highest-points-of-small-houses).
- **Also right now:** the Kostka museum stood in a neighbour's garage ([Stupava](../places/stupava.md)); château, hotel Eminent, culture centre, Zemianska kúria, school, both churches and the Calvary chapel; in Marianka the pub, town hall, post office, Holy Well, the car workshop and Kaufland with their signs.
- **Still different:** paved squares with flower tubs and clipped trees are lawns in the game; gardens have hedges where we draw fences; the portal and the railings of the château; balconies let into a wall; gabled dormers of terraces; facades in two colours within one block; shop fronts on Hlavná.
- **Could not be seen:** synagogue, basilica, pilgrims' house and house of mourning stand behind trees. The height of the last, 13.9 m by the survey, was surely a tree; 4.6 m is an **estimate**.
