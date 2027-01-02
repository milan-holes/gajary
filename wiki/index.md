# Wiki index

Made by `python3 scripts/wiki.py index` from the frontmatter of the pages; do not edit by hand.
Rules: [AGENTS.md](../AGENTS.md). History: [log.md](log.md).

## Start here

- [Decisions](decisions.md): What the user asked for or ruled out, and technical choices with their reasons. Read before proposing something new.
- [Open gaps](open-gaps.md): What is known to be missing or wrong, checked against the code, and which questions only the user can answer.
- [Overview](overview.md): What the game is, how the parts fit together, and which page to open for which task.
- [Real or guessed](reality-status.md): For every kind of thing in the village: measured, observed, estimated or guessed, with source and typical error.

## How the game works

- [Own character and dances in the street](architecture/avatar-and-dances.md): The editor for the player's body, hair and clothes, how a look is written down and sent, and the 19 dances on one key.
- [Bridges and the second level](architecture/bridges.md): How motorways, trams and footbridges pass over other streets: where the levels come from, how the ramps are worked out, and how movers know on which level they are.
- [Bus line 260](architecture/bus-line-260.md): The red Arriva buses 260, 240, 299, 216, 93, 37, 29, 44, 50, 52, 61, 67, 90 and 91 through all places: real stops and streets, the closed driving path, riding along, stopping for people, overtaking, and what is simplified.
- [Drivers, tractors and fire engine](architecture/drivers.md): People at the wheel, how they lose their temper with somebody in the road, people run over by a running player, the Zetor and New Holland tractors, and the fire engine.
- [Na férovku](architecture/fair-fight.md): The fight one against one seen from the side or through one's own eyes: how it starts, blows and combos, opponents, camera, buttons on a phone, and what stands still meanwhile.
- [Professional footballer and the league](architecture/football-career.md): Contract with ŠK Gajary, Sunday matches against the real clubs of the VII. liga, training, bench after drinking, and how the real table is fetched.
- [The helicopter](architecture/helicopter.md): The stolen helicopter at the airport: how it flies, what stops it, how it reaches the next borough, and what all the rest of the game must leave alone while the player is in the air.
- [Hills and far houses](architecture/hills-and-skyline.md): How a flat world gets real hills on the way to the screen, where the heights come from, and how the neighbouring borough stands on the horizon.
- [Interface, touch and languages](architecture/interface.md): Look of the interface, HUD and map, settings window, on-screen gamepad, phone layout, Slovak and English texts, comparison view, keys.
- [Jobs: pizza, refuse and weeds](architecture/jobs.md): Three jobs one can start and stop at any time: pizza from the Kino on a moped, emptying real households' bins into a bin lorry, and clearing weeds with a brush cutter.
- [Minigames, beer, gates and gossipers](architecture/minigames.md): Last beer standing, Need for Tractor, autocross, drinking and blurred vision, gates that open, doorbells, and the old ladies on the benches.
- [Swimming, fishing and animals](architecture/nature.md): Ponds one can swim and fish in, fish, stray dogs, chickens, pigeons, swallows and ducks, and the wild animals of the woods: rules, places, drawing cost, and what is invented.
- [Installed app, offline play and updates](architecture/offline-app.md): How a build stores itself on the device, how updates are downloaded and applied, what still needs the internet, how to test it.
- [Online play](architecture/online.md): How players see, meet, hit and write to each other, groups, the counter, what the server stores about them, kick and ban, hosting, limits, and how visits are counted.
- [People, missions, football, sound](architecture/people-and-play.md): Player's character and name, villagers, joggers, drunks in the park and after midnight, fights, the arrest, the five missions and how they are stopped or skipped, service zones, the football match, and sound with the own playlist.
- [Twenty-four maps and the way between them](architecture/places-and-travel.md): Six towns and villages and the 17 boroughs of Bratislava: one map each, one file for what is true of one place only, and how the player gets from one to another by road, bus, train, map and list.
- [Pub games, and playing with friends](architecture/playing-with-friends.md): Faraón, chess, darts, oko and the pictures of the cards at U Čermáka, and how faraón, chess, football and the fire attack are played with friends straight between browsers: rules, rooms, limits, privacy.
- [Railway in Malacky and Bratislava](architecture/railway.md): Tracks, platforms, wires, trains one can board and be hit by, and the bridge of Na Brehu over line 110.
- [Rendering and performance](architecture/rendering-performance.md): Baking into cells, distance levels, quality presets, ground photo, day and night, and measured draw calls.
- [Saved game, reputation, courting, election](architecture/reputation.md): What is kept between two visits, what the village thinks of the player and what that changes, the dance in the hall, the parents, and how one becomes mayor.
- [Runtime and main loop](architecture/runtime.md): How the page starts, what main.ts owns, the frame loop, keys, saving of settings, and names the test harness relies on.
- [Kerb parking, shop windows and shopping centres](architecture/shopping-centres.md): What fills the boroughs of Bratislava: thousands of parked cars that cost nearly nothing, glass fronts of shops, seven shopping centres with escalators, and the car parks under them.
- [Backpack: skateboard, roller skates, drone](architecture/skate-and-drone.md): What the player carries about: tricks on wheels and the ramps by Hlavná, and a camera drone with pictures for the municipality. What is real and what is invented.
- [Trams of Bratislava](architecture/trams.md): Lines 1, 3, 4 and 9: where tracks and stops come from, how the way of a line is found, riding, driving, the tunnel under the castle, and what is guessed.
- [Vehicles](architecture/vehicles.md): Vehicle kinds, models near and far, traffic and overtaking, solid bodies, sinking, how one sits on two wheels, villagers on bicycles and scooters, stealing, the tank, boats, autocross cars, vintage cars, taxis, the view from the driver's seat, and how parked vehicles are placed.
- [Weather and seasons](architecture/weather.md): Rain, snow, clouds and the seasons: when each comes, how snow is laid over every surface, which material flag keeps it off, and what is guessed.
- [Ice, daily life and the kľakanica](architecture/winter-and-night.md): Frozen ponds with skating and hockey, anglers, school children, people with a bottle at night, and the kľakanica: when each is there, where, and what is invented.
- [World building](architecture/world-building.md): How map data becomes roads, houses, fences, signs and colliders; which file draws what; how collisions and floors work.

