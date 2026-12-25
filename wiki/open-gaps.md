---
title: "Open gaps"
type: overview
summary: "What is known to be missing or wrong, checked against the code, and which questions only the user can answer."
updated: 2026-12-25
---

# Open gaps

The old to-do lists in the [audit](sources/streetview-audit.md) are mostly done, although their boxes are still unticked. This list
was made by searching the code for each item on 2026-12-25; "no trace" means the search found nothing.

## Real things not in the game

| Thing | Where | Known from |
|---|---|---|
| Signs of small firms, some with family names (those stay out) | Záhorácka, Štefánikova, Štúrova | Audit; the exact houses are not known |
| Wall painting | Pivovar, near (-1091, 287) | OSM; no picture of it |
| Grass-block parking and hardened verge by the school pavement (2026) | School | Municipality |
| Bicycle shelters with planted roofs at the school (2023, 2025) | School | Municipality |
| Outdoor classroom of the kindergarten (2025) | Kindergarten | Municipality |
| Teaching trail "Jantárová cesta", 175 m with 4 boards (2025) | Place not known to us | Municipality |

## Weak spots of what is there

- Windows, doors, chimneys and fence types nearly everywhere: only 16 street pictures exist. See [Street View](sources/street-view.md).
- Štúrova, eastern Záhradná and Štefánikova: the street lines fit the camera positions worst.
- West of the bus terminus no street picture exists at all, and wall heights are less certain. See [Buildings](data/buildings.md).
- 73 fence openings are only the shortest way in, not real gates. See [Pipeline](data/pipeline.md#the-west-quarter).
- Installing the game has not been tried on a real phone. See [Offline app](architecture/offline-app.md).
- Frame rate on a real phone has never been measured, only [draw calls](architecture/rendering-performance.md).
- The test tools live outside the repository and can vanish. See [Testing](guides/testing.md).

## Questions for someone who knows Gajary

- How do the culture house, Dom smútku and the Matelko pub look inside? The [layouts](places/enterable-buildings.md) are invented.
- Is "Habán" the two ponds in Pivovar (OSM calls them so), or did you mean another place?
- What kind of fence do the school, the kindergarten and the tennis court have, and where are the gates?
- Is the white block of flats beside the culture house three or four storeys high? The audit says three, the map data four.
- Which windows and doors are typical on a street no picture shows?
