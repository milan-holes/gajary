---
name: streetview-check
description: Compares a built village, town or borough with Google Street View and corrects the game until it looks like reality - house shapes, floors, roofs, colours, doors, windows, garages, fences, streets, trees, lamps, water, shops, churches, schools, stadiums, stops. Use when asked to check a place, street or building against reality or Street View, or when a house or street looks wrong. Don't use for adding a new place (place-research) or for questions (wiki-query).
---

# Check a place against Street View

Goal: somebody who knows the street recognises it in the game. You compare pairs of pictures from the same spot, write down what differs,
correct the **inputs** of the map, rebuild, and compare the same pairs again.

Read first: `AGENTS.md`, [Street View](../../../wiki/sources/street-view.md) (what was compared already, what is known to differ), the page of the
place in `wiki/places/`. Open [what to look at and where to correct it](./references/what-to-check.md) before looking at the first picture.

What is written down stays useful: a later check, by you or another agent, starts from it. So look first at what `looks`, `windows`, `ways` and `fences` of the place say already, and
when a newer picture (compare the dates of the panos) shows something else, replace the entry together with its `pano`. Never keep both.

## Limits that hold always

- **It stays free.** Metadata questions are free without limit; pictures cost from the monthly amount. `streetview_check.py` stops at 1,000 a month
  (agreed with the user on 2027-01-02; Google gives 10,000).
  Never raise that number, call Google by another way, or ask for a picture twice without the user's consent. The count lies on one computer only
  (`~/.cache/gajary-streetview.json`) while the key is shared: read in the wiki how many were used this month, and add yours there.
- **No picture is kept.** Work in a folder outside the repository, delete the pictures before you finish, write down only the pano id and what was seen.
- Never print or commit the key. No key in the environment, `.env.local` or `.env`: do the free part that works without it and say so; do not ask for
  the key in the chat. No scraping, no browser on Google Maps, no `scripts/capture_streetview_frames.mjs`.
- People, number plates, names on doorbells and of private firms are not written down.
- Only what a picture shows is **observed**. What you carry over to houses you did not see is **estimated** or a **guess**: say which.

## 1. Free sweep of every street

```bash
F=$(mktemp -d)      # outside the repository; every command gets its full path
POSITIONS=$F python3 scripts/streetview_check.py streets <place>
```

It tells which streets the car drove, how new the pictures are, where the camera stands beside our street (the street is wrong, or the GPS) and where
inside a house (a house too much, a passage, or GPS). More than 2.5 m off over several cameras in a row means the street; a single one is mostly GPS.

## 2. Choose the views

Nothing to ask of Google yet. Take in this order: what the user named; landmarks, shops, school, church, stadium, station; the tallest and largest
buildings; what looks odd in the data (a lone small house over 8 m, a wall without windows, a loud colour); then a random sample spread over the place,
because rules are judged by ordinary houses. 20 to 40 views are enough for a borough, 5 to 15 for a village.

```bash
R="uv run --with shapely --with numpy --with pillow scripts/streetview_views.py"
$R pick $F <place> --ids 152781451,315374331 --at 4757,2206 --random 12
```

`--at X,Z` is for what is no building: fence, lamp, stop, lake, square. `--street "Hlavná"` takes every numbered house of a street.
`--along 20 --apart 250` looks down streets with houses: the best views for fences, walls, gates, lamps and verges. Take both kinds.

## 3. Look at the game first, then at reality

```bash
npm run dev &                                     # only if none runs; never stop one you did not start
node scripts/streetview_game.mjs $F <place>       # free
$R fetch $F <place> --max 20                      # one process only, and after the game pictures: drop views that are useless anyway
$R sheet $F <place>                               # Street View left, game right; the number leads back to <place>-views.json
```

`sheet --lines` draws our outlines over the real picture: walls yellow with their id, sheds orange, fences along the street red (low) and magenta (high),
other fences cyan, barriers white. A line with nothing behind it is a fence too much, a fence without a line one too few, a wall beside the yellow one a wrong
shape. `where` tells what stands behind a pixel of a picture, and the point on the wall or on the ground to put into `ways` and `fences`:

