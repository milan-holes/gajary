---
title: "Football ground ŠK Gajary"
type: place
summary: "Pitch, court, stand and club building on Na Riadku and Športová, with exact pitch data, and what was read from which picture."
updated: 2026-12-25
tracks: [src/world/Stadium.ts]
---

# Football ground ŠK Gajary

Between Na Riadku and Športová. The pitch was measured on the orthophoto: middle (-109.14, -583.8), half size 50.7 by 31 m, turned to run
from north-west to south-east (`PITCH` in `Stadium.ts`). Goals have the standard 7.32 by 2.44 m.

- **Court** (`COURT`): place and size from the orthophoto. Yellow boards 1.05 m high on green posts all round, nets above them, a goal in a recess at each short end, a tennis net in the
  middle, floodlights at the corners. Look: [pictures of the football school](../sources/web-pictures.md). Until 2026-12-25 boards and goals were missing.
- **Stand** (69872391, `STAND`): a covered terrace before the changing rooms. Four rows of red benches lead up to a walkway; the roof hangs on red lattice girders and has a blue edge; the
  last ten metres are a closed white building with five windows. Outline from lidar, lengths from the orthophoto, heights from pictures (about 0.3 m). It [can be climbed](enterable-buildings.md).
- **Fences:** rust-brown sheet along the south-west side behind the team shelters, tall net on dark red posts behind the north-west goal. Cadastral lines around the pitch are not drawn
  (`NO_FENCES` in the map builder). The brown fence ends early at Na Riadku, or the [tractor race](../architecture/minigames.md#need-for-tractor) does not get through.
- Matelko pub in the same block, window towards the pitch.
- White wall along Na Riadku with the "GAJARANE" mural. The gate carries the lettering "ŠK GAJARY 1932" (`SeenPlaces.ts`).

A ball lies on the pitch, and a match can be played: see [Football](../architecture/people-and-play.md#football).
