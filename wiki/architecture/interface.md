---
title: "Interface, touch and languages"
type: architecture
summary: "Look of the interface, HUD and map, settings window, on-screen gamepad, phone layout, Slovak and English texts, comparison view, keys."
updated: 2027-01-02
tracks: [src/ui/HeroPicker.ts, src/ui/HudAndStreetView.ts, src/ui/SettingsPanel.ts, src/ui/TouchControls.ts, src/ui/Icons.ts, src/ui/Rich.ts, src/ui/Dom.ts, src/fonts/fonts.css, src/ui/RealityCheckOverlay.ts, src/i18n.ts, src/style.css, index.html, src/ui/Report.ts, src/ui/StreetView.ts, src/ui/News.ts, src/ui/FullMap.ts, src/ui/MapView.ts, src/ui/CalendarPanel.ts, src/gameplay/Navigator.ts, src/gameplay/Routes.ts, src/ui/Survey.ts, src/ui/SurveyStore.ts, src/ui/ReportSender.ts, api/report.ts, server/report.ts, src/world/Addresses.ts]
---

# Interface, touch and languages

## Look

Wish of the user of 2026-12-29: settings and the rest looked "too AI generated"; take the design from games. The model is the GTA of the San Andreas days, with things from the village in it. Rules for whatever is added:

- **Flat.** Black panels without gradients, glow, blurred glass, rounded cards or pills. Colours are the tokens in `:root` of `style.css`: black, white, enamel blue, red, gold, green. Gold means "now" or a warning, red danger.
- **Enamel plates:** street names and window titles are white on blue with a white line, like Slovak street signs. The speedometer is a round one with a needle, after old Škodas (drawn by hand, not measured).
- **Menus are lists:** what is chosen turns white with black writing. Settings have ‹ value › steppers, square switches and flat bars; arrow keys go up, down and through the values. The HUD is hidden behind settings and map.
- **HUD without boxes:** white writing with a black edge, clock, bars, money and stars at the upper right, round radar at the lower left (upper left on touch). The row of buttons, name, crowns and radio appear only while the mouse is free (`body.mouse-free`) or on touch.
- **No emoji.** Signs are line drawings of our own in `ICONS`; a test keeps emoji out of `src` and `index.html`. Texts name a sign as `{heart}` and a key as `[F]`; `rich()` in `Rich.ts` turns them into a drawing and a key cap, and everything else stays plain text. `data-ico` does the same in `index.html`, `stamp()` on a canvas.
- **Fonts:** Barlow Condensed for headings and Barlow Semi Condensed for text (OFL, `src/fonts/OFL-barlow.txt`), with all Slovak letters and shipped with the game.

## Languages

Slovak is the original, English the translation. Záhoráčtina, the local dialect (`zah`), is made from the Slovak text by the dictionary and sound rules in `src/zahoractina.ts` ([sources](../sources/zahorie-dialect.md)). In code: `tr('Mapa', 'Map')`. In `index.html`: Slovak text plus `data-en`
(`data-en-title` for tooltips), applied by `translatePage()`. Texts are read again on a change through `refreshTexts`. The first
language is Slovak for everybody since 2026-12-29, as the user asked; before that it was Záhoráčtina. Signs in the village are not translated.

## Touch and phones

`TouchControls` draws a stick on the left and buttons on the right; dragging anywhere else turns the camera. It appears by itself
on touch devices and can be switched with the gamepad button (setting `touch`: auto, on, off). `body.touch` and `body.touch-device` select the layout in
`style.css`. Upright, sideways and narrow windows have rules of their own. The game can be [installed and played offline](offline-app.md).

