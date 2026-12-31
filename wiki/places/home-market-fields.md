---
title: "Own house, flat, market and fields"
type: place
summary: "The house in Pivovar and the flat by the community hall one can buy, sleeping, eating and television, the market by the community hall, and ploughing, sowing and reaping with a tractor."
updated: 2026-12-31
tracks: [src/gameplay/Home.ts, src/world/Flat.ts, src/gameplay/Television.ts, src/gameplay/Shows.ts, src/gameplay/Market.ts, src/gameplay/MarketRules.ts, src/gameplay/Fields.ts, src/gameplay/FieldRules.ts]
---

# Own house, flat, market and fields

Three wishes of the user of 2026-12-27. All prices are **invented**; those of the market follow the [reputation](../architecture/reputation.md#reputation).

## Own house

A house in Pivovar (map id 771889647, near (-602, 19)) carries a board NA PREDAJ and costs €1200. It really stands there and has no address in the register; **it is not really for sale**. The setting `house` remembers the purchase. Map and radar [mark it](../architecture/interface.md#the-big-map) (`estates`).

- **Bed:** sleep until seven in the morning. **Refrigerator:** three meals a day, 35 health each.
- **Sofa:** the camera moves to the set; Space changes the station. RTVS, Markíza and JOJ and the names of the shows are real, among them "Farmár hľadá ženu".
  Every word and figure in `Shows.ts` is made up and portrays nobody; keep it so. The weather forecast shows the weather of the game.
- After [too much drink](../architecture/minigames.md#drinking) the owner wakes up here, everybody else on a bench in front of the church.

## Flat

Wish of the user of 2026-12-30: a flat in the building near the community hall. It is in the block of flats next to it (map id 1463401347), €900, setting `flat`. The block, its height and rows of windows are measured or observed; the flat, its floor plan, price and that it is for sale are **invented**.

- It lies behind the third row of windows in the east gable (floor at 5.95 m). F at the brown front door leads up, F in the hall down; the stairwell is not built, the picture goes dark instead.
- The block is one solid collider. `hollow` cuts the flat out of it (`ColliderBox.holes`), so one can walk in there and still not through the outer wall.
- Furniture comes from the same `furnish` as in the house, and bed, refrigerator and television work alike. The windows show day or night. With both, one wakes up in the nearer one.

## Market

That there is a small market near the community hall now and then is known from the user. Days, stalls and goods are a **guess**: four stalls at (57, 5) in the park, on the days of Máj, Hody, Halloween and Basa from 8:00 to 13:00, when no
feast needs the ground. Twelve goods; what one buys is eaten at once and gives health. A sign on the radar shows an open market.

## Fields

Two plots of 52 by 32 m at (-375, -806) and (-441, -793). Farmland there is measured; size, place and crop are **invented**. Behind any tractor hangs the tool that fits: plough, seed drill, then a mower.
Plough (€80), sow (€80), wait 14 hours, reap (€320); 92 % of the strips are enough. `PlotState` holds the rules without drawing. A tractor stands at (-340, -782).
