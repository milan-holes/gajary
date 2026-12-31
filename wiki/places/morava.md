---
title: "River Morava and the autocross"
type: place
summary: "The land west of the village: river, embankment, harbour with boathouses and boats, cabins, and the autocross track; what is measured and what is invented."
updated: 2026-12-31
tracks: [src/world/Morava.ts, src/world/Autocross.ts, src/world/Relief.ts, src/world/Bounds.ts, src/entities/Boats.ts, src/entities/Racers.ts, scripts/build_morava.py, public/data/morava.json]
---

# River Morava and the autocross

Both are wishes of the user of 2026-12-26. The village map ends at x = -1340; the river flows three kilometres further west, so a second part of the world was added beside it:
x from -4960 to -1340, z from -1960 to 1600. One drives there on the real road or uses fast travel (🚤 and 🏁).

## Data

`scripts/build_morava.py` writes `public/data/morava.json` (0.5 MB) from an extract of Overture Maps, which carries [OpenStreetMap](../sources/openstreetmap.md) data. `joinMorava` adds it to the village map
when the game starts; `gajary-map.json` stays as it is. `MapMeta.beyond` lists the parts outside the village (since 2026-12-27 also the [shooting range](shooting-range.md)); `Bounds` knows their outlines (`insideWorld`), and holds back whoever walks out of it.

| What | State |
|---|---|
| River, side arms, roads, woods, outlines of 74 cabins, bunkers, pier, line of the embankment and of the flood wall | Measured (OSM) |
| Height and profile of the embankment (2.4 m), which of the tracks runs on its crest | **Guess** |
| Depth of the river (to 3.2 m), current (half a metre a second in the middle) | **Guess** |
| Single trees (16,724) | Scattered inside the real woods |
| Look of cabins and lift nets | **Invented** after what is usual on the Morava |
| Boathouses, jetties, boats and the look of the harbour | **Invented** |
| Autocross: place, shape, buildings | **Invented** |

"Lodenica Gajary (Prístavisko Morava)" really exists, found by web search on 2026-12-26; no picture of it was available. The river is the state border: the player gets 45 m up the Austrian bank and no further.

## Harbour and boats

Three boathouses, a pier and jetties at about (-4362, 176). Motorboats (52 km/h) and slow fishing boats with an outboard lie there and at some cabins. How they drive: [Vehicles](../architecture/vehicles.md#boats). The river is an ordinary
water of [`Lakes`](../architecture/nature.md#water): one can swim and fish in it, and it carries the swimmer along.

## Autocross

A clay track of 833 m with three humps in the fields south-west of the crossroads "pri kruhu", at (-1800, 630). Gajary has a motor club whose drivers raced in the Carpathian autocross cup, and once held a race
(Gajarské noviny 1-2/2015); where is not known.

- **Free driving:** two buggies and two stripped Felicias stand in the paddock at (-1722, 520). Taking one is no theft, and hitting tyres there does not call the police.
- **Race:** F in front of the race office, three laps against four rivals with invented names; rules in [Minigames](../architecture/minigames.md#autocross).
- `Relief` holds everything that rises from the flat ground as a line with a height and a slope (`Ridge`; `rise` gives a height per point, for the [bridge in Malacky](../architecture/railway.md#the-bridge)): embankment, humps, bank for spectators. The clay is draped over it, and vehicles tilt and fly by it.
