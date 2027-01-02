---
title: "Bratislava: Devín"
type: place
summary: "The castle built wall by wall from the lidar, its rock, the Maiden Tower, currant wine, the lookout tower on Devínska Kobyla: what is measured, published or invented, and what is missing."
updated: 2027-01-01
tracks: [src/towns/devin.ts, src/world/places/Devin.ts, src/world/landmarks/Devin.ts, src/world/landmarks/DevinWalls.ts, src/world/landmarks/Crag.ts, scripts/build_devin_castle.py]
---

# Bratislava: Devín

One of the [boroughs](../guides/bratislava.md), where the Morava runs into the Danube, south of [Devínska Nová Ves](devinska-nova-ves.md). 2,708 buildings, 82 % with a height from the [lidar](../data/other-places.md); ground from 134 to 503 m above the sea. No picture from the street was looked at. Vines stand in 24 of 33 vineyards, in the direction their rows have in the aerial photo.

## The castle

The state lidar took 17 of its walls for sheds and factories. That mistake is the best source there is: each piece has its height and its foot above the sea.

| Part | Known | In the game |
|---|---|---|
| Walls | 42 outlines of OpenStreetMap, heights from the lidar pieces over them | `DevinWalls.ts`, written by `build_devin_castle.py`. Walls without a piece are 2 m high, which stones are missing, windows and colour are a **guess** |
| Rock | 25 points of ground below the lidar pieces, 140 to 204 m; peak of 209 m and caves in OpenStreetMap | `heights` in `devin.json`; feet of the cliff **estimated** at 139 to 142 m. Bare stone is drawn where the slope is over 85 % (`crag`), its roughness is a **guess** |
| Maiden Tower | On the map; top 178 m above the sea by the lidar | Round tower of 11 m, battlements seen in pictures, their number a **guess**. Its legend is only hinted at |
| Well | 15th century, up to 55 m deep ([leaflet](https://www.visitbratislava.com/wp-content/uploads/2019/10/4DL_devin_EN_2023_aug.pdf)) | Ring by the aerial photo, winch **invented** |
| Ruin | Blown up by Napoleon's troops in 1809 ([Wikipedia](https://en.wikipedia.org/wiki/Dev%C3%ADn_Castle)); upper castle open again since 2017 ([TASR](https://www.teraz.sk/bratislavsky-kraj/bratislava-po-takmer-deviatich-rokoch-j/258200-clanok.html)) | One can walk up to the terrace |
| Exhibition | Building on the map, lidar height over it up to 13.8 m | Room, height 9.5 m **estimated**, inside **invented** |

## Elsewhere

| Place | Known | In the game |
|---|---|---|
| Church of the Holy Cross | Probably 13th century ([ancient-history-sites](https://www.ancient-history-sites.com/?p=203029), weak); tower 36.1 m, choir 14.8 m | Model; cap and windows **estimated** |
| Currant wine | Made again, festival in September ([Spectator](https://spectator.sme.sk/c/20210474/devins-currant-wine-is-back.html)) | Stall on the square and a tasting in the restaurant, **invented** |
| Lookout tower | 21 m, seven platforms, 112 steps, opened in July 2020 in a former missile base ([TASR](https://www.teraz.sk/bratislavsky-kraj/na-vyhliadkovej-vezi-na-devinskej-koby/482902-clanok.html), [archiweb](https://www.archiweb.cz/en/b/vyhliadkova-veza-na-devinskej-kobyle)) | Model; flights of stairs **estimated**, plywood rocket **invented** |
| Restaurant Devín | On the map | Door and inside **invented** |

Line 29 comes from Most SNP by way of [Karlova Ves](karlova-ves.md) and goes on to Devínska Nová Ves. Between the maps of Karlova Ves and Devín 1.15 km of Devínska cesta are left out.

## Not done

- The memorials below the castle and the Iron Curtain: real people died here, so there is no joke and for now nothing at all.
- The amphitheatre (the lidar sees only trees), the quarry, the animal cemetery.
- Trees on steep slopes lean, because each corner of them is lifted by the ground under it.
