# What to look at, and where to correct it

Two kinds of input: **Gajary** has lists in `scripts/build_gajary_map.py` ([all of them](../../../../wiki/guides/correcting-the-map.md)); every **other
place** has `scripts/places/<id>.json` ([its keys](../../../../wiki/data/other-places.md)) and `src/towns/<id>.ts`. `scripts/` is in `.gitignore`: new files there
need `git add -f`.

`looks` in the config of a place, by building id, takes `wall`, `base`, `roof`, `roofColor`, `h`, `storeys`, `facade`, `accent`, `ends`, `blank`, `kind`, `wings`, `dormer`, `garage` (colour of its door), and always
`pano`. `accent` and `ends` (1 blank narrow ends, 0 none) work only where the config says `"blocks": true`. `buildings` corrects `kind`, `name`, `pts` and what the survey got wrong before rules run.

## Buildings

| Look at | How to read it | Gajary | Other places |
|---|---|---|---|
| Floors | Count rows of windows; cellar windows and dormers are no floor | `storeys` in `OBSERVED` | `storeys` in `looks` |
| Height of the wall | Floors × 2.9 m (flats), 3.1 m (houses), 3.5 to 4.5 m (shops, offices, old town houses); compare with a door (2 m) beside it | `eave` in `OBSERVED`; `h` is overwritten | `h` in `looks` |
| Shape | Wings, set-back top floor, passage, porch. The outline is measured: doubt the picture first | `SEEN_ROOFS`, `SPLITS`, `ONE_ROOF` | `pts` in `buildings`, `pieces` |
| Roof | Flat, gable, hip; which way the ridge runs; steep or shallow; tiles or sheet; colour; dormers, chimneys | `roof`, `SEEN_ROOFS`, `dormer`, `chimney` | `roof`, `roofColor` |
| Walls | Main colour in even light, ground floor of another colour, brick, stone, panels | `wall`, `base`, `gable` | `wall`, `base` |
| Windows of a wall seen well | [Measured](./measuring.md): number on each floor, size, sill, place, frames, blind walls | `scripts/gajary_windows_seen.json` | `windows` |
| Windows of all others | The kind only: single or wide, loggias, ribbons, all glass; **which walls have none** | `facade`, `bays`, `blank` | `facade`, `ends`, `blank` |
| Balconies | Painted in one strong colour? Loggia or sticking out | `balcony`, or measured | `accent` (numbers in `ACCENTS`, `src/textures.ts`), or measured |
| Entry | On the street or in the yard, steps, roof over it, house number | `door`, `WAYS_SEEN` | `ways`: a point on the wall; else read from the air |
| Garages and gates | In the house, beside it, a row of them; gate through the house | `WAYS_SEEN`, `GARAGE_DOORS` | `ways` with `garage` or `gate` and the width |
| Decorations | Painted signs, flower boxes, satellite dishes, air conditioning, solar panels | `SeenHouses.ts`, `SeenPlaces.ts` | landmarks only |

`facade`: `doubleWhite`, `doubleBrown` (narrow windows of old houses), `wideWhite`, `wideBrown`, `raisedWhite`, `raisedBrown` (houses, flats), `loggia` (prefabricated block), `grid`, `bands`, `glass` (offices), `frame` (bare concrete).
Set colours **paler** than in the picture: light and texture darken them in the game. Compare them in the next sheet, not by their number.

## Streets and what stands along them

| Look at | How to read it | Gajary | Other places |
|---|---|---|---|
| Course and width | Sweep: cameras off the street; lanes, parked cars beside or on the road | `scripts/gajary_road_adjustments.json` | `widths` |
| Surface, kerb, pavement | Which side, paved or asphalt, verge between | `streets` in `src/towns/gajary.ts`, `SURFACES` | `streets` in the town file, `ground` |
| Fences | None at all? Then low or high, mesh, pickets, panels, wall on a plinth, hedge; colour; gate and its width; separate small gate | `scripts/gajary_fences_seen.json`, `SEEN_FENCES`, kind `open` in `SURFACES` | `fences`: `seen`, `open`, `remove`, `add`, and the mix `low` and `high` |
| Trees and grass | Avenue, conifers, thujas, clipped hedges, mown or wild | `SEEN_TREES`, kind `open` in `SURFACES` | `noTrees` |
| Lamps, poles, wires | Concrete, wood or steel; one side; lamp on the pole or of its own | `STREET_POLES` | power poles of the map; a gap if wrong |
| Signs, bins, benches | Town sign, priority, crossings | `PROPS`, `SeenPlaces.ts` | `src/world/places/` |
| Lakes, streams, bridges | Shore, reeds, beach, jetty, railing, height of the bridge | `Ponds.ts`, `SURFACES` | `waters`, `river`, [Bridges](../../../../wiki/architecture/bridges.md) |

