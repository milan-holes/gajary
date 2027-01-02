---
title: "Decisions"
type: overview
summary: "What the user asked for or ruled out, and technical choices with their reasons. Read before proposing something new."
updated: 2027-01-02
---

# Decisions

Newest first inside each part. Add the date and the reason.

## Asked for or ruled out by the user

- **2027-01-02, one way of checking places:** a skill for Claude Code, Codex and Antigravity, [`streetview-check`](../.agents/skills/streetview-check/SKILL.md), so that every agent compares places with [Street View](sources/street-view.md) alike: house shapes, colours, fences, doors, windows, floors, garages, decorations, roofs, walls, streets, lakes, grass, trees, lamps, entries, shops, churches, sports grounds, schools and public transport. The goal is a place as near to reality as possible.
- **2027-01-02, city life:** parked cars, shop windows, [shopping centres](architecture/shopping-centres.md) to enter with their car parks below ground, and a [helicopter](architecture/helicopter.md) to steal at the airport.
- **2026-12-31, Street View API validation (free tier only) and place-research skill:** official Google Maps / Street View API calls with `VITE_GOOGLE_MAPS_API_KEY` may be used for reality validation strictly within Google's free tier (unlimited free Embed and Metadata APIs; targeted, hard-capped ephemeral Static API spot-checks well below the 10,000/month free cap, never storing images or incurring charges), codified in `AGENTS.md` and [Google Street View](sources/street-view.md). Added the `.agents/skills/place-research/` skill to gather online facts, local traditions, landmarks, measured surveys, and street-by-street validation for any added village or town.
- **2027-01-01, Jarovce, Rusovce and Čunovo:** the user answered "yes continue with another districts", so the last three [boroughs](guides/bratislava.md) were built. Our choices: a map each, Krampuses and the feast of Čunovo all year round, no politics at the manor of Rusovce, and sculptures of our own instead of copies at the Danubiana.
- **2027-01-01, Vrakuňa and Podunajské Biskupice:** the user answered "yes continu3 with your syggestion" to the proposal of [Vrakuňa](places/vrakuna.md) and [Podunajské Biskupice](places/podunajske-biskupice.md), and with the same "yes" had a pull request opened. Our choices: two maps cut along a straight line at z 36900, the train line as a single track with one train at a time, and no joke about the hospital, the convent or the cemetery.
- **2027-01-01, Rača and Vajnory:** the user answered "continue with raca and vajnory". Our choices: two maps, vines drawn only where the photo shows rows, kites over the old airfield, and no joke about Titus Zeman or the saints.
- **2027-01-01, Devín and Devínska Nová Ves:** the user answered "continue with next" to the proposal of [Devín](places/devin.md) and [Devínska Nová Ves](places/devinska-nova-ves.md). Our choices: two maps, the castle built from the lidar, and no joke about the Iron Curtain.
- **2027-01-01, Bratislava goes on:** the user answered "continue" to the proposal of [Záhorská Bystrica](places/zahorska-bystrica.md), [Lamač with Dúbravka](places/lamac.md) and [Karlova Ves](places/karlova-ves.md). That Dúbravka shares the map of Lamač is our choice. Later that day: "continue and double check with reality". [Heights beside towers](data/other-places.md#towers-and-what-stands-at-their-feet) were corrected, and Nové Mesto followed on two maps. Then "continue with Ružinov": [Ružinov](places/ruzinov.md) and [Trnávka](places/trnavka.md), cut along Ružinovská, which is our choice.
- **2027-01-01, Bratislava by boroughs:** the city goes on, one map for each borough so that it stays fast, with a train to it and a quick way to other places: [Staré Mesto](places/stare-mesto.md), [Petržalka](places/petrzalka.md), [list of places](architecture/places-and-travel.md) on F2. Which two come first, and that hills are only drawn and not reckoned, are our choices.
- **2027-01-01, towards Bratislava:** first [Stupava](places/stupava.md) and [Marianka](places/marianka.md), before any [borough of Bratislava](guides/bratislava.md).
- **2026-12-31, places to enter:** in [Malacky](places/malacky.md): Malina, sports arena, hospital and park, station, stadium, Billa, Lidl, Hotel Atrium, police, Malavia and the petrol stations; in [Kostolište and Jakubov](places/kostoliste-jakubov.md): stadiums, churches, Jakos, Pizzeria Žaba, the school. With real data from the web, things to do inside, and further places written down.
- **2026-12-31, more places:** [Kostolište, Jakubov and Malacky](architecture/places-and-travel.md) as precise as possible, the bus through Kostolište to Malacky, a [train](architecture/railway.md) in Malacky, and code in which a difference applies to one place only. Each place is a map of its own that is loaded on arrival (our choice, for memory); missions and feasts stay in Gajary.
- **2026-12-30, yard of the flats, trees:** no invented [fences](data/plot-fences.md) behind the block by the church, and more realistic [trees](architecture/rendering-performance.md).
- **2026-12-30, server elsewhere, Street View in reports, weeds, sprays, police:** the address of the [online server](guides/online-server.md) is set by one variable, because the game is on Vercel and the server probably at Hostinger; by default it is the game's own address. Reality is to be looked up
  [inside the report form](architecture/interface.md#noting-what-differs-from-reality), without going to Google Maps for a screenshot. [Weeds](architecture/jobs.md#weeds) to clear for money, [tags](places/village-days.md#tags-on-walls) that stay on walls and are reported by whoever sees them, and officers who
  [stay down](architecture/people-and-play.md#arrest) when run over.
- **2026-12-30, fights on a phone and through one's own eyes:** the stick has to work during a fight, only buttons that belong to it may be shown, no button may lie on another, and a [fight can be seen through the player's own eyes](architecture/fair-fight.md).
- **2026-12-30, messages, groups, dances, own character:** other players [stand out](architecture/online.md#real-people-stand-out), one can [write to them and found groups](architecture/online.md#messages-and-groups), which replaces "no free chat" of 2026-12-25; a [random dance](architecture/avatar-and-dances.md#dances) on one key; the [character](architecture/avatar-and-dances.md) can be changed.
- **2026-12-30, counting visits:** the user asked whether visits can be tracked without asking. With Google's cookies they cannot, so [everybody is counted without cookies](architecture/online.md#counting-visits) by Vercel, and Google Analytics runs only after a yes. Replaces "on by default" of the same day.
- **2026-12-30, drivers, flat, confession, disco:** people seen [at the wheel](architecture/drivers.md), who honk, shout, point and get out to fight whoever stands in the road; people fall when one runs into them; telephones and video calls; granny holds her back; a red Zetor or
  blue New Holland; the fire engine out of the wall; a [flat](places/home-market-fields.md#flat) near the community hall; [confession](places/village-days.md#confession) that wipes out sins; a [disco with a DJ](places/traditions.md#disco-at-hody) in the night of Hody.
- **2026-12-30, analytics on by default:** [Google Analytics](architecture/online.md#counting-visits) counts everybody who does not switch it off. Replaces the rule of 2026-12-25 that asked first.
- **2026-12-29, online play on a server of its own:** the user wants a step-by-step guide for switching on playing with others and the game in Docker, so that it can be deployed anywhere: [Online server](guides/online-server.md). Until that server runs, the game on Vercel stays without online play.
- **2026-12-29, tank and stealing:** a [shell](architecture/vehicles.md#the-tank) has to blow up cars and kill or scatter people; before that everybody got up again. When stealing one wants to see how the [driver is thrown out](architecture/vehicles.md#throwing-the-driver-out). Children and animals stay unharmed (our choice).
- **2026-12-29, Športová 38:** the [crossing before KOVIAN](places/kovian-crossing.md) has to look as in the user's four pictures.
- **2026-12-29, FUČO:** the [barber](places/village-days.md#fučo-barber-studio) has to look as in the user's three pictures, with the door on Športová.
- **2026-12-29, days in the village:** [lunch and lessons](places/village-days.md) at the school, snowballs and snowmen, people walking to Sunday mass, FUČO Barber Studio in place of a grocery that is gone, candles and flowers on graves, a torch, an ambulance for
  whoever is knocked down, a muscleman in a tank top as a character, and one drunk at most by the church in the daytime.
- **2026-12-29, stutter, cars, weather, whip:** less [stutter and memory](architecture/rendering-performance.md#stutter-and-memory) on a computer; no [cars](architecture/vehicles.md#parking) in parks, walls or on pavements; [umbrellas and winter clothes](architecture/weather.md#how-people-dress);
  at the Šibačka the [korbáč](places/traditions.md#the-korbáč) instead of the fist.
- **2026-12-29, wheels, drone, faces, pub:** Slovak is the default [language](architecture/interface.md#languages); [skateboard, roller skates and drone](architecture/skate-and-drone.md); more realistic [faces](architecture/people-and-play.md#people);
  [sedmové karty](architecture/playing-with-friends.md#the-cards) after the real ones; [darts](architecture/playing-with-friends.md#darts) and [oko](architecture/playing-with-friends.md#oko) for money at U Čermáka, its rules checked online.
- **2026-12-29, people and faraón:** villagers are to be more realistic, with [gestures and a personality](architecture/people-and-play.md#characters-and-gestures) of their own; the rules of [faraón](architecture/playing-with-friends.md#faraón) checked online, above all several cards of the same rank at once.
- **2026-12-29, look of the interface:** settings and other parts looked too AI generated; [the new look](architecture/interface.md#look) follows games: flat, HUD without boxes, menus as lists, blue street plates, no emoji.
- **2026-12-29, football career, jobs, dancing:** [professional contract](architecture/football-career.md) with a match every Sunday against the real clubs, their live table, two trainings a week, and the bench after drinking, from which the trainer may call one in; substitutes,
  trainers and a slightly fat referee; [floodlights](places/stadium.md#floodlights) at night; [pizza delivery and dustman](architecture/jobs.md) with a real bin lorry and a bin before almost each house; and [dancing](places/traditions.md#dancing) with real moves in the
  spirit of the film Grease instead of raised hands. Only the kind of dance is taken from it: own figures, own music.
- **2026-12-28, Fičák, Calypso, taxis, ape:** a [strongman competition](places/traditions.md#strongman-of-gajary) one can take part in; the vintage cars can be [stolen](places/traditions.md#vintage-cars); the Calypso as in the user's pictures; Bolt
  [taxis](architecture/vehicles.md#vintage-cars-and-taxis), but rare; and whoever [drinks too much](architecture/minigames.md#drinking) becomes a real chimpanzee, passes out after an hour of the game and wakes up.
- **2026-12-28, map and traffic:** what can be bought is [highlighted on the map](architecture/interface.md#the-big-map) with directions to it; cars and the bus [overtake](architecture/vehicles.md#speeds-and-overtaking) cyclists and slower vehicles; every
  vehicle has a speed of its own; [joggers](architecture/people-and-play.md#joggers).
- **2026-12-27, six of the proposals:** [saved game and reputation](architecture/reputation.md); [zabíjačka, contest of the firemen, wedding](places/more-feasts.md); [courting](architecture/reputation.md#courting) and [election of the mayor](architecture/reputation.md#election).
  The wish behind them: a funny, playable game like GTA, full of the stereotypes of a Slovak village but true to this one and its customs, inspired by Czechoslovak comedies. Only the kind of humour is taken from films, never names, quotes, music or faces.
- **2026-12-27, games and friends:** faraón at U Čermáka, with one card fewer after each lost round, and chess; both and football [with friends](architecture/playing-with-friends.md); [supporters](places/stadium.md#supporters) at the football; sounds that
  are not robotic ([recordings](sources/sounds.md)); an [own playlist](architecture/people-and-play.md#sound) of YouTube videos; small children at the [kindergarten](architecture/winter-and-night.md#kindergarten); and a fight one against one,
  [na férovku](architecture/fair-fight.md).
- **2026-12-27, alerts, siren, reports:** alerts small and not in the middle, so that a chase can be seen on a phone; no stuck siren behind the map; pictures of a [report](architecture/interface.md#noting-what-differs-from-reality) go into the GitHub issue by themselves;
  open issues of the repository are to be fixed (number 5: the corner of [Skuteckého and Mládežnícka](places/streets.md#the-corner-of-skuteckého-and-mládežnícka)).
- **2026-12-27, updates and football:** look for a [new version](architecture/offline-app.md#an-update) every hour while development is fast, and ask in a window: restart, or close it and keep playing. In the match slide tackle, short and long pass, and
  [celebrating a goal](architecture/people-and-play.md#football).
- **2026-12-27, school and whole village:** doors, windows, walls, garages, fences and open spaces checked [in the whole village](log.md), not only where the user names a house; the [school](places/school.md) with schoolyard, small football pitch and running track, and its rooms.
- **2026-12-27, houses:** U Čermáka is entered from [Hlavná](places/enterable-buildings.md#u-čermáka), not from Záhorácka. Everywhere in the village, and first on Mládežnícka: windows where a house has none, no doors where there are none, garages and gates to the yards
  [as in reality](data/ways-in.md).
- **2026-12-27, seven wishes:** real [ball control](architecture/people-and-play.md#football) instead of pushing the ball; [skating and hockey](architecture/winter-and-night.md#ice) on Habán and Špek in winter; just a few
  [other anglers](architecture/winter-and-night.md#daily-life) there; children with bags between the school buildings and on the playground by day; [deer, boar, foxes and hamsters](architecture/nature.md#woods-and-banks); the
  [kľakanica](architecture/winter-and-night.md#the-kľakanica), who sometimes hunts the player after midnight; and at night groups who drink, sit and chat, mainly at the church, the culture house and U Čermáka.
- **2026-12-27, five wishes:** the real [shooting range](places/shooting-range.md) with a choice of guns; [directions](architecture/interface.md#directions) to a real address, drawn on the map; after too much drink one wakes on furniture that really
  stands before the church, not on an invented table; a [mode](architecture/interface.md#noting-what-differs-from-reality) to note what differs from reality, with exact place, pictures and words, ending in a GitHub issue; and an
  [evaluation](guides/another-village.md) of the engine for other villages (only the evaluation, no rebuild).
- **2026-12-27, ten wishes:** real house numbers and a map one can zoom ([Interface](architecture/interface.md#the-big-map)); more places to visit ([church, U Čermáka, Kino](places/enterable-buildings.md)); a better [Záhoráčtina](sources/zahorie-dialect.md);
  a market, fields to work with a tractor, and an own house with bed, food and television with RTVS, Markíza and JOJ ([page](places/home-market-fields.md)); a proper [Calypso](places/traditions.md#rides-on-templ); true shapes of the houses on
  [Mládežnícka](places/streets.md); drinks at U Čermáka, and after too many one wakes at home or on the table by the church, since then a bench ([Drinking](architecture/minigames.md#drinking)).
- **2026-12-27, public buildings:** one can visit the COOP Jednota and the culture house. See [Buildings you can enter](places/enterable-buildings.md).
- **2026-12-26, football ground:** open shed with tables instead of the closed building, as in the user's photographs; our kit blue and red. The photographs show black shorts; the user asked for
  blue and red ones. See [Stadium](places/stadium.md).
- **2026-12-26, Morava:** the river with boathouses and motorboats one can drive. See [Morava](places/morava.md).
- **2026-12-26, autocross:** a track whose vehicles can be driven. See [Autocross](places/morava.md#autocross).
- **2026-12-26, podium:** at events like the Fičák, near the community hall, with Duo Yamaha, Tip Top Band and Ilona Csáková. See [Podium](places/traditions.md#the-podium).
- **2026-12-26, gossipers:** more gossip, and the player can take part. See [Gossipers](architecture/minigames.md#gossipers).
- **2026-12-26, more traditions:** Halloween with children in masks in the village, and New Year's Eve with fireworks at night. See [Traditions](places/traditions.md#halloween).
- **2026-12-26, weather:** it changes, with snow and rain. See [Weather](architecture/weather.md).
- **2026-12-26, roller coaster:** one can ride on it, and every ride has to be paid for, on every attraction. See [Rides](places/traditions.md#rides-on-templ).
- **2026-12-26, tank:** one by the military bunker that can be stolen and can fire. See [Tank](architecture/vehicles.md#the-tank).
- **2026-12-26, Šibačka:** the player has a korbáč and can lash the girls. See [Korbáč](places/traditions.md#the-korbáč).
- **2026-12-26, windows:** no building without windows where reality has them. See [Windows and doors](architecture/world-building.md#windows-and-doors).
- **2026-12-26, traditions:** people at the feasts are not just scenery: they can be fought with, and scream and run when hit. See [Traditions](places/traditions.md#fights-there).
- **2026-12-26, fishing:** has to look real. See [Fishing](architecture/nature.md#fishing).
- **2026-12-26, gamepad:** every button shows the icon of what it does, not a door for everything. See [Touch](architecture/interface.md#touch-and-phones).
- **2026-12-25, buildings and fences, third time:** nothing invented where reality is known: no doors, signs or fences that do not exist, no fences through each other, windows as many as in reality. See
  [Windows and doors](architecture/world-building.md#windows-and-doors) and [Plot fences](data/plot-fences.md).
- **2026-12-25, landmarks:** church, municipal office, post office, stand and small pitch as in reality. See [Landmarks](places/landmarks.md) and [Stadium](places/stadium.md).
- **2026-12-25, police:** officers catch the player by hand and use handcuffs; a car nearby is not enough. See [Arrest](architecture/people-and-play.md#arrest).
- **2026-12-25, solid world:** nobody walks through cars, the bus stops for people, nobody rides on water. Riding and fighting have to look real. See [Vehicles](architecture/vehicles.md).
- **2026-12-25, author:** the settings name the user as developer, with a link to LinkedIn; the user's own wish and the one exception to "no private names". Reports go to the issues of `milan-holes/gajary`.
- **2026-12-25, online:** people who log in are documented, a counter shows who is online, players see each other and play together, and can be kicked. See [Online play](architecture/online.md).
- **2026-12-25, analytics:** Google Analytics to see how many people play. It runs only with an id. (Asking first was given up on 2026-12-30 and came back the same day.)
- **2026-12-25, fights:** more realistic. See [Fights](architecture/people-and-play.md#fights-and-the-drunks-in-the-park).
- **2026-12-25, commits and releases:** Conventional Commits; every deploy is a release with a changelog that is also shown in the game. See [Releasing](guides/releasing.md).
- **2026-12-25, village life:** too much drink blurs the picture for a while; old gossipers in front of some houses; gates open; doorbells ring. Minigames "Last beer standing" and
  "Need for Tractor". See [Minigames](architecture/minigames.md).
- **2026-12-25, settings:** everything the player sets is remembered.
- **2026-12-25, climbing:** the player can climb over walls and fences. See [Climbing](architecture/people-and-play.md#climbing).
- **2026-12-25, houses again:** buildings still differed from Street View: missing details, missing fences and walls, wrong shapes of houses with several
  floors. See [Floors](architecture/world-building.md#floors-of-a-house) and [Buildings](data/buildings.md#method).
- **2026-12-25, scooters and riders:** kolobežky, people riding them and bicycles, both to be stolen; first-person view as an option. See [Vehicles](architecture/vehicles.md#riders) and [Views](architecture/runtime.md#views).
- **2026-12-25, water:** the player can swim in the ponds and catch fish. See [Swimming, fishing and animals](architecture/nature.md).
- **2026-12-25, animals:** stray dogs in the village, chickens and birds.
- **2026-12-25, small screens:** the mission box can be hidden, and the choice is remembered.
- **2026-12-25, night:** drunks, not zombies, walk the village after midnight; **off by default**, switched on in the settings.
- **2026-12-25, lint and tests:** all three assistants run them; the commands stand in `AGENTS.md`.
- **2026-12-25, football:** the player can go to the stadium and play there. See [Football](architecture/people-and-play.md#football).
- **2026-12-25, school:** the primary school and its gym can be visited.
- **2026-12-25, park:** drunks sleep there; woken, they are angry. People can be fought with.
- **2026-12-25, edge of the map:** a police roadblock stands on the streets there.
- **2026-12-25, Špek:** a lake in several parts with bridges, not a river. See [Špek](places/spek.md).
- **2026-12-25, reports:** bugs and ideas go to the GitHub issues of the project, from inside the game.
- **2026-12-25, quality:** tests for the basic functions and ESLint with common rules. See [Testing](guides/testing.md).
- **2026-12-25, missions:** they can be stopped and skipped. See [Missions](architecture/people-and-play.md#missions).
- **2026-12-25, whole village reachable:** Habán and the street Pivovar were not accessible; every street and place has to be.
- **2026-12-25, buildings:** cross-check single buildings again and give them more detail.
- **2026-12-25, character:** the player chooses a character and gives it a name.
- **2026-12-25, installed app:** the game can be installed, played offline, and updates are downloaded and stored. See [Offline app](architecture/offline-app.md).
- **2026-12-25, wiki:** project knowledge is kept in this wiki, after [Karpathy's pattern](sources/llm-wiki-pattern.md), with instructions,
  skills and hooks that work the same in Codex, Claude Code and Antigravity.
- **2026-12-25, village life:** decorations, buildings to enter, bus stops with a red Arriva bus, touch gamepad, phone support,
  settings for detail, Slovak and English.
- **2026-12-25, loading text:** it says "loading map", never the name of the village.
- **2026-12-25, validation:** the stored Street View material is used to check the output. The user will not take photos by hand.
- **2026-12-25, houses:** fronts, wall heights and house numbers have to match reality.
- **2026-12-24, realism:** realistic people instead of blocky ones, real traffic signs, day and night, parked vehicles to take, and a
  camera that follows the mouse without clicking.
- **From the start:** 1:1 with the real village, in streets, buildings and names.

## Choices and their reasons

- **Climbing is on Space (2026-12-25)**, no new key: it works with the jump button of the touch screen too. Houses are not climbed.
- **First person is the second view behind C (2026-12-25)**, one press away, and it is remembered. The game still starts from behind the character.
- **Taking a bicycle or scooter from its rider gives no star (2026-12-25)**, as with cars; the rider runs after the thief instead. Police cars are far faster than a scooter, so a star would end every ride at once.
- **No animal can be hurt (2026-12-25).** They run or fly away in time; nobody asked for more, and children may play.
- **Everything stands on the drawn ground (2026-12-25).** Heights are read from the finished scenery instead of being kept a second time by hand.
- **A report of a bug or an idea only opens GitHub's own form, filled in (2026-12-25).** No key is needed, and the name of the character is never in it. Since 2026-12-27 places that differ from reality are the exception: the server sends them with their pictures, if it has a token.
- **No rules on layout in ESLint (2026-12-25).** The rules look for mistakes; the compact style of the code stays.
- **Rules of fight and match are free of drawing (2026-12-25)**, so tests run them in Node.
- **An update never restarts the game by itself (2026-12-25).** A running mission is not saved, so the player decides when; money and progress are, since 2026-12-27.
- **Aerial photo tiles are not stored for offline play (2026-12-25).** Esri's terms do not clearly allow it; the drawn ground takes over.
- **Fonts lie in the project (2026-12-25)**, not at Google: offline play, and no request to a third party at start.
- ~~**Motorways stay on one level for now (2027-01-01).**~~ Overtaken the same day by the next entry. The user asked for the missing pieces of Bratislava; trams, the raft and trains over the Danube were built. A second level needs two heights at one place in walking, driving, walls and traffic, and bridges the map data do not carry, so it was left rather than faked.
- **Bridges get a second level (2027-01-01).** The user asked to start with the motorway bridges. The levels are real (OpenStreetMap carries them after all, in `level_rules`), only clearance and ramps are estimated. Chosen: a stateless rule (a bridge carries whoever is already at its height) instead of a floor remembered for each mover, because nothing can then get out of step when somebody travels, falls or is carried. Given up: the hand-made bridge of Na Brehu in Malacky, now one of many. See [Bridges](architecture/bridges.md).
- **Underground car parks lie beside the map, not below it (2027-01-02).** Negative heights would have touched every rule about ground, walls and cameras; a room far away behind a dark picture touches none.
- **Trams need no steering (2027-01-01):** they keep to real tracks even when stolen, and cross into the next borough as trains do.
- **Characters are invented types**, never people from the village.
- **Up to 1,000 Street View pictures a month (2027-01-02).** The user raised the project's own limit from 200; Google gives 10,000 free, so the rest stays for players. `scripts/streetview_check.py` counts and stops at it.
- **Street View is a check, not a source of geometry.** Google refuses automated browsers and that is not worked around. Shapes
  come from open [state data](sources/state-survey-data.md) with a licence that allows it.
- **Lidar replaced drawn outlines and predicted heights (2026-12-25).** The Microsoft height predictions did not correlate with
  measured walls (r = 0.03).
- **Fences follow the cadastre, not the gaps between houses (2026-12-25).** Invented fences were the main cause of "walls are off".
- **Lettering in the village is Slovak in both languages.** It is part of the place; only the interface is translated.
- **Graves carry no names**, and no private person is named anywhere, although municipal pages do name some.
- **Municipal photographs are looked at, never shipped.** They have no open licence.
- **No fallback when the outline is unsure:** three house numbers are left out because neither lidar nor orthophoto shows a house.
- **Baking instead of thousands of objects:** builders stay simple to write, [StaticScene](architecture/rendering-performance.md) makes them fast.
- **Credits on the start screen are a licence condition.** See [the sources](sources/state-survey-data.md).
