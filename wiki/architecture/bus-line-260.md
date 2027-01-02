---
title: "Bus line 260"
type: architecture
summary: "The red Arriva buses 260, 240, 299, 216, 93, 37, 29, 44, 50, 52, 61, 67, 90 and 91 through all places: real stops and streets, the closed driving path, riding along, stopping for people, overtaking, and what is simplified."
updated: 2027-01-01
tracks: [src/entities/BusLine.ts, src/world/BusStops.ts]
---

# Bus line 260

Line 260 joins Gajary and Malacky and is run by ARRIVA ([source](../sources/bus-line-260.md)). In the game two red buses drive it and
a third stands at the Garáže terminus, as in the orthophoto.

## Path and stops

`BusLine` builds one closed path from the real road ways, in the right-hand lane; in Gajary 5.5 km: Garáže, Na Riadku, along Hlavná to
where the road to Kostolište leaves the map, and back. Corners are rounded; the speed limit at each metre follows from the curve. Order of stops:

Na Riadku, Kostol, Záhorácka, Gagarinova, (Malacky), Gagarinova, Záhorácka, Kostol, Na Riadku, Garáže.

## The other places

Since 2026-12-31 (wish of the user) the line is a `Route`: `gajaryRoute` is the hand-made one above, `mappedRoute` reads `lines` of a [map](../data/other-places.md) made by `build_place.py`, which finds the way along real streets and the stops served on the right-hand side. Line 260 runs Gajary, Kostolište, Malacky station; line 240 Jakubov, Kostolište, Malacky. `Buses` holds all lines of a place. Which streets they take through Malacky is **estimated** from the stops that carry their number. Since 2027-01-01 line 299 (Bratislava, Stupava, Malacky, [idsbk.sk](https://idsbk.sk/download/1iqrt001sx51d.pdf)) joins Malacky with Stupava and runs on to Záhorská Bystrica on the map of Marianka, and line 216 joins Stupava and Marianka; the order of the western stops of 216 in Stupava is **estimated**. Both end in the game where the maps end. `boards` gives them their signs, and the stop where a bus turns is the one nearest to the turn, whichever side of the street it is on.

Line 37 runs from the SNP bridge through Karlova Ves and Lamač to Záhorská Bystrica, over four maps; the way along the embankment, Mlynská dolina, Patrónka and the crematorium is published ([Transit](https://transitapp.com/en/region/bratislava/mestsk%C3%A1-hromadn%C3%A1-doprava/bus-37)), the streets between are **estimated** from the stops. Line 29 runs from the SNP bridge along the Danube through Karlova Ves and [Devín](../places/devin.md) to [Devínska Nová Ves](../places/devinska-nova-ves.md), also over four maps; its ends are published ([imhd](https://imhd.sk/ba/doc/en/4641/How-to-get-to-Devin-Castle-by-public-transport)), the streets **estimated** from the stops that carry its number. Line 93 joins Staré Mesto and Petržalka over the SNP bridge; its streets follow the stops that carry its number and the red bus of the region drives it, not the city's own. Lines 44 (Staré Mesto to Kramáre), 50 (Koliba over Nové Mesto to Ružinov), 52 ([Rača](../places/raca.md) to [Vajnory](../places/vajnory.md)) and 61 (Staré Mesto over Nové Mesto to the airport) and 67 ([Trnávka](../places/trnavka.md) over [Vrakuňa](../places/vrakuna.md) to Ovčiarska in [Podunajské Biskupice](../places/podunajske-biskupice.md)) follow streets **estimated** from their stops. So do 91 ([Petržalka](../places/petrzalka.md) over [Jarovce](../places/jarovce.md) and [Rusovce](../places/rusovce.md) to [Čunovo](../places/cunovo.md)) and 90 (Petržalka over Rusovce to the Danubiana). The real 91 starts in Staré Mesto and the real 90 at the new building of the National Theatre; here both start in Petržalka (**simplified**). Between Rusovce and Čunovo they take the old road, where their stops are.

A bus that reaches the edge calls `edge`: with the player on board the next place is loaded and the player sits in the same line there ([travel](places-and-travel.md)); without, it comes back 48 minutes later.

## Details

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

- Departure times are a **guess**.

Test of 2026-12-25: 11 stops in a row served in order, no collision on the path, never blocked.

While somebody [throws its driver out](vehicles.md#throwing-the-driver-out) the bus stands still (`held`); after that it is off the line and the garage sends another one.
