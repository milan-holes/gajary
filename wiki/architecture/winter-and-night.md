---
title: "Ice, daily life and the kľakanica"
type: architecture
summary: "Frozen ponds with skating and hockey, anglers, school children, people with a bottle at night, and the kľakanica: when each is there, where, and what is invented."
updated: 2027-01-02
tracks: [src/world/Ice.ts, src/gameplay/Winter.ts, src/gameplay/Hockey.ts, src/gameplay/HockeyRules.ts, src/entities/Skaters.ts, src/gameplay/Klakanica.ts, src/gameplay/daily/*.ts]
---

# Ice, daily life and the kľakanica

All of it is a wish of the user of 2026-12-27. That these things happen at the places they named comes from them; who takes part, numbers, times and words are **invented**.

## Ice

`GajaryWorld.setSeason` freezes the ponds in winter, also when the player fixes the [weather](weather.md) to snow (`Lakes.frozen`). Still waters bear people and cars: depth 0, no fishing, no swimming, no ducks and fish. The
Morava, both arms of the Danube and the canal of Zohor flow on (`Lakes.still`), and lakes as broad as the Danube stay open (**guess**). The sheet lies 4 cm above the water so that it covers the floating leaves (`ICE`); it is built the first time it is needed.

- **Skating:** F within 3.5 m of the bank puts skates on, and takes them off there. `glide` makes the speed follow the legs slowly: 7.6 m/s at ease, 11.5 with Shift, and about a second and a half to come to rest. Off the ice the skates are gone. In the [sports arena of Malacky](../places/malacky.md) the same works all year (`indoor` rink).
- **Hockey:** a rink of 38 by 18 m on Habán and one of 40 by 20 m on Špek (`RINKS`), where the ponds are widest; both are smaller than a real one. Kuchajda in [Nové Mesto](../places/nove-mesto.md) has one of the same size. F on the rink starts a game of 2½ minutes, four against four with keepers. Space
  shoots, harder the longer it is held, Q passes, X gives up. A win pays €200, a draw €80, each own goal €20. By day the teams play on their own while nobody takes part.
- `HockeyRules.ts` draws nothing. Places are `along` and `across` the rink. The puck counts only through the front of the goal, and nobody can carry it in (`keepOut`). A try at somebody else's puck succeeds four times in ten.
- Whoever is asked first gets the puck when two reach for it, so `Hockey.play` turns the order round every frame. Without that the home team had it twenty times as often.

## Daily life

In the other places `Daily` opens one `PlaceScene` for each [venue](places-and-travel.md) instead of everything below.

`DailyScene` is a [feast](../places/traditions.md) scene without a feast: people exist only while the player is near, can be fought with, run and come back. `Daily` opens and closes the scenes by the clock, never within 60 m of the
player unless the clock itself has jumped.

| Who | When | Where |
|---|---|---|
| Three classes with bags, one with a teacher; three runners with a coach on the [track](../places/school.md), two children in the schoolyard; four children playing tag and on the slide, two on the seesaw, a minder | 7:30 to 16:00, weekdays | Between north wing, dining hall and south building (`WAYS`); playground by the community hall |
| Three anglers at each pond | 5:30 to 20:00 | Free places on the bank, far from one another; in winter at holes in the ice away from the rinks |
| Six people with a bottle, four at U Čermáka | 20:30 to 3:00, not where a feast is on | Real benches at the church and the culture house; a barrel before U Čermáka |

- The way between the school buildings is less than two metres wide at the dining hall. They use the doors one can open oneself; at which walls those are is a **guess**. Children cannot be hit.
- F has a drink with those at night (0.35, see [Drinking](minigames.md#drinking)) or a chat; anglers and children answer.
- The lamp of each group is one of the lights of `DayNight.lanterns`.

`FireTrack` ([firemen](../places/more-feasts.md)) and `Zabava` ([dance](reputation.md#courting)) are daily scenes too, and so are lessons, lunch, mass, confession, the barber and the [disco](../places/traditions.md#disco-at-hody): [Lunch, mass, barber](../places/village-days.md). A scene that keeps the player busy (`busy`) is never closed under their feet.

## The kľakanica

A bogey of the region. The user pointed to Encyclopaedia Beliana; that entry **could not be read** (the site is not reachable from here). The one source found, the entry
["Klekanitsa" on EncycloSearch](https://encyclosearch.org/encyclosphere/database/cache/a874c105867843c0648e3b3dbed50fe6b3f518802bb8b87c507edc309429f5fb/article.html), says that in Moravian folklore she goes about after the
evening bell and catches children who are still outside. It does not describe her. Her looks, her speed and what she does are **invented**.

- She comes on four nights in ten (`NIGHTLY`), once, between 0:12 and 2:12, when the player is outside on foot and not busy with a mission, a game, a feast or the police. Bells ring, and she stands 34 m behind them.
- She glides at 7.4 m/s through every wall: faster than walking (5.6), slower than running (10.5). She gives up after 75 s, 95 m behind, or after 9 s before a room or a vehicle, which she never enters.
- Whoever she catches wakes at dawn in bed or on the bench (`Home.blackout`), up to €30 poorer. Nobody is hurt.

See also [Swimming, fishing and animals](nature.md) and [Testing](../guides/testing.md).

## Kindergarten

Wished by the user on 2026-12-27: small children around the kindergarten on Hlavná (`Kindergarten.ts`). From eight to five they ride balance bikes on the traffic ground, dig in the sand, go down the slide, play tag and walk along a rope; two grown-ups mind them.
Nobody can hit or run over them. The hours are a **guess**, and they also play in rain and snow (simplified).

The garden (`GARDEN`, `buildKindergarten` in `Decorations.ts`): places of the slide, the sand pit and the paved traffic ground are read off the orthophoto, within half a metre; which toys they are is a **guess**. The map had a shed across the paved way and seven
cadastral lines through the garden; both were wrong by the same photo and are gone.
