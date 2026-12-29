---
title: "Backpack: skateboard, roller skates, drone"
type: architecture
summary: "What the player carries about: tricks on wheels and the ramps by Hlavná, and a camera drone with pictures for the municipality. What is real and what is invented."
updated: 2026-12-29
tracks: [src/gameplay/Backpack.ts, src/gameplay/skate/*.ts, src/gameplay/drone/*.ts, src/world/SkatePark.ts]
---

# Backpack: skateboard, roller skates, drone

Asked for on 2026-12-29: a skateboard with tricks as in Tony Hawk's games, roller skates too, and a drone through whose camera one sees everything. All three are always in the backpack (key 0 or its button); 7, 8 and 9 take them out
directly, X puts them away. Only on foot and with nothing else going on (`unbound` in `main.ts`): no vehicle, match, training, fishing, ice or arrest. The wheels also not in a room or in water.

## On wheels

`SkateRules.ts` is the whole physics without pictures (`Rider`): rolling, jumping, flips, grabs, spins, sliding, falling and points. `Skating.ts` ties it to keys, sound and the village, `Gear.ts` draws board and skates, and the poses are
`Humanoid.board`, `reach` and `balance`.

- **Keys:** W rolls, Shift pushes harder, Space is held and let go to jump. In the air Q flips, F grabs as long as it is held, A and D spin; a direction held with Q or F picks another trick. L catches an edge, on the ground it starts a manual.
- **Edges:** the pipe and the kerb of the park, municipal benches, and garden walls 0.4 to 1.3 m high (`GajaryWorld.edgeAt`). While sliding one keeps the balance with A and D. One has to come down from above; rolling against the end of the pipe stops.
- **Points** of a series are added up and multiplied by the number of tricks; the same trick again counts a half, then a third; landing with the hand still on the board halves the whole; a fall loses it.
- **The run:** two minutes, started at the sign of the park, with goals and the letters of GAJARY to collect. The best results stay in the settings (`bestSkate`, `bestTrick`), in the browser only.

Speeds are what people reach on asphalt (**estimated**, 25 to 35 km/h). Jumps are about three times as high as real ones, on purpose. Names of tricks are the usual ones; no name, music or place of the Tony Hawk games is used. The sound of
the wheels is computed, there is no recording of it.

**The park** (`SkatePark.ts`) stands on the car park by Hlavná near the kindergarten. The car park is real and measured. The ramps of pallets, the pipe, the kerb and the sign are **invented**: no skate park in Gajary is known.

## The drone

`DroneRules.ts` flies it, `Flying.ts` is camera, figures on the screen, pictures and what people say. While it flies the view is that of its camera and the player stands where they were; `PlayerAndPeds.watch` makes the detail of people follow the drone.

- W A S D move, Shift faster, Space climbs, Q sinks, the mouse looks, L takes a picture, F or X calls it home and, once more, lets it stay. The keys stand on the picture.
- On a phone the gamepad has a mode of its own (`drone` in `TouchControls.ts`): up, down, photo, back to the player, fast. Until 2026-12-29 it kept fist and jump, and the button for landing looked switched off (the user).
- The sticks stop the way home only after they have been let go once; else calling it back with a thumb on the stick did nothing.
- The small copy of a picture is shown for 2.5 seconds.
- 15 m/s (**estimated**), four minutes of battery (shortened), a ceiling of 120 m (the limit of the EU's open category, not looked up again), signal up to 450 m. It turns home by itself when the battery only just suffices for the way (`needs`).
- Flying fast into a house costs up to €40.
- **Pictures:** the municipality wants eight places for its calendar (`VIEWS`), €15 each and €60 for all. `viewed` asks that the place is near the middle, 14 to 190 m away and at least 12 m below; whether something stands before it is not checked. The
  places are real, the calendar is **invented**.
- People comment on it when it flies low over them. Its hum is computed too.

Tests: `tests/unit/skate.test.ts`, `tests/unit/drone.test.ts`, `tests/browser/leisure.test.ts`.
