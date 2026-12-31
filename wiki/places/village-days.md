---
title: "Lunch, mass, confession, barber, candles, tags, snow, ambulance"
type: place
summary: "Lessons and lunch at the school, Sunday mass, confession, FUČO Barber Studio with haircuts, candles and flowers on graves, the torch, tags sprayed on walls, snowballs and snowmen, and the ambulance: when, where, how it works, what is invented."
updated: 2026-12-31
tracks: [src/world/Fuco.ts, src/gameplay/daily/Lessons.ts, src/gameplay/daily/Canteen.ts, src/gameplay/daily/CanteenRules.ts, src/gameplay/daily/Mass.ts, src/gameplay/daily/Confession.ts, src/gameplay/daily/Barber.ts, src/entities/Haircuts.ts, src/gameplay/outdoors/*.ts, src/entities/Torch.ts, src/gameplay/Ambulance.ts, src/gameplay/AmbulanceRules.ts]
---

# Lunch, mass, confession, barber, candles, tags, snow, ambulance

Wishes of the user of 2026-12-29. Whatever is not marked otherwise is **invented**.

| What | When | Where |
|---|---|---|
| Lessons: children at the desks, a teacher at the blackboard; F sits down at a spare desk | Weekdays 8:00 to 14:30 | Five classrooms of the [school](school.md) |
| Lunch, €2: two dishes a day, soup, one second helping free, three lunches a day at most | Weekdays 10:30 to 14:30 | Hatch of the canteen; left half dish 1, right half dish 2; eaten at a table |
| Mass: seven couples, a priest, organ and bells | Sunday 10:00 to 11:00, on the way from 9:00 or so | [Church](enterable-buildings.md#the-church) |
| Confession | 7:00 to 20:00, not around Sunday mass | Confessional in the church |
| Barber | 9:00 to 18:00, not on Sunday | Skuteckého, house 69872383 |
| Candle €1, flowers €3 | Always | Any of the 1,186 [graves](cemetery.md) |
| Snowballs and snowmen | While snow lies | Everywhere outside |
| Ambulance | When the player knocks somebody down | Within 42 m of a road |

## School and canteen

`isWeekend` shuts the school, its children and the canteen. The dishes are classics of Slovak school canteens; the real menu is not known, so days and prices are a **guess**.

## Sunday

`waysToChurch` takes houses around with a walk of 35 to 175 m along the streets, `onTheWay` says for every hour where a couple is, so the clock can be moved freely. The hour of the real mass was not found: 10:00 is a **guess**.
Staying to the end is a good [deed](../architecture/reputation.md), once a Sunday. No real priest is meant.

## Confession

Wish of the user of 2026-12-30. A priest in a cassock walks about in the church and goes behind the curtain when the player kneels down (F). Space owns up to three sins: what the player has really done that day (`sinned`), filled up with small ones, by turns (`conscience`). Then
repentance and a short prayer. `absolve` takes away the police stars, all bad reputation, everybody's grudges and gives full health; a good reputation stays as it was. The police wait until it is over (`sanctuary`). Priest, hours and words are **invented**, no real priest is meant, and the jokes are about the player, not about faith.

## FUČO Barber Studio

The grocery at this place (`Krtek` in OpenStreetMap) is gone (the user). Three Street View pictures of July 2026 from the user show the shop: the letters "FUČO" and "BARBER STUDIO" on the grey gable, and the **door in the gable on Športová**, not on Skuteckého as the game first had it.
`Fuco.ts` draws the outside from them:

- Observed: glass front with the door as its right pane, three steps, second white door (shut in the game) on a landing, small window, five tall windows on Skuteckého with grey fields between, little tower with a hipped roof, striped pole, table and chairs, loudspeaker on the pole.
- Measured on the orthophoto: gable 9.45 m wide, ridge 3.9 m from Skuteckého, one ridge for the whole row. The lidar gave a hipped roof with an eave of 5.28 m: that mixes the tower (8.9 m) with the low walls, so the pictures hold.
- Estimated: heights (from the height of a door and the tower), the yard side, the raised eave of the pink 16A next door. The "shed" 7000001995 was the south end of 16A.
- **Guess**: the room, prices and hours. The square code on the glass leads nowhere, and the text on the poster is ours.

`Haircuts.ts` has nine cuts, eight colours and the beard; only what changes is paid. A haircut belongs to one character and is kept in the setting `cuts`. Players online see it since 2026-12-30, as part of the [whole look](../architecture/avatar-and-dances.md).

## Cemetery and torch

A candle burns for two days of the game, flowers last five (`graves` in the settings, by number of the grave). The stones stay without names. H switches the torch on; its beam goes where the player faces, not where the camera looks, except through their own eyes; there is one beam, a light of `DayNight`, and it is put away when both hands are needed.

## Tags on walls

Wish of the user of 2026-12-30. The spray cans are in the backpack: seven words, four pictures or own words of 14 characters, in seven colours; the comma key sprays the chosen one again. `wallAt` finds the place on the outline of the building one looks at, 1.35 m high; on the church and the chapels the game refuses.
A tag **stays**: `tags` in the settings, the newest 60. It lies on this player's walls only; others online do not see it, which also keeps strangers' words off everybody's screen. Drawn within 130 m, one sheet for each word and colour. The words are Slovak in both languages, being signs in the village.

Whoever has seen it (`sees`: within 24 m, 12 at night, looking that way, no building between; closer than 4 m one hears the can) shouts and dials for 3.4 s, then there is a star. Knocked down before that, they do not get through. An officer who sees it needs no telephone: two stars. Nobody about, nothing happens. Fences do not hide the player.

## Snow

F picks up six snowballs, Q or the left mouse button throws at whoever is in front; people throw back, complain or, when they have had enough, get angry; nobody is hurt. Further F rolls a snowman in five stages. Snowmen are kept until the ground is bare. Rules without drawing: `SnowRules.ts`.

## Ambulance

`PlayerAndPeds.onDown` reports whom the player has knocked down with fists, a gun or a vehicle; not children (who cannot be hit). Police officers are fetched as well. They then lie until help comes (`tended`). Whoever a [shell](../architecture/vehicles.md#the-tank) has killed is fetched as well, but does not come back.

- The car enters from the nearer end of the village, 230 m before the patient at most and never in sight. That it comes from Malacky, its crew and its livery are a **guess**; the lettering is our own, 155 is the real number.
- It drives on the line of `Routes` (`lineOf` looks at it from two points a wheelbase apart, which rounds the corners), passes slower vehicles, and stops for the player.
- Two paramedics walk round their car and through the door of a house if need be (`pickUpWay`), lay the patient on the stretcher and carry them back. Up to four fit in.
- Fourteen seconds after leaving, the patient stands before the health centre, healthy.
- While the crew is out the van can be stolen; then whoever still lies there gets up alone, as does anybody too far from a road. The bus, which shoves abandoned cars aside, waits for it (`working`).
