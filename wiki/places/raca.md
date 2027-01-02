---
title: "Bratislava: Rača"
type: place
summary: "Village of wine growers with vineyards in rows, culture house, brewery and the railway museum: what is measured, published or invented, and what is missing."
updated: 2027-01-02
tracks: [src/towns/raca.ts, src/world/places/Raca.ts, src/world/landmarks/RailMuseum.ts, src/world/Vineyards.ts, scripts/vineyard_rows.py, tests/unit/raca.test.ts]
---

# Bratislava: Rača

Borough under the Little Carpathians, on a map of its own. 10,468 buildings, 81 % with a height from the [lidar](../data/other-places.md). Four pictures from the street were [looked at on 2027-01-02](../sources/street-view.md#gajary-malacky-kostolište-jakubov-trnávka-rača-karlova-ves-2027-01-02).

| Place | Known | In the game |
|---|---|---|
| Vineyards | 228 ha on the map, many pieces with their own names | Outlines measured. `vineyard_rows.py` reads from the aerial photo which way the rows run; 168 of 211 pieces show it clearly and get vines, the others are overgrown or unclear and stay bare. Distance of rows (2.5 m) and height **estimated** |
| Vintage feast | Second weekend of September, parade led by Bacchus to the amphitheatre in Knižková dolina ([press release](https://staryweb.raca.sk/data/att/8751.pdf)) | Stage and curved benches traced from the aerial photo, people and tasks **invented**; it is always on |
| Frankovka | Privilege of Maria Theresa for the wine, 1767 ([Rača](https://staryweb.raca.sk/5149-en/viticulture-and-winemaking)) | Writing on barrels and wall |
| Kolonič manor | Cultural monument ([e-obce](https://www.e-obce.sk/obec/bratislavaraca/3-kulturne_dedicstvo.html)) | Plain rectangle with a gable roof, height **estimated**; the wine room in it is **invented**, the real Račianska vinotéka is elsewhere |
| German culture house | Built 1939 by a wine growers' cooperative with press house, inn and hall; now also the library ([archinfo.sk](https://archinfo.sk/app/cmsSiteBoxAttachment.php?ID=1011)) | Three wings traced, hip roofs, heights **estimated** from photo and lidar; inside **invented** |
| Brewery U Ábela | Since 2017, beers Frajmark and Račišdorfer ([one source](https://www.zlavomat.sk/podnik/38686-pivovar-u-abela)) | Names of the beers; inside **invented** |
| Railway museum | In the depot Bratislava East, 15 April to 15 October; engines 310.433 of 1896 and 486.007 of 1936 ([visitbratislava.com](https://www.visitbratislava.com/places/bratislava-east-railway-museum/), [TASR](https://www.teraz.sk/bratislavsky-kraj/v-prvy-parny-den-cakaju-navstevn/956284-clanok.html)) | Turntable 25 m across measured; engines simplified models, their colours and places a **guess**. The exhibition in the water tower is known to exist, its things are **invented** |
| Restaurant Peklo ("Hell") | On the map | Inside **invented** |
| Three churches | Saints Philip and James: 1390, rebuilt 1629 and 1732; Lutheran: 1834 to 1835, rebuilt 1905 | Axes read off the aerial photo, tops 29.5, 26.4 and 14.3 m from the lidar; eaves, caps and windows **estimated** |

Ways in: Račianska from [Koliba](koliba.md), a street from [Trnávka](trnavka.md), three from [Vajnory](vajnory.md), bus 52 to Vajnory, tram 3 ([Trams](../architecture/trams.md)), and the train at Bratislava-Rača. Which track the real trains take is a **guess**. Račianska crosses the edge in two carriageways 16 m apart; one exit serves both, the other ends at the police on the side of Koliba.

Vines are drawn only within 130 m of the player, as copies of one piece of hedge; nobody bumps into them. They take the colour of the season with the leaves of the trees. Hills and far houses: [Hills](../architecture/hills-and-skyline.md).

## Missing

- The forests above the vineyards.
- Rooms of the national hockey stadium and the football ground.
