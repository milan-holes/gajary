---
title: "Pub games, and playing with friends"
type: architecture
summary: "Faraón, chess, darts, oko and the pictures of the cards at U Čermáka, and how faraón, chess, football and the fire attack are played with friends straight between browsers: rules, rooms, limits, privacy."
updated: 2026-12-29
tracks: [src/gameplay/pub/*.ts, src/friends/*.ts, src/gameplay/FootballFriends.ts, src/ui/TableWindow.ts, src/ui/Dom.ts]
---

# Pub games, and playing with friends

The user asked on 2026-12-27 for card games at [U Čermáka](../places/enterable-buildings.md#u-čermáka), first of all faraón "with having less cards each round when you lose", for chess there, and for both and
[football](people-and-play.md#football) with friends. That these games are played in the real pub is not known.

## Faraón

`FaraonRules.ts` holds the rules, `FaraonTable.ts` the window, `CardArt.ts` the [pictures of the cards](#the-cards). Descriptions of the game differ from pub to pub, so the comment at the top of the rules says which are used here; they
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

## The cards

Asked for on 2026-12-29: sedmové karty as in reality. `CardArt.ts` draws the double-headed "Tell" or "Seasons" pattern that is printed in Slovakia. Read on that day: [pattern sheet 93](https://i-p-c-s.org/pattern/tell-4.html) of the International
Playing-Card Society with its black-and-white picture, and the [World of Playing Cards](https://www.wopc.co.uk/slovakia/slovak-season-playing-cards) on the Slovak edition.

- **From the sources:** the four seasons on the aces (hearts spring, bells summer, leaves autumn, acorns winter); horníci and dolníci are people from Schiller's *Wilhelm Tell* with their gestures and things (Tell with the crossbow is the horník of
  acorns); kings ride; the horník has his sign at the top, the dolník further down; no names on the Slovak cards; hearts in red and pink; white hair on the dolník of bells; no white in the eyes.
- **Ours:** every line of the drawing (no printed picture is copied), the colours of the clothes, where the signs of the number cards stand, and the little views between them. **Guess:** what the kings hold.

## Darts

`DartsRules.ts` has the board with the usual tournament measures (bull 12.7 mm, treble 99 to 107 mm, double 162 to 170 mm from the middle; known, not looked up again), a leg of 301 and the regulars, whose skill is the spread of their darts in
millimetres. `DartsTable.ts` is the window: the ring sways, and the dart flies where it is when one lets go. Waiting steadies the hand for some four seconds, one beer helps, more do harm (`sway` with [`Drinking.level`](minigames.md#drinking)).
Stake €5 to €20, the winner takes both. The last dart has to be a double or the middle. In the room the board hangs at 1.73 m and the line is 2.37 m away. That the real pub has a dartboard is a **guess**, the regulars are invented.

## Oko

Oko, "oko bere", is played for money with two regulars (`OkoRules.ts`, `OkoTable.ts`). Read on 2026-12-29: Czech Wikipedia, [Jednadvacet](https://cs.wikipedia.org/wiki/Jednadvacet). The list of banking games on pagat.com does not have it.

| Rule | Where from |
|---|---|
| 7 to 10 as they show, dolník and horník 1, king 2, ace 11 | Wikipedia (it also allows 10 for the ace; we do not) |
| Two aces at the start are 21, "fojer" | Wikipedia |
| Two cards each, the bank draws last, more than 21 loses | Wikipedia |
| 21 gives back three times the stake; whoever had it may take over the bank | Wikipedia; that the stake itself is part of the three is our reading |
| Red seven is 7, 10 or 11 | Wikipedia, as one variant |
| Stake before the cards; a draw goes to the bank; the bank's own oko beats all | **Ours**, so that the game is fair |

A first version that paid three times on top of the stake gave the player about 25 cents on each euro in a simulation. As it is now the game is even within about two per cent, and a unit test watches over that. Whoever holds the bank puts €60 on
the table, the most it can lose, and gets back what is left. Not playable with friends.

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
