---
title: "Garages, gates and paths"
type: data
summary: "How garages, gates through houses, driveways and doors on the street are read off the aerial photo, what is only estimated, and how to correct one."
updated: 2026-12-27
tracks: [scripts/derive_ways_in.py, scripts/gajary_ways_in.json]
---

# Garages, gates and paths

On 2026-12-27 the user found houses with doors where there are none and without their garages and gates to the yard. No street pictures of most houses exist
([open gaps](../open-gaps.md)), but the orthophoto shows where the ground between a wall and the street is paved: one drives or walks there.

## Measured

`derive_ways_in.py` looks at the 1,353 walls that have a street 1.4 to 14 m ahead, in columns of 0.25 m on the
[Esri picture](../sources/state-survey-data.md#esri-world-imagery-over-gajary) of 2020-08-22. A column with less than a fifth of green counts as paved. The result, `gajary_ways_in.json`, holds the
paved runs of each wall and the paved share. `--draw OUT.png X0 Z0 X1 Z1` paints the columns over the photo; look at that before changing a threshold.
Dry grass, dark shade and parked cars look paved, crowns look green: single walls can be wrong.

## Estimated from it

`ways_in` in `build_gajary_map.py` turns runs into `ways` (108 garages, 64 gates through houses, 80 front doors):

| Ground before the wall | What the wall gets |
|---|---|
| Paved 2.2 m or wider, before a shed or an annex | Garage door, two from 5.4 m |
| The same before a house with walls of 5 m or more | Garage on the ground floor |
| The same before a low house within 6 m of the street, no other gate to the yard | Gate through the house |
| Strip of 1 to 2 m | Front door |
| Paved from end to end | Tells nothing. Flat annexes up to 75 m² get a garage; a house whose yard has no other way in gets a gate |

Afterwards `clear_fronts` cuts street fences that ran within 1.9 m along a house front (195 fences; they hid doors and windows), `gates_before` puts a gate into the fence before each way,
`keep_ways_free` drops a garage that opens into another building (one) and cuts closed fences that run along a lane or stand in a drive (nine),
and `yards_reached` gives a gate to yards that had none (124). Colours and kind of the doors are a **guess**.

## By eye

`WAYS_SEEN` in the builder overrules the rules, building by building. Nine on [Mládežnícka](../places/streets.md) are in it: garages beside 11, 29, 35 and 37 and at the north end of 28; gates in 1, 8 and 14; none in 4.
That a car drives in there is seen; the door itself is not.

After a change to houses or streets: builder, `derive_ways_in.py`, builder again.
