---
title: "Runtime and main loop"
type: architecture
summary: "How the page starts, what main.ts owns, the frame loop, keys, saving of settings, and names the test harness relies on."
updated: 2027-01-01
tracks: [src/main.ts, src/vite-env.d.ts, vite.config.ts, src/config/mapsKey.ts]
---

# Runtime and main loop

`src/main.ts` holds the class `GtaGajaryGame`: camera, input, player state, money, police, riding the bus, and the frame loop.
Everything else is a system it creates and calls.

## Start

1. The start screen works at once: character and name, starting place, language, settings. The portraits appear once the renderer exists.
2. `boot()` fetches [`gajary-map.json`](../data/map-format.md) [`morava.json`](../places/morava.md#data) and [`range.json`](../places/shooting-range.md#data), joins them and creates `GajaryWorld`. Its constructor only prepares;
   `await world.build(progress, this.middle)` builds the static scenery in steps and streams regular buildings, fences and house details around `this.middle` (and immediately reloads around the destination on `startGame` and `fastTravel`). `world.hangUp` then uploads and shrinks static, tree and streamed canvases before `compileAsync`.
3. Then vehicles, bus, people, football, missions, HUD, comparison view and day/night, in that order.
4. `renderer.compileAsync` prepares the shaders before the play button is enabled. Without it the first steps stutter.
5. The loop runs from then on, so the village is visible behind the start screen.
6. Last, `startOffline()` begins to [store the game on the device](offline-app.md), in builds only.

## Coordinates

Metres, x east, z **south**, origin at the church (48.46667 N, 16.92399 E). Yaw 0 looks south (+Z); forward is
`(sin yaw, cos yaw)`. With `rotation.y = yaw`, local +X points to `(cos yaw, -sin yaw)` and local +Z to `(sin yaw, cos yaw)`.
The right-hand side of a vehicle, where a bus has its doors, is local **-X**.

## Views

`settings.camera` is one of `classic`, `first`, `close`, `high`; C, the camera button and the settings window change it, and it is remembered.
The first-person view (`lookThroughEyes`) works on foot, swimming, on two wheels, in vehicles and as a passenger of the bus:

- The eyes are those of the figure itself, two thirds steadied on foot. The figure stays visible, so one sees arms and legs; only its head is left out by a second material. The shadow keeps the head.
- On foot the body turns with the view. In a vehicle the view turns with it, and looks ahead again 1.6 seconds after the last movement of the mouse.
- The near plane is 9 cm instead of 30, or one's own hands would be cut open.

On the sofa of the [own house](../places/home-market-fields.md#own-house) the camera stands in front of the television instead (`home.eye`), whatever view is set.

While the [drone](skate-and-drone.md#the-drone) flies the camera is in it (`bag.flying.film`), whatever view is set, and people are drawn in detail around it.

## Things worth knowing

- `keepPace` counts frames once a second and asks [`Pace`](rendering-performance.md#keeping-the-pace) what to give up.
- When a phone takes the graphics memory away (`webglcontextlost`) the page reloads, at most three times, on low quality from the
  second time. Geometry is not kept in main memory, so it cannot be restored.
- `command(code)` is the one entry for actions; keyboard and [touch buttons](interface.md) both use it.
- `playerPeds.state` is the player's position; `activeVehicle`, `riding` and `trains.on` say whether they drive or sit in the bus or the [train](railway.md).
- Which of the [eight places](places-and-travel.md) is loaded stands in the settings (`town`). Its file in `src/towns/` lists the starting places and the fast-travel places; [a test](../guides/testing.md) checks that each lies on free ground. House and flat are offered as starting places only once they are bought (settings `house`, `flat`). `BLACKOUT_BENCH` is where one wakes up without a house.
- F does the nearest thing: sign up for the match, wake a sleeper, [a gate, a beer or a minigame](minigames.md), [skates or somebody to talk to](winter-and-night.md), take a vehicle. While the player sleeps, lies or watches television (`home.busy`) F belongs to the house alone, and Space changes the station. Q strikes, or passes the ball when one has it. With a ball or puck Space winds up and shoots when it is let go (`windUp`).
- `keepOrder` runs the [police](people-and-play.md#arrest), `runDown` lets vehicles hit the player, `capsize` handles a vehicle in the water. After a blow `hitStop` slows the clock for some hundredths of a second and `shake` moves the camera, not when the player prefers less motion.
- All settings are saved in the browser, also starting place, radio, aerial photo, camera distance, best results and whether to play [online](online.md). Since 2026-12-27 also money, crowns, the mission on offer and the [reputation](reputation.md#what-is-kept).
- `online.update` and `swim()` (blur) run in `animate`, not in `updateSimulation`, because the others go on while a window is open. Tests call them on their own.
- The Google key is read by `src/config/mapsKey.ts` from `.env` or the browser's storage. It is optional.
- `vite.config.ts` serves `references/streetview/` only from the dev server, so the pictures never reach a build, adds the offline worker to builds and [online play](online.md) to the dev server, and warns about [unreleased changes](../guides/releasing.md).
- [The browser test](../guides/testing.md) replaces the exact strings `new GtaGajaryGame();` and `requestAnimationFrame(this.animate);`. Keep them.
