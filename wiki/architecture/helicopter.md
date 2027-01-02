---
title: "The helicopter"
type: architecture
summary: "The stolen helicopter at the airport: how it flies, what stops it, how it reaches the next borough, and what all the rest of the game must leave alone while the player is in the air."
updated: 2027-01-02
tracks: [src/entities/Helicopter.ts, tests/unit/helicopter.test.ts]
---

# The helicopter

Wish of the user of 2027-01-02. It waits on the apron of the [airport](../places/trnavka.md), where the footway from the terminal ends. That one stands there is **invented**: no source for a base at the airport was found. Size from general knowledge (fuselage 9 m, rotor 10 m), its look is our own.

## Flying

- W and S ahead and back, A and D turn, Space up, Q down; on a phone two arrows instead of brake and horn. Let go, and it hangs still.
- The rotor needs 3.2 s. Then up to 173 km/h and 220 m. All figures of `FLIGHT` are a **guess**.
- `fly` is free of drawing and gets the world as `Air`: roofs, ground, undersides of bridges, low walls. Roofs carry it, walls throw it back and cost strength. Trees and wires give way.
- Nearly broken, it only comes down; it falls to pieces on the ground, never in the air. Left alone 150 m away it is mended.
- Height is counted from the flat plane, so it follows the [hills](hills-and-skyline.md) like everything else.

## The rest of the game

- Taking it gives three stars. Officers ignore who is in the air (`aloft` in `main.ts`) and wait for the landing.
- Nobody gets out in the air or on a roof, for nobody can walk there.
- In the air there are no petrol stations, crowns, roadblocks or ends of roads.
- At the edge of the map `beyond` looks for the neighbour, and the [trip](places-and-travel.md) goes on at the same spot, height and speed (`Trip.air`). Where no map follows, it is held.
- Online others see it, rotor turning.
- Its sound is the recorded engine plus a beat for the blades; no recording of a real one is used.
