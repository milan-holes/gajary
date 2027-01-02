---
name: place-research
description: >-
  Gathers measured map/survey data, online facts, local traditions, landmarks,
  and known places for another city or village and validates it street by street
  (including free-tier Google Street View API checks) to build a 1:1 copy of
  reality. Use when adding a new village or town, researching a place's culture,
  feasts, shops, or buildings, or validating an added place against reality.
---

# Research and build another city or village (1:1 reality)

Follow `AGENTS.md` at every step: prefer measured data to invention, label every
fact as **measured**, **observed**, **estimated**, or **guess**, keep private
people's names out of the game and wiki, never ship non-open photos, and stay
strictly within Google Maps Platform free usage tiers.

Before starting, read:
- [Another village with this engine](../../../wiki/guides/another-village.md)
- [Other places](../../../wiki/data/other-places.md)
- [Google Street View](../../../wiki/sources/street-view.md)
- [Decisions](../../../wiki/decisions.md)
- [Sources, checklist, and Street View free-tier guide](./references/sources-and-streetview.md)

## 1. Scope and measured base map

1. **Bounds & connections:** Pick `bounds` in Gajary metres so border roads meet
   the neighbouring place cleanly. Create or update `scripts/places/<id>.json`
   with `name`, `bounds`, `bus` lines, `keep`, `unnamed`, `unfenced`, `named`,
   `streetNames`, and `roofFlat`.
2. **Overture & aerial:**
   ```bash
   uv run --with shapely --with numpy --with pillow --with pyarrow scripts/build_place.py fetch <id>
   uv run --with shapely --with numpy --with pillow scripts/build_place.py aerial <id>
   ```
3. **Privacy filter:** Review every business/POI name printed by `fetch`. Add
   the first 10 hex digits of the SHA-1 of any firm named after a private person
   to `unnamed` in `scripts/places/<id>.json`.
4. **National open surveys** (Slovakia: ÚGKK SR lidar roof traces + INSPIRE
   cadastral parcels; see `./references/sources-and-streetview.md` for URLs and
   non-Slovak equivalents):
   ```bash
   P="uv run --with shapely --with numpy --with pillow --with pyproj scripts/place_survey.py"
   $P roofs <id> <lidar-folder>
   $P plots <id> <cadastral-zip>
   uv run --with shapely --with numpy scripts/build_place.py bare <id>
   $P fences <id>
   uv run --with shapely --with numpy scripts/build_place.py map <id>
   ```
   Save the measured heights that `place_survey.py` prints for `keep` landmarks.

## 2. Online research: known places, landmarks, and traditions

Search online systematically (official municipal/city website, Wikipedia,
Wikimedia Commons, `pamiatkynaslovensku.sk`, `e-obce.sk`, local news, sports
clubs, transport timetables). Record URLs, dates, and licence status; never ship
copyrighted photos (read dimensions, colours, roof shapes, and signs by eye).

Cover all five areas:
1. **Civic & public buildings:** municipal/town hall (*Obecný/Mestský úrad*),
   post office, police, hospital/health centre, fire station (*DHZ*), schools
   and kindergartens, cultural house (*Kultúrny dom* / *Kino*), train/bus
   stations, cemeteries.
2. **Landmarks & heritage:** churches (patron saint, denomination, tower side,
   clock/cross/bell details, facade colour), chapels, synagogues, châteaux,
   historic squares, monuments, bridges, rivers/ponds.
3. **Known everyday places:** groceries & supermarkets (`COOP Jednota`, `Billa`,
   `Lidl`, bakeries), well-known pubs, pizzerias, cafés, hotels, petrol
   stations, pharmacies, parks, sports arenas, and football/hockey stadiums
   (real club name, colours, league, stand/pitch layout).