**The use button shows what it does here** (since 2026-12-26; before, it was a door for everything): car, bicycle, bus, rod, beer, gate, bell, dog and so on, a pale hand where there is nothing to do, red when a fish bites.
The [helicopter](helicopter.md) has two arrows, up and down, in place of brake and horn.
Every offer in the game is a `Hint` (`{ use, text }`, `Icons.ts`): the same icon stands on the button and in the hint. A new thing to do needs an `Icon` there. While the [drone](skate-and-drone.md#the-drone) flies the gamepad has its own set of buttons, and so it has in a [fight na férovku](fair-fight.md). Buttons that only sometimes make sense are offered (`extra`, `offer`): dancing goes away while fists are up. Held sideways a phone has no room under the money, so there dance and torch stand left of the others and "you and the village" beside the clock; a browser test checks in five phone sizes that no button lies on another. The strike button shows the [korbáč](../places/traditions.md#the-korbáč) while one holds it, and in the [tank](vehicles.md#the-tank) there is one more button to fire. Physical gamepads are not supported.

## The big map

Below the places of the map it lists the [other places](places-and-travel.md) ("INÉ OBCE — PRESUN"). The mission card is hidden where there are no missions.

F2, or the button in the head of the map, opens the [list of all places](places-and-travel.md#one-map-at-a-time). Tab or a click on the radar opens `FullMap` (since 2026-12-27, wishes of the user). It is dragged, and zoomed with the wheel, two fingers or + and −; a tap asks for [directions](#directions). Zoomed out beyond the part one is in, it shows everything from the river to the shooting range. Close up it shows every house number and the names of all places.
The search takes a street and number ("Hlavná 105") and leads there; it also knows shops and public places. `MapView` is the arithmetic of the window, without drawing.

Numbers are the real ones: `num` is the number in the street, `reg` the one in the register of the village, both from the state register by way of [OpenStreetMap](../sources/openstreetmap.md). The plate on a house shows both ("105/67"). That is why the
municipal office is Hlavná 105, not 67, U Čermáka Hlavná 54 (its [entrance](../places/enterable-buildings.md#u-čermáka); the register says Záhorácka) and the COOP Záhradná 38; earlier texts mixed the two.

**For sale:** `Home.estates` lists what the player can buy: the [house in Pivovar](../places/home-market-fields.md) and the [flat](../places/home-market-fields.md#flat) by the community hall. It has a red board with the price on the map, a red € on the radar when it is near, and the first row of the list; a tap leads
there. Once bought it is green. Wish of the user of 2026-12-28; whatever comes to be for sale later belongs into the same list.

## Directions

Wish of the user of 2026-12-27: go to a real address and see the way on the map. A tap, a house from the search or the arrow beside a place starts it. `Routes` makes a net of all roads of the map (loose ends within 6 m of another road are joined, since the parts come
from different extracts) and finds the quickest way: footpaths only on foot, field tracks count longer. `Navigator` follows the player, plans anew beyond 24 m from the line or when they get in or out, and says where to turn. The pink line is on
the radar and the big map, the next turn in a box by the radar, a pink beam at the destination. The tests lead to every one of the addresses; six houses stand 80 to 113 m from any road, deep in their plots, and there the way ends on the street.

## Noting what differs from reality

Wish of the user of 2026-12-27, for whoever knows the real village. Switched on by the setting `survey`; then its button or Y opens a form (`Survey`). The player taps on what is wrong **in the picture of the game**; `spotAt` follows that line of sight to the wall or the ground,
so the place is exact: metres of the game, latitude and longitude, direction, address, id of the building. A kind, words and up to six pictures come with it.

- **Street View in the form** (wish of the user, 2026-12-30): a button shows Google's own player (Maps Embed API) beside the picture of the game, aimed from the street at the place tapped on. `refine` asks the free metadata service once where the camera really stood; without the Street View Static API on the key the
  view starts from the point on the road. Without a key a link opens the same view on Google Maps. Google is asked only after a click; the choice is kept (`surveyStreet`). Google forbids storing its pictures, so **none is attached**: the issue carries the aimed link with the panorama and what the player has picked (floors, roof, colours: `FACTS`).
- Everything stays in this browser (IndexedDB, `SurveyStore`) until the player sends it.
- **Sending with pictures** (wish of the user, 2026-12-27): `ReportSender` posts text and pictures to `/api/report`, and `api/report.ts` makes the issue. It is a function on Vercel, where the game is hosted; `server/report.ts` offers the same in
  `npm start` and `npm run dev`. It needs `GITHUB_REPORT_TOKEN` (`.env.example`), a fine-grained token for this one repository with Contents and Issues, which never reaches the browser.
- GitHub lets no program attach files to an issue. The pictures become a commit of their own under `refs/reports/…`: no branch, so Vercel builds nothing and no clone gets them; `git push origin --delete refs/reports/<name>` removes them. The issue names that ref.
- The endpoint is open to everybody who plays: only from the game's own address, JPEG only, seven pictures and 4.3 MB, 15 reports an hour and 60 a day all together (counted from the issues themselves), no @names. Somebody has to look at what strangers send, because it is public at once.
- **Without the token, or if sending fails,** GitHub's form opens as before (`findingUrl`), the pictures are downloaded and the player drags them in. **Not checked:** the way through Vercel and GitHub with a real token; tests use a stand-in for GitHub.
- Pictures are drawn anew and made smaller, which removes place and time the camera wrote into the file.
- Labels are only set for people with rights in the repository; the label `reality` has to exist there.

## Windows of games

`TableWindow` (`#table-modal`) is one window for faraón, chess, the football lobby, the ladder of [na férovku](fair-fight.md), the [parents, the campaign and the reputation](reputation.md); each game draws only its contents. During a fair fight `body.dueling` hides the usual HUD and shows `#duel`.

## Parts

- `HudAndStreetView`: radar (offscreen map drawn once, capped at 2,048 px, then reused) and full map, money, health, alerts (`showBanner`: a small box in the left column since 2026-12-27, before that large in the middle, where it hid a chase on a phone), fast travel, live Street View panel.
- The line under the stars shows what the village [thinks](reputation.md#reputation), with a short ▲ or ▼ after a deed; it opens "Ty a dedina".
- `SettingsPanel`: everything in [`settings.ts`](rendering-performance.md), in tabs by purpose (game, character, music, graphics, controls, online, app, help); online only when the build offers it.
  Its last lines name the author with a link to LinkedIn.
- `HeroPicker`: portraits and name of [the player's character](people-and-play.md#the-players-character), on the start screen and in the settings.
- `RealityCheckOverlay` (key B): puts the camera where a stored [street picture](../sources/street-view.md) was taken and lays the
  picture over the game. Works only with the dev server.
- The mission box shows the mission on offer with Start and Skip, or the running one with Skip and Stop. ✕ or J hides it (setting `missionBox`, remembered); a small button stays and shows distance and time of a running mission. With the mouse caught by the game, use the keys or press Esc first.
- `#game-panel`: the strip of a running minigame or job. Its cross ends it and must stay free: it lies above the other parts of the HUD, and below 1280 px under the row of buttons (until 2026-12-30 the toolbar and the name of the rank covered it).
- `Report.ts`: the buttons for a bug or an idea (the beetle in the game, "Pomoc" in the settings, which the start screen leads to) open GitHub's form for a new issue in `milan-holes/gajary` with place, coordinates and version filled in. The player submits it there and needs a GitHub account.
- A computer window lower than 620 px gets a smaller radar, which used to cover the mission box.
- `GamePanel` shows the running [minigame](minigames.md); `News` the [list of changes](../guides/releasing.md), with a red dot until it has been opened.
- The start screen offers playing alone or online with the number of players, and says that visits are counted, with a button to switch it off, if the build has an id.
- Today's tradition has a sign on the radar and the full map; its button opens the calendar.
- Radar and full map show the part of the world the player is in: the village, the land down to the [Morava](../places/morava.md) with the autocross track, or the land by the [shooting range](../places/shooting-range.md). The place to go next, on a race or with a [rumour](minigames.md#gossipers), is a yellow dot.
- On a phone held sideways `GamePanel` stands under the row of buttons (2026-12-27; before, they covered its numbers).
- The match panel takes the place of the mission box while a match runs.
- The start screen carries the credits of the map data. They are a licence condition and must stay.

## Keys

W A S D or arrows move, Space jumps and [climbs over walls](people-and-play.md#climbing) or, held, winds up a [shot](people-and-play.md#football), F or E gets in and out, N starts the mission on offer, K skips a mission, X stops it or a match, J hides the mission box, F by a pond [fishes](nature.md) and, held, winds the fish in, or puts on [skates](winter-and-night.md#ice) when it is frozen, Q or the left mouse button strikes, passes or fires the [tank](vehicles.md#the-tank), C goes through the four [views](runtime.md#views) (first person is the second), I the calendar of [traditions](../places/traditions.md), H the horn or bell, on foot the [torch](../places/village-days.md#cemetery-and-torch), T time of day, M the [weather](weather.md), V Street View, B comparison,
L or the right mouse button kicks, U rings a [doorbell](minigames.md#doorbells), P lists the players [online](online.md), Enter writes them a message, the full stop [dances](avatar-and-dances.md#dances), 1 to 6 say a phrase to them, G aerial photo, Z [the player and the village](reputation.md#what-is-kept), 7, 8 and 9 take out the [skateboard, roller skates and drone](skate-and-drone.md), the comma [sprays](../places/village-days.md#tags-on-walls), 0 opens the backpack, Y [notes what differs from reality](#noting-what-differs-from-reality) if switched on, O settings, R radio, Tab map.
