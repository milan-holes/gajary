---
title: "Rendering and performance"
type: architecture
summary: "Baking into cells, distance levels, quality presets, ground photo, day and night, and measured draw calls."
updated: 2026-12-27
tracks: [src/world/StaticScene.ts, src/world/SatelliteGround.ts, src/world/DayNight.ts, src/settings.ts]
---

# Rendering and performance

## Baking

Builders create thousands of small meshes. `StaticScene` merges them by material into cells of 240, 160 or 100 m and shows only
the cells near enough. A group says what it is through `userData`:

- `level = 0` skyline: walls, roofs, roads, trees. `1` fences, poles, signs. `2` small things on the ground.
- `live = true` keeps a group out of the merging. Needed for anything that moves or changes.
- `bare` belongs to a material, not a group: how much [snow](weather.md#how-it-is-drawn) it takes. Materials that differ in it are not merged.

Trees stay instanced with a full and a simple crown. Attribute arrays are freed after upload (`dropAfterUpload`) to save
memory; as a result geometry can no longer be read back.

## Presets

`src/settings.ts` holds `PRESETS` (low, medium, high) and `autoPreset()`: phones get low or medium, computers by memory and cores.
Changing a single value makes the quality "custom". Settings are stored under `gta-gajary-settings` in the browser.

| | Low | Medium | High |
|---|---|---|---|
| View distance | 320 m | 600 m | 1,300 m |
| Small things | 70 m | 130 m | 260 m |
| Shadows | off | near, soft | wide, fine |
| Lamps that really shine | 0 | 2 | 4 |
| Villagers | 16 | 28 | 36 |

## Measured on 2026-12-25

Draw calls / thousand triangles, averaged over eight directions:

| Place | Before baking | Medium | Low |
|---|---|---|---|
| Church | 1308 / 1929 | 356 / 321 | 207 / 181 |
| Levárska | 878 / 1526 | 330 / 295 | 191 / 182 |
| Stadium | 799 / 1396 | 276 / 249 | 154 / 161 |

After the west quarter and the house details were added later that day, calls and triangles at church, Hlavná, Levárska and stadium stayed within 5 % of the
state before; the west quarter itself takes 190 to 310 calls on high. Building the village takes about 40 % longer (12.7 s against 9.1 s, development
server, no graphics card), mostly in baking.

After Špek, school, roadblocks and match (same day, one direction each): 298 calls at the church, 379 on Levárska, 199 at the stadium on medium; 460, 703 and 244 on high.

High at the church: 844 / 785 (four directions). Memory of the page fell from 225 to 123 MB. Loading a production build took
12 s on a machine without a graphics card, 19 s before. **Not measured:** frames per second on a real phone.

## Ground and light

- `SatelliteGround` loads Esri World Imagery tiles in the browser at zoom 17, or 18 with "fine ground" (four times the memory). Blocks that got no tile at all are hidden and tried again when the internet returns, see [offline play](offline-app.md).
- `DayNight`: one day lasts 24 minutes. The light follows key colours by hour; `night` (0 to 1) drives lamps and lit windows.
  Clouds, snow and shorter winter days are laid over it, see [weather](weather.md). `skip` (key T) always stops shortly after midnight too, for the [kľakanica](winter-and-night.md#the-kľakanica) and the drunks.
  `indoors` switches to warm, brighter light, because rooms were too dark at night.

The aerial photo of the village is fetched at once; that of the land by the [Morava](../places/morava.md) and the [shooting range](../places/shooting-range.md) (the range itself at 18) at zoom 17 and only when the eye comes near (`SatelliteGround.near`).