4. **Traditions, feasts & local culture:**
   - Annual feasts and customs: parish feast (*hody* — patron saint and typical
     date), *fašiangy*, Maypole (*stavanie mája*), Easter (*Šibačka*),
     *zabíjačka*, *jarmok* / markets, firemen's contests, concerts, Christmas
     markets.
   - Local identity: coat of arms colours, historic public figures or monuments
     (never living private people), regional dialect words or local place
     nicknames (`src/zahoractina.ts`), real bus/train routes and destinations.
5. **Enterable interiors & activities:** decide which real places players can
   enter and what grounded activities fit them (shopping, pub drinks/games,
   stadium matches, church mass/confession, tickets/trains, local events).

## 3. Street-by-street validation (3 layers)

Validate every named street and key landmark before finishing:

1. **Automated geometry & topology audit:** Check all named streets against the
   checklist in `./references/sources-and-streetview.md` (collapsed lidar eaves,
   falsely gabled *paneláky*/halls, tall unmatched sheds, lidar tree-canopy
   buildings, road/sidewalk trees, road-blocking footprints, clipped lane
   widths, duplicate/accent-broken street names, stale OSM barriers, and
   `unfenced` clearance at spawns, doors, and public squares).
2. **Visual walk-through in headless Chromium:** Inspect key streets, centre,
   church, station, stadium, and map borders in the running game; fix floating
   or clipped geometry, wrong roof types, blocked doors, and missing signs.
3. **Google Street View API validation (FREE TIER ONLY):** follow the skill
   [`streetview-check`](../streetview-check/SKILL.md), which has the tools and
   the checklist. Its limits in short:
   - Load `VITE_GOOGLE_MAPS_API_KEY` from `.env` / `.env.local` (never print,
     copy, or commit it).
   - **Metadata first (free, unlimited):** Call `/maps/api/streetview/metadata`
     along streets to verify road alignment (snap offset), coverage, and capture
     dates. Storing `pano_id`, snapped lat/lon, and date is allowed.
   - **Live side-by-side embed (free, unlimited):** Use the in-game report form
     (`B`) powered by Maps Embed API (`maps/embed/v1/streetview`).
   - **Targeted Static API spot-checks (strictly capped free tier):** Only for
     ambiguous landmarks or problem intersections, after `/metadata` confirms a
     pano exists. Hard-cap every run well below the 10,000/month free limit
     (≤ 1,000 a month in all; never bulk-fetch a town). Per Google ToS,
     **never save, cache, commit, or ship fetched images** — inspect ephemerally
     and record only `pano_id` and factual observations (storeys, roof shape,
     plaster colour, fence kind, signage) in `scripts/places/<id>.json` and the
     wiki.
   - The comparison itself follows the skill `streetview-check`: a record for
     every view, walls and windows measured with `streetview_views.py measure`
     rather than judged by eye, and every pair compared again after the rebuild.
   - Never scrape Street View or run `scripts/capture_streetview_frames.mjs`.

## 4. Wire, test, and document

1. **Code:** Update `src/towns/<id>.ts`, custom landmarks in
   `src/world/landmarks/`, interiors in `src/world/places/`, dialect words in
   `src/zahoractina.ts`, and border links in neighbouring town files. Keep
   in-world signs Slovak and player-facing UI bilingual (`tr('sk', 'en')` /
   `data-en`).
2. **Tests:** Add assertions in `tests/unit/towns.test.ts` and
   `tests/unit/places.test.ts`. Run `npm run typecheck`, `npm run lint`,
   `npm test`, and `npm run test:browser`.
3. **Changelog:** Add a concise player-facing entry (Slovak + English) to `next`
   in `changelog.json`.
4. **Wiki:** Create or update `wiki/places/<id>.md` (and `wiki/data/other-places.md`,
   `wiki/open-gaps.md`, `wiki/reality-status.md`) marking what is **measured**,
   **observed**, **estimated**, or **guess** with links to sources. Run:
   ```bash
   python3 scripts/wiki.py stamp <changed pages>
   python3 scripts/wiki.py log code "<Place>: 1:1 research and validation" "<Summary>"
   python3 scripts/wiki.py check
   ```
   Fix every ERROR before reporting back.