## Map data

- [Buildings from lidar](data/buildings.md): How outlines, roofs, wall heights and colours are derived, how exact they are, and known faults.
- [Map file format](data/map-format.md): What is in public/data/gajary-map.json: lists, counts, special values, and id ranges of buildings.
- [Maps of the other places](data/other-places.md): How build_place.py and place_survey.py make the maps of all places but Gajary, and what in them is measured, estimated or guessed.
- [Data pipeline](data/pipeline.md): Which script makes which file, in which order to run them, what they need, and which inputs are hand-made.
- [Plot fences from the cadastre](data/plot-fences.md): Where fence and garden wall lines come from, how phantom fences are pruned, how gates and doors are decided, and how Street View overrides work.
- [Garages, gates and paths](data/ways-in.md): How garages, gates through houses, driveways and doors on the street are read off the aerial photo, what is only estimated, and how to correct one.

## Places in Gajary

- [Cemetery](places/cemetery.md): Village cemetery on Levárska: 1,186 graves measured from the air, paths, wall, gates, opening hours; the Jewish cemetery.
- [Bratislava: Čunovo](places/cunovo.md): Smallest borough with the dam, the wild water centre and the gallery Danubiana: levels of the waters, what is measured, published or invented, and what is missing.
- [Bratislava: Devín](places/devin.md): The castle built wall by wall from the lidar, its rock, the Maiden Tower, currant wine, the lookout tower on Devínska Kobyla: what is measured, published or invented, and what is missing.
- [Bratislava: Devínska Nová Ves](places/devinska-nova-ves.md): Station, cycle bridge over the Morava, Sandberg, Croatian museum, two pubs and the car works: what is measured, published or invented, and what is missing.
- [Buildings you can enter](places/enterable-buildings.md): Church, U Čermáka, Pizzeria Kino, the house one can buy, COOP shops, school, culture house, Dom smútku, Matelko and the football ground: what is known about the inside, what is invented, how rooms are built.
- [Own house, flat, market and fields](places/home-market-fields.md): The house in Pivovar and the flat by the community hall one can buy, sleeping, eating and television, the market by the community hall, and ploughing, sowing and reaping with a tractor.
- [Bratislava: Jarovce](places/jarovce.md): Village of Croats by the Austrian border with its church, culture house and Krampuses, and the new estate towards Petržalka: what is measured, published or invented.
- [Bratislava: Karlova Ves](places/karlova-ves.md): Zoo, dormitories, television tower, botanical garden, the arm of the Danube and Dlhé diely: what is measured, published or invented, and what is missing.
- [Bratislava: Koliba](places/koliba.md): Kamzík with the television tower and the chairlift, Kramáre, film studios and vineyards: what is measured, published or invented, and what is missing.
- [Kostolište and Jakubov: rooms and further places](places/kostoliste-jakubov.md): Football grounds, Jakos, Pizzeria Žaba, both churches and the school of Jakubov: what is published, what is guessed, what one can do there, and which places are still missing.
- [Crossing before KOVIAN](places/kovian-crossing.md): Športová 33, 36, 38, 42 and the front of KOVIAN after four pictures of 2026: what is measured, what changed since the survey, how traffic passes the island.
- [Bratislava: Lamač and Dúbravka](places/lamac.md): Two boroughs on one map: station, three old churches, the last battle of 1866, a pub, blocks of flats and Bory; what is measured, published or invented, and what is missing.
- [Landmarks](places/landmarks.md): Public buildings, shops and pubs: address, map id, what is special about them and how the game draws them.
- [Malacky: rooms, petrol stations, further places](places/malacky.md): Malina, sports arena, hospital and park, station, stadium, Billa, Lidl, Hotel Atrium, police, Malavia and five petrol stations: what is published, what is guessed, what one can do there, and which places are still missing.
- [Marianka](places/marianka.md): Basilica, Holy Well, shrines, Way of the Cross, grotto, slate and pubs of the oldest place of pilgrimage: what is published, measured or guessed, and what is missing.
- [River Morava and the autocross](places/morava.md): The land west of the village: river, embankment, harbour with boathouses and boats, cabins, and the autocross track; what is measured and what is invented.
- [Wedding, firemen and pig feast](places/more-feasts.md): Three feasts one plays through step by step: the contest of the firemen (also with friends), a wedding and a zabíjačka. Places, rules, rewards, and what is invented.
- [Bratislava: Nové Mesto](places/nove-mesto.md): National stadium, ice arena, Kuchajda, Polus and the station on the plain: what is measured, published or invented, and what is missing.
- [Bratislava: Petržalka](places/petrzalka.md): Blocks of flats, UFO viewpoint, Leberfinger, park, lakes and station on the right bank of the Danube: what is measured, published or guessed, and what is missing.
- [Bratislava: Podunajské Biskupice](places/podunajske-biskupice.md): Trinity Square, Saint Nicholas, the Museum of Trade with its brewery and the culture house Vetvár: what is measured, published or invented, and what is missing.
- [Bratislava: Rača](places/raca.md): Village of wine growers with vineyards in rows, culture house, brewery and the railway museum: what is measured, published or invented, and what is missing.
- [Bratislava: Rusovce](places/rusovce.md): Manor under scaffolding, the Roman camp Gerulata, three churches, station, lake and houseboats: what is measured, published or invented, and what is missing.
- [Bratislava: Ružinov](places/ruzinov.md): Ružinov south of Ružinovská with Nivy, the Miletičova market, the Dzurilla arena, Delfín, Prievoz and the harbour: what is measured, published or invented, and what is missing.
- [Primary school and its grounds](places/school.md): Základná škola on Skuteckého: buildings, rooms, schoolyard, running track, small football pitch and long jump: what was measured from the air, what the web says, what is invented.
- [Shooting range](places/shooting-range.md): Strelnica Gajary by the wood in the east: where it is, what was measured from the air, what is invented, and how shooting there works.
- [Špek](places/spek.md): The waters in the north of the village: fire-water basin, overgrown pond, channel, dam with footbridges; what is measured and what is guessed.
- [Football ground ŠK Gajary](places/stadium.md): Pitch, court, stand, open shed with tables and club building on Na Riadku and Športová, with exact pitch data, and what was read from which picture.
- [Bratislava: Staré Mesto](places/stare-mesto.md): Old town, castle, cathedral, main station and hills of the first borough of Bratislava: what is measured, published or guessed, and what is missing.
- [Streets](places/streets.md): All 15 named streets: length, look, landmarks, stored street picture, and what is still missing on each.
- [Stupava](places/stupava.md): Churches, synagogue, Kostka museum, Cabbage Days, handball and the other places of Stupava: what is published, measured or guessed, what one can do there, and what is missing.
- [Traditions of the village](places/traditions.md): The ten customs and feasts in the game: when and where, what one does there, what happens when a fight breaks out, and what is invented.
- [Bratislava: Trnávka](places/trnavka.md): Northern Ružinov with the airport, IKEA, Avion, the climbing wall K2 and the lake Zlaté piesky: what is measured, published or invented, and what is missing.
- [Bratislava: Vajnory](places/vajnory.md): Village of painted houses with the folk house, the old airfield and Hangair: what is measured, published or invented, and what is missing.
- [Lunch, mass, confession, barber, candles, tags, snow, ambulance](places/village-days.md): Lessons and lunch at the school, Sunday mass, confession, FUČO Barber Studio with haircuts, candles and flowers on graves, the torch, tags sprayed on walls, snowballs and snowmen, and the ambulance: when, where, how it works, what is invented.
- [Gajary, the village](places/village.md): Location, history in short, recent public works that change how the village looks, and useful Slovak terms.
- [Bratislava: Vrakuňa](places/vrakuna.md): Both banks of the Little Danube with the forest park, lookout tower, weir and boat-shaped church: what is measured, published or invented, and what is missing.
- [Bratislava: Záhorská Bystrica](places/zahorska-bystrica.md): The village in the capital: parish church, U Muchu pub, square, television studios, chapels, what is measured, published or invented, and what is missing.

