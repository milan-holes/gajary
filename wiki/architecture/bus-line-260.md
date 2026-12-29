---
title: "Bus line 260"
type: architecture
summary: "The red Arriva bus Gajary - Malacky: real stops and streets, the closed driving path, riding along, stopping for people, overtaking, and what is simplified."
updated: 2026-12-29
tracks: [src/entities/BusLine.ts, src/world/BusStops.ts]
---

# Bus line 260

Line 260 joins Gajary and Malacky and is run by ARRIVA ([source](../sources/bus-line-260.md)). In the game two red buses drive it and
a third stands at the Garáže terminus, as in the orthophoto.

## Path and stops

`BusLine` builds one closed path of about 4.4 km from the real road ways, in the right-hand lane: Garáže, Na Riadku, along Hlavná to
the edge of the map, and back. Corners are rounded; the speed limit at each metre follows from the curve. Order of stops:

Na Riadku, Kostol, Záhorácka, Gagarinova, (Malacky), Gagarinova, Záhorácka, Kostol, Na Riadku, Garáže.

At Na Riadku the bus goes round the flower bed, so that the shelter is on its door side both ways.

`BusStops` draws the stops: plate, shelter, bicycle shelter, planters and notice board as rebuilt in 2024
([municipality](../sources/municipality-website.md)). Places come from the orthophoto (`STOP_LOOKS` in the map builder).

## Riding

F or 🚪 at an open door gets on, the same key asks for the next stop. The parked bus
at Garáže can be driven.

## People in its way

`personAhead` looks 34 m along its own path, round bends too. The bus brakes with up to 7.5 m/s² for a person, sounds the horn after 1.2 seconds and waits as long as they stand there. An abandoned car
it shoves aside after seven seconds, never a person. Until 2026-12-25 it only looked for vehicles and drove through people.

## Overtaking

Since 2026-12-28 (wish of the user) it no longer crawls behind a cyclist or a tractor. `overtake` moves it up to 3.1 m to the left of its path and back, by the [rules for cars](vehicles.md#speeds-and-overtaking), and only if it is done before the next stop
and there is no bend. The two drivers go at different speeds. In the test it gets past a cyclist at 11 of 12 places on the line and keeps at least 0.9 m away.

## Simplified

- The bus turns before the [police roadblock](world-building.md#roadblocks) at the edge of the map, never nearer than 28 m. It skips 48 minutes on the clock and comes back.
- Departure times are a **guess**.

Test of 2026-12-25: 11 stops in a row served in order, no collision on the path, never blocked.

While somebody [throws its driver out](vehicles.md#throwing-the-driver-out) the bus stands still (`held`); after that it is off the line and the garage sends another one.
