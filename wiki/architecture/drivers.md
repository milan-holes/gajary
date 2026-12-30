---
title: "Drivers, tractors and fire engine"
type: architecture
summary: "People at the wheel, how they lose their temper with somebody in the road, people run over by a running player, the Zetor and New Holland tractors, and the fire engine."
updated: 2026-12-30
tracks: [src/entities/Drivers.ts, src/entities/FarmTractor.ts, src/entities/FireEngine.ts]
---

# Drivers, tractors and fire engine

Wishes of the user of 2026-12-30. Looks of people, lines and waiting times are **invented**.

## At the wheel

`Drivers` seats a person in every car, bus and tractor that is driven within 70 m at most (less with a short view). Whoever belongs to a vehicle always looks the same (`driverLook`), whether seen through the window, [thrown out](vehicles.md#throwing-the-driver-out) or getting out alone.
`seatOf` works out the place from the shape of the bodywork; it returns nothing for closed cabs without a modelled inside (fire engine, bin lorry). One new person is made per frame, because building one takes time. The player is seen at the wheel too.

## In the way

`VehicleSystem` counts how long a vehicle has been `halted` and by whom (`haltedBy`). For the one who has waited longest behind the player, `TEMPER` decides:

| After | What happens |
|---|---|
| 0.8 s | Honks, again every two or three seconds |
| 3.6 s | Shouts, points or shakes a fist, looks at the player |
| 9.5 s | Gets out, leaves the car standing (`crewOut`) and wants to fight |

- One at a time gets out. After 2.5 calm seconds they walk back and drive on. Whoever is knocked out, or has not calmed down after 75 s, leaves a parked car behind; it can be taken.
- A police officer does not fight: that costs a star.
- To a player in a vehicle they only honk.

## Running into people

Above 7 m/s (`TOPPLE`; a sprint is 10, a jog 5.6) whoever stands in the way falls over, gets up after two seconds and complains; some want to fight. No harm is done and nobody calls the ambulance. Children and officers do not fall.

## Tractors

`FarmTractor.ts` holds a red Zetor of the 7211 kind and a blue New Holland; the colour decides (`makeOf`). Length, height, wheelbase and tyres of the Zetor are about those of the real machine, from memory; the shapes are **estimated**. The view from
the seat uses the model's own steering wheel.

## Fire engine

A lorry with three axles in the manner of a Tatra. Which one the volunteers really drive is **not known**. Until 2026-12-30 it stood half in the wall of the [station](../places/landmarks.md). Now it has a fixed place (`FIRE_PLACE`) on the
grass between the red gates and Gráfova, along the building, because the seven metres there are too short for it to stand across. A test checks that it touches nothing.
