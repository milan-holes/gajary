---
title: "People, missions, football, sound"
type: architecture
summary: "Player's character and name, villagers, the five missions and how they are stopped or skipped, service zones, the ball at the football ground, and generated sound."
updated: 2026-12-25
tracks: [src/entities/Characters.ts, src/entities/Humanoid.ts, src/entities/PlayerAndPeds.ts, src/gameplay/MissionSystem.ts, src/gameplay/Football.ts, src/audio/SoundEngine.ts]
---

# People, missions, football, sound

## People

`Humanoid` is one skinned mesh per person with a small skeleton (knees, elbows), a modelled face and colours in the vertices, so
all share one material. Bind pose: 1.78 m, facing +Z. `setDetail(near)` switches to a coarse shape far away. The user had
rejected the earlier blocky figures.

`PlayerAndPeds` moves the player and the villagers. Height comes from `world.floorHeight`; steps above 0.5 m stop a walker.
The number of villagers follows the [quality setting](rendering-performance.md).

## The player's character

`Characters.ts` lists eight invented types (`HEROES`: driver, footballer, firefighter, winegrower, student, waitress, cyclist, granny). They are no
real people of the village. The choice and the name (at most 20 characters) are settings and stay in the browser. An empty name shows the type.
`drawPortraits` photographs all of them with the game's own renderer at start, so there are no image files. Slovak texts about the player go
through `gendered('Vystúpil', 'Vystúpila')`.

## Missions

`MissionSystem` holds five missions with checkpoints at real places; the English texts are in the table `ENGLISH` by mission id.

| Id | Idea |
|---|---|
| `pizza_kino` | Deliver pizza from Pizzeria Kino to COOP, the football ground and Čermák |
| `alzabox_run` | Parcel from the AlzaBox at Hlavná 67 to the Fabiš pub, with police |
| `zahoracky_drift` | Timed race along Hlavná, Levárska and Športová |
| `ww2_bunker` | Two pre-war bunkers, then lose the police |
| `kral_gajar` | Grand tour of the village |

One mission is always **on offer**. It moves on when it is finished or skipped, not when it is started, stopped or lost, so a lost mission can be tried
again. Skipping a running mission starts the next one; skipping while roaming only changes the offer. Stars that the mission itself gave go
with it (`missionStars` in `main.ts`), stars the player earned stay.

A new mission needs its English text and checkpoints on open ground; [a test](../guides/testing.md) checks that each can be reached.

Service zones (in `GajaryWorld`): RAJA PNEU and Autoservis Čermák repair the car and lose the police, Lekáreň Harmónia and the
health centre restore health. Ten packages are hidden in the village.

## Football

`Football` is a ball on the real [pitch](../places/stadium.md): walk into it to dribble, run or jump into it to shoot; goals are counted.

## Sound

`SoundEngine` makes every sound in the browser (engine, horn, radio, kick, door chime); there are no audio files. It sleeps when the
page is hidden.
