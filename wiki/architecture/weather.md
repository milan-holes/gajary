---
title: "Weather and seasons"
type: architecture
summary: "Rain, snow, clouds and the seasons: when each comes, how snow is laid over every surface, which material flag keeps it off, and what is guessed."
updated: 2026-12-29
tracks: [src/gameplay/WeatherRules.ts, src/world/Weather.ts]
---

# Weather and seasons

A wish of the user of 2026-12-26: the weather changes, with snow and rain.

## Which weather comes when

- `WeatherRules.ts` decides, without any drawing. The setting `weather` is `auto` or a sky the player has fixed (key M, the button in the toolbar, settings). A star beside the sign means fixed.
- `auto` goes by the season of the day, which is that of its [tradition](../places/traditions.md). It changes at most every four hours and is always the same for the same day and hour.
- Snow falls only in winter, rain only outside it. During a feast it does not rain, and New Year's Eve is clear for the fireworks. In winter the ground stays white between the snowfalls.
- The shares of clear sky, clouds and rain are a **guess**, not climate data. So is the grip of tyres (`gripOf`): 0.86 in rain, 0.62 on snow. The [tank](vehicles.md#the-tank) does not slip.
- The traditions in the cold half of the year have the sunrise and sunset of their date (**estimated**, rounded); the summer day of `DayNight` is stretched to fit. The others keep the long summer day.

## How it is drawn

- **Falling:** drops, flakes and rings on the ground live in a box around the camera and move in the shader, so they cost the processor nothing. They hide in rooms, and stay outside the windscreen in the view from the driver's seat. Under roofs without a room (stand, tents) they still fall.
- **Lying:** `letItSnow()` adds a few lines to the shader pieces shared by all lit materials of three.js. Whatever faces the sky turns white or darker, controlled by two uniforms for the whole game. It has to run before the first material is compiled.
- `material.userData.bare` tells how much snow a surface takes: 0 all of it, 1 none (people), between them roads and paths, below 0 crowns and hedges with hoarfrost. `StaticScene` puts the flag in its key, or the merging would mix them.
- **A material with an `onBeforeCompile` of its own** replaces the one for all. If it can carry snow, it must call `weathered(shader, material)`, as `SatelliteGround` does. Walls and heads do not need it.
- `GajaryWorld.setSeason` colours the broadleaf crowns: yellow in autumn, grey-brown in winter. The leaves do not fall; crowns in winter are a simplification.
- With winter the ponds [freeze](winter-and-night.md#ice).
- Clouds, dimmer sun and thicker air come from `DayNight.weather`.

**Not measured:** the cost on a real phone.
