---
title: "Decisions"
type: overview
summary: "What the user asked for or ruled out, and technical choices with their reasons. Read before proposing something new."
updated: 2026-12-25
---

# Decisions

Newest first inside each part. Add the date and the reason.

## Asked for or ruled out by the user

- **2026-12-25, missions:** they can be stopped and skipped. See [Missions](architecture/people-and-play.md#missions).
- **2026-12-25, whole village reachable:** Habán and the street Pivovar were not accessible; every street and place has to be.
- **2026-12-25, buildings:** cross-check single buildings again and give them more detail.
- **2026-12-25, character:** the player chooses a character and gives it a name.
- **2026-12-25, installed app:** the game can be installed, played offline, and updates are downloaded and stored. See [Offline app](architecture/offline-app.md).
- **2026-12-25, wiki:** project knowledge is kept in this wiki, after [Karpathy's pattern](sources/llm-wiki-pattern.md), with instructions,
  skills and hooks that work the same in Codex, Claude Code and Antigravity.
- **2026-12-25, village life:** decorations, buildings to enter, bus stops with a red Arriva bus, touch gamepad, phone support,
  settings for detail, Slovak and English.
- **2026-12-25, loading text:** it says "loading map", never the name of the village.
- **2026-12-25, validation:** the stored Street View material is used to check the output. The user will not take photos by hand.
- **2026-12-25, houses:** fronts, wall heights and house numbers have to match reality.
- **2026-12-24, realism:** realistic people instead of blocky ones, real traffic signs, day and night, parked vehicles to take, and a
  camera that follows the mouse without clicking.
- **From the start:** 1:1 with the real village, in streets, buildings and names.

## Choices and their reasons

- **An update never restarts the game by itself (2026-12-25).** Nothing of the play is saved, so the player decides when.
- **Aerial photo tiles are not stored for offline play (2026-12-25).** Esri's terms do not clearly allow it; the drawn ground takes over.
- **Fonts lie in the project (2026-12-25)**, not at Google: offline play, and no request to a third party at start.
- **Characters are invented types**, never people from the village.
- **Street View is a check, not a source of geometry.** Google refuses automated browsers and that is not worked around. Shapes
  come from open [state data](sources/state-survey-data.md) with a licence that allows it.
- **Lidar replaced drawn outlines and predicted heights (2026-12-25).** The Microsoft height predictions did not correlate with
  measured walls (r = 0.03).
- **Fences follow the cadastre, not the gaps between houses (2026-12-25).** Invented fences were the main cause of "walls are off".
- **Lettering in the village is Slovak in both languages.** It is part of the place; only the interface is translated.
- **Graves carry no names**, and no private person is named anywhere, although municipal pages do name some.
- **Municipal photographs are looked at, never shipped.** They have no open licence.
- **No fallback when the outline is unsure:** three house numbers are left out because neither lidar nor orthophoto shows a house.
- **Baking instead of thousands of objects:** builders stay simple to write, [StaticScene](architecture/rendering-performance.md) makes them fast.
- **Credits on the start screen are a licence condition.** See [the sources](sources/state-survey-data.md).
