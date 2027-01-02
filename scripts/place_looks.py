"""
How buildings look from the street, for build_place.py: how many floors, what the walls are of, which colour.

    uv run --with shapely --with pyarrow scripts/build_place.py materials <id>     # wall materials, to scripts/places/<id>_materials.json

Measured: the number of floors and the material of walls where OpenStreetMap has them (by way of Overture). Observed: `looks` in scripts/places/<id>.json, seen in
single Street View pictures, with the number of the panorama; colours are set paler than in the picture, since light and the painted texture darken them in the game. Estimated: floors of buildings nobody counted, from the usual height of a floor of that kind in the
same place; glass on offices of 45 m and more, as almost all of those looked at have it.
Where the config says `blocks` also: slabs with blank ends, white, grey and cream walls, and balconies in one colour for a whole block. That blocks look like that is
observed; which block has which colour is a guess, unless one of its parts was seen.
"""
import colorsys
import math
import re
import statistics

from shapely.geometry import Point, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree

OF_GLASS = 45
#: How tall a floor may be, attic included: flats, and everything else
TALLEST = {"apartments": 4.4}
COUNTED = ("apartments", "commercial", "municipal", "clinic", "school")
PIECE = 10**13
#: Walls of a house of two floors with a flat roof, as read from four pictures
CUBE = 6.8
#: Pieces the survey found beyond the outlines of OpenStreetMap
OURS = range(8 * 10**9, 9 * 10**9)
#: Shades of plaster from the villages, which no block or office looked at in Bratislava has
RURAL = {"#e2bba4", "#e9cdb4", "#f0e3b6", "#b58a72", "#ddd0b4", "#c2b8a5", "#b9b2a6", "#dfe0c8", "#efe6c4", "#c9c4ba", "#d8d4cb", "#e6dfcf", "#ebe7dd", "#ece9e1", "#e4e4e1"}
#: Houses drawn in OpenStreetMap since 2021, after the survey from the air
NEW = 9 * 10**8
#: Their plaster in the pictures: white most often, then greys and a brownish grey
CUBES = ["#eeeeec", "#f0efeb", "#e9e9e6", "#eeeeec", "#d9d9d6", "#c9c3b8", "#e6e2d9", "#b9b4ac"]
#: White five times, grey four, cream three: so many of the blocks and offices looked at
URBAN = ["#f0efeb", "#eeeeec", "#e9e9e6", "#e6e8e9", "#f0eee6", "#d2d4d4", "#c8cacb", "#d9d9d6", "#cdd1d4", "#ece2c6", "#e8dfcb", "#efe6cf"]
#: Balconies: numbers of ACCENTS in src/textures.ts, 0 for none. Six in eleven blocks looked at had coloured ones.
BALCONIES = [0, 0, 0, 0, 0, 1, 2, 3, 6, 4, 5]


def fetch(rows):
    out = []
    for kind in ("building", "building_part"):
        for r, g in rows("buildings", kind):
            if r["facade_material"]:
                p = g.representative_point()
                out.append([r["facade_material"], round(p.x, 1), round(p.y, 1)])
    return sorted(out)


def plaster(colour):
    """OpenStreetMap says "green" and "navy" for what is pale green and blue plaster: no wall is as loud or as dark as the word."""
    h, s, v = colorsys.rgb_to_hsv(*(int(colour[k:k + 2], 16) / 255 for k in (1, 3, 5)))
    if s <= 0.55 and v >= 0.62:
        return colour
    return "#" + "".join(f"{round(q * 255):02x}" for q in colorsys.hsv_to_rgb(h, min(s, 0.3), max(v, 0.72)))


def usual(kind, h):
    """What the game takes without being told (floorPlan in src/world/Footprint.ts)."""
    return 1 if h < 5.7 else max(2, math.floor(h / (2.9 if kind == "apartments" else 3.4) + 0.5))


def lower_masts(buildings, most_area, most_height, but=()):
    """The survey gives every roof its highest point only: on a flat one that is the chimney or the aerial, and the whole house stood as high. In all four small
    houses looked at in Street View (10.3 to 12.4 m by the survey) two floors ended 6.5 to 7 m above the ground. So flat-roofed houses that stand alone get that
    height; `most_area` and `most_height` say where a place has real houses of three floors, which stay. Estimated for every house not seen."""
    shapes = [Polygon(b["pts"]).buffer(0) for b in buildings]
    tree, low, bits = STRtree(shapes), set(), 0
    near = lambda i: [int(j) for j in tree.query(shapes[i].buffer(1.2), predicate="intersects") if int(j) != i]
    tall = lambda b: b.get("heightSource") == "lidar" and b["kind"] in ("house", "apartments") and 8.2 < b["h"] and not b.get("name") and b["id"] not in but
    for i, b in enumerate(buildings):
        if tall(b) and b["roof"] == "flat" and 60 <= b["area"] < most_area and b["h"] < most_height and not any(buildings[j]["h"] > b["h"] - 2.5 and buildings[j]["area"] > 60 for j in near(i)):
            low.add(i)
    for i in low:
        buildings[i].update(h=CUBE, heightSource="estimated", kind="house", storeys=2)
    # Scraps of roof beside them stand no higher than the house they lean on
    for i, b in enumerate(buildings):
        if tall(b) and b["area"] < 60 and b["h"] < most_height:
            by = max((buildings[j]["h"] for j in near(i) if buildings[j]["area"] >= 60), default=0)
            if b["h"] > by + 1.5:
                b.pop("wings", None)
                b.update(h=by or 2.8, heightSource="estimated", kind="house" if by > 4 else "shed", roof="flat")
                bits += 1
    print(f"  {len(low)} houses and {bits} scraps of roof lowered from the tip of a chimney or an aerial")


