---
title: "Football ground ŠK Gajary"
type: place
summary: "Pitch, court, stand, open shed with tables and club building on Na Riadku and Športová, with exact pitch data, and what was read from which picture."
updated: 2026-12-31
tracks: [src/world/Floodlights.ts, src/world/Stadium.ts]
---

# Football ground ŠK Gajary

The grounds of the [other places](../architecture/places-and-travel.md#rooms) use the same pitch, match and floodlights through `useGround`; their data stand in `src/towns/`.

Between Na Riadku and Športová. The pitch was measured on the orthophoto: middle (-109.14, -583.8), half size 50.7 by 31 m, turned to run
from north-west to south-east (`PITCH` in `Stadium.ts`). Goals have the standard 7.32 by 2.44 m.

- **Court** (`COURT`): place and size from the orthophoto. Yellow boards 1.05 m high on green posts all round, nets above them, a goal in a recess at each short end, a tennis net in the
  middle, floodlights at the corners. Look: [pictures of the football school](../sources/web-pictures.md). Until 2026-12-25 boards and goals were missing.
- **Stand** (69872391, `STAND`): a covered terrace before the changing rooms. Four rows of red benches lead up to a walkway; the roof hangs on red lattice girders and has a blue edge; the
  last ten metres are a closed white building with five windows, the middle one boarded up. Outline from lidar, lengths from the orthophoto, heights from pictures (about 0.3 m). It [can be climbed](enterable-buildings.md).
- **Shed** (69872333, `SHED`): long and open to the pitch, left of the stand, with rows of dark wooden tables and benches. Until 2026-12-26 the game had a closed house with windows here,
  because the map only knows an outline; the user noticed it. Outline and roof (5.6 m at the front, 2.56 m at the back) from lidar. Observed in the
  [photographs of the club](../sources/web-pictures.md): sheet band along the front, brown steel frame, plastered wall with sheet above, cracked concrete, bench and blue rail along the pitch, stage in
  the far corner, counter at the end by the stand. Estimated: floor 0.5 m above the grass, number (18) and places of the tables.
- **Fans' stand** opposite: three rows of light blue benches, dark flat roof, banners "SLOBODA FANÚŠIKOM" and "GAJARANE", blue and red flags (observed). It stands where the orthophoto shows the longest
  shelter; size estimated.
- What stands under a roof here goes into a kit of its own (`dry`), so no snow lies on the benches and tables.
- **Fences:** rust-brown sheet along the south-west side behind the team shelters, tall net on dark red posts behind the north-west goal. Cadastral lines around the pitch are not drawn
  (`NO_FENCES` in the map builder). The brown fence ends early at Na Riadku, or the [tractor race](../architecture/minigames.md#need-for-tractor) does not get through.
- Matelko pub in the same block. Before it a terrace with white wall, grey rail, tables and a red awning lettered CORGOŇ (observed, `buildTerrace`). In reality the terrace lies about a metre
  higher; here it is level with the pub's floor (simplified).
- White wall along Na Riadku with the "GAJARANE" mural. The gate carries the lettering "ŠK GAJARY 1932" (`SeenPlaces.ts`).

A ball lies on the pitch, and a match can be played: see [Football](../architecture/people-and-play.md#football).

## Supporters

Wished by the user on 2026-12-27 (`Supporters.ts`). By day a handful sits on the stand; when a match begins the benches of the stand (`standSeats`) and of the fans opposite (`fanSeats`) fill. They clap and chant, jump up at a goal for Gajary and groan at one
against it; scarves, flags in blue and red, and a drum. A few in grey have come with the guests. How many come, and the chant, are a **guess**.

## Floodlights

Wished by the user on 2026-12-29 (`Floodlights.ts`). Four masts at the corners of the pitch; whether real ones exist, their places and height are a **guess**. They burn while there is something to see after dark (`lightUp` in `main.ts`): matches, training, and the friendly match,
which goes on until 22:00. The masts follow the size of the pitch, so the [other grounds](../architecture/places-and-travel.md) have them too. There is only one real spotlight in the scene, `beam` of `DayNight`: it is borrowed for the pitch, and `flood` brightens the rest. More lights would cost every material of the village
([performance](../architecture/rendering-performance.md)). The shelters of both teams have numbered seats (`benchSeat`) for [substitutes and trainers](../architecture/football-career.md#referee-trainers-substitutes).
