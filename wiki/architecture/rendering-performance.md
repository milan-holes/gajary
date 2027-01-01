---
title: "Rendering and performance"
type: architecture
summary: "Baking into cells, distance levels, quality presets, ground photo, day and night, and measured draw calls."
updated: 2027-01-01
tracks: [src/world/Trees.ts, src/world/StaticScene.ts, src/world/RegionStreamer.ts, src/world/SatelliteGround.ts, src/world/DayNight.ts, src/world/LightShader.ts, src/settings.ts, src/Pace.ts]
---

# Rendering and performance

## Baking

Builders create thousands of small meshes. `StaticScene` merges them by material into cells of 240, 160 or 100 m and shows only
the cells near enough. A group says what it is through `userData`:

- `level = 0` skyline: walls, roofs, roads, trees. `1` fences, poles, signs. `2` small things on the ground.
- `live = true` keeps a group out of the merging. Needed for anything that moves or changes.
- `bare` belongs to a material, not a group: how much [snow](weather.md#how-it-is-drawn) it takes. Materials that differ in it are not merged.

Trees (`Trees.ts`) and utility poles (`StreetDetails.ts`) stay instanced per 160 m cell. Trees have three crowns: tufts of leaves on cards within about 30 m of a cell (46 cards, 1 to 3 % more triangles on 2026-12-30), a lumpy ball with a picture of foliage, and a simple ball from afar. All share one picture with holes; in winter another with bare twigs takes its place. Attribute arrays and index buffers are freed after GPU upload (`dropAfterUpload`) to save memory; as a result geometry can no longer be read back. `GajaryWorld.hangUp` uploads and shrinks static, tree (`Trees.hangUp`), and streamed (`RegionStreamer.hangUp`) canvases after startup.

Vines ([Rača](../places/raca.md), `Vineyards.ts`) use the picture of the leaves and one draw call for each of hedge and posts: at most 9,000 pieces within 130 m of the player, laid anew after every 22 m.

## Presets

`src/settings.ts` holds `PRESETS` (low, medium, high) and `autoPreset()`: phones get low or medium, computers by graphics card, memory and cores.
Changing a single value makes the quality "custom". Settings are stored under `gta-gajary-settings` in the browser.

| | Low | Medium | High |
|---|---|---|---|
| View distance | 250 m | 400 m | 650 m |
| Small things | 60 m | 110 m | 170 m |
| Shadows | off | near, soft | wide, fine |
| Most pixels, if adjusting is on | 1.44 M | 2.3 M | 3.69 M |
| Lamps that really shine | 0 | 2 | 4 |
| Villagers | 16 | 28 | 36 |

## Keeping the pace

The user reported on 2026-12-28 that the game was not fluent on a desktop computer; which computer is not known. Found then:

- Any machine with 8 cores got "high", also one with graphics inside the processor. Now `cardLevel` reads the name of the card (Intel, Radeon without a number: medium at most; drawing by the processor: low, with a notice). The name stays on the device; the settings show it.
- A 4K monitor meant 8.3 million pixels. `pixelRatio` limits them by level, not for "custom" and not if adjusting is off.
- Help came only below 38 frames per second. `Pace` acts below 48 after two seconds: first sharpness, then the level, and it takes back whatever brings nothing (slow processor, or a screen with 30 pictures a second).
  The level found is remembered as `managed`; the quality stays "automatic". Until then the first step down ended the automatic.
- The wide shadows were drawn anew in every frame: 180 to 400 of the draw calls and up to half of the triangles. Now every other frame, as the near ones.
- Every pixel reckoned all street lamps, also by day: `thriftyLights` lets it leave early. Taking the lamps away by day is no way out, because their number is built into some 150 shaders. People have a plain material now.
- Panels over the picture blurred it (`backdrop-filter`), which the browser repeats in each frame. Do not bring that back over a moving picture.
- three.js multiplied the matrices of the whole village in each frame, because a parent that updates itself forces its children: `matrixAutoUpdate = false` on scene, world and `StaticScene`.
- The blocks of the aerial photo went to the card again with each few tiles; now once when complete, one after the other.

Time of one picture on high at the church, drawn by the processor (SwiftShader), so only the proportion counts: 639 to 570 ms at 1920 × 1080, 501 on medium; 1,889 to 888 ms at 3840 × 2160. Processor time per frame fell by some 10 %.
- The ground of a hilly place was one sheet with a corner every 16 m, 330,000 triangles, drawn twice in every frame whichever way one looked. `GroundTiles.ts` cuts it, and the blocks of the orthophoto, into squares of 420 m that share their corners. Measured 2027-01-01 at 640 × 360, "medium", looking one way from the start: Čunovo 1,080,000 → 467,000 triangles, Devín 1,143,000 → 638,000, Staré Mesto 1,133,000 → 723,000, for 20 to 40 more draw calls.

**Not measured:** frames per second on a real graphics card, and what the blurred panels cost there. "Show frames per second" in the settings gives frames, calls, triangles and picture size.

## Stutter and memory

The user reported on 2026-12-29 that moving stutters and that the game takes more than 800 MB. Found and changed:

- **People** were built in the very frame in which they came near, up to 180 ms. `buildPeople` makes them in a queue with 3 ms a frame, at most 40 keep the detailed shape, and their data take half the room (`pack`). Whoever needs a person at once passes `setDetail(near, true)`.
- **Painted textures** (signs, façades) stayed in memory as canvases, 223 MB. `StaticScene.hangUp` sends them to the card while loading and shrinks the canvas; it cannot be painted again afterwards.
- **Baking** grouped growing lists of numbers and kept its sources. Now typed arrays that grow, one shared scratch sheet, and `clearAway` lets go of each source as soon as it is baked; the unbaked village is taken apart too, because one sign held by a room kept all of it.
- **The aerial photo** has 16 instead of 32 bits a pixel (RGB565, sRGB decoded in the shader). Compared by eye: no steps to be seen.
- three.js asked after each new shader whether it was all right, which makes the browser wait; only the development server still does.

Old and new version on the same walk of 776 frames through the village on high, no graphics card, development server:

| | Before | After |
|---|---|---|
| Frames above 30 ms | 7 | 0 |
| Longest | 89 ms | 25 ms |
| Memory of the page | 1,221 MB | 681 MB |
| Peak while loading | 3,289 MB | 1,529 MB |

The time without the drawing itself. **Not measured:** the same on a computer with a graphics card.

- **One picture for the same words (2027-01-01):** boards of stations and bus stops are made once and cloned; shop signs are half the size where a map has more than 250. Staré Mesto went from 673 to 254 MB on the card. Hills and far houses: [their own page](hills-and-skyline.md).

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

## Radius-based streaming and memory cap (2026-12-31)

After adding Malacky (11,786 buildings, 11,969 plot fences), desktop RAM approached 1 GB and degraded as the player explored, because all buildings, fences, house details and fine aerial tiles were held in memory permanently. Changed on 2026-12-31:

- **Neighborhood streaming (`RegionStreamer.ts`):** when `GajaryWorld.build(progress, streamAt)` receives a starting point (`main.ts`), regular buildings (L0), plot fences (`planPlotFences` / `buildPlotFenceMeshes`, L1), and house details/decorations (L2) are built lazily in 240 m × 240 m cells at each tier's own distance (`view + 60 m`, `detail × 2 + 50 m`, `detail + 50 m`) and **disposed** beyond a hysteresis margin. Global colliders, gates, gate bells, roads, landmarks and interiors remain always loaded; door bells and house benches are appended once per visited cell. Each cell paints only its own tiny house-number texture (~0.5 MB vs 41 MB global in Malacky).
- **Compact indexed geometry (`Footprint.ts` `MeshBucket`):** emits 4 indexed vertices per quad with normalized `Int8Array` normals, `Uint8Array` colours, `Uint16Array` indices where `verts ≤ 65535`, and omits UVs on untextured materials (~50–65 % smaller buffers).
- **Aerial tile eviction (`SatelliteGround.ts`):** always loads a tiny coarse base layer (4–6 blocks at zoom 15/16) and streams + disposes fine blocks (zoom 17/18) within `min(max(view + 80, 260), 460) m`, with a shared `sat-rgb565` shader cache key.
- **Compact paving & HUD (`Paving.ts`, `HudAndStreetView.ts`):** `Paving` packs triangles into a trimmed `Float32Array` and 8 m cells into one flat `Int32Array`; the offscreen minimap canvas is capped at 2048 px.
- **Tighter presets & canvas cleanup:** `high` preset lowered from `view 1300 / detail 260` to `650 / 170` (sliders still reach 1300 / 300); `Trees.hangUp` frees ~8 MB of crown canvases and `dropAfterUpload` also frees index buffers.

Measured in Node/Vitest (HIGH preset, without GPU `dropAfterUpload` freeing CPU buffers):

| Metric | Gajary before → after | Malacky before → after |
|---|---|---|
| Build time | 8.1 s → 6.9 s | 24.4 s → 10.9 s |
| Active geometry buffers | 103.9 MB (1.87M tris) → 77.1 MB (1.42M tris) | 232.4 MB (4.15M tris) → 100.8 MB (1.87M tris) |
| `Paving` height grid | 34.1 MB (470k cells) → 8.6 MB (126k cells) | 40.7 MB (365k cells) → 15.2 MB (98k cells) |
| `SatelliteGround` fine blocks | 42 eager (~168 MB) → 10 active, evicted on move | 88 unbounded (~352 MB) → 12 active, evicted on move |

## Ground and light

- `SatelliteGround` loads Esri World Imagery tiles in the browser: a small coarse base layer (zoom 15 for towns > 6 km², zoom 16 for villages) stays loaded, while fine blocks (zoom 17, or 18 with "fine ground") stream within radius via `SatelliteGround.near` and are disposed when far away. Blocks that got no tile at all are hidden and tried again when the internet returns, see [offline play](offline-app.md).
- `DayNight`: one day lasts 24 minutes. The light follows key colours by hour; `night` (0 to 1) drives lamps and lit windows.
  Clouds, snow and shorter winter days are laid over it, see [weather](weather.md). `skip` (key T) always stops shortly after midnight too, for the [kľakanica](winter-and-night.md#the-kľakanica) and the drunks.
  `indoors` switches to warm, brighter light, because rooms were too dark at night.
