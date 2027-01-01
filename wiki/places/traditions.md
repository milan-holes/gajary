---
title: "Traditions of the village"
type: place
summary: "The ten customs and feasts in the game: when and where, what one does there, what happens when a fight breaks out, and what is invented."
updated: 2027-01-01
tracks: [src/entities/Moves.ts, src/gameplay/Calendar.ts, src/gameplay/daily/Disko.ts, src/gameplay/feasts/Feasts.ts, src/gameplay/feasts/Scene.ts, src/gameplay/feasts/Podium.ts, src/gameplay/feasts/Easter.ts, src/gameplay/feasts/Maypole.ts, src/gameplay/feasts/Hody.ts, src/gameplay/feasts/Ficak.ts, src/gameplay/feasts/StrongRules.ts, src/gameplay/feasts/Strongmen.ts, src/gameplay/feasts/Halloween.ts, src/gameplay/feasts/Silvester.ts, src/gameplay/feasts/Basa.ts, src/gameplay/feasts/Props.ts, src/gameplay/Rides.ts, src/gameplay/CoasterRules.ts, src/entities/RideModels.ts, src/world/Fair.ts, src/entities/Masks.ts, src/entities/Fireworks.ts, src/entities/Kroj.ts, src/entities/Veterans.ts, src/gameplay/RideRules.ts]
---

# Traditions of the village

