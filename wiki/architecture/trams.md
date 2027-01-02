---
title: "Trams of Bratislava"
type: architecture
summary: "Lines 1, 3, 4 and 9: where tracks and stops come from, how the way of a line is found, riding, driving, the tunnel under the castle, and what is guessed."
updated: 2027-01-01
tracks: [src/entities/Trams.ts, src/world/Tramway.ts, scripts/tram_lines.py, scripts/places/trams.json]
---

# Trams of Bratislava

Since 2027-01-01 trams run in the nine boroughs that have tracks: [Lamač with Dúbravka](../places/lamac.md), [Karlova Ves](../places/karlova-ves.md), [Staré Mesto](../places/stare-mesto.md), [Nové Mesto](../places/nove-mesto.md), [Trnávka](../places/trnavka.md), [Ružinov](../places/ruzinov.md), [Rača](../places/raca.md), [Koliba](../places/koliba.md) and [Petržalka](../places/petrzalka.md).

## Where it comes from

| What | Source | Certainty |
|---|---|---|
| Tracks, platforms | OpenStreetMap by way of Overture | **measured** |
| Lines 1, 3, 4, 9 and the order of their stops | [Timetables at imhd.sk](https://imhd.sk/ba/cestovne-poriadky), valid from 2026-12-13, read on 2027-01-01. Line 7 is no longer there | published |
| Which track a line takes | Shortest way past the platforms on its right | reckoned |
| Tunnel under the castle | Portals from the map, 793 m; its floor straight from portal to portal | length measured, inside **estimated** |
| Masts every 42 m, wire at 5.6 m, portals, number of trams, speed, 11 s at a stop, price of €1 | | **guess** |
| Shape of the tram: four parts, 32 m, low floor, red and grey | | simplified, **estimated** |

## From map to line

`scripts/tram_lines.py` runs inside `build_place.py map` and writes `trams` into the map. It makes a directed graph of the tracks and looks for the shortest way past the platforms of each stop, which have to be on the right (or an island between the tracks). What was in its way, all in `scripts/places/trams.json`:

- Where a track lies in a carriageway the map has the street alone: `inStreet` names 13 one-way carriageways, those of Starý most among them.
- Three tracks at Komisárky are recorded against the direction of travel: `turned`.
- One link at Centrum is missing: `joins`, **estimated**.
- The loop of Petržalka lies on the map of Jarovce: `tramsFrom` in `scripts/places/petrzalka.json`.

Run `uv run --with shapely --with numpy scripts/tram_lines.py <id>` to see the lines of a borough without building its map. `NO WAY between … and …` names the place to look at.

## Riding and driving

- At an open door `F` gets on for €1. Without money one rides anyway, and at some stops an inspector gets on.
- At the **front** door one throws the driver out: throttle and brake, no steering, police after you. One can get off where it stands.
- A line that leaves the map goes on in the next borough with the same number (`Trip.line`, way `tram`), and a tram driven by the player stays theirs (`Trip.drives`). Line 1 is a circle inside Staré Mesto.
- It rings at people and cars on the track and brakes. Whoever does not move is knocked down.
- Cars see trams as `ghosts` of `VehicleSystem`: they brake for them and bounce off, and a tram never gives way.

## The tunnel

Trams follow the [bridges](bridges.md) their tracks lie on. Everything in the game is reckoned on a plain and [lifted to the height of the land](hills-and-skyline.md) on its way to the screen, so a tunnel cannot lie under a hill. While the player is inside, the world is hidden and a tube is shown, sunk by the height of the hill above the line between the portals. From outside a tram vanishes at the portal and comes out at the other one.

## What is missing

Trolleybuses; works cars; points that are set; stops at which two lines meet are served by each in its own time.
