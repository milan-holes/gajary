---
title: "Wedding, firemen and pig feast"
type: place
summary: "Three feasts one plays through step by step: the contest of the firemen (also with friends), a wedding and a zabíjačka. Places, rules, rewards, and what is invented."
updated: 2026-12-29
tracks: [src/gameplay/fire/*.ts, src/gameplay/feasts/Hasici.ts, src/gameplay/feasts/Svadba.ts, src/gameplay/feasts/WeddingRules.ts, src/gameplay/feasts/Hall.ts, src/gameplay/feasts/Zabijacka.ts, src/gameplay/feasts/Pig.ts]
---

# Wedding, firemen and pig feast

Chosen by the user on 2026-12-27 from a list of proposals; part of the [traditions](traditions.md). They are customs of Slovak villages in general. Whether and how Gajary keeps them, and on which day, is **not known** to us: dates, people, words, sums and times are
**invented**. That the village has a volunteer fire brigade is real (`DHZO Gajary`, see [Landmarks](landmarks.md)).

## Contest of the firemen

`FireTrack` stands every day from 7:00 to 21:00 on the wide green along Hlavná west of the church (free of trees, checked against the map); on the feast day `Hasici` adds spectators, flags and prizes (100, 50, 25 €). One run (`FireRules.ts`):

1. Three couplings: Space in the green; one that slips costs 1.1 s.
2. 36 m to the line with the hose.
3. Hold Space for water and keep the jet on two targets, 1.7 s each. The jet pushes to the side.

A program that plays without a mistake needs about 13 s; the best rival team has 17.5 s. The real attack is run by seven people with a basket and a pump engine and is longer. The best time is remembered.

**With friends** (`FireFriends`, up to four, by the [usual invitation](../architecture/playing-with-friends.md)): everybody runs in their own village at one signal, only the times travel. The host keeps the table. A time comes from the friend's
own browser and is not checked beyond its size.

## Wedding

`Svadba` goes through five acts, one after the other:

1. **Rope** across the lane before the hall. Each "more" raises the ransom by half; after two to five of them the party drives round.
2. **Guarding the bride** in the hall: six masked men, touching them is enough. If one reaches her, she is "found in the pub" and the ransom is €30.
3. **Dance** with the bride for €10.
4. **The uncle** has to be walked to his chair without falling.
5. **"Your side!"**: a [fair fight](../architecture/fair-fight.md) with a godfather outside the hall.

`Hall.ts` gives places inside the hall in metres from its corner, and a band on its stage that plays a tune of the [podium](traditions.md#the-podium); the [dance](../architecture/reputation.md#courting) uses it too.

## Pig feast

`Zabijacka`, in the park by the church. The rule that [no animal is hurt](../decisions.md) holds: the pig Karolína escapes, slips away twice, is caught the third time and **pardoned**; the meat comes from the butcher. She dashes at 7.4 m/s and slows to 3.1 when out of breath,
so a runner catches her. Then in any order: eight strokes in the cauldron, five sausages (let go too late and they burst), and a glass for five guests who "just dropped in"; the player drinks along with every second. All of it brings €200.