One feast on each game day, in the order of the year, beginning with Easter Monday (`FEASTS` in `Calendar.ts`); a [mayor](../architecture/reputation.md#election) can put another in its place. According to the comment there, customs and dates come from Gajarské noviny and gajary.sk; this page was written from
the code on 2026-12-26 and those sources were not read again. Halloween and New Year's Eve were added on 2026-12-26 because the user asked for them; no source tells how Gajary keeps them, so their programme is **invented**. Hours are shortened to fit a game day. People, words and exact spots are **invented**.

| Feast | Real day | Hours in the game | Where | What one does |
|---|---|---|---|---|
| Šibačka | Easter Monday | 7 to 13 | Houses near the community hall | Calls at every house with the boys, [korbáč](#the-korbáč) in hand |
| Stavanie mája | 30 April | 15 to 21 | Lawn between church and community hall | Helps to raise the maypole |
| [Hasičská súťaž](more-feasts.md#contest-of-the-firemen) | A Saturday in June | 9 to 18 | Green along Hlavná, west of the church | Fire attack against three teams or friends |
| Hody | Last Sunday in August | 12 to 22 | Templ | [Rides](#rides-on-templ), €2 each |
| Gajarský Fičák | A Saturday in September | 9 to 19 | In front of the community hall | Rides in a vintage car or steals one, [strongman](#strongman-of-gajary), dances at the [podium](#the-podium) |
| [Svadba](more-feasts.md#wedding) | A Saturday in October | 13 to 24 | Lane before the community hall, and the hall | Ransom, guarding the bride, dance, uncle, brawl |
| Halloween | 31 October | 17 to 22 | Streets all over the village | [Trick or treat](#halloween) |
| [Zabíjačka](more-feasts.md#pig-feast) | The Saturday before Christmas | 9 to 16 | Park by the church | Catches the pig, cauldron, sausages, slivovica |
| Silvester | 31 December | 20 to 1:30 | In front of the community hall | [Mulled wine, rockets, countdown](#new-years-eve), [podium](#the-podium) |
| Pochovávanie basy | Shrove Tuesday | 17 to 23 | [Hall of the culture house](enterable-buildings.md) | Weeps, gets a doughnut |

`Feasts` keeps the one that is on; each is a `Scene` with its cast (`Actor`), built the first time it is needed. The children at school, anglers and night groups of [daily life](../architecture/winter-and-night.md#daily-life) are made the same way.

## The podium

A wish of the user of 2026-12-26. At the Fičák and on New Year's Eve bands play on a podium in the park across the lane from the community hall, where the pictures of the Fičák show a stage. `Podium` belongs to a `Scene` (`raisePodium`).

| Feast | Programme (**invented**) |
|---|---|
| Fičák | Duo Yamaha 12:00, Tip Top Band 14:24, Ilona Csáková 17:00 to 19:00 |
| Silvester | Duo Yamaha 20:00, Ilona Csáková 21:36, Tip Top Band 23:24, with a break for the countdown |

- The user named all three acts. How they look, how many they are and what they play is **invented**: figures like all others, no portrait, no quotes. The tunes (`BANDS`) are our own, made by `SoundEngine.playBand`, and no real song; recordings or real songs would need a licence.
- F in front of the podium dances: health comes back slowly, and after 14 s there is €25, once for each act.
- At night two of the lamps over the stage take real lights from the pool of [street lamps](../architecture/rendering-performance.md). The folk group now stands on the grass beside the podium.
- In a fight the band stops playing and runs; no musician hits back.

## The korbáč

Since 2026-12-26, a wish of the user. All through the morning the player holds a plaited whip, everywhere in the village (since 2026-12-29, wish of the user: whip instead of fists). Q swishes it, also into the air. The nearest girl at the houses comes first; women in the street
squeal and give an egg (€1, once each), men protest. No star, nobody is hurt, children are left alone. Fists return when somebody attacks or another player stands there; the kick stays a kick. A new game begins on this very morning. Two girls stand at each house. Each house gives eggs and €5 once, all of them together €60. A female hero is doused with water as before, but can use the whip too. Lashing is the real custom; numbers and words are **invented**.

## Halloween

`Halloween.ts`. Groups of three to five children, each with a grown-up, go up and down the longer named streets. At most five groups exist at once, those nearest to the player: they appear within 95 m and go home beyond 125 m, so the
village seems full without the cost. Seven costumes (`Masks.ts`). Pumpkins glow by about a hundred doors, at least 34 m apart; ringing there gives a sweet and some health, every fifth door a fright, ten sweets €50. Giving a group sweets costs €1.
The lanterns take their turn among the lights of the street lamps, so no light is added to the scene.

Since houses are [loaded around the player](../architecture/rendering-performance.md#radius-based-streaming-and-memory-cap-2026-12-31), doorbells appear bit by bit; `lightUp` gives the new ones their pumpkins (fixed on 2027-01-01, before that only the surroundings of the starting place had any).

## New Year's Eve

`Silvester.ts`. The only feast that goes on past midnight: `to` is 25.5, and `feastAt` counts its hours on from 24. Rockets go up all evening over gardens around the hall, people count the last ten seconds, and from 0:00 to about 0:50 the sky
is full. The player can light six rockets for €5. `Fireworks.ts` draws each rocket in one draw call, at most 26 at once; bangs come later than the light, by the speed of sound. Whoever has asked the system for less motion gets
a fifth of the flashes on the village.

## Disco at Hody

Wish of the user of 2026-12-30. In the night of Hody the [ballroom](enterable-buildings.md) has a disco from 20:00 to 2:00 (`DISCO`, `discoOn`) in place of the usual dance. DJ KOMBAJN, bouncer, ten dancers, lights and prices are **invented**; the three
tunes are our own and are played by the synthesizer of the [podium](#the-podium). F at the desk asks for another tune (€2). F on the floor starts the dance of `Knacks.ts`; a good one makes the player king or queen of the floor, €20, once a night.

## Rides on Templ

Every ride costs €2 every time, also at Hody (wish of the user, 2026-12-26; before, Hody was free). The rides stand there all year.

The roller coaster is **invented**, and so are all its measures. `CoasterRules.ts` holds the line of the rail and real mechanics: a chain up to the top, then only gravity, friction and air. Three laps take about a minute; a unit test keeps it below 3.5 g.
It stands on the only free ground of Templ that is long enough.

**Calypso**, rebuilt on 2026-12-28 after three pictures the user sent (kept out of the repository, they show people). They take precedence over the version of 2026-12-27, which followed the description on
[Coasterpedia](https://coasterpedia.net/wiki/Calypso) and had crosses of tubs on a plate. **Observed** in the pictures: a leaning cone with white and sea-green rays; one row of cars all round its rim, each with a painted scroll panel and a red and yellow
parasol; a stage with red posts and steel rails; the name in fat yellow letters on a magenta band with stars; yellow steps with coloured spots, a cash box with coloured letters above it, stars on poles; a young man who rides the middle standing.
**Estimated:** its size (12 m). **Guess:** fourteen cars, a lean of 9.7°, the speeds. `CALYPSO` in `RideModels.ts` holds all of it, also for the walls in `Fair.ts`.

## Strongman of Gajary

Until 2026-12-28 there was only a lorry to pull; the user then asked for a competition with more disciplines. 13:00 to 18:00 at the Fičák. That the Fičák has a strongman is from the sources of the calendar; disciplines beyond the lorry, rivals, results and the spot are **invented**.

| Discipline | Where | How |
|---|---|---|
| Pulling the lorry (10 m) | Before the community hall | Tap Space |
| Pillars of Hercules | `ARENA`, on the lawn beside the first vintage car | Lean left or right against the stronger pillar; longest hold wins |
| Five stones onto stands (80 to 160 kg) | `ARENA` | Space while the needle is in the green |

`StrongRules.ts` holds rules and rivals without drawing. Each discipline pays €120, €60 or €30 by place, once a feast; whoever has done all three and leads on points takes the cup and €300. While nobody plays, the strongmen show how it is done.

## Vintage cars

Every car of the meeting can be stolen, also with its owner in it, who climbs out and runs after the thief (wish of 2026-12-28). The first car takes the player along on the parade at 11:00 and can be stolen after it. `Ficak` then hands the car over to `VehicleSystem`
(`FeastHost.steal`), see [vehicles](../architecture/vehicles.md#vintage-cars-and-taxis). At the next Fičák all five stand there again. The lorry cannot be stolen.

## Fights there

Since 2026-12-26, a wish of the user; before, nobody there could be hit. All numbers are a **guess** (`Scene.ts`).

- The cast is only drawn and moved by its scene. `PlayerAndPeds.guests` lets blows find them; whoever is hit becomes a real villager (`Scene.stir`) and follows the rules of [fights](../architecture/people-and-play.md#fights-and-the-drunks-in-the-park).
- Within 16 m people scream and run. Two of every five adults are brave: they hit back when hit, and at most two of them step in for others.
- **Children only run.** They cannot be hit or run over.
- After nine seconds of peace people walk back to their places, after 45 seconds they are simply there again. An instrument stays where it stood. If the feast ends meanwhile, those who ran go on as passers-by.
- What needs the missing people waits: the maypole stops while all its men are away, no call at a house without the girl.
- One star for hitting somebody peaceful, as everywhere.

## Dancing

Until 2026-12-29 everybody only raised their hands; the user wanted moves as in Grease. `Moves.ts` holds seven own figures of eight beats: hand jive, an arm to the sky with the hip out, twist, kicks, spin, strut and combing one's hair. `groove` puts them together to a routine
with soft changes; each dancer begins somewhere else in it. `jive` is the figure of a couple, one the mirror of the other, with small kicks so that nobody is hit. The key for [dancing anywhere](../architecture/avatar-and-dances.md#dances) has twelve more. Used at the podium, New Year's Eve, the wedding and the dance in the hall, by guests and by the player.
