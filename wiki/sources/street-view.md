---
title: "Source: Google Street View"
type: source
summary: "16 stored pictures, 932 camera positions of July 2026, and free-tier-only Street View API validation rules."
updated: 2027-01-01
tracks: [references/streetview/manifest.json, references/streetview/dense-manifest.json, scripts/plan_streetview_frames.py, scripts/capture_streetview_frames.mjs, scripts/fetch_dense_gsv_metadata.py, scripts/streetview_check.py, src/ui/StreetView.ts]
---

# Source: Google Street View

- [`scripts/streetview_check.py`](../../scripts/streetview_check.py) compares any place at no cost: `streets <id>` asks only the free Metadata API (coverage, dates, cameras beside our streets or inside our houses), `look` fetches one picture to look at and stops by itself at 200 a month. Written 2027-01-01 and tried only against made-up answers: no key could be read in that session, so Stupava, Marianka and Bratislava are still not compared.
- `references/streetview/manifest.json`: 155 planned views, 16 of them stored in `frames/` (not in git, never shipped).
- `references/streetview/dense-manifest.json`: 932 camera positions every 15 m with dates, no pictures. Good for checking street lines.

## Rules (free usage tier only)

Google refuses automated browsers. That is not worked around: no scraping, no bulk download, and `capture_streetview_frames.mjs` is not run
again.

Official Google Maps Platform API calls using `VITE_GOOGLE_MAPS_API_KEY` from `.env` / `.env.local` (never printed, copied or committed) are
allowed strictly within Google's free tier (per-SKU free caps, \$0 spend):

- **Maps Embed API** (`/maps/embed/v1/streetview`, used in [`src/ui/StreetView.ts`](../../src/ui/StreetView.ts)): free and unlimited for live viewing and in-game report comparison.
- **Street View Metadata API** (`/maps/api/streetview/metadata`, used in [`scripts/fetch_dense_gsv_metadata.py`](../../scripts/fetch_dense_gsv_metadata.py)): free and unlimited for road alignment checks, coverage checks, `pano_id` and capture dates.
- **Street View Static API** (`/maps/api/streetview` images, Essentials SKU): 10,000 free requests/month (paid after cap). Use only for targeted, hard-capped ephemeral spot-checks (always call `/metadata` first; keep dev audits well below the cap, e.g. ≤ 200 calls per audit, leaving headroom for live players). Per Google Maps Platform ToS, never save, cache, commit or ship Static API images — record only `pano_id` and derived factual notes (storeys, roof shape, colours, fences, signs). Setting a hard daily quota cap in Google Cloud Console is recommended as a safety net.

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
