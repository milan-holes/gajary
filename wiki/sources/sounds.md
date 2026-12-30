---
title: "Source: recorded sounds"
type: source
summary: "Which free recordings the game uses since 2026-12-27, their licences and the credit that must be shown, and how the files are made."
updated: 2026-12-30
tracks: [scripts/make_sounds.py, src/audio/Samples.ts, src/audio/Ears.ts, src/audio/Tunes.ts]
---

# Source: recorded sounds

The user found the computed tones "too robotic" on 2026-12-27. `public/sounds/CREDITS.md` lists every file with its original.

| Collection | Licence | What |
|---|---|---|
| Oculus Audio Pack 1, [meta-open-sound](https://github.com/facebookincubator/meta-open-sound) | **CC BY 4.0: the credit must stay** (settings, Help, and `CREDITS.md`) | Engines, steps, doors, weather, crowd |
| Meta Open Sound, instruments | CC0 1.0 | Tunes of the radio |
| [game-sound-effects](https://github.com/ChrisWu132/game-sfx) 0.2.6 | CC0 1.0 | Horn, siren, crash, animals and others |

- `scripts/make_sounds.py` cuts, levels and stores them as MP3. It needs the originals; the game only needs `public/sounds`.
- `Samples.ts` plays them: never the same recording twice in a row, a slightly different pitch each time, dull and quiet from afar, a short echo between houses. What has not been loaded yet stays silent.
- `Ears.ts` decides what the place sounds like: birds by day, crickets on a warm night, wind in the fields, talk near the pub, steps by the ground under the feet.
- `Tunes.ts` are two invented tunes for the radio. No real song.
- Nobody has **listened** to the mix as a whole while it was made: levels were measured, not heard. The recordings are not from Gajary.
