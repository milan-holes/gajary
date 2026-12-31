---
title: "Professional footballer and the league"
type: architecture
summary: "Contract with ŠK Gajary, Sunday matches against the real clubs of the VII. liga, training, bench after drinking, and how the real table is fetched."
updated: 2026-12-31
tracks: [src/gameplay/league/*.ts, src/gameplay/MatchStaff.ts, api/league.ts, server/league.ts]
---

# Professional footballer and the league

Wish of the user of 2026-12-29. The match itself is the one described in [Football](people-and-play.md#football); this page is about what goes on around it.

## What is real

- **Clubs and table:** MEVA Sport VII. liga seniori (S7V) of ObFZ Bratislava-vidiek, season 2026/2027, from [Futbalnet](https://sportnet.sme.sk/futbalnet/z/obfz-bratislava-vidiek/s/meva-sport-vii-liga-seniori-s7v/) (seen 2026-12-29). Seven clubs; ŠK Gajary
  leads after the autumn. Stupava had three points taken away, so its points do not follow from its results.
- **Guess or invented:** colours of the other clubs, `strength` (derived from their points and goals), wages, trust, hours of training, everything a trainer says. Matches at 20:00 are there for the floodlights. No players, trainers or referees of any club are named.

## The table

There are two, side by side in the club window (`ClubTable.ts`): **your season** and **the real league**.

`api/league.ts` reads the public page and answers with names and numbers only. It is a function on Vercel; `server/league.ts` offers the same in `npm start` and `npm run dev`. The page is asked once an hour at most, however many play, and an old
table is kept if it does not answer. The game asks our server because browsers may not read other sites (`Live.ts`), and falls back to `SNAPSHOT`, the table of 2026-12-29. If the page changes its form, `readTable` returns nothing and the snapshot
stays: then the pattern there has to be adapted. **In a new season** the address stays, but clubs change: correct `CLUBS`, `SNAPSHOT` and the season in `Live.ts`.

## The week

Talk to the trainer by the home bench (F) and sign. The rules are in `LeagueRules.ts` without any drawing, the state in `Career.ts`, and `Season.ts` connects them with the game.

- **Day 0 of a game is a Friday.** Sunday is match day, 16:00 and 20:00 in turn; Tuesday and Thursday at 18:00 there is training. One may come 1.5 h before and up to 2 h after. The window can also let the time pass until then.
- Everybody meets everybody twice, 14 rounds in which one club is free. `fixtures` puts our free round last, so that a new contract begins with a match. Other results are computed from the strengths and always the same for the same season.
- **Trust** of the trainer, 0 to 100: matches and training raise it, missing them costs (`MISSED`), at 0 the contract is over. After the last round there is a prize by place and a new season.
- **Training** (`Training.ts`): slalom with the ball through eight gates, then five shots at a keeper.

## The bench

`benched` decides at kick-off: drink in the blood, too much of it within the last 20 hours, no training since the last match, or trust below 30. Then the player sits among the substitutes, watches, and can cheer. From 25 s on the trainer thinks
about it every 12 s; being behind and cheering help, being drunk hardly leaves a chance (`callsIn`). Whoever is never called gets a small wage.

## Referee, trainers, substitutes

`MatchStaff` draws them at every match, friendly ones too: a stout referee with little breath (as wished), who whistles, shows a yellow card at a foul and rests now and then; two trainers; four substitutes on each bench. They never touch the ball.

At the [stadiums of the other places](places-and-travel.md) they stand by the line too, because places are reckoned from `PITCH`. The contract, the clock of training and the coach's window belong to Gajary alone (`home` in `Season.ts`).
