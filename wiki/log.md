# Wiki log

What happened to the wiki and what was decided, oldest first. Append with `python3 scripts/wiki.py log`; never rewrite old entries.
The last five: `grep "^## \[" wiki/log.md | tail -5`.

## [2026-12-25] ingest | Base wiki

First 30 pages, digested from the code, docs/STREETVIEW_AUDIT.md, the map data, the pipeline scripts, the pages of gajary.sk read on 2026-12-25 and the work of 2026-12-24/25. Old to-do lists of the audit were checked against the code; what is really missing is in open-gaps.md.

## [2026-12-25] ingest | Karpathy: LLM wiki

Pattern adopted: schema in AGENTS.md, three skills, hooks for Claude Code, Codex and Antigravity through scripts/wiki.py.

## [2026-12-25] decision | The Street View audit is closed

docs/STREETVIEW_AUDIT.md stays unchanged as a record; new findings go into the wiki.

## [2026-12-25] code | Missions, west quarter, characters, installed app

Missions can be stopped and skipped. The west of Pivovar with the ponds Habán added from OSM, lidar and cadastre; 73 fences opened so that every building can be reached. Buildings cross-checked (scripts/check_buildings.py), overlaps removed, house details and single places added. Eight characters with a name. Builds can be installed, played offline and update themselves (offline-app.md).

## [2026-12-25] code | Match, school, fights, Špek, roadblocks, reports, tests and ESLint

Eleven wishes of the user. Špek rebuilt from OSM and orthophoto as basin, pond, channel and dam with footbridges. School and gym can be entered. Six-a-side match. Drunks in the park, fights. Two photographed corners of 1. mája and Mládežnícka corrected. Police roadblocks on all 25 ways out. Report buttons to GitHub issues. Unit and browser tests and ESLint in the repository; they found four fast-travel points inside walls.

## [2026-12-25] code | Ground heights, swimming, fishing, animals, drunks at midnight

Everything stood 5 to 17 cm too low, bicycles most visibly; heights now come from the drawn scenery (Paving.ts). Ponds can be swum and fished in. Dogs, chickens, pigeons, swallows, ducks. The mission box can be hidden. Setting for drunks after midnight, off by default. Lint and test commands in AGENTS.md.

## [2026-12-25] code | Scooters, riders, stealing, first-person view

Electric scooters parked and ridden, villagers on bicycles and scooters (Riders.ts), both can be stolen from under them. Traffic holds its lane and overtakes riders. First-person view on foot, in the water, on two wheels, in vehicles and in the bus (setting `camera`, key C; Cockpit.ts). Seen through the rider's eyes the hands had missed the handlebars of bicycle and motorbike; they now reach for them.

## [2026-12-25] code | Houses with several floors, closed yards, climbing

Roofs of all tall houses compared with the aerial photo: 33 split roofs joined, 14 roof forms corrected, 15 halls no longer drawn as houses. Walls are divided into floors of real height with raised cellars, steps, cornices and balconies (Footprint.ts, HouseDetails.ts). 340 yards closed at the house line, leafy hedges, ten photographed places corrected. Space climbs over walls and fences (Climbing.ts); a jump no longer passes through walls of two metres.

## [2026-12-25] code | Online play, minigames, better fights, releases

Players see and fight each other through a small server (`npm start`) that writes down logins; kick and ban with `npm run players`. Google Analytics with consent. Last beer standing and Need for Tractor, drinking with blurred vision, gates, doorbells, gossipers. Fights with a series of punches, kicks, blocks, breath and falls. Changelog in the game, release script, Conventional Commits in AGENTS.md. New pages: online.md, minigames.md, releasing.md. Found by looking at pictures, not by tests: all gates were drawn black.

## [2026-12-25] code | Sixteen corrections: church, office, stadium, windows, fences, police, riding, water

Church, municipal office, post office, stand and court rebuilt after photos found on the web (new page web-pictures.md; the claim that Commons has nothing was wrong). Rules for windows and doors counted in the street pictures. Crossing and doubled fences removed (79 to 2, 187 to 8). Cars are solid, bus and traffic stop for people, vehicles sink in ponds and canals. Officers get out, run and use handcuffs (Police.ts). Fists arrive at the face, riders swing a leg over the saddle. Found by a test that failed now and then: after a knock-out the player still reeled at the health centre.

