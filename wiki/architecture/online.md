---
title: "Online play"
type: architecture
summary: "How players see, meet and hit each other, the counter, what the server stores about them, kick and ban, hosting, limits, and Google Analytics."
updated: 2026-12-30
tracks: [src/online/*.ts, src/names.ts, src/analytics.ts, server/*.ts]
---

# Online play

A wish of the user of 2026-12-25: whoever logs in is documented, a counter shows how many are online, players see each other on the map and play together,
and somebody can be thrown out.

**Switched off since 2026-12-25** by the user's wish: `src/online/offered.ts`. `VITE_ONLINE=on` brings it back for the dev server and for a build; the browser tests swap the module and go on testing it.

## Parts

- `src/online/protocol.ts`: the messages, used by browser and server. `readPlayer` drops everything that is not exactly right.
- `src/online/Client.ts` keeps the connection, `Others.ts` draws the other players and their vehicles, `OnlinePlay.ts` ties both to the game, the radar and the player list (P).
- `server/online.ts` passes on places ten times a second (further than 350 m only once a second), blows and phrases; `players.ts` is the list of players;
  `main.ts` serves the built game and online play on one port; `vite.ts` does the same inside `npm run dev`.

- `server/report.ts` and `server/league.ts` offer the two functions of `api/` ([reports](interface.md#noting-what-differs-from-reality), [league table](football-career.md#the-table)) to Node's own server. Neither has to do with players.

## What is shared and what is not

Shared: place, pose, vehicle, blows, knock-outs, six fixed phrases (keys 1 to 6). There is no free chat, so nobody has to moderate one.
Whoever rides a two-wheeler or sits in an open vehicle (boat, buggy) is drawn in it, in closed ones nobody is. `readPlayer` cuts places off at fixed limits: raise them whenever the world grows, as for the [Morava](../places/morava.md).
**Each player's own:** traffic, villagers, parked cars, gates, police, money, missions and [minigames](minigames.md). Making them common would need a server that runs the village.

Fights between players need the switch `pvp` on both sides. The server passes a blow on only between neighbours, but believes the browsers about their own place: somebody
who changes the program can cheat.

## What is stored about players

In `server/data/` (never in git, never printed or copied by agents):

- `players.json`: number, name, character, first and last visit, visits, minutes, banned or not.
- `logins.jsonl`: one line per login and logout.

No e-mail, no address, no position. A browser is recognised by a random secret of its own; only the hash is stored. Records are dropped after 365 days without a visit, bans are
kept. A player can have everything removed in the settings. The start screen says all this before anybody goes online, and playing alone is the default.
Names with times are personal data all the same: whoever runs the server is responsible for them.

## Running it

Step by step, with Docker and https: [Online server](../guides/online-server.md).

- `npm start` serves `dist/` with online play on port 8080 (`PORT`). It reads `.env.local`; `.env.example` explains the settings.
- `npm run players -- list | kick ID | ban ID | unban ID | rename ID NAME | delete ID` needs `ONLINE_ADMIN_KEY`, at least 16 characters. From elsewhere set `ONLINE_SERVER`.
- A hosting service for plain files (GitHub Pages and the like) cannot run the server. Then host the server elsewhere, build with `VITE_ONLINE_URL` and set `ONLINE_ORIGINS`.
- A page on https needs the server on https as well.
- Limits: 60 players (`ONLINE_MAX`), 12 connections per address, 60 messages a second. Sixty at once has **not** been measured.
- A ban holds the browser, not the person: a new browser profile gets in again.

## Google Analytics

`src/analytics.ts`, active only when the build got a `VITE_GA_ID`. The id stands in `.env.production`, which only `npm run build` reads, so development and tests are not counted. It is **on by default** since 2026-12-30, by the user's wish; before that it asked first. The start screen says so until the
player presses OK or switches it off, and the settings have the same switch. Whoever refused earlier stays uncounted, and so do browsers that block Google, so the numbers are **somewhat lower than the real ones**. Google sets its cookies without asking first: EU rules (in Slovakia § 109 of act 452/2021) ask for consent before that, and the user has been told so. Sent are visits and events: the start of a game with character type and chosen starting place, a beer, start and result of a minigame. Never the player's name or position. For the true number of online players use the counter and `npm run players`.
