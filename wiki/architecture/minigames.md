---
title: "Minigames, beer, gates and gossipers"
type: architecture
summary: "Last beer standing, Need for Tractor, autocross, drinking and blurred vision, gates that open, doorbells, and the old ladies on the benches."
updated: 2026-12-31
tracks: [src/gameplay/Activities.ts, src/gameplay/Beer.ts, src/gameplay/BeerRules.ts, src/gameplay/Drinking.ts, src/gameplay/Doorbells.ts, src/gameplay/Race.ts, src/gameplay/RaceRules.ts, src/entities/Gossips.ts, src/entities/GossipTales.ts, src/world/Gates.ts, src/ui/GamePanel.ts]
---

# Minigames, beer, gates and gossipers

`Activities` holds all of it and decides what F does; the rest of the game is reached through the interface `Host`. The files ending in `Rules` draw nothing, so that
[tests](../guides/testing.md) can play them. It also passes on the [rides](../places/traditions.md#rides-on-templ) and the [traditions](../places/traditions.md), and holds [ice, daily life and the kľakanica](winter-and-night.md) and the [lap and long jump at the school](../places/school.md#sport). Everything here is a wish of the user of 2026-12-25; what people say, the prizes and the rivals are invented.

## Last beer standing

At a table in [Matelko](../places/enterable-buildings.md), entry €10, three opponents. A marker swings over a bar: Space while it is in the green takes a gulp, three gulps empty a glass, three spills lose.
The green gets narrower and the marker faster; every third glass is wine. The last one upright wins.

## Need for Tractor

Sign up in the orange ring on Hlavná near (-176, -19) or travel there. Five tractors, one lap of about 2 km over Hlavná, Gráfova, Skuteckého and Športová; prizes 500, 250 and 100 €. Shift gives a
turbo, three times a race. `routeAlong` finds the way on named streets of the [map](../data/map-format.md), so it follows a corrected map.

- Traffic leaves the streets meanwhile (`closeStreets`). Rivals wait a little for a slow player and hurry behind a fast one.
- Arrows show only the next 110 m, because the lap uses some streets twice and arrows of both directions would lie on top of each other.
- More than nine seconds off the course puts the player back onto it. X, or getting out, gives up. The best time is remembered.

## Autocross

The same `Race` with another `RaceSetup` (`AUTOCROSS`): three laps on the [clay track](../places/morava.md#autocross), four rivals, no turbo, the streets stay open. `progress` takes the point of the course nearest to where the car was
last, because a lap comes close to itself. A player driven by the test needs about 165 s and wins; the best time is remembered (`bestAutocross`).

## Drinking

Beer costs €2 at the bar of Matelko and at the door of the Fabiš pub; [U Čermáka](../places/enterable-buildings.md) has a landlord and a choice of drinks, Pizzeria Kino food as well (`BarRules.ts`). `Drinking.level` rises by 0.4 a beer, 0.5 a wine and 0.7 a
borovička, and falls by 0.4 in 55 seconds; Kofola and food take a little off. From 0.7 the picture blurs (a CSS filter on the canvas) and sways, walking and steering drift; from 2.3 the game warns. At 3.1 the player turns into
a [chimpanzee](people-and-play.md#the-players-character) (wish of the user of 2026-12-28; in Slovak whoever is drunk "has an ape"), for one hour of the game, 60 seconds of ours (`APE_TIME`). Then, or at once with another glass too many, they pass out: out of the vehicle
(`Host.alight`; it waits for the end of a match, an arrest or a minigame) and into the dark (`Home.blackout`). Others online go on seeing the human. Seven hours later the
player, human again, wakes in their own bed, or without a [house or flat](../places/home-market-fields.md) on a bench in front of the church (a real one from the map, `BLACKOUT_BENCH`; a table invented for it was taken away on the user's wish, 2026-12-27), and up to €20 are gone. Driving above 0.4, so from the second beer on, costs a star if a
police car is within 38 m. With "reduce motion" on the device nothing sways.

## Gates

Every gate of the [plot fences](../data/plot-fences.md) opens with F, 2,714 of them; the leaves turn away from the player. An open gate shuts by itself once the player is 70 m away, except where a [car stands behind it](vehicles.md#parking). A baked fence cannot move,
so `Gates` draws them as instances, only those nearby.

**Trap of 2026-12-25:** all gates were black. three.js uploads the colours of instances once per frame number, and in frames without shadows it skips meshes that got theirs only now.
Give an `InstancedMesh` its colours (`setColorAt`) in the constructor.

## Doorbells

U rings beside a front door or at a gate. A quarter of the houses never answer, others have a dog; after three rings in a row they get angry, at five they call the police (one star). It is
always the same for the same house.

## Gossipers

Groups of two or three old ladies on house benches from 7:00 to 20:30: at most ten groups, 120 m apart (`pickBenches`). They talk among themselves and remark on what the player does (`remark`): stars, beer, speed, tractor, [tank](vehicles.md#the-tank), boat, buggy, police car, wet clothes, rain and snow, money, and the
[feast](../places/traditions.md) of the day. Hitting one of them is not possible, they only scold. The benches are a **guess**.

Since 2026-12-26, a wish of the user, one can join in with F beside a bench:

- **Story:** ten of them, three lines each, one line per F. Whoever listens to the end gets a poppy seed bun (30 health, every 90 s).
- **Village whispers:** after a story they offer a rumour to carry to three more benches, the nearest first, marked on the radar. It changes at every stop, and the last bench pays €60. X forgets it.

All stories and rumours are in `GossipTales.ts`. They are **invented**, name nobody and leave out politics; keep it so.

Since 2026-12-27 they also talk about the player's [last deed](reputation.md#reputation).

## Shopping

In the COOP shops and at the butcher: see [Going in and shopping](../places/enterable-buildings.md#going-in-and-shopping). Doors of public buildings come after everything else to do on foot, but before gates and vehicles.