## [2026-12-26] code | Fights at the traditions, real fishing, icons on the gamepad

People at the five feasts can be hit; they scream, run or hit back, and return (Scene.ts, new page traditions.md). Fish have to be played on a bending rod, with shapes and lengths of their own (Fishing.ts, FishModels.ts). The use button and the hint show the icon of the action (Icons.ts). Found by a test: a catfish of 30 kg tore the line at its first run whatever the player did.

## [2026-12-26] code | Tank, roller coaster, korbáč, windows

A tank by the bunker LV/147 that can be stolen and fires (Tank.ts, Cannon.ts). A roller coaster on Templ, and every ride now costs €2, also at Hody (CoasterRules.ts). At the Šibačka the player holds a whip and can lash the girls. 66 houses and most halls had no windows, because the line between a house and its own garden counted as the boundary to a neighbour; plots are now joined to properties in the map builder. Found by a test: the message about the whip covered the one about a lost fight.

## [2026-12-26] code | Halloween, New Year's Eve, weather

Two more traditions (Halloween.ts, Silvester.ts, Masks.ts, Fireworks.ts); a feast can now last past midnight. Rain, snow, clouds and seasons (WeatherRules.ts, Weather.ts, new page weather.md): snow lies on every surface through the shared shader pieces of three.js, and the days of the cold half of the year are shorter.

## [2026-12-26] code | River Morava, autocross, podium, gossip one can join

The world got a second part west of the village (Morava.ts, morava.json from Overture Maps, new page morava.md) with boats, an embankment and a clay track; the ground is no longer flat everywhere (Relief.ts). The tractor race became a general one (RaceSetup). A podium with three acts at the Fičák and on New Year's Eve (Podium.ts), tunes of our own. Gossipers tell stories and send the player round with a rumour (GossipTales.ts). Found by looking: New Year's Eve told the band to clap like everybody else, so the music never began.

## [2026-12-26] code | Online places by the river

Found while checking the page on online play: the server cut places off at x = -3000, so players at the harbour (-4362) would have been shown a kilometre too far east. The limit now covers the land by the Morava (protocol.ts), with a test.

## [2026-12-26] code | Football ground after photographs of the club

The user showed eight photographs: the closed house beside the stand (69872333) is really an open shed with tables. Built as such (Stadium.ts, SHED), with the fans' stand, the terrace of the pub and the boarded window. Kits: ours blue and red, the guests grey and orange. Lesson: a large building with a one-sided roof next to a sports ground or yard may be an open shed; lidar and orthophoto cannot tell.

## [2026-12-27] code | Shops one can enter

Both COOP shops and the butcher have rooms, shelves and tills (Shops.ts, Shopping.ts, ShopRules.ts). One press at a door leads into every public building. The dark panes of the two shop fronts in HeroLandmarks.ts became real windows. Found on the way: a parked car and a flock of pigeons had their place inside the closed shop and were pushed out by the walls; both now have one in front of it.

## [2026-12-27] code | Ten wishes: numbers, map, church, market, fields, own house

Real house numbers from the register, a big map one can zoom and search (FullMap.ts, MapView.ts, Addresses.ts). Rooms in the church, U Čermáka, Pizzeria Kino and a house for sale with television. Market, two fields, a new Calypso, roofs of Mládežnícka from the aerial photos (SEEN_ROOFS). New pages: home-market-fields, zahorie-dialect. Found by looking: the survey has the sacristy as one strip through the choir, which stood in front of the altar once the church was open. Pages on people and plot fences are still stale: not compared.

## [2026-12-27] code | Shooting range, directions, report mode, bench

Third part of the world in the east with the real shooting range, measured on the orthophoto (ShootingRange.ts, Range.ts). MapMeta.river became a list, MapMeta.beyond. Directions along the streets (Routes.ts, Navigator.ts). Report mode with exact place and pictures (Survey.ts). Evaluation of the engine for other villages with a trial on Jakubov: it built without a change, but with our church. Lesson: a road test that measured from a far corner point hid nothing but looked like a missing roadblock; measure along the stretch itself.

