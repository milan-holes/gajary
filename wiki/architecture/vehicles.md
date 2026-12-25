---
title: "Vehicles"
type: architecture
summary: "Vehicle kinds, models near and far, traffic and police, and how the parked cars and bicycles are placed."
updated: 2026-12-25
tracks: [src/entities/VehicleSystem.ts, src/entities/VehicleModels.ts, src/entities/ParkedFleet.ts]
---

# Vehicles

- `VehicleSystem` owns every vehicle: specification, driving, traffic, police, number plates and what is drawn at which distance.
- `VehicleModels` builds the shapes: five car bodies, a Jawa motorbike, a Babetta moped, a bicycle and the [bus](bus-line-260.md).
- `ParkedFleet` plans what stands around: 177 vehicles on 2026-12-25, all of which can be taken.

## Near and far

A full model is used within `settings.carDetail` metres (20, 34 or 60 by preset). Further away one instanced mesh per kind is
drawn, and nothing beyond 260 m. All plates share one texture, so hundreds of cars cost a single material.

## Parking

A place is used only if a vehicle fits: no wall, not on the carriageway, not in a room (`world.roomAt`), not in a garden closed by a
hedge, not in a service zone. `RACKS` lists where bicycles and mopeds lean; `SEEN` holds two cars seen in
[street pictures](../sources/street-view.md), a dark Golf on Na Riadku and a white Rifter on Hlavná. The rest is a **guess**.

Lesson of 2026-12-25: three two-wheelers stood inside the stadium stand once it could be entered. After moving walls, run the
reachability check in [Testing](../guides/testing.md).
