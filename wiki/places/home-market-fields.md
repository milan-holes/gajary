---
title: "Own house, market and fields"
type: place
summary: "The house in Pivovar one can buy, sleeping, eating and television, the market by the community hall, and ploughing, sowing and reaping with a tractor."
updated: 2026-12-28
tracks: [src/gameplay/Home.ts, src/gameplay/Television.ts, src/gameplay/Shows.ts, src/gameplay/Market.ts, src/gameplay/MarketRules.ts, src/gameplay/Fields.ts, src/gameplay/FieldRules.ts]
---

# Own house, market and fields

Three wishes of the user of 2026-12-27. All prices are **invented**; those of the market follow the [reputation](../architecture/reputation.md#reputation).

## Own house

A house in Pivovar (map id 771889647, near (-602, 19)) carries a board NA PREDAJ and costs €1200. It really stands there and has no address in the register; **it is not really for sale**. The setting `house` remembers the purchase. Map and radar [mark it](../architecture/interface.md#the-big-map) (`estates`).

- **Bed:** sleep until seven in the morning. **Refrigerator:** three meals a day, 35 health each.
- **Sofa:** the camera moves to the set; Space changes the station. RTVS, Markíza and JOJ and the names of the shows are real, among them "Farmár hľadá ženu".
  Every word and figure in `Shows.ts` is made up and portrays nobody; keep it so. The weather forecast shows the weather of the game.
- After [too much drink](../architecture/minigames.md#drinking) the owner wakes up here, everybody else on a bench in front of the church.

## Market

That there is a small market near the community hall now and then is known from the user. Days, stalls and goods are a **guess**: four stalls at (57, 5) in the park, on the days of Máj, Hody, Halloween and Basa from 8:00 to 13:00, when no
feast needs the ground. Twelve goods; what one buys is eaten at once and gives health. A sign on the radar shows an open market.

## Fields

Two plots of 52 by 32 m at (-375, -806) and (-441, -793). Farmland there is measured; size, place and crop are **invented**. Behind any tractor hangs the tool that fits: plough, seed drill, then a mower.
Plough (€80), sow (€80), wait 14 hours, reap (€320); 92 % of the strips are enough. `PlotState` holds the rules without drawing. A tractor stands at (-340, -782).