def blocks(buildings, shapes, tree, look):
    """Houses that touch and are as tall are one block: one plaster, one colour of balconies, one direction."""
    big = [i for i, b in enumerate(buildings) if b["kind"] in COUNTED and b["h"] >= 9]
    part, count = {}, {"ends": 0, "balconies": 0}
    for i in big:
        if i in part:
            continue
        group, todo = [], [i]
        part[i] = i
        while todo:
            k = todo.pop()
            group.append(k)
            for j in tree.query(shapes[k].buffer(0.5), predicate="intersects"):
                j = int(j)
                if j not in part and buildings[j]["kind"] == buildings[k]["kind"] and abs(buildings[j]["h"] - buildings[k]["h"]) < 5 and buildings[j]["h"] >= 9:
                    part[j] = i
                    todo.append(j)
        seen = max((k for k in group if "wall" in look.get(k, {})), key=lambda k: shapes[k].area, default=None)
        pick = min(buildings[k]["id"] for k in group) * 2654435761 >> 9
        wall = buildings[seen]["wall"] if seen is not None else URBAN[pick % len(URBAN)]
        accent = look[seen].get("accent", 0) if seen is not None else BALCONIES[(pick >> 5) % len(BALCONIES)]
        whole = unary_union([shapes[k].buffer(0.3) for k in group]).minimum_rotated_rectangle
        flats = [k for k in group if buildings[k]["kind"] == "apartments"]
        floors = max(buildings[k].get("storeys") or usual(buildings[k]["kind"], buildings[k]["h"]) for k in group)
        low = buildings[group[0]]["h"] / floors <= 3.8
        angle = None
        if whole.geom_type == "Polygon" and floors >= 5 and (not flats or low) and buildings[i]["kind"] != "school":
            c = list(whole.exterior.coords)
            a, b = math.dist(c[0], c[1]), math.dist(c[1], c[2])
            if max(a, b) > 1.8 * min(a, b) and 8 < min(a, b) < 20 and sum(shapes[k].area for k in group) > 0.66 * whole.area and (pick >> 11) % 5:
                p, q = (c[0], c[1]) if a > b else (c[1], c[2])
                angle = round(math.atan2(q[1] - p[1], q[0] - p[0]), 3)
        for k in group:
            b, mine = buildings[k], look.get(k, {})
            if "wall" not in mine and b["wall"] in RURAL and (b["kind"] != "apartments" or low and floors >= 5) and b.get("facade") != "glass":
                b["wall"] = wall
            if b["kind"] == "apartments" and "accent" not in mine and "wall" not in mine and accent and low and floors >= 5:
                b["accent"] = accent
                count["balconies"] += 1
            if mine.get("ends") == 1:
                box = list(shapes[k].minimum_rotated_rectangle.exterior.coords)
                p, q = (box[0], box[1]) if math.dist(box[0], box[1]) > math.dist(box[1], box[2]) else (box[1], box[2])
                b["ends"] = round(math.atan2(q[1] - p[1], q[0] - p[0]), 3)
                count["ends"] += 1
            elif mine.get("ends", 1) and angle is not None and b.get("facade") not in ("glass", "frame"):
                b["ends"] = angle
                count["ends"] += 1
    return count


def new_houses(buildings, looks):
    """Houses younger than the survey came with a guessed eave of 3 to 4 m and the gable of an old village house. In Záhorská Bystrica all 20 and more of them that seven
    pictures show (Hadincová, Skalníková, Orešianková, Rudavská, Dobrienková, Ollarekova) are white or grey boxes with a flat roof, and all but one have two floors. So every such
    house gets that roof, and two floors where its outline is that of a house and not of a shed; which of them have one floor only is not known."""
    count = 0
    for b in buildings:
        if b["kind"] != "house" or not NEW <= b["id"] % PIECE < OURS.start or b.get("heightSource") not in ("estimate", "osm") or str(b["id"] % PIECE) in looks:
            continue
        b.pop("wings", None)
        b.update(roof="flat", roofColor="#a3a5a6", wall=CUBES[(b["id"] * 2654435761 >> 9) % len(CUBES)])
        if b["area"] >= 70:
            b.update(h=6.4, storeys=2, heightSource="estimated")
        count += 1
    print(f"  {count} new houses with flat roofs")


