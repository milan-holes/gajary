---
title: "Overview"
type: overview
summary: "What the game is, how the parts fit together, and which page to open for which task."
updated: 2027-01-01
tracks: [package.json]
---

# Overview

GTA: Gajary is a browser game in the style of GTA, set in the real village of Gajary (district Malacky, Slovakia), and since 2026-12-31 also in [Kostolište, Jakubov and Malacky](architecture/places-and-travel.md), since 2027-01-01 in [Stupava](places/stupava.md) and [Marianka](places/marianka.md) and all 17 boroughs of Bratislava, [Záhorská Bystrica](places/zahorska-bystrica.md), [Lamač with Dúbravka](places/lamac.md), [Karlova Ves](places/karlova-ves.md), [Devín](places/devin.md), [Devínska Nová Ves](places/devinska-nova-ves.md), Nové Mesto with [Koliba](places/koliba.md) and [the plain](places/nove-mesto.md), Ružinov with its [south](places/ruzinov.md) and [Trnávka](places/trnavka.md), [Rača](places/raca.md), [Vajnory](places/vajnory.md), [Vrakuňa](places/vrakuna.md), [Podunajské Biskupice](places/podunajske-biskupice.md), [Jarovce](places/jarovce.md), [Rusovce](places/rusovce.md), [Čunovo](places/cunovo.md), [Staré Mesto](places/stare-mesto.md) and [Petržalka](places/petrzalka.md). The aim is
a 1:1 copy of the village. The player walks, takes cars, motorbikes and bicycles, rides bus 260, plays missions, plays a football
match, a drinking contest and a tractor race, can quarrel with people, and can enter the church, shops, pubs and other [buildings](places/enterable-buildings.md), and buy a [house](places/home-market-fields.md).

## From source to screen

1. Open data about the village lies in `scripts/*.json`: [OpenStreetMap](sources/openstreetmap.md) and
   [state survey data](sources/state-survey-data.md) (lidar, orthophoto, cadastre).
2. Python scripts [compile it](data/pipeline.md) into one file, [`gajary-map.json`](data/map-format.md).
3. In the browser [the world builder](architecture/world-building.md) turns that file into geometry and colliders and
   [bakes it](architecture/rendering-performance.md) into few meshes.
4. [Vehicles](architecture/vehicles.md), [the bus](architecture/bus-line-260.md),
   [people and play](architecture/people-and-play.md) live in that world; [the interface](architecture/interface.md) sits on top, and a build can be
   [installed and played offline](architecture/offline-app.md).
   [Other players](architecture/online.md) join through a small server; [minigames](architecture/minigames.md) have a page of their own.
   [The runtime](architecture/runtime.md) ties it together.

## Where to look

| Task | Page |
|---|---|
| A house, wall, fence or tree is wrong | [Correcting the map](guides/correcting-the-map.md) |
| Is this real or made up? | [Real or guessed](reality-status.md) |
| What is still missing | [Open gaps](open-gaps.md) |
| Why is it done this way, what does the user want | [Decisions](decisions.md) |
| Lint, tests, checks without a graphics card | [Testing](guides/testing.md) |
| Version, changelog, deploy | [Releasing](guides/releasing.md) |
| Facts about a street or a building | [Streets](places/streets.md), [Landmarks](places/landmarks.md), [Village](places/village.md) |

## Size of it (2026-12-27)

About 53,000 lines of TypeScript and CSS with server and tests, 217 roads, 3,729 buildings, 6,803 plot fences, 8,611 trees, 1,186 graves. The only
runtime dependencies are Three.js, `peerjs` for [playing with friends](architecture/playing-with-friends.md) and, on the server, `ws`. Sources and method of this wiki: [LLM wiki pattern](sources/llm-wiki-pattern.md).
