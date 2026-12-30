---
title: "Saved game, reputation, courting, election"
type: architecture
summary: "What is kept between two visits, what the village thinks of the player and what that changes, the dance in the hall, the parents, and how one becomes mayor."
updated: 2026-12-30
tracks: [src/gameplay/Standing.ts, src/gameplay/Greetings.ts, src/gameplay/Knacks.ts, src/ui/LifeTable.ts, src/gameplay/dating/*.ts, src/gameplay/election/*.ts, src/gameplay/daily/Zabava.ts]
---

# Saved game, reputation, courting, election

Chosen by the user on 2026-12-27 from a list of proposals. Everything on this page is **invented**: points, prices, people, promises. Humour comes from situations every village knows, in the manner of Czechoslovak comedies, but with
characters of our own: no names, quotes, music or faces from films, nobody from the village, no real party and not the real mayor.

## What is kept

Money, found crowns, the mission on offer, reputation, love, office and the [contract with ŠK Gajary](football-career.md) are fields of [`settings`](rendering-performance.md) and so in the browser only, like house and best results. A mission that is running is not kept.
"Začať odznova" in the window "Ty a dedina" (Z, or the line under the stars) asks twice, then `startAgain()` puts everything back except settings, songs and best times, and loads the page anew.

## Reputation

One number from -100 to 100 (`respect`). `deed(what)` is called where something happens; `WORTH` gives points and the most each kind counts for on one day, so that petting a dog a hundred times makes nobody a saint. Every new day three
points of bad blood are forgiven (`newDay`), and all of it in [confession](../places/village-days.md#confession).

| Rank | From | Prices | What else |
|---|---|---|---|
| Postrach dediny | -50 and less | + 50 % | Nobody dances, partners leave, promises count half |
| Grázel, Grázelka | -12 | + 20 % | Most voters refuse the hand |
| Taký ten nový | | as marked | |
| Slušný chlapec, Slušné dievča | 12 | as marked | |
| Pýcha Gajár | 50 | - 20 % | Whoever is broke drinks on the house |

`Greetings` lets the nearest calm grown-up say hello about every nine seconds, in [their own way](people-and-play.md#characters-and-gestures) while they think nothing special of the player; the [old ladies](minigames.md#gossipers) talk about the last deed (`rumourOf`). In the COOP the shelf shows the usual price and the till the player's own.

## Courting

`Zabava` is a [daily scene](winter-and-night.md#daily-life) in the [hall](../places/enterable-buildings.md) from 19:00 to 1:00, unless a feast needs the place (`TAKEN`) or there is a [disco](../places/traditions.md#disco-at-hody). Four invented grown-ups, two women and two men, whatever the player's character.

- **Dance:** one press a beat while the hand is in the green (`Dance`). Up to 24 points of love, twice an evening with each; stepping on toes costs some.
- **Bouquet:** flowers beside some house benches. By day six in ten thefts are seen, by night two in ten; then the dog barks and the reputation suffers. 16 points.
- From 55 points on one is asked home for the next day, 10:00 to 18:00; the door is on the radar (`Dating.door`, an ordinary front door, chosen by nearness to a point and not because of who lives there). Five questions, six of ten points to pass, a second chance the day after.
- A couple gets cake, €20 and some health once an evening. Turning to somebody else begins at nothing. It never goes further than dancing and lunch.

## Election

At the door of the municipal office. The vote is at 20:00 on the day after signing up. Support begins at 10 % plus a quarter of the reputation; three promises of six, goulash for €80 once a day, up to six handshakes a day that
count (F beside a passer-by, instead of the challenge to a [fight](fair-fight.md)), rumours and good deeds add to it, a dirty trick of the rival takes six away. The two rivals share the rest; one wins above about 36 %.

The mayor is in office for ten days, gets €100 a day (at most three days at once) and chooses at the office what is [celebrated](../places/traditions.md) tomorrow: `decree` in `Calendar.ts` puts that feast in the place of the one due.

## Knacks

`Knacks.ts` holds the small tests of skill shared by feasts and dance: `Swing` (press in the green), `Fill` (hold and let go), `Steady` (balance), `Dance`. They draw nothing; `GamePanel` shows their gauge. How hard they are was
tried only by programs that play them, **not by people**.
