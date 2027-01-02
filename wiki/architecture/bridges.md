---
title: "Bridges and the second level"
type: architecture
summary: "How motorways, trams and footbridges pass over other streets: where the levels come from, how the ramps are worked out, and how movers know on which level they are."
updated: 2027-01-01
tracks: [src/world/Decks.ts, scripts/place_levels.py]
---

# Bridges and the second level

Every place except Gajary, which has no bridge over a street, may have several floors. The 23 maps have 1,643 places where one way passes over another; 78 of them could not be solved and stay level.

## Where the heights come from

| | |
|---|---|
| Which stretch is a bridge, which way is on top | **Measured**: OpenStreetMap by way of Overture (`level_rules`, `is_bridge`), kept in `scripts/places/<id>_levels.json` |
| Land below | **Measured**, see [Hills and far houses](hills-and-skyline.md) |
| Clearance (5.4 m over a street, 7.2 m over a railway, 6 m over a tram, 3.5 m over a path, each with the slab), slopes of ramps (5 to 11 % for cars, up to 60 % for paths and steps) | **Estimated** |
| Railings, pillars every 22 m and every 88 m in a river, banks of earth or a wall | **Guess** |

`build_place.py levels <id>` fetches, `build_place.py map <id>` works the heights out as its last step: `road.up` (metres above the zero of the terrain for each point, null on the ground), `road.open` (pieces one can pass under) and the same for tram tracks. Each overpass is one condition: the upper way has room for the lower. Its height runs out along everything joined to it, so slip roads climb along. Where conditions contradict each other the ramp gets steeper step by step, and at last the overpass is given up and stays level; the script prints how many.

## On which level somebody is

Nobody remembers a floor. Whoever asks for a height says how high they are: `Decks.at(x, z, y)` counts a bridge only when its surface is at most 0.75 m above `y`, and banks always. So under a bridge one stays on the ground, on it one stays up. `GajaryWorld.floorHeight`, `onDeck`, `hill`, `groundUnder`, `pavingHeight` and `resolveCircleCollision` all take that height; the default is the ground.

- **Walls:** parapets and abutments carry `deck`, things that hang carry `base` (their underside). On a bridge only `deck` walls count, below it those whose `base` is over the head do not.
- **Railings** have gaps where another way joins at the same height.
- **Lines and trams** drive along a height profile of their path (`Decks.along`), ordinary traffic asks for the height of the very road it drives on (`Decks.of`).
- **Who meets whom:** cars, people and trams more than 2.6 m apart in height neither stop for nor hit each other.
- **Camera:** stops below the bridge overhead.
- **Kerbs, lamps, crossings and signs** are left out on lifted stretches.
- **Water:** a road with `up` no longer raises the land ([`Lakes`](../../src/world/Lakes.ts)), so boats pass under.

[levels.test.ts](../../tests/unit/levels.test.ts) goes along every road of the chosen maps, over and under (`TOWNS=ruzinov,trnavka npx vitest run tests/unit/levels.test.ts` for others). On 2027-01-01 it found 148 spots with a railing or a step in the way in all maps together, mostly in knots of stairs.

## What is missing

- Railways stay on the ground: where a railway passes over a street in reality, both lie level.
- Underpasses are not dug; the street above is lifted instead where the map calls the lower one a tunnel.
- People who walk about start on the ground, and the ambulance does not come up to a bridge.
