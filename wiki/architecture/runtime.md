---
title: "Runtime and main loop"
type: architecture
summary: "How the page starts, what main.ts owns, the frame loop, keys, saving of settings, and names the test harness relies on."
updated: 2026-12-25
tracks: [src/main.ts, src/vite-env.d.ts, vite.config.ts, src/config/mapsKey.ts]
---

# Runtime and main loop

`src/main.ts` holds the class `GtaGajaryGame`: camera, input, player state, money, police, riding the bus, and the frame loop.
Everything else is a system it creates and calls.

## Start

1. The start screen works at once: character and name, starting place, language, settings. The portraits appear once the renderer exists.
2. `boot()` fetches [`gajary-map.json`](../data/map-format.md) and creates `GajaryWorld`. Its constructor only prepares;
   `await world.build(progress)` builds the village in steps with pauses, so the page stays alive and shows a percentage.
3. Then vehicles, bus, people, football, missions, HUD, comparison view and day/night, in that order.
4. `renderer.compileAsync` prepares the shaders before the play button is enabled. Without it the first steps stutter.
5. The loop runs from then on, so the village is visible behind the start screen.
6. Last, `startOffline()` begins to [store the game on the device](offline-app.md), in builds only.

## Coordinates

Metres, x east, z **south**, origin at the church (48.46667 N, 16.92399 E). Yaw 0 looks south (+Z); forward is
`(sin yaw, cos yaw)`. With `rotation.y = yaw`, local +X points to `(cos yaw, -sin yaw)` and local +Z to `(sin yaw, cos yaw)`.
The right-hand side of a vehicle, where a bus has its doors, is local **-X**.

## Things worth knowing

- `keepPace` lowers the resolution when the picture stutters, then the quality preset if that was on automatic.
- When a phone takes the graphics memory away (`webglcontextlost`) the page reloads, at most three times, on low quality from the
  second time. Geometry is not kept in main memory, so it cannot be restored.
- `command(code)` is the one entry for actions; keyboard and [touch buttons](interface.md) both use it.
- `playerPeds.state` is the player's position; `activeVehicle` and `riding` say whether they drive or sit in the bus.
- The Google key is read by `src/config/mapsKey.ts` from `.env` or the browser's storage. It is optional.
- `vite.config.ts` serves `references/streetview/` only from the dev server, so the pictures never reach a build, and adds the offline worker to builds.
- [Tests](../guides/testing.md) replace the exact strings `new GtaGajaryGame();` and `requestAnimationFrame(this.animate);`. Keep them.