## [2026-12-27] ingest | Website of the club ŠSK Gajary

The user allowed its two hosts. The range was rebuilt after the photographs: block walls, chipboard panels, ledges, numbered double frames, 30 booths instead of 10, higher mound. The target in the game was called C 200 but always had the rings of the C 50. Found on the way: boards of the nearer rows hid the farther targets; they are now taken away.

## [2026-12-27] code | Ball control, ice hockey, daily life, wild animals, kľakanica

Seven wishes of the user. The ball is carried at the feet instead of pushed. Ponds freeze in winter with two rinks. Anglers, school children and night groups are scenes without a feast (DailyScene). New page winter-and-night.md. Encyclopaedia Beliana could not be read, so the looks of the kľakanica are invented.

## [2026-12-27] code | Garages, gates and doors from the aerial photo; U Čermáka from Hlavná

derive_ways_in.py measures paved ground before 1,353 street walls; the builder turns it into garages, gates and doors, clears fences along house fronts and gives every fenced yard a gate. U Čermáka is entered from Hlavná 54 through a covered terrace; the register's Záhorácka 54 is overruled.

## [2026-12-27] code | School grounds and rooms; doors, walls and fences of the whole village

Track, pit, small pitch, yard, south wing and canteen (places/school.md). Village-wide check: 134 blocked shed doors down to 54, sheds without a door 82 to 3, 157 walls that had lost windows because a neighbour covers their middle, nine fences on lanes, six paved places missing from the map. Fences were wrong mostly because the cadastre knows no lanes.

## [2026-12-27] code | Window for a new version; slide tackle, passes, celebration

Hourly check by the clock, question in a quiet moment, tried with two real builds. Match: Q and F by who has the ball.

## [2026-12-27] code | Alerts, siren, reports with pictures, issue 5

Alerts moved from the middle into the left column. Engine and siren are silent while the game stands. api/report.ts makes GitHub issues with pictures. Corner of Skuteckého and Mládežnícka after two pictures.

## [2026-12-27] code | Pub games, friends, supporters, recordings, playlist, kindergarten, na férovku

Faraón and chess at U Čermáka; these and football between browsers over WebRTC, host as referee. Recordings instead of computed tones, one collection needs its credit shown. Playlist from YouTube. Kindergarten garden read off the orthophoto; a wrong shed and seven cadastral lines gone. Not tried: the real PeerJS service, real YouTube, and how it all sounds.

## [2026-12-27] code | Saved game, reputation, zabíjačka, firemen, wedding, dance, election

Six of the proposals, chosen by the user. Ten feasts instead of seven, so day numbers in tests moved. New pages reputation and more-feasts. All invented; the pig is pardoned. Played through only by programs, difficulty not tried by people.

## [2026-12-28] code | Game not fluent on desktop

Quality by graphics card, limit on pixels, Pace instead of a threshold of 38 fps, shadows every other frame, lamps left early, no backdrop-filter. No real graphics card was at hand to measure.

## [2026-12-28] code | Overtaking, own speeds, joggers, places for sale on the map

Cars and the bus overtake slower ones by common rules (src/entities/Overtaking.ts); every vehicle has a pace; Runners keeps joggers around the player; Home.estates feeds radar and map.

## [2026-12-28] decision | Strongman, vintage cars, Calypso, Bolt taxis, chimpanzee

Five wishes of the user: a strongman competition of three disciplines at the Fičák, vintage cars that can be stolen, the Calypso rebuilt after three pictures the user sent, two Bolt taxis in the traffic, and whoever drinks too much is a chimpanzee for an hour of the game before passing out. The pictures show people and are not in the repository.

## [2026-12-29] code | Professional footballer, league, two jobs, dancing

Contract with ŠK Gajary, fixtures against the real clubs of the VII. liga, their live table through api/league.ts, training, bench, referee and substitutes, floodlights; pizza delivery and dustman; Moves.ts instead of raised hands. New pages: football-career, jobs.

## [2026-12-29] ingest | Futbalnet: table of MEVA Sport VII. liga S7V

