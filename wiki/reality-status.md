---
title: "Real or guessed"
type: overview
summary: "For every kind of thing in the village: measured, observed, estimated or guessed, with source and typical error."
updated: 2027-01-02
---

# Real or guessed

The user judges the game by how close it is to the real village, so this table has to stay honest. For the whole picture start at the
[Overview](overview.md). When something moves up a
row, change it here. What to do about the weak rows is in [Open gaps](open-gaps.md).

| What | State | Source | Error or limit |
|---|---|---|---|
| Building outlines | Measured | [Lidar roofs](data/buildings.md); walls assumed 0.3 m inside the roof edge | 145 newer houses use OSM, 79 come from aerial detection |
| Ridge height, roof form, ridge direction | Measured | Lidar, orthophoto | Some errors on small or shaded roofs |
| Wall (eave) height | Estimated | Ridge minus slope, roof shadows, photos | Median 0.34 m off on 19 measured walls, up to 0.8 m; west of x = -860 less certain |
| Roof colour | Measured | Orthophoto | Shade varies with light |
| Wall colour, about 40 buildings | Observed | [Street View pictures](sources/street-view.md) | |
| About 110 buildings, 30 fences and the entrances of 9 houses in Lamač and Dúbravka | Observed | [Street View](sources/street-view.md#lamač-and-dúbravka-2027-01-02) | The four landmarks from 3 to 4 sides |
| About 100 buildings and 300 fences in Devínska Nová Ves and Záhorská Bystrica | Observed | [Street View](sources/street-view.md#devínska-nová-ves-and-záhorská-bystrica-2027-01-02) | Fences of eight streets follow what most houses there have |
| Towers, blocks and about 85 other buildings of Staré Mesto and Petržalka | Observed | [Street View](sources/street-view.md#staré-mesto-and-petržalka-2027-01-01) | Kind of wall and colour by eye; the rest of Bratislava by [rule](architecture/world-building.md#walls-of-towns) |
| Wall colour, 463 houses | Estimated | Strip of wall visible from the air | White, light or tinted is reliable, the shade is not |
| Wall colour, the rest | **Guess** | Drawn from the measured mix | |
| Windows and doors: which wall, how many | Estimated | [Rules](architecture/world-building.md#windows-and-doors) counted in the street pictures | Real only where a photo shows the house; 50 windows on seven houses of Devínska Nová Ves and Záhorská Bystrica are measured, ± 0.2 m |
| Windows and doors: form and colour; chimneys | **Guess** | Style by age and house id | |
| [Church](places/landmarks.md): front, tower, gate, chapels | Observed | Open photos, lidar outline | About 5 %; choir estimated |
| Municipal office and post office: front | Observed | Photos on gajary.sk | About 0.2 m; short sides estimated |
| Rooms and furniture of the [buildings one can enter](places/enterable-buildings.md) | Guessed | | Outlines, doors and windows are measured or observed |
| Stand, shed with tables, court, fences of [ŠK Gajary](places/stadium.md): look | Observed | Pictures of the football school and of the club | Heights about 0.3 m |
| [Shooting range](places/shooting-range.md): roof, rows of targets, embankment lines, yard, roads | Measured | Orthophoto 2020, OSM | Inside observed in the club's photos of 2014 to 2016; heights and number of stands estimated; lending of guns invented |
| [River Morava](places/morava.md): river, roads, woods, cabin outlines, embankment line | Measured | OSM | Heights and depth are a **guess**, single trees scattered |
| Boathouses, boats, autocross track | **Invented** | Wish of the user; harbour and motor club are real | Look and place of the track unknown |
| Podium at the feasts | Observed place, **invented** look and programme | Pictures of the Fičák; the user named the acts | |
| Canals: line | Real | OSM | Width and depth are a **guess** |
| Floors, raised cellars, steps to the door | Estimated | Measured wall height, usual room height | See [World building](architecture/world-building.md#floors-of-a-house) |
| Street lines | Measured | OSM, nine ways re-centred on the orthophoto | 28 of 932 camera positions lie off the carriageway |
| Street widths | Estimated | Aerial cross-sections of 59 ways | |
| Street names, house numbers | Real | OSM | All but 3 numbers stand on a building |
| [Plot fence](data/plot-fences.md) lines | Measured | Cadastre | A line may have no fence in reality |
| Gates in fences | Estimated | Least green spot in the orthophoto | |
| Fences that close a yard at the house line | Estimated | House corners, cadastre; seen in four pictures | 340 yards |
| [Garages, gates and paths to houses](data/ways-in.md) | Estimated | Paved ground before the wall in the orthophoto of 2020; nine on Mládežnícka by eye | That one drives in is seen, the door is not; shade and dry grass mislead |
| Kind, height, colour of fences | **Guess** | Usual look of the street | Real only near the 16 pictures |
| Trees | Estimated | Detected from the air; leaves, boughs and bark are drawn, not of a real species | Too few in the leafless eastern half |
| Bus stops and the streets of [line 260](architecture/bus-line-260.md) | Real | OSM, orthophoto, municipal photos | |
| Bus times | **Guess** | | |
| [Graves](places/cemetery.md): place, width, shade | Measured | Orthophoto | Headstone shapes are a guess |
| [Pitch, court](places/stadium.md), flower beds, playground: position | Measured | Orthophoto | |
| [Rooms](places/enterable-buildings.md): outline | Measured | Lidar | |
| Rooms: layout, furniture | **Guess** | Only their use is known | |
| Downpipes, sills, meter boxes, canopies, aerials, balconies | **Guess** | Fixed per house id | Real only on the houses in the pictures |
| Ponds Habán: outline, name | Real | OSM | Reeds and depth are a guess |
| [School track, pit, paths, covered walk](places/school.md) | Measured | Orthophoto of 2020 | About 0.3 m |
| [School rooms, small pitch, shelters, yard equipment](places/school.md) | **Guess** in place and look | That they exist: municipality, user | |
| [Skating, hockey, anglers, school children, night groups, kľakanica](architecture/winter-and-night.md) | Invented | | Places named by the user; the ponds, school buildings and benches are the real ones |
| [Animals and fish](architecture/nature.md) | Invented | | Kinds usual in Slovak villages and ponds; numbers and places are a **guess** |
| [Špek](places/spek.md): waters, dam, two footbridges | Measured | OSM, orthophoto 2020 | Third bridge, plants and depth are a guess |
| Houses at two corners of 1. mája and Mládežnícka | Observed | [One picture each](places/streets.md#the-two-photographed-corners) | About 0.5 m along the wall |
| [Gossipers, doorbells, minigames](architecture/minigames.md), what people say | Invented | Wishes of the user | The course of the race runs on real streets |
| [Wedding, pig feast, contest of the firemen](places/more-feasts.md) | Invented | | General Slovak customs; not known for Gajary. The fire brigade is real |
| [Reputation, courting, election](architecture/reputation.md) | Invented | | Nothing to do with real people or the real mayor |
| [Lunch, lessons, mass, snowmen, ambulance](places/village-days.md) | Invented | Wishes of the user | Hour of the mass, menu and prices are a **guess** |
| [FUČO Barber Studio](places/village-days.md#fučo-barber-studio) | Name, doors, windows, colours, roofs: pictures of July 2026 from the user; width and ridge: orthophoto | Heights ± 0.4 m | Inside, prices and hours are a **guess** |
| [Hills of Staré Mesto](architecture/hills-and-skyline.md) | Measured beside houses | Lidar of ÚGKK SR | Between houses **estimated** to some 2 m |
| [Kostolište, Jakubov, Malacky, Stupava, Marianka, Záhorská Bystrica, Lamač, Karlova Ves, Devín, Devínska Nová Ves, Koliba, Nové Mesto, Ružinov, Trnávka, Rača, Vajnory, Vrakuňa, Podunajské Biskupice, Jarovce, Rusovce, Čunovo, Staré Mesto, Petržalka](data/other-places.md): outlines, ridges, plots, streets, numbers, stops, tracks | Measured | Lidar and cadastre of ÚGKK SR, Overture Maps, December 2026 | Eaves, gates and low parts beside towers estimated; walls, windows and kinds of fence a **guess** |
| [Trains](architecture/railway.md) | Tracks measured, trains **invented** | OpenStreetMap | Timetable, livery and speed are ours |
| Police roadblocks, drunks, match | Invented | Part of the game | |
| Kits of the footballers | Observed, shorts by wish | Photographs of the club, 2019 | Real shorts were black |
| [League](architecture/football-career.md): clubs and real table | Measured | Futbalnet, asked hourly | Colours and strength of the clubs are a guess, results of the player's season invented |
| Floodlight masts, bins, bin day, place of the bin lorry | **Guess** | Wish of the user | Real days of collection unknown |
| Openings in fences so that houses can be reached | Estimated | Shortest way through | 73 places |
| Transformer tower Ts-1 | Observed | Audit note, OSM outline | Which building it is and its height are estimated |
| Solar panels on the gym and municipal office | Real | Municipality | Number and layout **guessed** |
| Decorations at house fronts | **Guess** | Fixed per house id | |
| Parked vehicles | **Guess** | In driveways behind real gates and in car parks; five cars were seen in photos | |
| Cars at the kerb, shop windows in Bratislava | **Observed** in general, each one a **guess** | [Spaces and fronts](architecture/shopping-centres.md) by rules; shops are on the map | |
| Shopping centres of Bratislava | Building measured, inside **invented** | That they have a car park below ground is published, except for Galéria Petržalka | |
| Helicopter at the airport | **Invented** | Wish of the user | |
| People on bicycles and scooters | **Guess** | Wish of the user; number, looks and ways invented | |
| Traffic signs | Mostly **guess** | Placed by Slovak practice; crossings and `GAJARY` signs are from OSM | |

Older percentages such as "85 % match" in the [audit](sources/streetview-audit.md) were rough visual impressions. Do not quote them.
