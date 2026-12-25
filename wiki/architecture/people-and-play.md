---
title: "People, missions, football, sound"
type: architecture
summary: "Player and villagers, the five missions, service zones, the ball at the football ground, and generated sound."
updated: 2026-12-25
tracks: [src/entities/Humanoid.ts, src/entities/PlayerAndPeds.ts, src/gameplay/MissionSystem.ts, src/gameplay/Football.ts, src/audio/SoundEngine.ts]
---

# People, missions, football, sound

## People

`Humanoid` is one skinned mesh per person with a small skeleton (knees, elbows), a modelled face and colours in the vertices, so
all share one material. Bind pose: 1.78 m, facing +Z. `setDetail(near)` switches to a coarse shape far away. The user had
rejected the earlier blocky figures.

`PlayerAndPeds` moves the player and the villagers. Height comes from `world.floorHeight`; steps above 0.5 m stop a walker.
The number of villagers follows the [quality setting](rendering-performance.md).

## Missions

`MissionSystem` holds five missions with checkpoints at real places; the English texts are in the table `ENGLISH` by mission id.

| Id | Idea |
|---|---|
| `pizza_kino` | Deliver pizza from Pizzeria Kino to COOP, the football ground and Čermák |
| `alzabox_run` | Parcel from the AlzaBox at Hlavná 67 to the Fabiš pub, with police |
| `zahoracky_drift` | Timed race along Hlavná, Levárska and Športová |
| `ww2_bunker` | Two pre-war bunkers, then lose the police |
| `kral_gajar` | Grand tour of the village |

A new mission needs its English text and checkpoints on open ground; [a test](../guides/testing.md) checks that each can be reached.

Service zones (in `GajaryWorld`): RAJA PNEU and Autoservis Čermák repair the car and lose the police, Lekáreň Harmónia and the
health centre restore health. Ten packages are hidden in the village.

## Football

`Football` is a ball on the real [pitch](../places/stadium.md): walk into it to dribble, run or jump into it to shoot; goals are counted.

## Sound

`SoundEngine` makes every sound in the browser (engine, horn, radio, kick, door chime); there are no audio files. It sleeps when the
page is hidden.