Read on 2026-12-29 from the public page: seven clubs, table after the autumn half, three points taken from Stupava.

## [2026-12-29] code | New look of the interface

Start screen, HUD, settings, map and windows redrawn after games: flat, blue street plates, needle dial, steppers, own drawings instead of emoji, Barlow fonts. New in code: src/ui/Rich.ts. The browser test of the ball failed now and then because the teams play until ten since the floodlights; it runs at half past ten now.

## [2026-12-29] ingest | Rules of faraón checked online

dnes.top and perfishry: several cards of one rank at once, four of a kind, the red seven. What no source settles is marked as a guess in the table on playing-with-friends.

## [2026-12-29] code | Villagers with characters and gestures

Personality, Gestures, Manners: eight invented characters, 24 gestures, chats, stories, grudges. F talks first, the fair fight is offered afterwards. The three minutes test of overtaking failed by chance in one of nine runs, before and after; it now watches until it has seen enough.

## [2026-12-29] code | Skateboard, drone, faces, darts, oko, real cards

New page skate-and-drone; darts, oko and the Tell pattern of the cards in playing-with-friends, with sources read on i-p-c-s.org, wopc.co.uk and cs.wikipedia.org. The first version of oko paid the player 25 cents on each euro; the rules of the bank were tightened after a simulation.

## [2026-12-29] code | Less stutter and memory, cars off the grass, umbrellas, winter clothes, whip

People are built in a queue, painted canvases let go after loading; cars park in driveways and turn at junctions (RoadNet); people dress for rain and snow; the korbáč replaces the fist all through the Šibačka. A crew that was still braking no longer gets out once nobody is wanted.

## [2026-12-29] code | Lunch, mass, barber, candles, snow, ambulance

New page village-days. Lessons and lunch at the school, seven couples walking to Sunday mass, Barber U Fuča in place of the grocery Krtek (CHANGED in the map builder), candles and flowers on graves, torch, snowballs and snowmen, an ambulance for whoever the player knocks down, a muscleman as character. One drunk by the church instead of four. A browser test that failed by chance was the kľakanica catching the player.

## [2026-12-29] code | FUČO Barber Studio after the user's pictures

Door on Športová, gable, tower and colours in Fuco.ts; page village-days corrected.

## [2026-12-29] decision | Crossing at Športová 38 after four pictures

Places read by fitting the camera to known corners; KOVIAN, the island and the wider road are newer than the orthophoto of 2020. Runners start clear of walls.

## [2026-12-29] code | Drone: own buttons on a phone, keys on the picture, way back

The user could not get it down or back on a phone, and the preview of a photo never went away.

## [2026-12-29] code | Tank destroys, drivers are thrown out

A shell blows cars up and kills whoever stands next to the hit; stealing a vehicle with somebody in it shows how the driver is thrown out. Both wishes of the user of 2026-12-29.

## [2026-12-29] decision | Docker and a guide for the online server

One image with the game and the server, Caddy for https, tried with two browsers.

## [2026-12-30] decision | Analytics on by default

Counts everybody who does not switch it off; the start screen says so.

## [2026-12-30] code | Drivers, flat, confession, disco

People at the wheel who lose their temper, a flat cut out of a solid block, confession, the disco at Hody, new tractors, the fire engine out of the wall. New page: architecture/drivers.md.

## [2026-12-30] code | Messages, groups, dances, own character

Protocol 2 with chat, groups and looks; other players stand out; 19 dances on one key; editor for the character. New page: architecture/avatar-and-dances.md.

## [2026-12-30] decision | Visits counted without cookies

Vercel Web Analytics for everybody, Google Analytics only after a yes; free chat is wanted now.

## [2026-12-30] code | Fights with the thumb and through one's own eyes

The run switch no longer blocks and freezes the fighter, the gamepad has a fight mode, dance and torch moved on phones held sideways, and the fight has a first-person view.

## [2026-12-30] decision | Server elsewhere, Street View in reports, weeds, tags, mortal police

Wishes of 2026-12-30. One variable moves the online server; the report form shows Google's own player aimed at the house; weeds to clear for money; tags that stay on walls; officers run over or knocked out stay down.

