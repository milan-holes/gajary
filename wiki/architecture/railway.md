---
title: "Railway in Malacky"
type: architecture
summary: "Tracks, platforms, wires, trains one can board and be hit by, and the bridge of Na Brehu over line 110."
updated: 2026-12-31
tracks: [src/world/Railway.ts, src/world/Flyover.ts, src/entities/Trains.ts]
---

# Railway in Malacky

Line 110 Bratislava - Kúty passes through Malacky; it is electrified and has two tracks ([Bratislava region](https://bratislavskykraj.sk/wp-content/uploads/2025/12/kcp-110.pdf)).

## Tracks and station

31 pieces of rail and three platforms are measured (OpenStreetMap, by way of Overture). `mainLines` joins the two that run through from edge to edge. The real platforms lie between tracks 4.6 m apart, so `trimmed` cuts them back to 1.6 m from the middle of each rail track. Height of the platforms (0.38 m), masts every so many metres, wires, lamps and boards are **estimated**.

## Trains

`Trains` runs one train per track, keeping to the right: Bratislava in the south, Kúty in the north. Most are three-car double-deck units that stop for 18 seconds; every third is a goods train that does not. Timetable, livery and speed (23 m/s) are **invented**.

- F by a standing train gets on for €2. One gets off only at a platform.
- A train that leaves the map with the player comes back two hours later. The next stations are not built.
- A moving train knocks down whoever stands on the track. People keep off it, vehicles are not looked at.
- Police cannot seize a passenger.

## The bridge

Road and rail meet only once, where Na Brehu crosses the tracks; no level crossing is mapped, so there are no barriers. `planFlyovers` lifts the road to 6.7 m with ramps of 150 m (**estimated**, what wires need), `passUnder` cuts other ways and trees out from under the ramps, and [`Relief`](../places/morava.md#autocross) carries feet and wheels. One place has one height only: nothing but trains passes below.