## How to

- [Another village with this engine](guides/another-village.md): Step by step: how a further village or town is added since Kostolište, Jakubov and Malacky exist, and what stays work by hand.
- [Bratislava, borough by borough](guides/bratislava.md): All 17 boroughs are built: size and slope of each, which data exist, what the engine still lacks, and how such a part of a city is added.
- [Correcting the map](guides/correcting-the-map.md): Which list to change when a house, fence, tree, sign or paved area is wrong, and how to rebuild and check.
- [Online server, step by step](guides/online-server.md): How to switch on playing with others: a server in Docker with https, the game on Vercel connected to it, a check, updates, backup and what to do when it fails.
- [Releasing](guides/releasing.md): Every deploy is a release: where changes are written down, how a version is made, how the game shows the changelog, and what to check.
- [Testing](guides/testing.md): Lint, unit tests and the browser tests: what each one checks, how to run them, how to add one, and their traps.

## Sources

- [Source: bus line 260](sources/bus-line-260.md): Where route, operator and look of the bus Gajary - Malacky come from.
- [Source: LLM wiki pattern](sources/llm-wiki-pattern.md): Karpathy's idea file this wiki follows, and how it was put into practice for Codex, Claude Code and Antigravity.
- [Source: municipality website](sources/municipality-website.md): gajary.sk: which pages were read on 2026-12-25, what was taken from them, and why pictures and names stay out.
- [Source: OpenStreetMap](sources/openstreetmap.md): Extract of 2026-12-22 for Gajary: what is taken from it, licence, and how it is corrected.
- [Source: recorded sounds](sources/sounds.md): Which free recordings the game uses since 2026-12-27, their licences and the credit that must be shown, and how the files are made.
- [Source: state survey data](sources/state-survey-data.md): Lidar, orthophoto and cadastre of Slovakia, plus Esri and Microsoft data: addresses, licences, credits that must be shown.
- [Source: Google Street View](sources/street-view.md): 16 stored pictures, 932 camera positions of July 2026, free-tier-only rules, and what comparing each place with the game showed, Bratislava included.
- [Source: Street View audit](sources/streetview-audit.md): docs/STREETVIEW_AUDIT.md, the record of all accuracy work up to 2026-12-25; how to read it, and where it contradicts itself.
- [Source: pictures on the web](sources/web-pictures.md): Photos of the church, the municipal office and the football ground found outside Street View: where they are, what was measured or read from them, how they may be used.
- [Source: dialect of Záhorie](sources/zahorie-dialect.md): Word lists behind Záhoráčtina: which were read, which words they confirm, what is only derived, and what could not be read.
