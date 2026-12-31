---
title: "People, missions, football, sound"
type: architecture
summary: "Player's character and name, villagers, joggers, drunks in the park and after midnight, fights, the arrest, the five missions and how they are stopped or skipped, service zones, the football match, and sound with the own playlist."
updated: 2026-12-31
tracks: [src/audio/YouTube.ts, src/ui/Playlist.ts, src/entities/Climbing.ts, src/entities/Stunts.ts, src/entities/Characters.ts, src/entities/Runners.ts, src/entities/Gestures.ts, src/entities/Face.ts, src/entities/Personality.ts, src/entities/Manners.ts, src/gameplay/Greetings.ts, src/entities/Humanoid.ts, src/entities/Ape.ts, src/entities/PlayerAndPeds.ts, src/gameplay/MissionSystem.ts, src/gameplay/Football.ts, src/audio/SoundEngine.ts, src/entities/Drunks.ts, src/gameplay/Fight.ts, src/gameplay/Police.ts, src/entities/Impact.ts, src/gameplay/FootballMatch.ts, src/gameplay/MatchRules.ts, src/ui/Speech.ts]
---

# People, missions, football, sound

## People

`Humanoid` is one skinned mesh per person with a small skeleton (knees, elbows), a modelled face and colours in the vertices, so
all share one material. Bind pose: 1.78 m, facing +Z. `setDetail(near)` switches to a coarse shape far away. The user had
rejected the earlier blocky figures. Shapes are made in a [queue](rendering-performance.md#stutter-and-memory), and people [dress for the weather](weather.md#how-people-dress).

`PlayerAndPeds` moves the player and the villagers. Height comes from `world.floorHeight`; steps above 0.5 m stop a walker.
The number of villagers follows the [quality setting](rendering-performance.md). Some also [ride bicycles and scooters](vehicles.md#riders); one who loses theirs goes on as a walker and is removed 130 m away. In ponds the player [swims](nature.md), and in winter [skates](winter-and-night.md#ice).

### Characters and gestures

Wish of the user of 2026-12-29: people "more realistic, with gestures and own personality". All characters, names and lines are invented; nobody from the village is meant.

- `Personality.ts`: eight characters (chatty, grump, joker, shy, busy, nosy, dandy, easy), each with a walking speed, habits, a way to stroll, greet and be cross, own words for a bump and three stories in two parts. `personOf(i, look)` always gives the same
  person for the same number. Any character can be a man or a woman, so their lines avoid Slovak forms that fit only one. Old people stoop a little and are neither in a hurry nor vain.
- `Gestures.ts`: 26 gestures as angles, tried out by eye (**estimated**), laid over standing or walking by `Humanoid.gesture`; for three of them there is a telephone in the hand.
- `Manners.ts` decides: habits while standing, heads that turn to the player (at most 1.15 rad), chats of two who meet (at most four at once, face to face, taking turns), haste and hands over the head in the rain, a scolding after jumping out of the way of a car,
  people strolling with a telephone: looking at it, calling or on a video call, with one half of the conversation to be heard (`CALLS`, invented);
  a grudge against whoever has hit them (not saved). Only calm grown-ups have manners; children, drunks, joggers, officers, guests of feasts and fights keep their own rules. Gestures are drawn within 45 m only.
- [F] beside somebody: they stop, turn and tell a story; once it is told, and as long as one stays, [F] offers [na férovku](fair-fight.md). During the campaign it is the [handshake](reputation.md#election), as before.
- In passing they greet by [reputation](reputation.md); as long as the village thinks nothing special of the player, mostly in their own words.

### Joggers

Wish of the user of 2026-12-28. `Runners` keeps up to five around the player from about 6 to 21 o'clock, fewer at noon and with fewer villagers; how many there are and who they are is a **guess**. They run at 2.7 to 4.3 m/s on the left, 0.75 m beside the
carriageway, turn into other streets where one ends, and go round an obstacle on the street. Otherwise they are villagers like all others: solid, and one can speak or fight with them. They appear and vanish out of sight, like [riders](vehicles.md#riders).

**Faces** (`Face.ts`, asked for on 2026-12-29): whoever is close enough for detail has a head of one surface with brow, eye sockets, nose, lips and chin. `features` derives width, nose, lips, age, stubble and colour of the eyes from the look, so
everybody keeps the same face. Lids blink, eyes move, and the jaw moves while somebody speaks (`Humanoid.talking`). Hair, caps and headscarves are layers over the same skull. Sizes are those of an average adult, the rest was shaped by eye;
no real person is meant. Further away the simple head is used (`coarse`).

## Fights and the drunks in the park

One invented man sleeps on a real bench by the church (`Drunks.ts`); there were four until 2026-12-29, too many for the user. F wakes him, and he gets angry. Q, the left mouse button
or the fist button strikes, L, the right button or the boot kicks. The rules are in `Fight.ts`, without any drawing, so that tests can use them.

- Punches follow each other: jab, cross, hook, uppercut. Each has its own reach, force and time, and lands a moment after it starts, so one can step away. The whole series puts a fresh person down; a pause starts it again.
- **Contact:** whoever strikes steps in while the blow is on its way (`stepIn`), so that it lands at the distance `touch`. The angles of the arm are solved so that the fist reaches the middle of the other's face; `tests/unit/fight.test.ts`
  measures it. `Impact.ts` draws a flash there, the picture holds for some hundredths of a second, the hit one reels (`Humanoid.hurt`). Before, fists stopped short or beside the head.
- Every blow costs breath (bar `DYCH`); out of breath one hits weakly. Standing still with the fists up blocks: 30 % of a punch gets through, a kick entirely.
- Opponents circle, step back, raise their arms; at most two attack at a time, the others wait. Whoever is hit staggers and is pushed back.
- People fall on their backs, away from the blow; `roomToFall` turns them so that they do not end up in a wall. After some seconds they are up and calm again. Some villagers hit back, others run.
- People at the [traditions](../places/traditions.md#fights-there) and in [daily life](winter-and-night.md#daily-life) can be fought with too.
- Hitting a peaceful villager gives one star, an officer three, self-defence none.
- Health comes back nine seconds after the last blow. At zero the player falls, and two seconds later wakes in front of the health centre and pays up to €100.
- `Speech.ts` shows what people say as bubbles over their heads. It is mild and in both languages.

## Arrest

`Police.ts` decides, `PlayerAndPeds` moves the officers. The patrol car only brings them; standing near it does nothing. The user asked for this.

1. Within 15 m, or 60 m when the car is stuck, two officers get out and run at 7 m/s: faster than jogging, slower than a sprint. They climb fences and go round cars and houses.
2. From a car that stands still they pull the player out after 1.1 seconds.
3. At arm's length one seizes the player, unless they sit in a [train](railway.md) or kneel at [confession](../places/village-days.md#confession): turned round, hands behind the back, handcuffs after 1.35 s, led to the car, fine of up to €150 after 5 s (`ARREST`).

Once nobody is wanted any more, a crew still braking stays in the car (until 2026-12-29 they got out and shouted).

Run over by the player's car or knocked out, officers stay down (`lost`; the user, 2026-12-30: they always woke up), the [ambulance](../places/village-days.md#ambulance) fetches them, and their car stands without a crew until the player is 90 m away. More cars may still come.

One gets away by sprinting, driving off, knocking them down or getting further than 50 m. Officers at a [roadblock](world-building.md#roadblocks) join in within 22 m of their post. Speeds and distances are invented. An officer [thrown out](vehicles.md#throwing-the-driver-out) of a patrol car joins the chase on foot.

## Drunks after midnight

A setting (`nightDrunks`), **off** unless the player switches it on. From 0:00 to 5:00 villagers go home and sixteen drunks stagger along the streets around the player
(`updateNight`). They come close, talk and hold a bottle; every fourth gets angry when one stands with them for five seconds. They appear at least 24 m away and go when nobody is near. T stops shortly after midnight as well. The user asked for this instead of zombies.

## The player's character

`Characters.ts` lists nine invented types (`HEROES`: driver, footballer, firefighter, winegrower, student, waitress, cyclist, granny, who stops now and then, holds her lower back and complains, and the muscleman, who wears a tank top in any weather and flexes when he stands). Any of them can be [dressed anew](avatar-and-dances.md). They are no
real people of the village. The choice and the name (at most 20 characters) are settings and stay in the browser. An empty name shows the type.
The [barber](../places/village-days.md#fučo-barber-studio) changes hair and beard. With [online play](online.md) the others see both. `drawPortraits` photographs all of them with the game's own renderer at start, so there are no image files. Slovak texts about the player go
through `gendered('Vystúpil', 'Vystúpila')`.

`Look.ape` turns a figure into a chimpanzee (`Ape.ts`): another body on the same bones, so sitting, driving and fighting go on working, and `knuckle` instead of the usual walk. `PlayerAndPeds.guise` lays it over the chosen character;
villagers nearby comment on it. When it happens: [drinking](minigames.md#drinking).

## Missions

`MissionSystem` holds five missions with checkpoints at real places; the English texts are in the table `ENGLISH` by mission id.

| Id | Idea |
|---|---|
| `pizza_kino` | Deliver pizza from Pizzeria Kino to COOP, the football ground and Čermák |
| `alzabox_run` | Parcel from the AlzaBox at Hlavná 105 to the Fabiš pub, with police |
| `zahoracky_drift` | Timed race along Hlavná, Levárska and Športová |
| `ww2_bunker` | Two pre-war bunkers, then lose the police |
| `kral_gajar` | Grand tour of the village |

One mission is always **on offer**. It moves on when it is finished or skipped, not when it is started, stopped or lost, so a lost mission can be tried
again, and the offer is [kept](reputation.md#what-is-kept) for the next visit. Skipping a running mission starts the next one; skipping while roaming only changes the offer. Stars that the mission itself gave go
with it (`missionStars` in `main.ts`), stars the player earned stay.

A new mission needs its English text and checkpoints on open ground; [a test](../guides/testing.md) checks that each can be reached.

Service zones (in `GajaryWorld`): RAJA PNEU and Autoservis Čermák repair the car and lose the police, Lekáreň Harmónia and the
health centre restore health. In the [other places](places-and-travel.md) there are two more kinds: `fuel` (€20, the car is whole again) and `wash` (€8, dents out). Ten packages are hidden in the village.

## Football

`Football` is made once per pitch (`Pitch`): one ball at the stadium, one on the [small pitch by the school](../places/school.md#sport). The nearer one counts as `game.football`.

`Football` is a ball on the real [pitch](../places/stadium.md); goals are counted. Malacky, Kostolište and Jakubov have a pitch of their own: `useGround` moves `PITCH` there before anything is built, and `town.club` is the name on the board. Since 2026-12-27 it is **carried**, because the user found that one only pushed it: within 1.15 m the feet take it (`held`), it runs half a metre to a
metre ahead, swings round the player in a turn, and is lost beyond 2.3 m. With the ball one sprints at 8.6 m/s instead of 10.5. Space shoots where one looks, harder the longer it is held (`shotAfter`, full after 0.85 s, shown as a bar), Q
passes, L or the right mouse button lobs. Vehicles still push it.

**The match** (`FootballMatch.ts`, tactics in `MatchRules.ts`): stand in the green ring by the touchline and press F, or travel to "ŠK Gajary, play a match". Six against six, three
minutes, throw-ins, corners and goal kicks. Space shoots, X gives up.
Q is a short pass to the mate in front (`SHORT`, up to 27 m), F a long one through the air to somebody far (`LONG`, 17 to 62 m, `highBall`), L a lob. A win pays €300, a draw €100. Opponents are called "guests". Our kit is blue and red after photographs of
the club, with the shorts [as the user wished](../decisions.md); the guests wear grey and orange. A tackle succeeds three times in ten (`TACKLE`), without which the ball never left midfield. It also holds for the ball at the player's feet, and mates leave it to them.

As a professional one plays against the real clubs of the league, or [sits on the bench](football-career.md#the-bench); a stronger club runs a little faster (`rival`).

With friends: see [Playing with friends](playing-with-friends.md). F at the touchline opens a window first, where they are invited. On the benches sit [supporters](../places/stadium.md#supporters).

**Slide tackle:** Q or F without the ball (`theirs`), some five metres feet first (`Stunts.ts`). Ball first wins it and brings down whoever had it; legs only is a foul and a free kick where it happened. It counts once per slide, and getting up
takes half a second. The guests do not slide. **After a goal** the ball rests 5.5 s: F celebrates, in turn on the knees, as a plane, and jumping; team mates run to the scorer, those of the guests to theirs. All speeds and reaches are a **guess**, tried in the game.

## Sound

`SoundEngine` plays [recordings](../sources/sounds.md) since 2026-12-27; before that it computed every tone. An engine is two recordings, slow and fast, blended by speed and gear. It sleeps when the
page is hidden. While a map or a window stops the game, `hush` turns engine and siren off; before 2026-12-27 they stayed on one tone.

**Own playlist:** the radio has a station "Môj playlist" with [YouTube](interface.md) videos the player pasted in the settings, tab Hudba (`YouTube.ts`, `ui/Playlist.ts`; at most 100, stored in the browser only). YouTube's own player runs in a small
visible window, as its terms ask; the page of the cookieless address is used, and nothing is fetched from YouTube before the player chooses the station. Some videos forbid being embedded and are skipped. YouTube itself has **not been tried**, only a stand-in.

The wheels of the [skateboard](skate-and-drone.md) and the drone are computed, for want of recordings (`setWheels`, `setRotors`).

## Climbing

Space in front of a wall, fence or hedge climbs over it, also out of a run or a jump; the hint `Preliezť` shows when it is possible.

- `wallAhead` in `Climbing.ts` looks 0.95 m ahead: everything up to 3.05 m with a known top can be climbed, low fences (1.35 m) are vaulted.
- Not climbed: houses, trees, poles, rails at the water, and anything without free, dry ground behind it. Nobody climbs into a room.
- `climbAt` gives the way, `Humanoid.climb` the pose; both use the same stages, so change them together.
- With the ball at the feet Space still shoots. Being moved by anything else (fast travel, a car) ends the climb.
