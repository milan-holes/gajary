---
title: "Bratislava: Vrakuňa"
type: place
summary: "Both banks of the Little Danube with the forest park, lookout tower, weir and boat-shaped church: what is measured, published or invented, and what is missing."
updated: 2027-01-01
tracks: [src/towns/vrakuna.ts, src/world/places/Vrakuna.ts, src/world/landmarks/Vrakuna.ts, tests/unit/vrakuna.test.ts]
---

# Bratislava: Vrakuňa

8,440 buildings on the map, 80 % with a height from the [lidar](../data/other-places.md). Streets and outlines were laid over the aerial photo and agree; no picture from the street was looked at. Until 1948 the village was called Verekne; it is part of Bratislava since 1 January 1972 ([Wikipedia](https://sk.wikipedia.org/wiki/Vraku%C5%88a)).

| Place | Known | In the game |
|---|---|---|
| Little Danube | Some 26 m wide, outline from the map | Level 129.7 m and banks of 2 to 4 m **estimated** from the coarse model of the ground, depth a **guess** |
| Church of the Name of Mary | New church attached 1994 to one of 1879, consecrated 9 September 1995 ([Wikipedia](https://en.wikipedia.org/wiki/Church_of_the_Virgin_Mary,_Vraku%C5%88a)) | Outline, top of 18.4 m, white roof with a strip and a dome of glass seen from the air; its slope, windows and doors **estimated** |
| Lookout tower | Wood, six floors, 16 to 17 m, opened at the end of 2018 ([visitbratislava.com](https://www.visitbratislava.com/places/vrakuna-forest-park/), [Bratislavské noviny](https://www.bratislavskenoviny.sk/aktuality/vrakuna/53244-foto-a-video-otestovali-sme-vyhlad-z-rozhladne-vo-vrakuni)) | Place **estimated** from a grey square beside the path in the aerial photo; posts and stairs **estimated** |
| Blue bridge | Footbridge on the map, hanging and blue by description ([medvedkudajlabku.sk](https://medvedkudajlabku.sk/lesopark-vrakuna/)) | Course measured; gates and cables **estimated** |
| Weir by Hradská | Seen from the air: seven fields, frames, two huts | Heights **estimated**; anglers **invented** |
| Dance centre, Železničná 14 | The folk ensemble Dopravár rehearses there | Room, rehearsal and everybody **invented** |
| Library and children's centre, Bodvianska 4 | Address published | Which door, and the inside, a **guess** |
| Pubs pod Lipami and U Paroháčov | On the map | House of the second is a **guess** (nearest low one); insides **invented** |
| ŠK Vrakuňa | Founded 1939 ([Wikipedia](https://www.wikipedia.com/wiki/%C5%A0K_Vraku%C5%88a)) | Pitch measured; people **invented** |

**First mention:** the [state portal](https://www.slovensko.sk/sk/lokality/_239b77e6-9e5a-4dfd-ae28-689a90af66c8) says 1279, Wikipedia names both 1279 and 1290. **Size of the forest park:** 7.5 or 11.9 ha by source. Not settled; the game names neither.

**Petrol station on Hradská:** the older map data say Slovnaft, the list of places Orlen. Orlen holds here because that list is the newer one; not checked on the spot.

Two footbridges over Kazanská were in the lidar but are gone in the newer aerial photo, where there are zebra crossings; `pieces` in `scripts/places/vrakuna.json` takes them out.

Ways in: three roads from [Ružinov](ruzinov.md), three from [Trnávka](trnavka.md), eight from [Podunajské Biskupice](podunajske-biskupice.md), bus 67, and the train from [Nové Mesto](nove-mesto.md).

## Missing

- The pumptrack, playgrounds and the buffet of the forest park as models; the beach courts at Bodvianska.
- The roof of the Shell on Hradská, which shares one outline with its shop.
- Trams do not exist here. The motorway runs on [bridges](../architecture/bridges.md).