def tiled(buildings, looks):
    """A house the survey calls flat although the roof in the aerial photo has the colour of tiles has a roof the survey did not understand, mostly of a terrace with
    dormers: so it was with all three seen (Bleduľová 18, Ľubovníková 20, Mečíková 50). Its height is that of the ridge."""
    count = 0
    for b in buildings:
        h, s, v = colorsys.rgb_to_hsv(*(int(b["roofColor"][k:k + 2], 16) / 255 for k in (1, 3, 5)))
        if b["kind"] == "house" and b["roof"] == "flat" and b.get("heightSource") == "lidar" and b["area"] > 45 and h < 0.085 and s > 0.32 and "roof" not in looks.get(str(b["id"] % PIECE), {}):
            b.update(roof="gable", h=round(max(2.9, b["h"] - 2.7), 2), heightSource="estimated")
            count += 1
    print(f"  {count} roofs of tiles instead of flat ones")


def apply(buildings, told, looks, materials, city=False, modern=False):
    """`told`: number of floors by the number of the building."""
    heights = {}
    for b in buildings:
        if told.get(b["id"]) and b["kind"] in COUNTED and 2.4 < b["h"] / told[b["id"]] < 6:
            heights.setdefault(b["kind"], []).append(b["h"] / told[b["id"]])
    typical = {k: max(2.9, min(4.0, statistics.median(v))) for k, v in heights.items() if len(v) >= 20}
    shapes = [Polygon(b["pts"]).buffer(0) for b in buildings]
    tree, glass = STRtree(shapes), set()
    for m, x, z in materials:
        if m == "glass":
            glass |= {int(i) for i in tree.query(Point(x, z), predicate="within")}
    look = {i: looks[str(b["id"] % PIECE)] for i, b in enumerate(buildings) if str(b["id"] % PIECE) in looks}
    # A tower the survey found on top of a seen building belongs to it
    for i, b in enumerate(buildings):
        if i not in look and b["id"] % PIECE in OURS and b["h"] > 15 and b["kind"] != "shed":
            near = [j for j in tree.query(shapes[i].buffer(0.6), predicate="intersects") if j in look and str(buildings[j]["id"] % PIECE) in looks and "facade" in look[j]]
            if near:
                best = max(near, key=lambda j: shapes[i].buffer(0.6).intersection(shapes[j]).area)
                look[i] = {k: v for k, v in looks[str(buildings[best]["id"] % PIECE)].items() if k in ("facade", "wall", "accent")}
    count = {"glass": 0, "floors": 0, "seen": 0}
    for i, b in enumerate(buildings):
        seen = look.get(i, {})
        b["wall"] = seen.get("wall") or plaster(b["wall"])
        if b["kind"] != "shed" and not seen.get("facade") and (i in glass and b["h"] > 5 or b["kind"] in ("commercial", "municipal") and b["h"] >= OF_GLASS):
            b["facade"] = "glass"
            if not seen.get("wall"):
                b["wall"] = ("#a9bccb", "#c3ced4", "#8fa3b2", "#b6c9c6")[b["id"] * 2654435761 >> 7 & 3]
        if seen.get("roof") == "flat" or "roof" in seen:
            b.pop("wings", None)
        b.update({k: v for k, v in seen.items() if k in ("facade", "roof", "roofColor", "storeys", "h", "blank", "base", "accent", "kind", "wings", "dormer", "garage")})
        if "h" in seen:
            b["heightSource"] = "observed-estimate"
        count["seen"] += bool(seen)
        count["glass"] += b.get("facade") == "glass"
        if b["kind"] not in COUNTED or "storeys" in b:
            continue
        n, h = told.get(b["id"] % PIECE), b["h"]
        if not n and not (b["kind"] in typical and h <= OF_GLASS):
            continue
        n = n or max(1, round(h / typical[b["kind"]]))
        n = min(max(n, math.ceil(h / TALLEST.get(b["kind"], 5.2))), max(1, math.floor(h / 2.6)))
        if n != usual(b["kind"], h):
            b["storeys"] = n
            count["floors"] += 1
    if modern:
        # High floors by the survey are chimneys and shafts here, not the old town houses with narrow windows that the game would make of them
        for b in buildings:
            if b["kind"] == "apartments" and "facade" not in b and b["h"] / (b.get("storeys") or usual(b["kind"], b["h"])) > 3.8:
                b["facade"] = "wideWhite"
    if city:
        count |= blocks(buildings, shapes, tree, look)
    missing = set(looks) - {str(b["id"] % PIECE) for b in buildings}
    print(f"  looks: {count['seen']} seen, {count['glass']} of glass, {count['floors']} with other floors than usual, {count.get('ends', 0)} in slabs with blank ends, {count.get('balconies', 0)} with coloured balconies, a floor of { {k: round(v, 2) for k, v in typical.items()} }" + (f"; not there: {sorted(missing)}" if missing else ""))
