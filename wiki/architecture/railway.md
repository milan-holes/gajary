---
title: "Railway in Malacky and Bratislava"
type: architecture
summary: "Tracks, platforms, wires, trains one can board and be hit by, and the bridge of Na Brehu over line 110."
updated: 2027-01-01
tracks: [src/world/Railway.ts, src/world/Flyover.ts, src/entities/Trains.ts]
---

# Railway in Malacky and Bratislava

Line 110 Bratislava - Kúty passes through Malacky; it is electrified and has two tracks ([Bratislava region](https://bratislavskykraj.sk/wp-content/uploads/2025/12/kcp-110.pdf)).

## Tracks and station

31 pieces of rail and three platforms are measured (OpenStreetMap, by way of Overture). `mainLines` joins the two that run through from edge to edge. The real platforms lie between tracks 4.6 m apart, so `trimmed` cuts them back to 1.6 m from the middle of each rail track. One that is mapped a little askew between its tracks, as both of Podunajské Biskupice, is laid parallel to them first, or nothing of it would be left. Height of the platforms (0.38 m), masts every so many metres, wires, lamps and boards are **estimated**.

## Trains

`Trains` runs one train per track, keeping to the right: in Malacky Bratislava in the south, Kúty in the north. Most are three-car double-deck units that stop for 18 seconds; every third is a goods train that does not. Timetable, livery and speed (23 m/s) are **invented**.

- F by a standing train gets on for €2. One gets off only at a platform.
- A train that leaves the map with the player comes back two hours later. The train to Bratislava goes on there instead (`RailPlan.town`), and the one to Malacky comes back from there.
- A moving train knocks down whoever stands on the track. People keep off it, vehicles are not looked at.
- Police cannot seize a passenger.

## Bratislava hlavná stanica

110 pieces of track and bent platforms, measured. `build_place.py` cuts a bent platform into straight pieces of some 24 m (`straight`). With so many switches `mainLines` is no help: `via` in the town file names points the train passes, and `railPath` finds the way without turning back. The train to Malacky and the one to Trnava have a platform each (`platform`) and do not share a track on the map. The arriving train passes the road to Karlova Ves within a few metres, so the exits of a place are not asked while one sits in a train. Which tracks the real trains take is a **guess**; 35 km are an **estimate**. Since 2027-01-01 the train to Trnava leads to Bratislava-Vinohrady on the map of [Koliba](../places/koliba.md), and one comes from Bratislava-Nové Mesto as well.

## Lamač

Two platforms, each between two tracks, measured. `via` leads the train to Malacky along the track beside the southern one; without a point at the platform it took a siding. Whoever rides between Malacky and the main station passes Lamač without a stop, so that the game loads only once (our choice); `past` lets those who board at Lamač arrive on that line.

**Petržalka and Rusovce:** tracks and platforms are measured. Trains run Petržalka to Rusovce and back (10 km, **estimated**), on a [single track](#trains) at Rusovce. The second way goes on in Nové Mesto since 2027-01-01 (13 km, **estimated**); the stretch over the Danube lies on neither map and is skipped. A platform longer than 240 m is cut back from its tracks piece by piece: as one piece that of Petržalka had lain 3.8 m from the train. One steps out up to 3.1 m from the middle of the track, as far as the edges are in the map.

**Single track:** where both ways run on the same rails for a stretch (`Trains.single`: the line to Dunajská Streda through [Vrakuňa](../places/vrakuna.md) and [Podunajské Biskupice](../places/podunajske-biskupice.md)), only one train at a time is on the map, and no goods train, so that nobody waits more than about five minutes. That the line has one track is in the map; the timetable is a **guess**.

**Several destinations on one track** (`also` in the town file, `Train.goal`): passenger trains take turns. From Nové Mesto they go to Vrakuňa or Petržalka, from Vinohrady to Rača or Vajnory, from the main station to Vinohrady or Nové Mesto. In which order is **invented**.

## The bridge

Road and rail meet only once, where Na Brehu crosses the tracks; no level crossing is mapped, so there are no barriers. `planFlyovers` lifts the road to 6.7 m with ramps of 150 m (**estimated**, what wires need), `passUnder` cuts other ways and trees out from under the ramps, and [`Relief`](../places/morava.md#autocross) carries feet and wheels. One place has one height only: nothing but trains passes below.