## [2026-12-31] decision | Kostolište, Jakubov, Malacky, trains

Wish of 2026-12-31. Each place is a map of its own with one file for its differences; bus 260 goes on to Malacky, 240 joins Jakubov, trains stop in Malacky. Heights are estimated until the state surveys can be reached.

## [2026-12-31] code | Measured roofs and fences for Kostolište, Jakubov and Malacky

place_survey.py leads the lidar and cadastre rules of Gajary to the other places. Fences only where a home borders on the line: 93 km in Malacky belonged to nobody. Name plates of a street share one picture.

## [2026-12-31] code | Rooms, stadiums and petrol stations in Malacky, Kostolište and Jakubov

Asked for by the user on 2026-12-31. Rooms are cut out of the measured houses (src/world/places/), people and errands play as PlaceScene. Pepco and New Yorker stand by their points in OpenStreetMap, which contradicts the list of shops of OC Malavia. The rooms first cost 130 MB in Malacky because they held what they were drawn from; now 15 MB.

## [2026-12-31] code | Street-by-street validation of Malacky, Kostolište and Jakubov

Validated all 162 named streets across Kostolište (26), Jakubov (23) and Malacky (113) against lidar, OSM, public web records and headless Chromium renders. Fixed 55 giant collapsed-eave A-frame buildings (including Malacky fire station and Jakubov cultural hall), restored flat roofs on multi-entrance paneláky carved by address, added the real 17th-century baroque tower with papal triple cross to Malacky Franciscan church (hiding the 30 m generic shed 61520508), removed 484 lidar tree-canopy false positives and 35 road-blocking footprints, removed 17 road trees and 191 paved-sidewalk trees, normalised Na brehu and Janka Kráľa street names, widened Kostolište's six 2.5 m residential streets, narrowed clipped default-width village lanes, fixed POI types and municipal building names, and cleared blocking fences/walls at Kostolište church spawn, Jakubov Kulturňák and Šport aréna Malacky.

## [2026-12-31] decision | Free-tier Street View API rule and place-research skill

Added free-tier-only Google Maps/Street View API rule to AGENTS.md and wiki/sources/street-view.md; created .agents/skills/place-research/ (symlinked in .claude/skills/) for 1:1 city/village data, traditions, known places, and street-by-street validation.

## [2026-12-31] code | Street View validation for Malacky, Kostolište and Jakubov

Ran free Street View Metadata road-alignment sweep (1,095 outdoor panos across 159/160 named streets) and 24 ephemeral Static API landmark spot-checks (deleted immediately); updated real facade and roof colours across all three places.

## [2026-12-31] code | Gajary fence, wall and yard-door Street View audit

Audited all 15 named streets of Gajary via 48 ephemeral July 2026 Street View checks; pruned 780 non-existent fences (farmland/meadow/water, unbuilt lots, field edges, verified open frontages), extended PlotFences with exact kind/wallColor/railing/door overrides, and applied 24 verified specs via scripts/gajary_fences_seen.json.

## [2026-12-31] code | Fix Štúrova 25 (69871402) & 27 (69870414)

Fixed height (8.44 m -> 6.4 m, 2 storeys) and shared terracotta gabled roof (+3.6 m rise), modelled symmetric front facade (garages, ramp curbs, balconies, outer slits, twin attic windows) in SeenHouses.ts, and removed two phantom driveway fences.

## [2026-12-31] code | Radius-based streaming and memory eviction

Added 3-tier RegionStreamer, SatelliteGround eviction, compact Paving/MeshBucket, instanced utility poles, and tighter presets to cut desktop RAM and keep memory flat across Gajary and Malacky.

## [2026-12-31] code | Malacky: Street View facades and building skins

Replaced guessed colours/facades with July 2026 / Oct 2022 Google Street View observations for Billa, Lidl, Malina, Šport aréna, Kaufland, Tesco, OC Malavia, Pepco, Neo Zona, hospital, Hotel Atrium, Police HQ, Franciscan church and town-centre landmarks.

## [2026-12-31] code | Malacky: 1:1 Lidl, Billa, Malina and Police HQ refinements

