---
title: "Kerb parking, shop windows and shopping centres"
type: architecture
summary: "What fills the boroughs of Bratislava: thousands of parked cars that cost nearly nothing, glass fronts of shops, seven shopping centres with escalators, and the car parks under them."
updated: 2027-01-02
tracks: [src/world/StreetBays.ts, src/entities/StreetFleet.ts, src/world/Shopfronts.ts, src/world/places/Mall.ts, src/world/places/Malls.ts, tests/browser/city.test.ts]
---

# Kerb parking, shop windows and shopping centres

Wishes of the user of 2027-01-02. The comparison with [Street View](../sources/street-view.md) had named parked cars and shop windows as what was missing most. All of it is in the boroughs (`town.city`) only.

## Cars at the kerb

- `planBays` lays rows of spaces along residential and smaller named streets, beside the carriageway, or on it where it is 9.6 m wide. That cars line the streets is **observed**; which side and which space is a **guess**.
- No space touches a mapped pavement or cycle lane, a house, a junction, a crossing, a stop, a gate or a tree. That rule is strict because cars on pavements were a complaint of 2026-12-29. Its price: Obchodná, Dunajská or Grösslingová, whose pavements are mapped tight beside the street, have no cars.
- Staré Mesto has about 4,600 spaces, Petržalka 4,400, Ružinov 2,200, Nové Mesto 1,300; four in five are taken.
- `StreetFleet` keeps them as a few numbers per square of 64 m. Only cars within 76 m become [vehicles](vehicles.md), those further off are instanced. What was taken or dented stays a vehicle, and its space stays empty.

## Shop windows

`planShopfronts` gives a place of business from the map a front on the wall it lies at: panes and a door instead of windows, and its sign above. Walls shut in by the next house are avoided. Which shops are there is on the map; what the front looks like is a **guess**.

## Shopping centres

`Malls.ts` lists seven, `Mall.ts` builds them: Eurovea and Stanica Nivy ([Staré Mesto](../places/stare-mesto.md)), Aupark and Galéria Petržalka ([Petržalka](../places/petrzalka.md)), VIVO! ([Nové Mesto](../places/nove-mesto.md)), Bory Mall ([Lamač](../places/lamac.md)) and Avion ([Trnávka](../places/trnavka.md)).

| Centre | Published |
|---|---|
| Eurovea | About 320 shops since the extension of 25 May 2023, up to 4,000 spaces on two levels below ground ([teraz.sk](https://www.teraz.sk/bratislava/eurovea-otvara-25-maja/708691-clanok.html)) |
| Stanica Nivy | Three floors above ground, two below, 2,150 spaces ([noviny.sk](https://www.noviny.sk/slovensko/633454-hb-reavis-postavil-bratislave-novu-autobusovu-stanicu)) |
| Aupark | Three floors; 883 spaces below ground ([Aupark](https://aupark-bratislava.sk/en/parking)) |
| VIVO! | About 170 shops, car park below ground and on the roof ([Wikipedia](https://en.wikipedia.org/wiki/VIVO!_Bratislava)) |
| Bory Mall | Car park below ground ([Bory Mall](https://borymall.sk/en/parking)) |
| Avion | About 3,280 spaces with IKEA ([startitup.sk](https://www.startitup.sk/?p=1221887)) |
| Galéria Petržalka | No source for its car park: **guess** |

The building is measured. Inside, everything is **invented**: the same hall of 36 × 44 m on two floors, a cut of the real size, with other colours, shops and people. Shop names are made up on purpose, so that no real brand sells nonsense.

- The gallery is a `Platform` with `deck`: it carries only who is already up there, like a [bridge](bridges.md). `Belt` moves whoever stands on an escalator. Errands and people look at the height as well.
- Until the test walked up, the surface of the escalator sloped the wrong way and the picture hid it: `checkCity` in `town-checks.ts` now rides every one.

## Car parks below

The ground is a flat plane at height 0, and the whole game relies on it. So a car park does not lie below: it is a room far outside the map, and `useRamp` in `main.ts` moves car or walker there behind a dark picture. The map then shows the ramp. Vehicles over 2.4 m high, 2.25 m wide or 6 m long are turned away. A lift leads to the hall.
