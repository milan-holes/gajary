---
title: "Source: Google Street View"
type: source
summary: "16 stored pictures and 932 camera positions of July 2026: how they may be used, how to measure in them, what they cannot tell."
updated: 2026-12-25
tracks: [references/streetview/manifest.json, references/streetview/dense-manifest.json, scripts/plan_streetview_frames.py, scripts/capture_streetview_frames.mjs, scripts/fetch_dense_gsv_metadata.py]
---

# Source: Google Street View

- `references/streetview/manifest.json`: 155 planned views, 16 of them stored in `frames/` (not in git, never shipped).
- `references/streetview/dense-manifest.json`: 932 camera positions every 15 m with dates, no pictures. Good for checking street lines.

## Rules

Google refuses automated browsers. That is not worked around: no scraping, no bulk download, and `capture_streetview_frames.mjs` is not run
again. Live viewing in the game with the user's own key is fine. For streets no open alternative exists: KartaView and Panoramax
had nothing for Gajary on 2026-12-24. An earlier version said the same of Wikimedia Commons; that was wrong, it has [photos of the church](web-pictures.md).

## Measuring in the pictures

- The field of view of 90° is **vertical**. With that, the stored positions are right and the map outlines fall on the houses.
- `1-maja-02`, `tovarenska-01` and `sportova-15` look west.
- Points on the ground are exact to about 1 m near the camera and several metres beyond 20 m.
- What was read from them sits in the builder's lists: [Pipeline](../data/pipeline.md). Per street: [Streets](../places/streets.md).

## What was learned from comparing (2026-12-25)

Still different: window sizes and spacing, shrubs, paving of driveways, wooden or concrete poles, chimneys, parked cars.