Fixed build_place.py h overrides, added paintSign, matched Lidl sloped silver fascia + logo, Billa Sasinkova west entrance + overpass billboard, Malina fluted white hall + borderless logo, and 5-storey Police HQ against user Street View screenshots, and sped up MeshBucket and Paving.read.

## [2027-01-01] code | Bratislava evaluated

Possible as 17 places, one loaded at a time; hills are the largest missing piece. Counts and slopes per borough in guides/bratislava.md. Nothing built.

## [2027-01-01] code | Stupava and Marianka

Fifth and sixth place, with rooms, outdoor places, lines 299 and 216. Ground flat, Street View check still to do. New unit test walks from every fast-travel place to a street; it found the locked monastery yard in Malacky.

## [2027-01-01] code | Bratislava: Staré Mesto and Petržalka

First two boroughs, one map each; hills drawn in the vertex shader; far houses of the neighbour; train from Malacky to the main station; list of places on F2. Pictures on the graphics card of Staré Mesto 673 to 254 MB, start 21.8 to 14.0 s headless. Found by the browser test: an arriving train was taken for a car leaving for Marianka.

## [2027-01-01] code | Záhorská Bystrica, Lamač with Dúbravka, Karlova Ves

Three more maps close the gap between Marianka and Staré Mesto: bus 37 over four maps, trains from Lamač, three churches, pubs and errands. Links got a radius of their own (within), ways of trains the stations they pass (past). The pub U Paviána could not be separated from its row in the lidar; Eagle's Pub took its place.

## [2027-01-01] code | Bratislava: heights checked, Nové Mesto and Koliba

Heights of the five borough maps compared with floors and published towers; outlines that joined a tower with its terrace are cut (place_parts.py). Two new maps: Nové Mesto on the plain with the national stadium, Koliba on the hills with Kamzík. Found on the way: stands of all grounds rose towards the pitch underfoot, and exits at the seam of two road pieces had no room. Not compared with Street View: no key in this environment.

## [2027-01-01] code | Bratislava: Ružinov and Trnávka

Eighth borough, on two maps: market, Dzurilla arena, Delfín, brewery, Prievoz and harbour in the south; airport, IKEA, K2 and Zlaté piesky in the north. Bus 50 extended, 61 new. Aprons and runways are surfaces, pieces and ground in the place files are traced from the aerial photo, islands are holes of a water, broad lakes lie on a level of their own.

## [2027-01-01] code | Devín and Devínska Nová Ves: two more boroughs

Castle built from the lidar pieces over its walls (build_devin_castle.py), rock from 37 measured or mapped points (heights), cycle bridge after the aerial photo, line 29, trains. New rule drop_hidden takes away halls traced twice. The road Michala Bučiča as a link between Lamač and Devínska Nová Ves was dropped: it runs askew through the corner of three maps.

## [2027-01-01] code | Rača and Vajnory: two more boroughs

Vineyards get vines whose rows run as in the aerial photo (vineyard_rows.py, Vineyards.ts), railway museum with its turntable, culture house in three traced pieces, folk house, Hangair, old airfield, bus 52, trains from both. Boards with several texts stack them when that is easier to read. Not compared with Street View: no key in this environment.

## [2027-01-01] code | Vrakuňa and Podunajské Biskupice

Two more boroughs, built from lidar, cadastre and Overture as the others: Little Danube with weir and hanging bridge, forest park, Museum of Trade, Trinity Square. Single railway track with one train at a time, bus 67. A river mapped with its banks no longer gets a ditch along its middle.

## [2027-01-01] code | Jarovce, Rusovce and Čunovo: all 17 boroughs of Bratislava are built

Three maps with landmarks, rooms and activities, buses 90 and 91, trains between Petržalka and Rusovce. Waters may lie on levels of their own (waters in scripts/places), canals on maps with a river are visible again, and a room no longer fills the river beside it with ground.

## [2027-01-01] code | Trams, raft and more trains in Bratislava

Lines 1, 3, 4 and 9 run on measured tracks through nine boroughs, with stops after imhd.sk; they can be ridden or driven. The raft in Čunovo is steered, its channel falls evenly. Trains take turns between destinations: Petržalka - Nové Mesto, main station - Nové Mesto, Vinohrady - Vajnory. The sheet of canals and wild water is now cut along the land. Motorways on their own level were looked at and left.

