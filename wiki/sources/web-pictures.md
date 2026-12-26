---
title: "Source: pictures on the web"
type: source
summary: "Photos of the church, the municipal office and the football ground found outside Street View: where they are, what was measured or read from them, how they may be used."
updated: 2026-12-25
tracks: [src/world/Church.ts, src/world/TownHall.ts]
---

# Source: pictures on the web

Found and looked at on 2026-12-25. Nothing of them is in the repository or in the game: they were compared by eye, and lengths were read off.

| Pictures | Shows | Licence | Used for |
|---|---|---|---|
| [Wikimedia Commons, "Church of the Annunciation (Gajary)"](https://commons.wikimedia.org/wiki/Category:Church_of_the_Annunciation_(Gajary)) | Front, tower, gate, corner chapels, Calvary | Open, per file | `Church.ts` |
| [gajary.sk, municipal buildings](https://www.gajary.sk/obecne-budovy-foto-kat/mid/255742/.html) | Office from two sides; the post office is on another photo of the same site | None stated: look only | `TownHall.ts` |
| [gajary.sk, realised projects](https://www.gajary.sk/zrealizovane-projekty-v-obci.html) | Forecourt, bus stops | None stated: look only | `TownHall.ts` |
| [Football school, page Gajary](https://skolafutbalu.sk/lokalita/gajary) | Court with boards and goals, stand, shelters, fences | None stated, and children are in them: look only | `Stadium.ts` |
| Page of ŠK Gajary on Facebook, eight photos of 20 May and 1 July 2019, shown by the user on 2026-12-26 | Shed with tables, fans' stand, terrace of the pub, kits | None stated, and private people and children are in them: look only | `Stadium.ts`, `FootballMatch.ts` |

## How lengths were read

The width of a front is known from the lidar outline. That gives the scale of a front photo, and with it the axes and levels. Error: about 5 % on
the church, 0.2 m on the office, 0.3 m on the heights of the stand.

**Height of the church tower:** the front photo gives about 50 m to the top of the cross. The [information board](municipality-website.md) says 60 m. The game follows
the photo, because the known width of the front leaves no room for ten metres more. Not settled by a survey.

## What they do not show

Sides and back of the office, the back of the stand, the inside of anything. For ordinary houses there is nothing: [Street View](street-view.md) stays the only source.
