---
title: "Source: Street View audit"
type: source
summary: "docs/STREETVIEW_AUDIT.md, the record of all accuracy work up to 2026-12-25; how to read it, and where it contradicts itself."
updated: 2026-12-25
tracks: [docs/STREETVIEW_AUDIT.md]
---

# Source: Street View audit

[docs/STREETVIEW_AUDIT.md](../../docs/STREETVIEW_AUDIT.md) is the working log of 2026-12-22 to 2026-12-25, written by several agents. It is digested into
this wiki and closed: new findings go into the wiki, the file stays as the record. Code comments point to it, so do not move it.

**How to read it:** the newest sections stand at the top and win. Sections 0 to 4 (street matrix, checklists, roadmap) are the oldest.

## Contradictions and what holds

| Topic | Older claim | What holds |
|---|---|---|
| To-do boxes in section 3 | All unticked | Most were built in "phase 2"; the remaining ones are in [Open gaps](../open-gaps.md) |
| "85 % match" and similar | Given per street | Rough impressions, superseded by [Real or guessed](../reality-status.md) |
| Field of view of the pictures | 90° horizontal | 90° **vertical** |
| Direction of three pictures | East or south | West (270°): `1-maja-02`, `tovarenska-01`, `sportova-15` |
| 1. mája | Hedges in the north only | Open lawns on both sides in the picture |
| Building source | OSM plus 387 Microsoft footprints | [Lidar](../data/buildings.md), 131 OSM, 80 detections |
| Number of buildings | 3,471, of which 3,260 lidar | 3,474, of which 3,263 lidar (map file of 2026-12-25) |
| Fences | Generated between houses | [Cadastre lines](../data/plot-fences.md) |
| Block of flats by the culture house | Three storeys | Open: the builder has a white four-storey block, 11.6 m |
| "Remaining pictures need to be taken by hand" | A next step | The user has ruled it out ([Decisions](../decisions.md)) |