### Fences and entrances of other places

Both keys stand in `scripts/places/<id>.json` and are explained at the head of `scripts/place_fences.py`. Points come from `streetview_views.py where`.

```json
"fences": {"open": ["Plachého"], "remove": [[6877, 21540, 3]],
           "seen": [[9853, 31563, {"kind": "railing", "wallColor": "#8a5a48", "colour": "#9a4a3a", "h": 1.3}]]},
"ways": {"8000002497": [[7963.9, 31464.4, "garage", 2.5], [7961.2, 31462.5, "garage", 2.5]]}
```

`ways` lists **all** entrances of a building: what is not named is not there, so write it only when you saw every side that matters, or the one door on a
side you saw whole. After a change run `place_survey.py fences <id>` and then `build_place.py map <id>`. It prints points without a line near them. `"streets": {"Hadincová": {"kind": "railing", …}}` sets the kind of a whole street where at least three
houses in a row have the same. Barriers of OpenStreetMap that are not there go with `noFences`, missing trees with `plant`, brooks under the street with `piped`;
`newFlat`, `tiled` and `garages` switch on rules for cubes, tiled terraces and rows of garages ([all keys](../../../../wiki/data/other-places.md)).

## Places people know

Look at each from two sides if a second view is free. They deserve a model or a room of their own sooner than any house.

- **Shops, pubs, post office, petrol station:** sign (words, colours), shop window, entrance, terrace, parking. Is it still there? The newest picture wins over
  the map; write the date. `src/world/Shopfronts.ts`, `src/world/places/<Place>.ts`, `notPlaces` for what closed.
- **Church, chapel:** side and number of towers, form and colour of the cap, clock, windows, plaster and trim, steps, wall round it, cross or statue.
  `church()` in `src/world/landmarks/Churches.ts`, called from `landmarks` in the town file.
- **Stadium, playground, sports hall:** direction of the pitch, stand and its roof, benches, fence, floodlights, track, colours of the club. `pitch`, `track`, `places`.
- **School, kindergarten, town hall, health centre:** floors, colours, entrance, yard, playground, sign.
- **Public transport:** real stop names, shelter (glass, brick, none), on which side, platform, rails, station building, tram wires. `lines`, `tramStops`, `rail`.
- Signs in the village stay Slovak. Advertising and firms with the name of a private person are left out.

## Traps met so far

- **A landmark modelled from one picture is half invented.** Look from 3 or 4 sides before modelling, fit the camera from corners the map knows (its place can be several
  metres off), work out heights from the picture, and compare the finished model from each of those sides. The user found four that were wrong.

- **Windows judged by eye are wrong.** They come out evenly spread and equally large. Measure them; in the first seven houses measured the windows were 1.4 to 2.4 m wide on one and the same wall.
- **A height given by eye is a guess**, also if a picture was open: 9.2 m was written down for a house that measures 11.9 m.
- On a nearly square house the survey cannot tell which way the ridge runs. The picture can: gable or eave towards the street?
- The laser survey gives the **highest** point of a roof: aerials, chimneys and trees make small houses 3 to 5 m too tall. Key `masts`.
- A tower and the low wing beside it can be one outline of one height. See `place_parts.py`.
- Houses built after the survey have estimated heights or none. Date of the picture against date of the survey.
- Plot lines are not fences: in towns most of them are nothing. Along the gardens of houses they nearly always are: of 24 lines checked in Lamač, 21 stood there.
- The aerial photo does not show whether a low fence stands: it refused 14 of 16 that did. Do not bring that test back.
- The builder may start an outline at another corner and add small ones. A landmark finds its corners by their place, never by their number.
- The camera stands 2.5 m high and its own position can be 2 to 5 m off. Things near by seem shifted, things far away do not.
- Wide angle: what stands at the edge of a picture looks broader. Measure in the middle.
- Winter pictures make hedges and trees vanish; panoramas whose number does not have 22 characters are visitors' pictures, often indoors.
- OpenStreetMap says "green" for a wall that is pale green. Only a picture gives a shade.
- A correction that has no effect is worse than none, since the next agent believes it. Look it up in the rebuilt map.
- Taking a generated fence away can make the builder draw another beside it. Compare the finished lists.
