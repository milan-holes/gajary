---
title: "Na férovku"
type: architecture
summary: "The fight one against one seen from the side or through one's own eyes: how it starts, blows and combos, opponents, camera, buttons on a phone, and what stands still meanwhile."
updated: 2026-12-30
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
- **Through one's own eyes** (wished on 2026-12-30): chosen before the fight or switched during it with C or the camera button; the setting `duelEyes` remembers it. The rules stay the same line with two people on it, only the directions change (`throughEyes`):
  forward and back go to the opponent and away, sideways ducks. The camera (`DuelScene.look`) sits in the player's eyes without the head, follows the body a little late against dizziness, and the onlookers stand round about instead of in a row behind.
- **On a phone** the gamepad has a mode of its own (`duel`): stick, jump, punch, kick, special, block and view. Until 2026-12-30 the fight took the "run" switch for the block button, and whoever blocks does not walk: with "run" left on the stick was dead, and
  the switch to turn it off was hidden.
- **Afterwards** the player stands where they stood before, health and stars as before: a fair fight is no crime. The setting `duel` remembers how far one has come.

Keys: A and D walk, W jumps, S ducks, Q punches, L kicks, S with Q is an uppercut, S with L a sweep, F the special blow, Shift blocks, C changes the view, X gives up. Through one's own eyes W and S go closer and back, A and D duck, and the space bar jumps.

Ordinary fights in the street are described in [People](people-and-play.md).
