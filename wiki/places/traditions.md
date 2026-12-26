---
title: "Traditions of the village"
type: place
summary: "The five customs and feasts in the game: when and where, what one does there, what happens when a fight breaks out, and what is invented."
updated: 2026-12-26
tracks: [src/gameplay/Calendar.ts, src/gameplay/feasts/*.ts]
---

# Traditions of the village

One feast on each game day, in the order of the year, beginning with Easter Monday (`FEASTS` in `Calendar.ts`). According to the comment there, customs and dates come from Gajarské noviny and gajary.sk; this page was written from
the code on 2026-12-26 and those sources were not read again. Hours are shortened to fit a game day. People, words and exact spots are **invented**.

| Feast | Real day | Hours in the game | Where | What one does |
|---|---|---|---|---|
| Šibačka | Easter Monday | 7 to 13 | Houses near the community hall | Calls at every house with the boys |
| Stavanie mája | 30 April | 15 to 21 | Lawn between church and community hall | Helps to raise the maypole |
| Hody | Last Sunday in August | 12 to 22 | Templ | Rides for nothing |
| Gajarský Fičák | A Saturday in September | 9 to 19 | In front of the community hall | Rides in a vintage car, pulls the lorry |
| Pochovávanie basy | Shrove Tuesday | 17 to 23 | [Hall of the culture house](enterable-buildings.md) | Weeps, gets a doughnut |

`Feasts` keeps the one that is on; each is a `Scene` with its cast (`Actor`), built the first time it is needed.

## Fights there

Since 2026-12-26, a wish of the user; before, nobody there could be hit. All numbers are a **guess** (`Scene.ts`).

- The cast is only drawn and moved by its scene. `PlayerAndPeds.guests` lets blows find them; whoever is hit becomes a real villager (`Scene.stir`) and follows the rules of [fights](../architecture/people-and-play.md#fights-and-the-drunks-in-the-park).
- Within 16 m people scream and run. Two of every five adults are brave: they hit back when hit, and at most two of them step in for others.
- **Children only run.** They cannot be hit or run over.
- After nine seconds of peace people walk back to their places, after 45 seconds they are simply there again. An instrument stays where it stood. If the feast ends meanwhile, those who ran go on as passers-by.
- What needs the missing people waits: the maypole stops while all its men are away, no call at a house without the girl.
- One star for hitting somebody peaceful, as everywhere.