```bash
$R where $F <place> 8 355 310      # view 8, pixel 355, 310 of the 640 x 440 picture
```

Open every sheet and look at it yourself. **Before** correcting anything write one record for each view, outside the repository, and fill in every line; "not visible"
and "old picture" are answers, an empty line is not. This is what was forgotten most when only the striking differences were noted:

```
view 4   170454282   pano aCGZ…   2025-05   from 17 m
shape     outline, wings, which side has the gable, set-back floor:
height    floors, eave against the door beside it:
roof      form, which way the ridge runs, colour, dormers:
walls     main colour, ground floor, plinth and its height:
windows   for EACH wall seen: number on each floor, one size or several, evenly spread or in groups, frames, blind walls:
entry     which wall, left / middle / right, steps, roof over it; garage, gate:
extras    balconies (out or cut in), signs, chimney:
fence     for EACH side of the plot: none? kind, height, wall under it, colour, gate; hedge:
ground    pavement, verge, trees (leaf or needle), lamps, cars:
```

Example, Hlavná 42 in Kostolište, July 2026. Game: one yellow wall, steep gable, lawn up to the road. Reality: yellow upper floor over a pale turquoise
ground floor, flat-pitched roof, a balcony along the upper floor, a wall of concrete panels with a brown sheet gate on the road, garages opposite.

Then **measure** every wall that fills a good part of its picture: [how to measure windows, doors and heights](./references/measuring.md). Do not judge the number, size or place of
windows by eye, and do not take the position of the camera as true. A landmark is looked at from 3 or 4 sides before it is modelled.

## 4. One house, or a rule?

Ask after each finding: does this happen to all houses of this kind? Most value lies there. Four small flat-roofed houses too tall meant that
the survey measures chimneys, and over 280 houses were corrected at once; pink blocks of flats meant that a town got village plaster.

- **A rule** needs at least three cases seen that agree, none that contradicts, and a limit where it stops. It goes into the builder, switched on for
  each place by a key in its config, with a test. Count how many it changes and look at some of them, also at ones it should leave alone.
- **A single house** goes into the list for observed looks, with its pano id.
- **Something no list can say yet** (a second wall colour, a set-back floor): add the smallest general field that several places need, or write it
  under "Still different" in the wiki. Do not model it by hand in one place unless it is a landmark.

Correct what is seen from far first: height and floors, form of the roof, outline, colour, then windows, doors and garages, fences, then details.

## 5. Correct and rebuild

Never edit `public/data/*-map.json`. Where each thing is corrected: [what to check](./references/what-to-check.md).

```bash
uv run --with shapely --with numpy scripts/build_gajary_map.py           # Gajary
uv run --with shapely --with numpy scripts/build_place.py map <place>    # all others
uv run --with shapely --with numpy scripts/build_place.py beyond <place> # boroughs only: itself and every one whose `beyond` names it
```

Then check that it **arrived**: read the building in the new map file, for some inputs are overwritten by the survey without a word. Compare the whole map
with the one before (`git show HEAD:public/data/<place>-map.json`): only what you meant to change may differ, and no fence, tree or door is lost.

## 6. Compare again and finish

1. `node scripts/streetview_game.mjs` and `$R sheet` once more: the Street View pictures are still there and cost nothing. Go through the records line by line. A pair is
   done when floors, windows on each floor, entry, form and direction of the roof, colours and fences agree; what does not goes under "still different". What got worse is taken back. Two rounds are normal.
   `$R todo $F <place>` lists views of which nothing was written down on looks, windows, entrances or fences: a picture costs once, so take everything out of it.
2. `$R clean $F`. Stop the server if it was yours.
3. Test for each new rule (`tests/unit/looks.test.ts` has examples), then `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:browser`.
4. Entry in `next` of `changelog.json`, Slovak and English, if players can notice it.
5. Wiki: a section in `wiki/sources/street-view.md` with the sweep, number of pictures **and the total of the month**, what was wrong and is right now, what is
   **still different**; the page of the place; the open list in `wiki/open-gaps.md`. Then `stamp` the pages compared, `log`, `index` and `check`.
6. Report in plain words: what was compared and how much of it was really seen, what changed, what is an estimate, what still differs, pictures used.
