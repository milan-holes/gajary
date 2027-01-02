# Measuring a wall from a picture

Windows by eye come out evenly spread and all of one size: that is what made houses look wrong although floors and colours were right. So every wall that
fills a good part of a picture is **measured**. It costs no picture, and ten minutes for five houses.

## 1. Read the pixels

```bash
$R grid $F <place> 2 4 17       # numbers of views; writes sheet-grid-<place>-<view>.jpg, twice as large, labelled in pixels of the 640 x 440 picture
```

Blue lines are the corners of walls in our map, as the camera should see them, with building and number of the corner. They stand **beside** the real corners,
often by 30 to 60 pixels: Google says where its car stood only to within some metres. Matching the two is what the next step is for.

Write a file outside the repository, one entry for each view:

```json
[{"view": 4, "frame": "white",
  "corners": [["8000001523", 11, "top", 171, 64], ["8000001523", 11, "foot", 159, 378], ["8000001523", 12, "top", 461, 70], ["8000001523", 12, "foot", 474, 368]],
  "windows": {"8000001523": [[224, 100, 260, 138], [209, 182, 267, 225, "balcony"]]},
  "doors": {"8000001523": [[402, 293, 446, 367, "door"]]},
  "blind": {"170454271": [300, 300]}}]
```

- **corners:** building, number of its corner, `top` (edge of the wall, not of the gutter that sticks out), `foot` or a height in metres, and the pixel where the
  **picture** has it. At least three; two of them at the foot if it can be seen, for then the height of the wall is measured too. Corners of the house next
  door help when only one of your own is in the picture.
- **windows:** left, top, right, bottom **with the frame**. On a wall that runs away into the picture read left and right at half height, top and bottom at half
  width. Kinds: `balcony` (sticks out, read only the door), `loggia` (cut into the wall, read the opening).
- **doors:** `door`, `garage`, `gate`. They go into `ways`, together with the other entrances of the building.
- **blind:** a pixel on a wall that is seen whole and has no window.
- Every window of a wall goes in, those half behind a tree too: a wall with an entry keeps **only** these. Too much hidden? Leave the wall to the rules.

## 2. Let it compute, and believe it only if it agrees

```bash
$R measure $F <place> readings.json
```

| It says | Then |
|---|---|
| up to 5 pixels off | good: sizes to about 0.2 m, places to 0.3 m |
| `DOUBTFUL` on a view | a corner is the wrong one, or read at the gutter; or our outline is not that of the house. Look at the outline from the air, change one corner at a time |
| the walls are +2.7 m against the map | the height in our map is wrong: put `h` into `looks`, give the corner its new height or rebuild, measure again |
| floors less than 2.6 or more than 4.4 m apart | the scale is wrong and with it every window. Add a corner or a foot. Only one corner to be seen? Scale to floors of 2.85 m and write `"note"` that this is estimated |
| a window 0.3 m wide or 4 m high | one pixel mistyped |

Usual sizes to compare with: window of a flat 1.2 to 2.1 by 1.4 to 1.5 m, balcony door 0.9 by 2.2 m, old house 0.7 to 1.0 by 1.4 m, house of the seventies 1.5 to 2.4 by 1.4 m,
front door 0.9 to 1.1 by 2.1 m, garage 2.4 to 3 by 2.1 m. Sill 0.8 to 1 m over the floor. Anything else is possible, but look twice.

## 3. Write it down

Paste `windows` and `ways` of the last line into `scripts/places/<id>.json` (Gajary: `scripts/gajary_windows_seen.json`; all keys at the head of
`scripts/place_windows.py`). Add `plinth` (colour and height) and `frame` (`brown`, `dark`). Then rebuild and compare the pair: count windows on each floor, left and right edge of the first and last, sill against door.

If a wall with windows turns out to be a gable in the picture and an eave in the game, or the other way round, the **ridge** is wrong: on a nearly square house the
survey cannot tell. Turn it with `wings` in `looks`: the first side of the rectangle is the one the ridge runs along.
