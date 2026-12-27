---
title: "Another village with this engine"
type: guide
summary: "Evaluation of 2026-12-27: what of the game works for another village as it is, what is tied to Gajary, a trial with Jakubov, and what to do in which order."
updated: 2026-12-27
---

# Another village with this engine

The user asked on 2026-12-27 how much of the engine could be used for other villages. Nothing was changed for it; this is the answer.

## The trial

Roads, buildings and water of Jakubov, 5 km away, were taken from Overture Maps (109 roads, 770 buildings, one minute to fetch), brought into the [map format](../data/map-format.md) by a script of 40 lines, and given to `GajaryWorld`.

- It was built without changing a line of the engine, in under a second: streets, pavements, houses with windows, doors, chimneys and benches, street lamps and wires. [Directions](../architecture/interface.md#directions) worked at once.
- Wrong at once: the church of Jakubov came out as a copy of ours, because `kind: church` draws the church of Gajary; vehicles stood at their places in Gajary, as `VehicleSystem` and `ParkedFleet` hold fixed places; roads had no aerial photo in the test.
- Not tried: people, traffic, missions and the bus in a foreign map. Heights and colours of the houses were made up, because only [lidar](../data/buildings.md) and the orthophoto give the real ones.

## The code

Counted by file on 2026-12-27, 37,400 lines in `src/` and `server/`; a file belongs to where most of it belongs, so this is an **estimate**.

| Share | What |
|---|---|
| 59 % as it is | People, vehicles, damage, fights, police, swimming, fishing, weather, day and night, houses, fences, gates, collisions, routes, rendering, online play, offline app, settings, touch, report mode |
| 20 % general, with places or names of Gajary in it | `main.ts`, `GajaryWorld`, `VehicleSystem` in parts, radar and map, gossipers, animals, calendar, races, fields, market |
| 21 % only Gajary | Church, school, stadium, shops, rooms, river, shooting range, Špek, feasts with their places, missions, bus 260, dialect |

## The data

| Layer | For other villages in Slovakia |
|---|---|
| Roads, outlines, addresses, woods, water (OSM, Overture) | Yes, worldwide; how complete differs from village to village |
| Lidar, orthophoto, cadastre of the state | Yes, all of Slovakia, same formats. Abroad each country has its own or none |
| Our scripts | The methods are general, but every script holds the origin of Gajary itself, and `build_gajary_map.py` (1,700 lines) mixes them with some hundred corrections made by hand for Gajary |
| Looks of single houses, signs, rooms | No: work by hand from pictures, the largest part of the effort here |

## What it would take

1. **One file per village** (`villages/<name>/`): origin, bounds, starting places, fast travel, parked vehicles, missions, feasts, list of landmark modules, texts, corrections. The game loads one by name. Removes the 20 % in the middle.
2. **Landmarks as plug-ins:** each names its building id; without one, a plain church, school or shop is drawn from its outline and height.
3. **One pipeline with a parameter:** `build_village.py <config>`, its corrections in the config; first proof is that Gajary comes out byte for byte as before.
4. **A second village** as the test, best in Slovakia because of lidar and orthophoto.

After that a village as good as "all streets, houses with true shape and height, traffic, people, minigames that need no place of their own" is a matter of data and little handwork. The faithful landmarks, rooms and customs stay handwork for each
village; the [report mode](../architecture/interface.md#noting-what-differs-from-reality) is meant to let people who live there say what is wrong.

**Recommendation:** do step 1 and 2 only when a second village is really wanted; until then new code should keep places in data and not in logic, as `MapMeta.beyond` does for the parts of the world.
