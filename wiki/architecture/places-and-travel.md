---
title: "Twenty-four maps and the way between them"
type: architecture
summary: "Six towns and villages and the 17 boroughs of Bratislava: one map each, one file for what is true of one place only, and how the player gets from one to another by road, bus, train, map and list."
updated: 2027-01-02
tracks: [src/towns/*.ts, src/gameplay/Travel.ts, src/ui/Cities.ts, src/world/landmarks/*.ts, src/world/places/Rooms.ts, src/world/places/Decor.ts, src/world/places/Venue.ts, src/world/places/Ground.ts, src/gameplay/daily/PlaceScene.ts, tests/browser/towns.test.ts, tests/unit/towns.test.ts, tests/unit/places.test.ts, tests/unit/town-checks.ts]
---

# Twenty-four maps and the way between them

Wish of the user on 2026-12-31: Kostolište, Jakubov and the town of Malacky as precise as Gajary, the bus through Kostolište to Malacky, trains, and code in which differences apply to one place only. On 2027-01-01 Stupava and Marianka followed, as the first places towards [Bratislava](../guides/bratislava.md), then its boroughs [Staré Mesto](../places/stare-mesto.md) and [Petržalka](../places/petrzalka.md), and between them and Marianka [Záhorská Bystrica](../places/zahorska-bystrica.md), [Lamač with Dúbravka](../places/lamac.md) and [Karlova Ves](../places/karlova-ves.md), and on the other side [Koliba](../places/koliba.md) and [Nové Mesto](../places/nove-mesto.md), and east of them [Ružinov](../places/ruzinov.md) and [Trnávka](../places/trnavka.md), and north-east [Rača](../places/raca.md) and [Vajnory](../places/vajnory.md), south-east [Vrakuňa](../places/vrakuna.md) and [Podunajské Biskupice](../places/podunajske-biskupice.md), and south of Petržalka [Jarovce](../places/jarovce.md), [Rusovce](../places/rusovce.md) and [Čunovo](../places/cunovo.md).

## One file per place

`src/towns/<id>.ts` holds a `Town`: map file, edges, starting places, fast travel, clinic, bench, meeting points, busy streets, look of streets, roads to neighbours, garages and hospitals, bridges over the railway, and `landmarks`, buildings with a model of their own by their id in the map.
The code that draws and runs a place asks `world.town`; no other file names a place in an `if`. The one switch is `home`: only in Gajary are there missions, feasts, jobs, the football league, gossips and everything else made by hand.

How to add one more: [Another village](../guides/another-village.md).

## One map at a time

All count metres from the same point, so what stands at a fixed spot in Gajary can never get in the way elsewhere. Only one map is in memory: a change of place loads the page anew. Money, crowns and settings are saved as always; the rest of the journey (hour, health, stars, vehicle with plate and damage, bus line) goes through the session storage as a `Trip`. `unpack` takes it only once, so that a reload shows the start screen. A [helicopter](helicopter.md) needs no road: it goes on where it crossed the edge (`Trip.air`).

- **Road:** a main road that leads on is open (`world.exits`, a blue board with the distance), all others end at a [roadblock](world-building.md#roadblocks). An exit knows its height `y`, as some roads leave the map on a [bridge](bridges.md). 5 m behind the edge `exitAt` starts the journey, with or without a vehicle. A link counts for every main road within 60 m of it, or `within` metres where other streets leave close by. Two places may be joined by several roads. Where a slip road and a street with a name leave within 20 m of each other, the named one counts.
- **Bus:** [260, 240, 299, 216, 93, 37, 29, 44, 50, 52, 61, 67, 90 and 91](bus-line-260.md) keep their passenger.
- **Train:** between Malacky and the main station of Bratislava, and from Lamač and Devínska Nová Ves to both, and between the main station, Vinohrady, Nové Mesto and Rača (from Vajnory only out of it), from Nové Mesto over Vrakuňa to Podunajské Biskupice, and from Petržalka to Rusovce, see [Railway](railway.md).
- **List of places:** F2 or the button in the head of the big map opens `Cities`: every place, boroughs of a city (`town.city`) under their own heading, with its distance and three places to start at (wish of the user, 2027-01-01).
- **Map:** the big map lists the other places too, and `fastTravel` to a point that lies in another place (`townAt`) goes there.
- **Start screen:** one button for each; the place is a setting. An invitation to [cards, chess or football](playing-with-friends.md) always leads to Gajary, where the tables and the pitch are. [Other players](online.md) are met in every place, because all share the same coordinates.

The clock moves on by the kilometres between two maps: 2 km Gajary to Kostolište, 1 km on to Malacky, 3 km to Jakubov, 14 km from Malacky to Stupava (**estimated** from coordinates), and 1 km to Marianka, whose map begins where that of Stupava ends. To Bratislava it is 35 km by rail from Malacky and through Záhorská Bystrica, Lamač and Karlova Ves the maps touch (0.3 to 1.5 km between them, **estimated**; 1.2 km of Devínska cesta between Karlova Ves and Devín are left out).

## Landmarks

`church()` draws a church from the axis of its nave, its tower and a few heights. Position, axis and tower come from the outline and the aerial photograph, heights and windows are **estimated**. `arms` are side aisles and chapels under a roof of their own, with a hipped end where the fifth number is given ([Saint Nicholas](../places/podunajske-biskupice.md)).

| Building | Known | From |
|---|---|---|
| Kostolište, St Martin | White tower on the south side, green cap, 29.4 m | Aerial photograph, lidar; tower 17th century, rebuilt 1775 ([e-obce.sk](https://www.e-obce.sk/obec/kostoliste/4-kulturne_dedicstvo.html)) |
| Jakubov, Sts Philip and James | Nave from north-west to south-east, orange spire at its north-west end, 35 m | Aerial photograph, lidar |
| Malacky, Franciscan church | Weathered slate-grey baroque front (*Čierny kláštor*) with white window trim, terracotta roof (ridge 23.6 m), and single 17th-century baroque tower behind the sanctuary (OSM way `61520508`, 30 m) topped by a papal triple cross | Aerial photograph, OSM, Street View (`CAoSF0NJSE0wb2dLRUlDQWdJQ01vSl9JeHdF`); 1653 ([e-obce.sk](https://www.e-obce.sk/obec/malacky/4-kulturne_dedicstvo.html), [malackepohlady.sk](https://malackepohlady.sk/)) |
| Malacky, Holy Trinity | White tower with dark cap in the west, 35 m | Aerial photograph, lidar |
| Malacky, synagogue | Striped front, two towers of 17.4 m, horseshoe arches | Two photographs, looked at only; outline and height from the lidar |
| Malacky, château | Four wings round a yard, red roof, ridge **estimated** at 14.5 m | Aerial photograph; the lidar gives one height for the whole, 21.9 m, which seems to be a turret or a tree; rows of windows are a **guess** |
| Stupava, St Stephen | Tower 45.2 m with onion cap before the nave, two side chapels | Aerial photograph, lidar |
| Stupava, St Sebastian in Mást | 33.8 m | Aerial photograph, lidar |
| Stupava, synagogue | Plain hall with hipped roof, 15.4 m; windows **estimated** | Lidar, [stupava.sk](https://www.stupava.sk/welcome-to-stupava/) |
| Marianka, basilica, Holy Well, shrines | See [Marianka](../places/marianka.md) | Aerial photograph, lidar |

## Rooms

Asked for by the user on 2026-12-31. What there is and what is real: [Malacky](../places/malacky.md), [Kostolište and Jakubov](../places/kostoliste-jakubov.md), [Stupava](../places/stupava.md), [Marianka](../places/marianka.md). Rooms in Gajary are older and work [their own way](../places/enterable-buildings.md).

- `src/world/places/<Place>.ts` gives a town its `TownPlaces`: `rooms` (building, door, size), houses that are only roofs on posts (`open`), houses modelled whole (`bare`), colours (`skins`), points whose sign is made here (`signed`), and `build`.
- `openRoom` snaps the door to the nearest wall, cuts the ground out under the room and returns a `Decor`. In its frame +X is right for whoever looks at the door from the street and rooms go from z 0 to -deep. More than a metre of `thick` makes a passage, as under the tower of Jakubov.
- Trees are cut back where their crown would hang into a house with a room, in every place.
- One room may run through several measured parts of a house: `headroom` starts the walls between them above it.
- `Venue`: people with hours and an `Errand` for every thing to do. `PlaceScene` plays them: a price, a time in a pose, or presses in the right moment (`strokes`), then health, money or an effect.
- Football, hockey, shops, bars and floodlights are the systems of Gajary; the town gives `pitch`, `rinks`, and zones `fuel` and `wash`. The ice of the arena never melts (`world.icy`).
- The unit test walks into every room on a grid and checks that each errand, till and dish can be reached and no wall sticks out of the house. Since 2027-01-01 it also walks from every fast-travel place to a street; that showed that the yard of the Franciscan monastery in Malacky had no way out on foot, because a narrow roof over its entrance stood there as a solid block.

## Size

Malacky has 12,182 buildings and 905 vehicles. A step of the simulation takes as long as in Gajary (2.4 and 2.3 ms), 419 draw calls against 384 at the starting place. Memory after a collection: 460 MB against 260 MB. With the measured buildings it was 510 MB and 1,170 pictures on the graphics card at first; now all name plates of a street share one picture, and in a town with many gates a car stands behind fewer of them (2026-12-31, headless). The rooms add 15 MB, 0 ms and no draw calls worth naming at the starting place: 2.2 ms, 420 calls, 478 MB; people in them exist only while somebody is near. At first they cost 130 MB, because a room held the numbers and signs it was drawn from; both are now let go after building. The aerial photograph is coarse everywhere and fine only where somebody goes, see [Rendering](rendering-performance.md). Stupava is lighter than Malacky: 1.7 against 2.6 ms a step, 270 against 312 draw calls, 435 against 521 MB before a collection (2027-01-01, headless, medium quality).

Boroughs, 2027-01-01, headless, medium quality:

| | Malacky | Staré Mesto | Petržalka |
|---|---|---|---|
| One step of the simulation | 2.7 ms | 3.0 ms | 2.6 ms |
| Draw calls at the start | 312 | 342 | 186 |
| Memory after a collection | 272 MB | 482 MB | 465 MB |
| Pictures on the graphics card | 262 MB | 254 MB | 163 MB |

At first Staré Mesto needed 673 MB for pictures: boards of stations and stops with the same words now share one, and where there are more than 250 shops their signs are drawn at half the size. Petržalka had 3,883 parked vehicles and 5.4 ms a step; no place parks more than 1,500 now. Rača takes 2.7 ms a step and 231 draw calls, Vajnory 1.5 ms and 312 (2027-01-01, same conditions).
