---
title: "Source: state survey data"
type: source
summary: "Lidar, orthophoto and cadastre of Slovakia, plus Esri and Microsoft data: addresses, licences, credits that must be shown."
updated: 2027-01-01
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

## Esri World Imagery over Gajary

Read from the service on 2026-12-27: zoom 19 is a picture by GKU, NLC of 2020-08-22 with 0.25 m a pixel, good for ridges and outlines; up to zoom 18 it is Vantor of 2024-08-23, coarser, good for colours as they are now. Number 37 on Mládežnícka
has got its red roof between the two. Compare both before calling a colour wrong.

## Other places

Fetched on 2026-12-31 after the user allowed both servers for the cloud session: lidar squares `-600000_-1260000` (Jakubov, west of Kostolište) and `-580000_-1260000` (Malacky, east of Kostolište), and the same cadastre file, where Kostolište is `826626.gml`, Jakubov `821888.gml` and Malacky `835196.gml`. The Slovak grid is converted with PROJ (EPSG:8353 to 4326); at Gajary that agrees with the older fitted formula within a millimetre. For Stupava and Marianka the square `-580000_-1280000` was added. Extracts: `scripts/places/<id>_lidar.json` and `_plots.json`, see [Maps of the other places](../data/other-places.md). For Devín and Devínska Nová Ves (2027-01-01) the square `-600000_-1280000`, and of the cadastre `805301`, `810649`, `806005`, `806099`, `871796` and `805211`.
