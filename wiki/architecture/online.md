---
title: "Online play"
type: architecture
summary: "How players see, meet, hit and write to each other, groups, the counter, what the server stores about them, kick and ban, hosting, limits, and how visits are counted."
updated: 2026-12-30
tracks: [src/online/*.ts, src/names.ts, src/analytics.ts, server/*.ts]
---

# Online play

A wish of the user of 2026-12-25: whoever logs in is documented, a counter shows how many are online, players see each other on the map and play together,
and somebody can be thrown out.

**Switched off since 2026-12-25** by the user's wish: `src/online/offered.ts`. An address in `VITE_SERVER_URL`, or `VITE_ONLINE=on`, brings it back for the dev server and for a build; the browser tests swap the module and go on testing it.

## Parts

- `src/online/server.ts`: where the server is. By default the address of the game; `VITE_SERVER_URL` moves online play, reports and the league table somewhere else (wish of the user, 2026-12-30). Reports and table fall back to the game's own address (the functions on Vercel) if that server has no answer.
- `server/cross.ts`: lets the game at the addresses in `ONLINE_ORIGINS` read `/api/…`; `api/report.ts` takes reports from them too.
- `src/online/protocol.ts`: the messages, used by browser and server. `readPlayer` drops everything that is not exactly right.
- `src/online/Client.ts` keeps the connection, `Others.ts` draws the other players and their vehicles, `OnlinePlay.ts` ties both to the game, the radar and the player list (P).
- `server/online.ts` passes on places ten times a second (further than 350 m only once a second), blows and phrases; `players.ts` is the list of players;
  `main.ts` serves the built game and online play on one port; `vite.ts` does the same inside `npm run dev`.

- `server/report.ts` and `server/league.ts` offer the two functions of `api/` ([reports](interface.md#noting-what-differs-from-reality), [league table](football-career.md#the-table)) to Node's own server. Neither has to do with players.

## What is shared and what is not

Shared: place, pose, look, vehicle, blows, knock-outs, [dances](avatar-and-dances.md), six fixed phrases (keys 1 to 6), messages and groups.
Whoever rides a two-wheeler or sits in an open vehicle (boat, buggy) is drawn in it, in closed ones nobody is. `readPlayer` cuts places off at fixed limits: raise them whenever the world grows, as for the [Morava](../places/morava.md).
**Each player's own:** traffic, villagers, parked cars, gates, police, money, missions and [minigames](minigames.md). Making them common would need a server that runs the village.

Fights between players need the switch `pvp` on both sides. The server passes a blow on only between neighbours, but believes the browsers about their own place: somebody
who changes the program can cheat.

## Real people stand out

By the user's wish of 2026-12-30: a name plate with the distance (up to 220 m), a ring at the feet (90 m), a beam of light above the roofs from 25 m on, larger dots on radar and map. Blue; members of a group with the player are gold. `Others.ts`, colours `MATE` and `PLAYER`.

## Messages and groups

- `Chat.ts`: Enter opens the messages, an empty line closes them. To the village, to one player, to a group. News appear above the radar, and as a bubble over the head if they were for everybody.
- One line, 200 characters, web addresses are cut out (`tidyText` in `src/names.ts`), five messages in ten seconds. Whoever is offline does not get a message. **Messages are never stored**, neither on the server nor in the browser; other people's words are only ever set as text, never as markup.
- `server/groups.ts`: at most 12 groups for each player, 40 members. One gets in only by an invitation, which lasts as long as the visit. The founder can send members away; when the founder leaves, the longest member takes over; an empty group is gone.
- Until 2026-12-30 there was no free chat so that nobody had to moderate one. Now somebody should: a player can mute another one (setting `muted`), whoever runs the server can kick and ban. There is **no** filter for insults and no way to report one.

## What is stored about players

In `server/data/` (never in git, never printed or copied by agents):

- `players.json`: number, name, character, first and last visit, visits, minutes, banned or not.
- `logins.jsonl`: one line per login and logout.
- `groups.json`: name of each group, founder and the numbers of its members. Whoever is deleted also leaves the groups.

No e-mail, no address, no position. A browser is recognised by a random secret of its own; only the hash is stored. Records are dropped after 365 days without a visit, bans are
kept. A player can have everything removed in the settings. The start screen says all this before anybody goes online, and playing alone is the default.
Names with times are personal data all the same: whoever runs the server is responsible for them.

## Running it

Step by step, with Docker and https: [Online server](../guides/online-server.md).

- `npm start` serves `dist/` with online play on port 8080 (`PORT`). It reads `.env.local`; `.env.example` explains the settings.
- `npm run players -- list | kick ID | ban ID | unban ID | rename ID NAME | delete ID` needs `ONLINE_ADMIN_KEY`, at least 16 characters. From elsewhere set `ONLINE_SERVER`.
- A hosting service for plain files (GitHub Pages and the like) cannot run the server. Then host the server elsewhere, build with `VITE_SERVER_URL` and set `ONLINE_ORIGINS`.
- A page on https needs the server on https as well.
- Limits: 60 players (`ONLINE_MAX`), 12 connections per address, 60 messages a second. Sixty at once has **not** been measured.
- A ban holds the browser, not the person: a new browser profile gets in again.

## Counting visits

Two ways, both in `src/analytics.ts`:

- **Everybody, without asking:** Vercel Web Analytics. It sets no cookies and stores nothing on the device ([Vercel's own description](https://vercel.com/docs/analytics/privacy-policy)), and tells visitors apart by a hash of the request that is thrown away after 24 hours. We take it that this needs no consent; Vercel's page does not say so itself; the settings say that it happens. It comes with the package `@vercel/analytics` (`inject`, since this is no Next.js app) and is loaded only in builds made on Vercel (`VITE_VISITS`, set by `vite.config.ts`). Somebody has to switch it on once: Vercel project, Analytics, Enable. Until then, and until the next deploy after it, the script is missing and nothing is counted. Codes of invitations (`?hra=…`) are cut off the address before it is sent.
- **Google Analytics 4, only after a yes:** it sets cookies, and EU rules (in Slovakia § 109 of act 452/2021) ask for consent *before* that; a notice somewhere else does not replace it. From 2026-12-30 it ran by default for a few hours, but only on a branch. Then the user asked whether visits can be tracked without asking, which led to the first way. The question stands small under the credits of the start screen until it is answered; nothing is loaded from Google before. Active only with a `VITE_GA_ID` (in `.env.production`, read only by `npm run build`). Sent are visits and events: start of a game with character type and starting place, a beer, start and result of a minigame. Never name or position.

This is our reading of the rules, **not** legal advice. For the true number of online players use the counter and `npm run players`.
