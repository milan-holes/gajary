"""
How buildings look from the street, for build_place.py: how many floors, what the walls are of, which colour.

    uv run --with shapely --with pyarrow scripts/build_place.py materials <id>     # wall materials, to scripts/places/<id>_materials.json

Measured: the number of floors and the material of walls where OpenStreetMap has them (by way of Overture). Observed: `looks` in scripts/places/<id>.json, seen in
single Street View pictures, with the number of the panorama; colours are set paler than in the picture, since light and the painted texture darken them in the game. Estimated: floors of buildings nobody counted, from the usual height of a floor of that kind in the
same place; glass on offices of 45 m and more, as almost all of those looked at have it.
"""
import colorsys
import math
import re
import statistics

from shapely.geometry import Point, Polygon
from shapely.strtree import STRtree

OF_GLASS = 45
#: How tall a floor may be, attic included: flats, and everything else
TALLEST = {"apartments": 4.4}
COUNTED = ("apartments", "commercial", "municipal", "clinic", "school")
PIECE = 10**13
#: Pieces the survey found beyond the outlines of OpenStreetMap
OURS = range(8 * 10**9, 9 * 10**9)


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


def apply(buildings, told, looks, materials):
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
                look[i] = {k: v for k, v in looks[str(buildings[best]["id"] % PIECE)].items() if k in ("facade", "wall")}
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
        b.update({k: v for k, v in seen.items() if k in ("facade", "roof", "roofColor", "storeys", "h", "blank", "base")})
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
    missing = set(looks) - {str(b["id"] % PIECE) for b in buildings}
    print(f"  looks: {count['seen']} seen, {count['glass']} of glass, {count['floors']} with other floors than usual, a floor of { {k: round(v, 2) for k, v in typical.items()} }" + (f"; not there: {sorted(missing)}" if missing else ""))
