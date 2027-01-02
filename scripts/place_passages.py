"""Streets that run through houses: what the survey of the outlines does not say.

An outline covers the ground under an arch, a slab block on pillars or a canopy as well, so a street drawn through it ended at a wall. Used by build_place.py.

Measured: where the lane goes (OpenStreetMap by way of Overture) and the outline and height of the house. Estimated: how high the passage is.
"""
import math

from shapely.geometry import LineString, Point, Polygon
from shapely.ops import substring, unary_union
from shapely.strtree import STRtree

CLEAR = 4.2        # metres under a house, what a van needs
TALL = 6.5         # from this height there is a floor above the passage
TOWER = 60         # a lane into a house this high goes down to its garage
LONG = 32          # longer than this is a hall or a garage one drives into, not a passage
SMALL = 14         # square metres; what is left of a house below this falls away


def rings(g):
    return [p for p in (g.geoms if hasattr(g, "geoms") else [g]) if p.geom_type == "Polygon" and not p.is_empty]


def whole(poly):
    """An outline has no holes: a courtyard is cut through."""
    if not poly.interiors:
        return [poly]
    x0, z0, x1, z1 = poly.bounds
    x = Polygon(poly.interiors[0]).centroid.x
    return [q for box in ((x0 - 1, x), (x, x1 + 1)) for p in rings(poly.intersection(Polygon([(box[0], z0 - 1), (box[1], z0 - 1), (box[1], z1 + 1), (box[0], z1 + 1)]))) for q in whole(p)]


def corners(poly):
    return [[round(x, 2), round(z, 2)] for x, z in poly.simplify(0.05).exterior.coords[:-1]]


def apply(buildings, roads, keep):
    """Returns (buildings, roads, overhead): houses opened where a street goes through, lanes cut off where they end in a hall, and what stands over the openings."""
    shapes = [Polygon(b["pts"]).buffer(0) for b in buildings]
    tree = STRtree(shapes)
    opened, lanes, overhead, cut = {}, [], [], 0
    for r in roads:
        line = LineString(r["pts"]) if len(r["pts"]) > 1 else None
        if not r["drivable"] or r.get("bridge") or line is None:
            lanes.append(r)
            continue
        street = bool(r["name"]) and r["type"] != "track" or r["type"] in ("residential", "living_street", "unclassified", "tertiary", "secondary", "primary")
        inside = []
        for k in map(int, tree.query(line, predicate="intersects")):
            b, g = buildings[k], shapes[k]
            if b["id"] in keep or b.get("name") and b["kind"] in ("church", "chapel"):
                continue
            if b["h"] > TOWER and not street:
                inside.append(g)
                continue
            hit = line.intersection(g)
            for s in (hit.geoms if hasattr(hit, "geoms") else [hit]):
                if s.geom_type != "LineString" or s.length < 1:
                    continue
                # Both ends come out again, and the way through is no longer than a house is deep
                through = all(line.project(Point(c)) not in (0, line.length) for c in (s.coords[0], s.coords[-1]))
                if s.length <= LONG and (through or street) or street and s.length < 75:
                    opened.setdefault(k, []).append(s.buffer(0.01).union(line.intersection(s.buffer(3))).buffer(max(3.4, r["width"]) / 2 + 0.35, cap_style=2))
                else:
                    inside.append(g)
        if inside:
            # The lane ends at the gate
            left = line.difference(unary_union(inside).buffer(-0.3))
            for p in (left.geoms if hasattr(left, "geoms") else [left]):
                if p.geom_type == "LineString" and p.length > 3:
                    lanes.append({**r, "pts": [[round(x, 2), round(z, 2)] for x, z in p.coords]})
            cut += 1
        else:
            lanes.append(r)
    out, used = [], {b["id"] for b in buildings}
    for k, b in enumerate(buildings):
        if k not in opened:
            out.append(b)
            continue
        way = unary_union(opened[k])
        rest = sorted((q for p in rings(shapes[k].difference(way)) for q in whole(p) if q.area > SMALL), key=lambda q: -q.area)
        if not rest and b["h"] < TALL:
            continue
        for n, q in enumerate(rest):
            # A number of its own, because what was read of its walls (<id>_ways.json) counts the sides of the whole outline
            ident = b["id"] + 10**13
            while ident in used:
                ident += 10**13
            used.add(ident)
            plain = {f: v for f, v in b.items() if f not in ("wings", "ways", "front", "cold", "seen") and (n == 0 or f not in ("num", "reg", "name"))}
            out.append({**plain, **({"num": "", "name": ""} if n else {}), "id": ident, "pts": corners(q), "cx": round(q.centroid.x, 2), "cz": round(q.centroid.y, 2), "area": round(q.area, 1)})
        if b["h"] >= TALL or b["kind"] != "house" and b["h"] >= 3.3 and not b["num"]:
            foot = min(CLEAR, round(b["h"] - 2, 2)) if b["h"] >= TALL else round(b["h"] - 0.5, 2)
            for p in rings(shapes[k].intersection(way)):
                for q in whole(p):
                    if q.area > 4:
                        overhead.append({"pts": corners(q), "from": foot, "h": b["h"], "wall": b["wall"], "roofColor": b["roofColor"]})
    print(f"  passages: {len(opened)} houses opened, {len(overhead)} pieces above, {cut} lanes end at a wall")
    return out, lanes, overhead
