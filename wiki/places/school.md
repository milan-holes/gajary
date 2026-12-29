---
title: "Primary school and its grounds"
type: place
summary: "Základná škola on Skuteckého: buildings, rooms, schoolyard, running track, small football pitch and long jump: what was measured from the air, what the web says, what is invented."
updated: 2026-12-29
tracks: [src/world/School.ts, src/world/SchoolRooms.ts, src/world/SchoolGrounds.ts, src/gameplay/SchoolSports.ts]
---

# Primary school and its grounds

On 2026-12-27 the user found the grounds and the inside wrong and missed the schoolyard and the small football pitch with its track. All of it stands in one frame: origin (159.04, -12.48), X along the wings, Z into the grounds.

## Where the facts come from

| Fact | State | Source |
|---|---|---|
| Two wings, canteen, gym as separate houses | Measured outlines | [Lidar](../data/buildings.md) |
| Running track, start line, long-jump pit and run-up, paths, hedge, garden rows, covered walk | Measured on the orthophoto of 2020-08-22 | [Esri imagery](../sources/state-survey-data.md) |
| Track of 120 m, artificial turf, three lanes, built 2019 | Read | [Realised projects](https://www.gajary.sk/zrealizovane-projekty-v-obci.html) and the projects page of the school |
| Outdoor classroom in the back, bicycle shelters with planted roofs at both wings (2023, 2025), things to climb and learn on | That they exist: read. Place and look: **guess** | The same |
| Library, science room, language laboratory, two computer rooms, kitchenette, workshop, special class, school club | That they exist: read. Which room, which wing, furniture: **guess** | [About the school](https://www.gajary.sk/tabula-4.html) |
| Grass inside the oval is worn as by football | Observed on the orthophoto | |
| Size of the small pitch (33 by 19 m), its lines and goals of 3 by 2 m, benches | **Guess**, fitted into the oval | The user says that there is one |
| Canteen: height, windows, doors, inside | **Guess** | |

The websites of the school and the municipality refuse automated visits. That was not worked around: the facts were read in the summaries a web search shows of these pages. No picture of the inside was found.

A tender of June 2026 (485,890 euro without tax) covers the inside of the gym, a workout area, the tennis court, a multi-purpose pitch and athletics
([teraz.sk](https://www.teraz.sk/regiony/gajary-vyhlasili-vyzvu-na-rekonstruk/971464-clanok.html)). Whether it has been built is not known to us, so the game shows the state of 2020 with what was added up to 2025.

## Rooms

`School.ts` builds the north wing, lobby and gym, `SchoolRooms.ts` the south wing (Skuteckého 57) and the canteen. They are joined by the covered walk, so one gets everywhere without crossing the street.
Only ground floors: the ground has one height at each place, so the stairs end behind a barrier.

## Sport

`SchoolSports` needs no sign-up. F on the start line begins a lap against the clock: leaving before the signal, more than 1.2 s off the lanes or a cut across the grass ends it. The long jump is measured by itself, from the board to where the
feet come down; taking off behind the board is a foul. Best lap and best jump are kept in the settings of the player. The second ball lies on the small pitch; `Pitch` tells `Football` which goals count.
The lap in the game is as long as its middle lane was measured, a few metres more than the 120 m of the municipality, which are run on the inside.

On weekdays there are [lessons and lunch](village-days.md#school-and-canteen).
By day [children](../architecture/winter-and-night.md#daily-life) go between the wings, run on the track and play in the yard.
