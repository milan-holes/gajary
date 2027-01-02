---
title: "Open gaps"
type: overview
summary: "What is known to be missing or wrong, checked against the code, and which questions only the user can answer."
updated: 2027-01-02
---

# Open gaps

The old to-do lists in the [audit](sources/streetview-audit.md) are mostly done, although their boxes are still unticked. This list
was made by searching the code for each item on 2026-12-25; "no trace" means the search found nothing.

## Real things not in the game

| Thing | Where | Known from |
|---|---|---|
| Signs of small firms, some with family names (those stay out) | Záhorácka, Štefánikova, Štúrova | Audit; the exact houses are not known |
| Real look of the harbour and boathouse at the Morava | About (-4362, 176) | Web search; no picture found |
| Where the autocross was held | Not known to us | Gajarské noviny 1-2/2015 |
| Wall painting | Pivovar, near (-1091, 287) | OSM; no picture of it |
| Grass-block parking and hardened verge by the school pavement (2026) | School | Municipality |
| Outdoor classroom of the kindergarten (2025) | Kindergarten | Municipality |
| Teaching trail "Jantárová cesta", 175 m with 4 boards (2025) | Place not known to us | Municipality |

## Weak spots of what is there

- [Kostolište, Jakubov, Malacky, Stupava and Marianka](data/other-places.md): walls, windows and kinds of fence are guessed, and houses newer than the lidar have estimated heights; few pictures from the street were looked at. Rooms exist only in the places the user named; those found since but not built are listed under [Malacky](places/malacky.md#found-not-built-yet), [Kostolište and Jakubov](places/kostoliste-jakubov.md), [Stupava](places/stupava.md#found-not-built-yet) and [Marianka](places/marianka.md#found-not-built-yet). What still differs in Stupava and Marianka is listed under [Street View](sources/street-view.md#stupava-and-marianka-2027-01-02).
- Bratislava: all 17 [boroughs](guides/bratislava.md) are built. In [Záhorská Bystrica](places/zahorska-bystrica.md), [Lamač with Dúbravka](places/lamac.md), [Karlova Ves](places/karlova-ves.md), [Devín](places/devin.md), [Devínska Nová Ves](places/devinska-nova-ves.md), [Koliba](places/koliba.md), [Nové Mesto](places/nove-mesto.md), [Ružinov](places/ruzinov.md), [Trnávka](places/trnavka.md), [Rača](places/raca.md), [Vajnory](places/vajnory.md), [Vrakuňa](places/vrakuna.md), [Podunajské Biskupice](places/podunajske-biskupice.md), [Jarovce](places/jarovce.md), [Rusovce](places/rusovce.md), [Čunovo](places/cunovo.md), [Staré Mesto](places/stare-mesto.md) and [Petržalka](places/petrzalka.md) fronts of the old town are plain. [Staré Mesto and Petržalka](sources/street-view.md#staré-mesto-and-petržalka-2027-01-01) , [Ružinov and Nové Mesto](sources/street-view.md#ružinov-and-nové-mesto-2027-01-02) [Lamač with Dúbravka](sources/street-view.md#lamač-and-dúbravka-2027-01-02) and [Devínska Nová Ves with Záhorská Bystrica](sources/street-view.md#devínska-nová-ves-and-záhorská-bystrica-2027-01-02) were compared with Street View, which also lists what still differs there; [Trnávka, Rača and Karlova Ves](sources/street-view.md#gajary-malacky-kostolište-jakubov-trnávka-rača-karlova-ves-2027-01-02) only with nine pictures; the other 7 maps of boroughs were not, and their blocks still have the plaster of village houses. Cemeteries have graves only in Gajary; elsewhere they are lawns. Streets that lie beside the camera in Rača, Karlova Ves and Malacky are listed there. Roads, trams and footbridges pass over each other since 2027-01-01 ([Bridges](architecture/bridges.md)); still on the ground are railways over streets, dug underpasses and the 78 crossings whose ramps found no room. Of Ružinov the refinery Slovnaft, Vlčie hrdlo and the eastern half of the airport are on no map. The second channel and the lower end of the wild water in Čunovo cannot be rafted. The floodplain woods, Lieskovec and the trail Biskupické luhy lie south of the map of Podunajské Biskupice.
- Fences towards the street outside Gajary follow a [rule](data/plot-fences.md#places-other-than-gajary) checked in Lamač, Stupava and Rača only; their kind is a guess nearly everywhere, and a hedge is hardly ever drawn where one stands.
- Streets in the centre of Bratislava whose pavements are mapped tight beside the carriageway have no [parked cars](architecture/shopping-centres.md#cars-at-the-kerb): traffic cannot pass a car standing on it.
- The test "takes a Bolt taxi" failed once on 2027-01-02 (the player stole the taxi instead of riding in it) and passed over 110 repeats; the cause is not known. It now reports the stars and the route.
- Some forest roads west of Gajary, more than 2.5 km out, are not joined to the others: from there the navigator finds no route.
- Windows, doors, chimneys, kinds and colours of fences nearly everywhere: only 16 street pictures exist, so a rule decides, not a look at the house. See [Street View](sources/street-view.md).
- Small differences still seen beside the 16 pictures: the half-hipped roof of the health centre, the porch of COOP on Hlavná, plants and
  dormers in detail, glass that looks darker than in the photos.
- Štúrova, eastern Záhradná and Štefánikova: the street lines fit the camera positions worst.
- West of the bus terminus no street picture exists at all, and wall heights are less certain. See [Buildings](data/buildings.md).
- 73 fence openings are only the shortest way in, not real gates. See [Pipeline](data/pipeline.md#the-west-quarter).
- Online, traffic, villagers and minigames are each player's own; a server with many players at once has not been measured. See [Online play](architecture/online.md).
- Benches of the gossipers, places of the doorbells and who is at home are invented.
- Width and depth of the canals are guessed.
- Two crossing fences and eight doubled ones are left of 266. See [Plot fences](data/plot-fences.md).
- Height of the church tower: 50 m from a photo, 60 m on the municipal board. See [Pictures on the web](sources/web-pictures.md).
- Installing the game has not been tried on a real phone. See [Offline app](architecture/offline-app.md).
- Frame rate on a real phone or a real desktop graphics card has never been measured, only [draw calls](architecture/rendering-performance.md).
- 32 of about 2,000 sheds and annexes stand so close to other buildings that their door leads into a gap one cannot stand in; 22 more behind a fence. 26 houses have two windows or fewer, because their free walls are short.

## Questions for someone who knows Gajary

- Which houses on 1. mája and Mládežnícka still look wrong, and how? Roofs of ten on Mládežnícka were corrected from the air on 2026-12-27; garages and gates follow [the paving seen from the air](data/ways-in.md), windows and colours are still by rule, as only [two corners](places/streets.md#the-two-photographed-corners) are on a picture. The report button in the game writes down the place.
- What does the [church](places/enterable-buildings.md#the-church) look like inside, and U Čermáka and Pizzeria Kino? What does the terrace of U Čermáka look like from the street? On which days is the [market](places/home-market-fields.md#market), and what is sold?
- Is a [zabíjačka, a contest of the firemen or the blocking of the road at a wedding](places/more-feasts.md) kept in Gajary, when, and how?
- What does the [shooting range](places/shooting-range.md) look like today? The pictures end in 2016.
- Do the words of [Záhoráčtina](sources/zahorie-dialect.md) sound right?
- Which fish are caught in Špek and Habán, and are there storks, geese or other animals one should meet?
- How do the [school](places/school.md), the COOP shops and the culture house look inside? Which wing of the school is for which level, and has the rebuilding of its sports ground tendered in June 2026 been done?
- Is there a footbridge at the eastern end of the dam at [Špek](places/spek.md)?
- How do the culture house, Dom smútku and the Matelko pub look inside? The [layouts](places/enterable-buildings.md) are invented.
- Is "Habán" the two ponds in Pivovar (OSM calls them so), or did you mean another place?
- Do the recorded sounds fit, and is any of them too loud? Nobody has listened to all of them in the game.
- Do real friends get together through PeerJS, and do real YouTube videos play? Both were only tried with stand-ins.
- What kind of fence do the school, the kindergarten and the tennis court have, and where are the gates?
- Is the white block of flats beside the culture house three or four storeys high? The audit says three, the map data four.
- What does [FUČO](places/village-days.md#fučo-barber-studio) look like inside, and which other shops on the map are gone? When is [mass](places/village-days.md#sunday) on Sunday?
- Which windows and doors are typical on a street no picture shows?
