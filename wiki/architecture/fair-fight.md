---
title: "Na férovku"
type: architecture
summary: "The fight one against one seen from the side: how it starts, blows and combos, opponents, camera, and what stands still meanwhile."
updated: 2026-12-29
tracks: [src/gameplay/duel/*.ts, src/gameplay/daily/Challengers.ts]
---

# Na férovku

Wished by the user on 2026-12-27: a fight one against one "in style mortal kombat". No name, sound or figure of that game is used, and there is no blood.

- **Start:** three people wait from eight in the morning until one at night by the terrace of U Čermáka (`RING`, an invented place) and offer five opponents, each open once the one before is beaten (`LADDER`, all invented; prizes €20 to €200). Any calm grown-up villager can be
  challenged with F too (`grownUpAt`), once they have told [their story](people-and-play.md#characters-and-gestures). Children never can.
- **Rules** (`DuelRules.ts`, no drawing, so that they can be tested): two rounds to win, 60 s each. Eight blows with their time, reach and damage in `BLOWS`. Three punches in a row chain, each weaker (`FADE`). Walking back blocks high blows, ducking lets
  them pass, jumping clears the sweep. Hits fill the power for the special blow (`POWER`). The last round ends with "DORAZ TO!". All numbers are a **guess**, tried in the game.
- **Opponent:** `Rival` presses the same buttons as the player, later or sooner by skill.
- **Picture** (`DuelScene.ts`): `findArena` looks for level free ground near the player with room for the camera beside it. The village stands still, walkers are hidden, seven onlookers stand behind the fighters. The picture freezes for 0.055 s when a blow lands.
- **Afterwards** the player stands where they stood before, health and stars as before: a fair fight is no crime. The setting `duel` remembers how far one has come.

Keys: A and D walk, W jumps, S ducks, Q punches, L kicks, S with Q is an uppercut, S with L a sweep, F the special blow, Shift blocks, X gives up. On a phone the stick and the usual buttons for hand, foot and use.

Ordinary fights in the street are described in [People](people-and-play.md).
