---
title: "Installed app, offline play and updates"
type: architecture
summary: "How a build stores itself on the device, how updates are downloaded and applied, what still needs the internet, how to test it."
updated: 2026-12-27
tracks: [pwa/service-worker.js, pwa/plugin.ts, src/offline.ts, src/ui/UpdateWindow.ts, public/manifest.webmanifest]
---

# Installed app, offline play and updates

Asked for by the user on 2026-12-25 ([decisions](../decisions.md)). Works only in a **build** served over https or from localhost. The development
server never registers a service worker, so nothing old can get stuck there.

## Parts

- `pwa/plugin.ts` runs at the end of `vite build`: it lists every file with a content hash, writes the list into `sw.js`, and a version (hash of
  everything) into `<meta name="app-version">`. The same content gives the same version, so rebuilding unchanged code is not an update.
- `pwa/service-worker.js` stores the whole game (16 files, 3.3 MB on 2026-12-25) in one cache, each file under `path?rev=hash`.
- `src/offline.ts` registers the worker after the map has loaded, follows its state and offers installation. `SettingsPanel` shows it under "App";
  the start screen has the install button and the note about a new version.

## An update

1. The browser compares `sw.js` at every start, every hour (`CHECK_EVERY`, the wish of the user while development is fast), when the connection returns and on "Check for updates". The hour is measured by the clock
   and also looked at when the window comes back to the front, because timers stand still in a sleeping device.
2. The new worker downloads **only files whose hash changed**. A broken download goes on where it stopped.
3. It waits, and `UpdateWindow` asks once per version: restart now, or keep playing. The game stands still meanwhile. The question comes in a quiet moment (no match, mission, chase, fight, fishing, moving car), after ten minutes
   in any case. After "keep playing" the button 🆕 stays; who starts the game past the note on the start screen is not asked again. Closing all windows also updates. The game never restarts by itself: money and the running mission are not saved.
4. When the new version takes over, files only the old one used are deleted. Other open windows keep running what they have loaded.

If a server answers a missing file with its start page, the download is refused and the old version stays.

## What still needs the internet

The Esri aerial photo of the ground, Street View and Google Maps. Esri tiles are **not** stored on purpose: their terms do not clearly allow keeping
them. A block of ground without any tile is hidden, so the drawn grass beneath shows; the photo is fetched when the connection returns.
Fonts used to come from Google and now lie in `src/fonts/` (SIL Open Font License, licence texts beside them).

## Testing it

Build two versions into scratch folders with `npx vite build --outDir <folder>`, serve one, swap in the other. Checked on 2026-12-25: start with
the server switched off; no download when nothing changed; an update of one script fetched `sw.js`, that script and `index.html` only; old
files removed after the restart; retry after a broken file; refusal of an incomplete update. On 2026-12-27, with two builds and the clock moved on:
no download within the hour, the question after it, no second question for the same version, the new version after the restart. **Not checked:** installing on a real phone.

Trap found this way: a page opened before the first download is not "controlled", so the next version would replace the files under it at once.
`clients.claim()` on activation prevents that.
