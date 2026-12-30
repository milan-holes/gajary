---
title: "Own character and dances in the street"
type: architecture
summary: "The editor for the player's body, hair and clothes, how a look is written down and sent, and the 19 dances on one key."
updated: 2026-12-30
tracks: [src/entities/Wardrobe.ts, src/ui/AvatarEditor.ts, src/entities/Dances.ts, src/gameplay/StreetTune.ts, tests/unit/wardrobe.test.ts]
---

# Own character and dances in the street

Both are wishes of the user of 2026-12-30.

## Own character

The button under the row of [characters](people-and-play.md), on the start screen and in the settings, opens `AvatarEditor.ts`: build, height, girth, skin, hair, beard, glasses, clothes and any colour, seen in a mirror that the game itself draws (`mirrorImage` in `Characters.ts`). Nothing is worn before "Hotovo". "Prekvap ma" throws the dice, "Pôvodný vzhľad" gives back what the character came with.

- `Wardrobe.ts` writes a look as one short line (`m-180-95-crop-0s00-…`). `readLook` takes nothing else and keeps sizes within what a person can be, because the line also comes from [other players](online.md).
- Each character has its own look, setting `looks`. [Fuco](../places/village-days.md)'s haircuts stand in `cuts`; `wear` and `trim` in `Characters.ts` keep the two in step, so that a paid haircut survives in the editor and the other way round.
- What belongs to the type stays with the type: granny holds her back in any clothes. The tank top with the muscles is open to everybody.

## Dances

Key `.`, a button on the touch gamepad, or the backpack. Any dance but the last one; it ends after four rounds of eight beats or when the player walks. `StreetTune.ts` plays the tunes of the [disco](../places/traditions.md) at the speed of the steps, unless a band is near. Villagers near by turn, clap and comment.

`DANCES` in `Dances.ts` are pure poses like `Moves.ts`: twelve new ones and the seven of the dance floor. They are in the spirit of short videos, games and films, but steps and names are **invented**: the user's examples (Fortnite, TikTok, Grease) are other people's choreographies. Only the odzemok is a real folk dance, simplified. The place in the list is sent to the others online, so add new ones at the end.
