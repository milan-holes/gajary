---
title: "Buildings you can enter"
type: place
summary: "Church, U Čermáka, Pizzeria Kino, the house one can buy, COOP shops, school, culture house, Dom smútku, Matelko and the football ground: what is known about the inside, what is invented, how rooms are built."
updated: 2026-12-31
tracks: [src/world/Interiors.ts, src/world/Shell.ts, src/world/Venues.ts, src/world/Fuco.ts, src/world/ChurchInterior.ts, src/gameplay/Bars.ts, src/gameplay/BarRules.ts, src/world/Shops.ts, src/gameplay/Shopping.ts, src/gameplay/ShopRules.ts]
---

# Buildings you can enter

| Building | Inside in the game | Really known |
|---|---|---|
| Spoločenský dom (`hall`) | Foyer, library, kitchen, ballroom, stage 1.05 m high with steps | It has a hall with a stage used for balls, the village library (moved there) and a kitchen renovated in 2025 |
| Dom smútku (`farewell`) | Hall with pews, lectern, bier, cross, wreaths | Its use |
| Matelko (`pub`) | Bar, tables, scarves, window to the pitch | It is the pub in the football club's building; [beer and the contest](../architecture/minigames.md) are invented |
| [Základná škola](school.md) (`schoolLobby`, `schoolLink`, `school`, `schoolSouth`, `schoolSouthDoor`, `schoolWalk`, `canteen`) | Both wings, covered walk and canteen, ground floors: classrooms, library, language and computer rooms, club, workshop, special class, cloakrooms | Outlines, heights of the wings; which rooms exist was read |
| Gym (`gymChanging`, `gym`) | Changing rooms, hall with baskets and wall bars | Its use and outline |
| Stand (`stand`) | Four rows of benches and the walkway behind them can be climbed | Outline, roof, benches, colours ([pictures](../sources/web-pictures.md)); the changing rooms stay closed |
| Shed (`shed`) | Open to the pitch, 18 long tables with benches, stage, counter | [Observed](stadium.md); places of the tables estimated |
| COOP Jednota, Hlavná and Záhradná (`coop`, `coopEast`) | Shelves, cooled drinks, bread, fruit, tills with a shop assistant | Outline, height, windows and doors; the inside is a **guess** after shops of this kind |
| Church (`church`) | Entrance under the tower, nave, sanctuary, high altar, side altars, pulpit, pews, organ gallery | See [below](#the-church) |
| Hostinec U Čermáka (`cermak`) | Counter, tables, landlord; beer, wine, borovička, Kofola, pickled sausage; [faraón, chess, darts and oko](../architecture/playing-with-friends.md) | Outline, height, entrance: see [below](#u-čermáka); the inside is a **guess** |
| Pizzeria Kino (`kino`) | Counter with oven, tables, pizza | Outline, height, former cinema; the inside is a **guess** |
| House in Pivovar (`home`) | Bed, kitchen, sofa, television, see [Own house](home-market-fields.md) | Outline, height; the inside is a **guess** |
| Flat by the community hall (`flat`) | Second floor of the block, see [Flat](home-market-fields.md#flat) | The block and its windows; the inside is a **guess** |
| Butcher U Býka (`butcher`) | Counter, hanging sausages, butcher | Its sign on the building of the COOP; which door is its own is a **guess** |
| [FUČO Barber Studio](village-days.md#fučo-barber-studio) (`barber`) | Two chairs, mirrors, waiting bench | Outside after three pictures of July 2026; the inside is a **guess** |

Outlines and heights are measured. **Layouts and furniture are guesses.** Uses come from the
[municipal website](../sources/municipality-website.md), which has no floor plans.

## U Čermáka

The user wrote on 2026-12-27 that one goes in from the other street. The address register of 2021 (through OpenStreetMap) says Záhorácka 54, [Waze](https://www.waze.com/live-map/directions/sk/bratislavsky-kraj/gajary/u-cermaka?to=place.ChIJ5UNnzTHdbEcRfCbI0oEu7R8) says 54 Hlavná.
**Hlavná holds:** the neighbours are Hlavná 50 and 52, the pub's point in OpenStreetMap lies on the south annex, and the aerial photo of 2020 shows a covered terrace with paved ground and a table with a round shade there, none on Záhorácka. The builder sets it in `STREETS`.
At the tables one plays [faraón and chess](../architecture/playing-with-friends.md).

The annex 7000001719 is now an open terrace (`terrace` in `Venues.ts`) with the door behind it. Its outline, height and red gabled roof are measured; posts, boards, tables and sign are a **guess** until a photograph can be seen. [Orly Gastronómie](https://www.orlygastronomie.eu/profile-94936-u-cermaka) gives Hlavná 54 too, without a photo of the house. On 2026-12-27 Restaurant Guru and Waze, which have photos, answered with a robot check, so none was seen. It is open daily 11:00 to 22:00 by Waze; the game does not close it.

## The church

The [municipal board](../sources/municipality-website.md) gives lengths: sanctuary 7 m wide, 7.5 m long, 11 m high; nave 20 m long, 14 m wide, 15 m high; six windows; an altar that reaches the vault. It has captions for a choir gallery,
a pulpit and an altarpiece of the Annunciation. With walls of 1.3 m and the entrance under the tower this fits the outline from lidar (`ChurchInterior.ts`). The text was read through a web search on 2026-12-27, the photographs beside it were not seen.
**Invented:** how altar, pictures, statues, pews and organ look, all colours, side altars, confessional. The game's altarpiece is a drawing of our own. Outside, four windows a side are visible, inside three, as the board says.

The survey has the sacristy (89.9 m²) as one strip right through the choir. `isSacristy` leaves it out, and `Church.ts` draws the parts left and right of the choir.

**Looked for on 2026-12-27:** galleries of further places to visit. Wikimedia Commons has the church from outside, the chapel, the war memorial, information boards and bunkers; no inside of any building was found.
The fire station, guesthouses and other pubs stay closed until a picture turns up.

## Going in and shopping

- Doors stand open. `wall()` notes every door it builds (`world.doors`); standing at one, F or the button leads through it (`Activities.pass`), so nobody has to aim. A door comes before vehicles nearby.
- In a shop F puts what lies there into the basket, F at the till pays. Eating gives strength back when it is paid. Prices are invented (`ShopRules.ts`); the till, the bars and the market reckon with the [reputation](../architecture/reputation.md#reputation).
- Leaving with an unpaid basket brings one police star. Being carried off (fast travel, doctor) only empties the basket.
- The shops are always open; real opening hours are not known here.

**Pictures of the inside:** on 2026-12-27 the user sent Google links for the COOP and the culture house. Google and gajary.sk both ask automated readers for a proof of being human, which agents do not
get round. Photographs the user puts into the chat are the way to correct both interiors.

## How a room is built

This is about Gajary. Rooms in Malacky, Kostolište and Jakubov are made another way, see [Four places](../architecture/places-and-travel.md); they share the bars and shops here, with dishes and wares of their own.

For a house with a simple outline use `openHouse` and `Fitter` in `Shell.ts`, as `Venues.ts` does.

1. Add the building id to `ENTERABLE` in `src/world/Interiors.ts`. The generic builder then leaves its walls out.
2. Draw the walls with openings, using the outline from the map, so the outside stays measured.
3. Push a `Room` (id, both names, outline, height) and, for raised floors, `Platform`s.
4. Use `new Kit(true)` for the inside: light is painted into the colours, so rooms look the same by day and night.

`world.roomAt` then brightens the light, keeps the camera inside and keeps parked vehicles out.

## Traps

- Crowns of trees measured from the air reach over the walls and hung in the classrooms; `treesOutsideRooms` cuts them back at these buildings.
- Most ids here are our own (7000000000 up) and could move when the map is rebuilt; a test watches them.
- Pews once blocked the side entrance of Dom smútku. Walk through every door after changing furniture ([Testing](../guides/testing.md)).
- A step higher than 0.5 m stops the player.
