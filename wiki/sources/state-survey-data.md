---
title: "Source: state survey data"
type: source
summary: "Lidar, orthophoto and cadastre of Slovakia, plus Esri and Microsoft data: addresses, licences, credits that must be shown."
updated: 2026-12-25
---

# Source: state survey data

| Data | From | Licence, credit | Used for |
|---|---|---|---|
| Lidar roofs | Freemap Slovakia, `https://download.freemap.sk/lidar-budovy/` | CC BY, "LLS: ÚGKK SR" | [Buildings](../data/buildings.md) |
| Surface and terrain height | Freemap tiles, zoom 15 | the same | Mean roof heights |
| Orthophoto | State orthophoto mosaic | "Ortofotomozaika SR, GKÚ, NLC" | Roof colours, street lines, beds, graves, pitch, gates |
| Cadastral plots, register C | `https://opendata.skgeodesy.sk/static/INSPIRE/Cadastral_parcels/BratislavskyC.zip`, file `814482.gml` | CC BY 4.0, "ÚGKK SR" | [Plot fences](../data/plot-fences.md) |
| Esri World Imagery | Tiles, loaded by the browser | "Esri World Imagery" | Ground picture, trees, first roof colours |
| Microsoft Building Footprints | Slovakia tile 120231000, release 2026-02-03 | Credit with link | 79 outbuildings no other source has |

All credits stand on the start screen (`.splash-credits` in `index.html`) and have to stay there. So does the credit for
[OpenStreetMap](openstreetmap.md).

- The cadastre's web services were down (HTTP 503) on 2026-12-25; the zip file above worked.
- Lidar square `-600000_-1260000.geojson` (Slovak grid, EPSG:8353) gave the 276 roofs of the west quarter on 2026-12-25.
- The lidar survey is older than some houses: 145 buildings are newer and come from OSM.
- The large downloads are not in the repository, only the extracts in `scripts/*.json`.
