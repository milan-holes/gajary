---
title: "Buildings you can enter"
type: place
summary: "School and gym, culture house, Dom smútku, Matelko pub and stadium stand: what is known about the inside, what is invented, how rooms are built."
updated: 2026-12-25
tracks: [src/world/Interiors.ts, src/world/School.ts]
---

# Buildings you can enter

| Building | Inside in the game | Really known |
|---|---|---|
| Spoločenský dom (`hall`) | Foyer, library, kitchen, ballroom, stage 1.05 m high with steps | It has a hall with a stage used for balls, the village library (moved there) and a kitchen renovated in 2025 |
| Dom smútku (`farewell`) | Hall with pews, lectern, bier, cross, wreaths | Its use |
| Matelko (`pub`) | Bar, tables, scarves, window to the pitch | It is the pub in the football club's building; [beer and the contest](../architecture/minigames.md) are invented |
| Základná škola (`schoolLobby`, `schoolLink`, `school`) | Lobby, corridor, three classrooms, computer room, cloakroom, staff room; ground floor of the north wing only | Outlines, heights and how the parts join |
| Gym (`gymChanging`, `gym`) | Changing rooms, hall with baskets and wall bars | Its use and outline |
| Stand (`stand`) | Four rows of benches and the walkway behind them can be climbed | Outline, roof, benches, colours ([pictures](../sources/web-pictures.md)); the changing rooms stay closed |
| Shed (`shed`) | Open to the pitch, 18 long tables with benches, stage, counter | [Observed](stadium.md); places of the tables estimated |

Outlines and heights are measured. **Layouts and furniture are guesses.** Uses come from the
[municipal website](../sources/municipality-website.md), which has no floor plans.

## How a room is built

1. Add the building id to `ENTERABLE` in `src/world/Interiors.ts`. The generic builder then leaves its walls out.
2. Draw the walls with openings, using the outline from the map, so the outside stays measured.
3. Push a `Room` (id, both names, outline, height) and, for raised floors, `Platform`s.
4. Use `new Kit(true)` for the inside: light is painted into the colours, so rooms look the same by day and night.

`world.roomAt` then brightens the light, keeps the camera inside and keeps parked vehicles out.

## Traps

- Crowns of trees measured from the air reach over the walls and hung in the classrooms; `treesOutsideRooms` cuts them back at these buildings.
- Most ids here are our own (7000000000 up) and could move when the map is rebuilt; a test watches them.
- Pews once blocked the side entrance of Dom smútku. Walk through every door after changing furniture ([Testing](../guides/testing.md)).
- A step higher than 0.5 m stops the player.
