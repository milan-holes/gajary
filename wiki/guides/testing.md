---
title: "Testing"
type: guide
summary: "Lint, unit tests and the browser tests: what each one checks, how to run them, how to add one, and their traps."
updated: 2027-01-02
tracks: [tests/**/*.ts, eslint.config.js, vitest.config.ts, vitest.browser.config.ts]
---

# Testing

| Command | What it does | Time |
|---|---|---|
| `npm run typecheck` | TypeScript for the game, the tests and the offline worker | 10 s |
| `npm run lint` | ESLint with the recommended typed rules plus a few of our own; no rules on layout | 15 s |
| `npm test` | Unit tests without a browser (`tests/unit`) | 30 to 170 s, by load and cores |
| `npm run test:browser` | Plays the real game in headless Chromium (`tests/browser`), the files side by side | 60 s |
| `npm run check` | All of it | 2 to 3 min |

The browser tests run without the keys of the environment (reports, statistics, Google Maps), so that no test sends anything real.

The browser test needs Chromium once: `npx playwright install chromium`.

## What the tests hold on to

- `map-data`: 15 streets, sound outlines, buildings that can be entered still at their ids, [Špek](../places/spek.md) in several parts, the roofs of Mládežnícka, no tree in the water.
- `walking`: from the church one reaches every starting and travel place, every street, every room, every mission step, every bridge and every table in the [shed at the football ground](../places/stadium.md).
- `towns`: roads between places lead both ways, everything one can start at lies on free ground, no collapsed wide buildings, narrow residential streets or case-duplicate street names, buses and trains go round, the bridge is smooth. `browser/towns` drives to Kostolište, takes the bus to Malacky and a train, and returns over the map (40 s).
- `checkCity` in `town-checks.ts`: cars at the kerb touch no pavement, house or junction; a taken car does not come back; every escalator carries somebody up or down; the [car parks](../architecture/shopping-centres.md) have room. `helicopter`: climbing, landing, roofs, walls, the edge of the map. `browser/city` plays both.
- `passages`: no named street of the other places runs into a wall, a van fits under what stands over a street, and the ground in tiles covers what it did as one sheet.
- `driving`: the same by car for streets and missions; [roadblocks](../architecture/world-building.md#roadblocks) close every road out of the map from side to side.
- `ground`: wheels of every parked vehicle touch the drawn surface, and no bicycle stands in anything. It reads the finished scenery, not the lookup under test.
- `riders`: 90 seconds of traffic in which bicycles and scooters keep to their streets and every car gets on; theft and accident; hands on the bar of all four two-wheelers for three body heights.
- `overtaking`: a car gets past a bicycle and a tractor, but waits for oncoming traffic; the bus gets past a cyclist; three minutes in which nobody touches while overtaking; joggers get on, stay out of houses and do not hold up the cars.
- `lanes`: no car parked in a wall, park or pitch, hardly any touching a footpath, and 100 seconds of traffic that stays on the street, and a car that passes the island on Športová both ways. `weather-clothes`: umbrellas, winter clothes, and people made in a queue.
- `nature`: in and out of three ponds, dry over and wet under the bridges, animals stay where they belong, drunks come only when switched on. `fishing`: the rules, and that every fish can be landed by giving way.
- `climbing`: which walls are climbed and which not, never through the wall, and most garden fences of the village in both directions. `floors`: storeys as high as real rooms, and split roofs that stay one house. `looks`: kinds of walls of towns, blank ends, coloured balconies and windows above lower neighbours.
- `carjack`: the way round a car to its door, and how a flying body turns. `tank`: what the gun hits, and a car that blows up, lands on its roof and is replaced later.
- `analytics`: nothing is loaded from Google before a yes; the hosting counts only in its own builds. `wardrobe`: a look survives writing and reading, rubbish is refused, joints of all dances, never the same dance twice.
- `docker`: the image holds every file the server loads, and neither secrets nor player records get into it.
- `match`, `fight`: the rules, that each fist arrives at the face, and eight whole matches with fixed dice in which both sides score; the two kits can be told apart.
- `street`: cars are solid, bus and cars stop for people, canals and sinking, the whole arrest. `corrections`: what the user found wrong on 2026-12-25 and must not come back: crossing fences, windows, court, office.
- `venues`: drinks, prices, a night's sleep, the television programme, the way from the portal of the church to its altar, and that U Čermáka is entered from Hlavná. `windows`: every house has windows towards its street and a door or a gate, garages fit their walls, no fence stands right before them. `farm`: market days and stalls, one plot from plough to harvest. `map-view`: zoom, drag and search on the big map.
- `shops`: one walks to every shelf and till, every public building has a door with free ground on both sides, the basket adds up.
- `gates`: gates, doorbells, gossipers, falling beside a wall, explicit `PlotFences` material/colour/door overrides, and Street View phantom-fence pruning in Gajary. `minigames`: drinking, the contest and a whole race. `online`: two players and a real server, kick, ban, delete, messages, groups, what is stored. `release`: versions and changelog.
- `morava`: the river can be reached by road, boats stay on it and people get ashore, vehicles over the embankment, and a whole autocross race. `podium`: the programme fits the feasts, the ground is free, the bands take turns, dancing pays once.
- `range`: the shooting range stands where the club says, lanes free, nobody gets into the line of fire, points and prizes. `routes`: directions to every address and travel place, turns, planning anew.
- `daily`: the ice bears, the rinks fit on the ponds, a goal counts only from the front, both hockey teams get the puck; free ways for the school children, places of anglers and night groups; the kľakanica catches walkers and loses runners; animals stay in their woods.
- `school`: every room of the school can be reached, the track is free and 120 m long, rules of the lap and the long jump, the small goal counts, free ways for the children. `windows` also holds the village-wide check: no window behind a neighbour, sheds with a door one can get to, no fence across a lane.
- `report`: what the report function accepts and refuses, that pictures are shown in the issue and taken back if it fails, that the token stays out of the log. `sound`: the siren behind the map.
- The browser tests of one file share a page. Clear what an earlier one may leave behind (`wantedLevel`, `calmDown()`, the place of the ball), or a test fails now and then.
- Never move only one system for long: with the trams alone stepping, a villager frozen on the track held the tram for ever (2027-01-02). Use `pass`, which moves everybody.
- `match` also holds the slide tackle (ball, foul, once per slide), where a long pass comes down and who gathers after a goal. `updates`: the hourly check and that one is asked once; `browser/feasts` opens the window.
- `weather`: snow only in winter, rain only outside it, no feast is rained off, and roads stay drivable.
- `damage`: bodywork is dented where it was hit, and a repair makes it whole. `dialect`: every Slovak word of the game that sounds different in Záhoráčtina is in the dictionary of `src/zahoractina.ts`; new texts often need new words there. `feasts`: the calendar, the rides and the places of the traditions. `coaster`: it gets round, how fast, how long and at how many g. `tank`: its place, turning, aim, reloading and what a shell does. `windows`: no inhabited building without any.
- `texts`: both languages, the start screen, settings, names, no emoji and no sign without a drawing, and that a report never holds the name of the character.
- `browser/game`: start at a chosen place, walk, drive, wake a drunk, lose a fight, hit a villager, play a match, meet a roadblock, start and stop a mission,
  swim, catch a fish, climb the wall of the football ground, steal a scooter from its rider, see through the character's eyes, hide the mission box, meet the drunks of the night,
  open the report form, follow directions to an address, note down a place with a picture, shoot a series at the range, switch to English, be arrested, ride into a canal; no error may appear.
- `browser/feasts`: the [traditions](../places/traditions.md), a fight at each (people run, no child is hit, all come back), the whip at Easter, sweets at Halloween, midnight on New Year's Eve, the weather key, a boat on the Morava, the autocross, the podium, a rumour from bench to bench, stealing and firing the tank, and the icon on the use button in six situations.
- `strongman`: the pillars, stones and points, that the arena is free, that each prize comes once, and a vintage car stolen with its owner. `browser/feasts` steals one too and takes a taxi.
- `browser/feasts` also drinks at U Čermáka until the player is an ape and later passes out, buys the house, sleeps and watches television, buys at the market and ploughs a field.
- `browser/feasts` also goes shopping in the COOP: in through the door, pay, and walk out with an unpaid basket.
- `browser/feasts` also keeps the ball at the feet, plays hockey on Habán, looks for the children at school, enters the south wing and the canteen, drinks with the group at the church, and is caught by the kľakanica.
- `browser/village`: a second player on a real connection, messages and a group, dances, the character editor, a gate, doorbells, gossipers, a fight to the ground, beer and blur, both minigames, news, remembered settings, arrow keys in the settings, key caps.

- `manners`: gestures stay within what a body can do and put the hands where they belong; chats, stories, grudges, bumps, rain, and heads that turn no further than a neck allows.
- `pub`: rules of faraón and chess, positions counted against published numbers, cards of others stay hidden. `friends`: who gets a seat, what a room refuses. `playlist`: which links are YouTube's. `duel`: blows, blocks, combos, the finish and the directions through one's own eyes of [na férovku](../architecture/fair-fight.md).
- `places`: every room of the other places lies in its house, and everything in it can be reached on foot. `browser/places` stands at every errand there, and sleeps in a cell, skates, refuels and milks a cow.
- `skate`, `drone`, `pub-games`: tricks, points, balance and falls; battery, way home and pictures; every field of the dartboard, the counting of oko and that it stays a fair game, 32 different cards. `browser/leisure` does all of it in the game, the drone also with the buttons of a phone, and checks that a new player gets Slovak.
- `city`, `<town>`: hills, trains and links of Bratislava; towers as high as published, decks at their feet low, nothing as broad as a mall and as high as a tower; the stands of the national stadium; the rock of Devín above its rivers, the cycle bridge dry, no hall of the car works twice; one train at a time on the single track, and the Little Danube deep beside its blue bridge, which is dry.
- `trams`, `raft`: every line of every borough follows its tracks without a jump and is taken on by the next one; getting on, driving, ghosts, the tunnel; the course lies in the water, whoever steers keeps the crew. `browser/towns` rides a tram from Staré Mesto to Koliba.
- `rescue`, `village-days`: the way of the ambulance and its crew; menus, classrooms, the walk to church, haircuts, candles, flight of a snowball. `browser/days` plays all of that. Keep the kľakanica away (`appear`) in tests after midnight: whoever she catches wakes in the morning.
- `browser/temper`: a driver honks, shouts, gets out and goes back; somebody run into falls; confession, the flat and the disco from beginning to end.
- `browser/friends`: two real browsers play cards, chess and football and run the fire attack with each other; the PeerJS service is a stand-in. `browser/fun`: the playlist with a stand-in for YouTube, supporters, the kindergarten, a fair fight won and one given up.

- `league`: fixtures, table, week, bench and wages, a career from contract to dismissal, and reading the real table from a page in the form of 2026-12-29. `jobs`: tips, and that bins stand beside the street in nobody's way. `moves`: figures differ, no jumps, hands down most of the time.
- `weeds`, `tags`, `streetview`, `server`: weeds only on free verges, regrowth, reach of the line; where a tag lands, who sees it, what the settings take back; aiming at a house, with stand-ins for Google; addresses of a server elsewhere and who may ask it.
- `browser/work`: contract, bench, being called in, training, the real table with a stand-in for our server, floodlights, a pizza, a bin, a cleared verge, and a tag with and without a witness.
- `life`: reputation, the shared knacks, fire attack, wedding, decree of the mayor, courting and election. `browser/life` plays the three new feasts, a courtship and a campaign from beginning to end, each with a hand that never misses: it shows that they can be finished, not how hard they are.

- `pace`: simulated machines (weak card, slow processor, 30 Hz screen), names of graphics cards, and that the changed pieces of the three.js shaders are still there.
- `streaming`: `Paving` compact height grid, `SatelliteGround` radius loading and eviction, and `RegionStreamer` L0/L1/L2 radius streaming, eviction, and non-duplicating reload of doorbells and house benches.

On the first run they found four fast-travel points inside walls.

## How they work

- `tests/unit/town-checks.ts` holds what must be true of every place (roads open, bus goes round, rooms reachable). Each borough of Bratislava calls it from a file of its own, so that the big maps run side by side.
- `tests/unit/map.ts` builds the **whole village in Node** in about four seconds; `tests/unit/setup.ts` stands in for canvas and page. `reachable(world, radius)` floods the
  village from the church.
- The browser test refuses the game's wish to catch the mouse. Headless Chromium with a caught mouse keeps its compositor thread at 100 % and grows without end; key presses then take up to a minute (measured 2026-12-25, not a fault of the game).
  A run cut off half-way leaves a `node (vitest` process that keeps a core busy; stop it.
- `tests/browser/open.ts` opens the game for all files. It replaces two exact strings in `src/main.ts` to hold the clock, and lets time pass with `window.pass(seconds)`. It starts its own web server and
  loads nothing from the internet.

## Checks by hand

`scripts/check_buildings.py` compares with OSM. Things only a picture shows (look of houses, phone layout, night) still have to be looked at: place `game.camera`, call `world.cull`,
render, read the canvas. Not covered by tests: draw calls ([Performance](../architecture/rendering-performance.md)), the round of the [bus](../architecture/bus-line-260.md), and the
[offline update](../architecture/offline-app.md).

## Traps

- Days in tests count feasts: with a new feast in `FEASTS` every fixed day number after it moves (`day: 8` is New Year's Eve since 2026-12-27).
- The same few officers stand in for every policeman, and the scooter in the traffic may pass the pizzeria with its own prompt: tests find a person by place and keep away from other prompts (two failed now and then until 2027-01-02).
- Prices follow the reputation, which earlier tests of the same page have changed. Set `respect` before counting money.
- Now and then a picture taken with `page.screenshot` never comes back although the page answers. Take it again, or read the page instead.
- Without a graphics card blurred panels, animations and frames eat all time; the browser test switches them off. Remove `DISPLAY` and `WAYLAND_DISPLAY` under WSL.
- A web server inside a test worker hangs. It runs in the global set-up instead.
- A test run that is killed can leave a spinning `node (vitest)` or Chromium behind. That makes the next run look like a hang: `pgrep -af vitest`.
- Do not run the unit tests and the browser tests at the same time: the walks across the village then run out of time.
- The tests of `browser/game` build on each other. One that failed only now and then was a real fault: whoever was knocked out still reeled after waking up. Look for the cause before adding a wait.
- `three` and the game share one page: at most three browser runs side by side (`maxWorkers`). With five on 2026-12-27 they starved each other and tests failed by chance.
- Chance plays along in the browser tests: by day the two teams practise at the football ground and take the ball away, a stray dog, a parked car or weeds by the road may come before what `F` was meant for. Clear the police and choose an hour or a place where nobody else is.
- A friend was once in a while refused right after getting a seat (twice in some fifteen runs). Why the refusal came is **not known**; since then a guest ignores one that comes after the seat (`Room.ts`).
- Let every unit test file keep its own process: with `isolate: false` the walks across the village did not finish in 100 s.
- A door 1 m wide needs a grid finer than 0.5 m, else the room behind counts as closed.
- Look at the time stamp of a picture before judging it; an old one was mistaken for a new one twice.
