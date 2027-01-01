---
title: "Another village with this engine"
type: guide
summary: "Step by step: how a further village or town is added since Kostolište, Jakubov and Malacky exist, and what stays work by hand."
updated: 2026-12-31
---

# Another village with this engine

Evaluated on 2026-12-27 with Jakubov as a trial, built on 2026-12-31 for [three places](../architecture/places-and-travel.md). The recommendation of then, one file per place, landmarks as plug-ins, one pipeline with a parameter, is what the code does now. For the full research, traditions, and 1:1 street-by-street validation workflow (including free-tier [Google Street View](../sources/street-view.md) checks), use the [`place-research`](../../.agents/skills/place-research/SKILL.md) skill.

## Steps

1. **Edges.** Choose `bounds` in the metres of Gajary ([coordinates](../architecture/runtime.md#coordinates)) so that a main road crosses the edge where the neighbour ends. Write `scripts/places/<id>.json` with name, bounds and bus lines.
2. **Map.** Run `fetch`, `materials` (what walls are of), `levels` (which road passes over which, see [Bridges](../architecture/bridges.md)), `aerial` and `map` of [`build_place.py`](../data/other-places.md). Look through the names it prints and put private people's firms into `unnamed` (first ten digits of the SHA-1 of the name).
3. **Surveys.** Download the lidar squares and the cadastre and run `roofs`, `plots` and `fences` of [`place_survey.py`](../data/other-places.md), in the order given in its head. List the landmarks in `keep`. It prints their measured heights: use them in the next steps.
4. **The place.** Write `src/towns/<id>.ts` after the pattern of `kostoliste.ts`, add the id to `TownId` and to `TOWNS`, and a link back to the neighbour's file. `area` has to equal the bounds.
5. **Landmarks.** Give the church its axis, tower and heights with `church()`. A building without a model of its own gets one by its kind and outline.
6. **Tests.** Add the id to the list in `tests/unit/towns.test.ts`. They say which starting place stands in a wall and which road does not lead on.
7. **Dialect.** New names need a word in `src/zahoractina.ts`.

## What it does not give

Looks of single houses, signs, rooms, customs. These stay work by hand from pictures; the [report mode](../architecture/interface.md#noting-what-differs-from-reality) works in every place. Outside Slovakia there is no register of addresses, and the surveys are others.

A town needs care with size: a [coarse aerial photograph](../architecture/rendering-performance.md) and trees thinned out away from streets, one picture for all name plates of a street, and a car behind fewer of its gates keep Malacky as fast as Gajary.

Whether the same works for a city: [Bratislava, borough by borough](bratislava.md).