## [2027-01-01] code | Streets through houses, hills of Stupava and Marianka, vines

An audit of all new maps found some 1,500 crossings of lanes with shut walls and trees standing in streets; place_passages.py opens houses, trunks move beside the road. Stupava and Marianka are built on their hills, vines stand in Koliba, Devín, Stupava and Staré Mesto. The ground is drawn in tiles, which halves the triangles of hilly places. streetview_check.py is ready but had no key.

## [2027-01-01] code | Bridges: streets, trams and footbridges pass over each other

New Decks.ts and place_levels.py: 1,643 crossings of ways on 23 maps, 78 of them still level. Every asker for a height gives its own; the hand-made bridge of Malacky is gone. Landmark bridges (Most SNP, blue bridge, Cyklomost) stand on the new decks. Roads that leave the map on a bridge are entered at that height. The browser tests no longer see the real maps key.

## [2027-01-01] decision | Bridges get a second level

The user asked to start with the motorway bridges. Stateless rule: a bridge carries whoever is already at its height.

## [2027-01-01] code | Staré Mesto and Petržalka compared with Street View

6,794 panoramas by free metadata, 101 pictures looked at and deleted. New walls glass, grid, bands and loggia, floors from OpenStreetMap (place_looks.py) on all maps, 84 buildings as seen from the street.

## [2027-01-02] decision | City life: cars, shops, malls, helicopter

Parked cars and shop fronts in the boroughs, seven shopping centres with car parks below, a helicopter at the airport. The escalators sloped the wrong way until a test rode them; kerb parking no longer touches any mapped pavement or cycle lane.

## [2027-01-02] code | Ružinov and Nové Mesto compared with Street View

74 pairs of pictures: blank ends of slabs, pale blocks with coloured balconies, windows above lower neighbours, a bare frame for the unfinished department store; 175 of 200 free pictures of January used.

## [2027-01-02] code | Street View: Gajary, Malacky, Kostolište, Jakubov, Trnávka, Rača, Karlova Ves

22 pictures and a metadata sweep of every street. Small flat-roofed houses were up to 5 m too tall (chimneys and aerials in the survey); lower_masts corrects them. Lost gajary_fences_seen.json worked back from the map.

## [2027-01-02] decision | Skill streetview-check

One way for all three agents to compare a place with Street View: free sweep, chosen views, pairs with the game, rules before single houses, checklist for every kind of thing. Tools moved into scripts/.

## [2027-01-02] code | Stupava and Marianka compared with Street View

117 pictures; 198 flat-roofed houses lowered, looks for the buildings seen, Kostka museum moved to the house with the plaque, Calvary chapel, St Sebastian, Holy Well roof. Own picture limit raised to 1,000 a month by the user.

## [2027-01-02] code | Fences as they stand, Lamač and Dúbravka compared

Fences towards the street had been lost in every place but Gajary: front gardens counted as public verge, lines near pavements were cut, the aerial photo refused real ones. New rule checked in 61 street views, inputs fences and ways per place (scripts/place_fences.py), overlay and where in streetview_views.py. Lamač: St Margaret turned round, ice rink as a vault, Holy Spirit church, culture house, looks of 113 buildings. 418 of 1,000 pictures of January used.

## [2027-01-02] code | Devínska Nová Ves and Záhorská Bystrica after Street View, landmarks of Lamač again

98 pictures, 516 of 1,000 this month. The user saw that four landmarks did not match: shapes read from one side. Rebuilt from fitted cameras, 14 views compared. New keys noFences, piped, plant, newFlat, tiled, garages, streets.

## [2027-01-02] code | Windows measured from Street View

streetview_views.py got grid, measure and todo: the camera is fitted to known corners, windows, doors and heights come out in metres. New input windows (place_windows.py), new drawing addWindow; seven houses of Devínska Nová Ves and Záhorská Bystrica done. The skill streetview-check now asks for a record of every view, measuring instead of judging by eye, and a second comparison.
