---
title: "Pub games, and playing with friends"
type: architecture
summary: "Faraón and chess at U Čermáka, and how these two, football and the fire attack are played with friends straight between browsers: rules, rooms, limits, privacy."
updated: 2026-12-29
tracks: [src/gameplay/pub/*.ts, src/friends/*.ts, src/gameplay/FootballFriends.ts, src/ui/TableWindow.ts, src/ui/Dom.ts]
---

# Pub games, and playing with friends

The user asked on 2026-12-27 for card games at [U Čermáka](../places/enterable-buildings.md#u-čermáka), first of all faraón "with having less cards each round when you lose", for chess there, and for both and
[football](people-and-play.md#football) with friends. That these games are played in the real pub is not known.

## Faraón

`FaraonRules.ts` holds the rules, `FaraonTable.ts` the window, `Cards.ts` our own drawings of the 32 German-suited cards. Descriptions of the game differ from pub to pub, so the comment at the top of the rules says which are used here; they
are also in the window. Whoever loses a round is dealt one card fewer from then on, starting from five; with none left one is out. Stake €5, only against regulars, never with friends. A regular (`choose`) sees only their own cards.

The user noticed on 2026-12-29 that several cards of one rank could not be laid together, and asked to check the rules online. Read on that day: [dnes.top](https://dnes.top) (full pub rules) and [perfishry.webnode.sk](https://perfishry.webnode.sk) (a simpler
computer version); faraongame.eu did not answer and viesako.sk no longer has its page.

| Rule | Where from |
|---|---|
| Cards of one rank go down together, whatever their suits | dnes.top. That the first has to fit and the last lies on top is a **guess** |
| Seven: the next one draws 3, two at once 6 | dnes.top; perfishry says 2 per seven. We keep 3 |
| Four of a kind are "spálená": the same player goes on | dnes.top. That they cancel everything and anything may follow is a **guess** |
| Horník on anything, names a suit; ace stops the next one, who may answer with an ace | dnes.top |
| Green dolník on anything, and anything on it; takes back the sevens | dnes.top; the sevens from search results only |
| Red seven brings back whoever has just finished, for 3 cards | dnes.top. Only the very next player can do it, also as the last one with cards: **guess** |
| Several aces at once stop one player only | **guess**, no source says anything |

Touching a card that has mates of its rank in the hand lifts it, so that they can be added; a single one goes down at once. The messages between browsers have changed with this, so `VERSION` in `Room.ts` is 2: both friends need the same version of the game.

## Chess

`ChessRules.ts` knows every rule: castling, en passant, promotion, stalemate, threefold repetition, fifty moves, too few pieces. The number of positions from known starting points is checked against published counts in `tests/unit/pub.test.ts`.
Three opponents; the strongest looks four half moves ahead and stops after 0.9 s, so that a phone does not stall. How often the weaker ones slip is a **guess**.

## With friends

One player presses "Pozvať kamaráta" and sends the link (`?hra=<game>-<code>`). It opens the game with a note on the start screen. Up to 4 at cards and in football, 2 at chess (`SEATS`).

- **No server of ours.** Browsers talk to each other over WebRTC (`Peer.ts`, library `peerjs`, loaded only when needed). The free PeerJS service only introduces them. This works on Vercel, where the [online server](online.md) does not run.
- **The host's browser is the referee.** Friends send what they want to do; the host checks it against the rules and tells everybody the result (`Room.ts`). In faraón each gets only their own `View`, so nobody can look into the cards of others.
- **Football:** the host plays the match and sends its state 15 times a second; friends report where their man is and what he does. On one side against the guests, or against each other. If the host opens a window, the match rests for all.
- **[Fire attack](../places/more-feasts.md#contest-of-the-firemen):** no shared world, only signal and times; up to 4.
- What comes in is checked for shape, size and number (`Sieve`, `readReport`, `readPerson`). After 14 s of silence somebody counts as gone; their cards go under the deck, and a chess player who leaves has lost.
- Different versions of the game do not play together (`VERSION`); they are asked to reload.

**Privacy:** PeerJS and the other players can see the IP address. The invitation says so before anything is connected. Nothing is stored.

**Limits:** some mobile and company networks let no direct connection through; there is no relay (TURN) for them. `tests/browser/friends.test.ts` plays all four games between two real browsers, with a stand-in for the PeerJS service: the
real one has **not been tried**, because it cannot be reached from where the code was written.
