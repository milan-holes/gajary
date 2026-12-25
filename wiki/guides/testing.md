---
title: "Testing"
type: guide
summary: "How to check changes: type check, driving the game in a headless browser, the checks that caught real faults, and their traps."
updated: 2026-12-25
---

# Testing

There is no test suite in the repository. `npx tsc --noEmit` is the only built-in check. On 2026-12-25 the checks below were done with
throwaway Playwright scripts kept outside the repository; they can be lost at any time ([open gap](../open-gaps.md)).

## Driving the real game

1. Open `http://localhost:5173/` in headless Chromium with `--use-angle=swiftshader`. Remove `DISPLAY` and `WAYLAND_DISPLAY` from the
   environment, else the browser may hang.
2. Intercept `src/main.ts` and replace `new GtaGajaryGame();` by `window.__g = new GtaGajaryGame();`, and make
   `requestAnimationFrame(this.animate);` conditional, so the loop can be held.
3. Wait until `#btn-play` is enabled, call `__g.startGame()`, then step with `__g.updateSimulation(dt, t)`.
4. For a picture place `__g.camera`, call `__g.world.cull(x, z)`, render and read the canvas.

For parts of the world alone, block `main.ts` and import the modules in the page, for example `/src/world/GajaryWorld.ts`. Call
`await world.build(() => {})`; the constructor alone builds nothing.

## Checks that found real faults

| Check | Good result (2026-12-25) |
|---|---|
| `scripts/check_buildings.py` (in the repository) | 0 overlaps, 0 doubled numbers, 8 outlines without a building |
| Walk from the church over a 1 m grid; every street and building within reach | All streets, 0 of 3,760 buildings cut off |
| The same as a car | All streets; 89 houses stand behind closed gates |
| Stop, skip, lose and finish every mission | 5 of 5 |
| Offline start and update of a build | See [Offline app](../architecture/offline-app.md) |
| Drive a circle along every street and look for collisions | 6,522 stations, 0 blocked |
| Reach a street from every mission point, package, zone and parked vehicle | 210 spots, 0 enclosed |
| Bus follows its path with every stop in order | 0 collisions |
| Walk into each room and onto stage and stand | 4 rooms reached |
| Outline quality: validity, overlaps, wall heights | 0 invalid, 0 overlaps |
| Draw calls and triangles at five places | See [Performance](../architecture/rendering-performance.md) |
| Phone: touch, upright and sideways, English | No overlap of controls |

## Traps

- Without a graphics card the first frame takes 15 to 30 s. Take few pictures per run, at most three runs side by side.
- `page.screenshot` times out while the loop runs. Hold it, or read the canvas.
- A camera inside a building or tree shows a plain colour. Check with the outlines first.
- Look at the time stamp of a picture before judging it; an old one was mistaken for a new one twice.
- Frame rates from a software renderer say nothing about real devices. Compare draw calls.
