#!/usr/bin/env python3
"""
The river Morava west of the village: writes public/data/morava.json, which the game adds to the village map when it starts.

  uv run --with pyarrow --with shapely scripts/build_morava.py --extract   fetch the area anew from Overture Maps (needs the network)
  uv run --with shapely scripts/build_morava.py                            rebuild from the stored extract

Overture Maps carries OpenStreetMap data (ODbL, the same credit as the village map). Measured there: the river, roads, woods, cabins, bunkers, the pier and the
flood wall. Not in the data, and therefore a guess: which of the two tracks runs on top of the embankment and how high that is, and single trees
(scattered at random inside the real outlines of the woods).
"""

import json
import math
import os
import random
import sys

import shapely
from shapely.affinity import affine_transform
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box, shape
from shapely.ops import nearest_points, split, unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
EXTRACT = os.path.join(HERE, "gajary_overture_morava.json")
MAP = os.path.join(HERE, "../public/data/gajary-map.json")
OUT = os.path.join(HERE, "../public/data/morava.json")
RELEASE = "2026-12-16.0"
LAT0, LON0, COS, K = 48.46667, 16.92399, 0.66305562, 111320.0
# Second part of the playable world, beside the village: from its western edge to the far bank
BOUNDS = box(-4960, -1960, -1340, 1600)
# Between the pier and the boathouses the game puts on the bank
HARBOUR = (-4378, 172)
# How far one gets on the Austrian bank
FAR_BANK = 45
# Tracks beside each other on the embankment; the one nearer to the river is taken for the crest (guess)
CREST = ["w825153115", "w150827724", "w438199370", "w84717818"]


def extract():
    import pyarrow.compute as pc
    import pyarrow.dataset as ds
    import pyarrow.fs as fs

    s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", proxy_options=os.environ.get("HTTPS_PROXY") or None, tls_ca_file_path=os.environ.get("SSL_CERT_FILE"))
    lon = lambda x: LON0 + x / (K * COS)
    lat = lambda z: LAT0 - z / K
    w, n, e, s = BOUNDS.buffer(150).bounds
    area, out = box(w, n, e, s), {"release": RELEASE}

    def rows(theme, kind):
        f = lambda k: pc.field("bbox", k)
        data = ds.dataset(f"overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={kind}/", filesystem=s3)
        for r in data.to_table(filter=(f("xmin") < lon(e)) & (f("xmax") > lon(w)) & (f("ymin") < lat(n)) & (f("ymax") > lat(s))).to_pylist():
            g = affine_transform(shapely.from_wkb(r["geometry"]), [K * COS, 0, 0, -K, -LON0 * K * COS, LAT0 * K]).intersection(area)
            if not g.is_empty:
                yield r, g

    def item(r, g, **more):
        src = (r.get("sources") or [{}])[0].get("record_id") or ""
        return {"id": src.split("@")[0], "class": r.get("class"), "name": (r.get("names") or {}).get("primary") or "", **more, "g": json.loads(shapely.to_geojson(shapely.set_precision(g, 0.1)))}

    out["water"] = [item(r, g) for r, g in rows("base", "water")]
    out["woods"] = [item(r, g) for r, g in rows("base", "land") if r["subtype"] == "forest"]
    out["things"] = [item(r, g) for r, g in rows("base", "infrastructure") if r["class"] in ("wall", "pier", "swing_gate")]
    out["buildings"] = [item(r, g) for r, g in rows("buildings", "building")]
    out["roads"] = [item(r, g, surface=[s["value"] for s in r["road_surface"] or []]) for r, g in rows("transportation", "segment") if r["subtype"] == "road"]
    with open(EXTRACT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print({k: len(v) for k, v in out.items() if k != "release"})


def parts(g, kind):
    return [p for p in (g.geoms if hasattr(g, "geoms") else [g]) if p.geom_type == kind and not p.is_empty]


def ring(coords, digits=1):
    return [[round(x, digits), round(z, digits)] for x, z, *_ in coords]


def build():
    src = json.load(open(EXTRACT, encoding="utf-8"))
    village = json.load(open(MAP, encoding="utf-8"))
    for k in ("water", "woods", "things", "buildings", "roads"):
        for r in src[k]:
            r["g"] = shape(r["g"])

    river = unary_union([r["g"].buffer(0) for r in src["water"] if r["class"] == "river" and r["g"].area > 1000]).simplify(0.6)
    east = max(parts(BOUNDS.difference(river), "Polygon"), key=lambda p: p.contains(Point(-1500, 0)))
    land = unary_union([east, river, river.buffer(FAR_BANK)]).intersection(BOUNDS).buffer(0)
    land = max(parts(land, "Polygon"), key=lambda p: p.area)
    border = land.exterior.difference(BOUNDS.exterior.buffer(0.5)).simplify(2)

    # Pieces of a few hundred metres, like ponds that touch: quick to look up, and each has its own fish
    pieces = []
    for p in parts(river.intersection(BOUNDS), "Polygon"):
        cut = [p]
        lines = [LineString([(x, -9999), (x, 9999)]) for x in range(-4960, -1300, 320)] + [LineString([(-9999, z), (9999, z)]) for z in range(-1960, 1700, 320)]
        lines += [LineString([(h.centroid.x, -9999), (h.centroid.x, 9999)]) for h in map(Polygon, p.interiors)]
        for line in lines:
            cut = [q for c in cut for q in parts(split(c, line), "Polygon")]
        pieces += [q for q in cut if q.area > 1]
    known = unary_union([Polygon(a["pts"]).buffer(3) for a in village["areas"] if a["kind"] == "water"])
    water = [{"name": "Morava", "kind": "water", "g": p} for p in pieces]
    for r in src["water"]:
        if r["class"] in ("river",) or r["g"].area < 60:
            continue
        for p in parts(r["g"].intersection(land), "Polygon"):
            if p.area > 60 and not known.contains(p.centroid) and not river.intersects(p):
                water.append({"name": r["name"], "kind": "water", "g": Polygon(p.exterior).simplify(0.5)})

    # Streams, as far as the village map does not have them
    drawn = unary_union([LineString(w["pts"]).buffer(6) for w in village["waterways"]])
    lakes = unary_union([w["g"] for w in water])
    streams = []
    for r in src["water"]:
        for line in parts(r["g"], "LineString"):
            if r["class"] == "river":
                continue
            for p in parts(line.intersection(land).difference(drawn).difference(lakes), "LineString"):
                if p.length > 8:
                    streams.append({"name": r["name"], "type": r["class"], "pts": ring(p.simplify(0.5).coords)})
    flow = [p for r in src["water"] if r["class"] == "river" for p in parts(r["g"], "LineString") if p.length > 1000 and p.intersects(BOUNDS)]
    flow = shapely.line_merge(shapely.MultiLineString(flow)) if len(flow) > 1 else flow[0]
    flow = max(parts(flow, "LineString"), key=lambda p: p.length).simplify(3)
    flow = ring(flow.coords)
    if flow[0][1] > flow[-1][1]:
        flow.reverse()

    # Roads beyond those the village map already has
    have = unary_union([LineString(r["pts"]).buffer(4) for r in village["roads"] if len(r["pts"]) > 1])
    roads = []
    for r in src["roads"]:
        for line in parts(r["g"], "LineString"):
            for p in parts(line.intersection(land.buffer(20)).difference(have), "LineString"):
                if p.length < 6:
                    continue
                main, foot = r["class"] in ("tertiary", "unclassified", "residential"), r["class"] in ("path", "footway", "steps", "cycleway")
                paved = "paved" in r["surface"] or main
                roads.append({
                    "id": int(r["id"][1:] or 0), "name": "", "type": r["class"], "drivable": not foot, "width": 6 if main else 1.4 if foot else 3.4,
                    "surface": "asphalt" if paved else "gravel" if "gravel" in r["surface"] else "ground", "pts": ring(p.simplify(0.25).coords),
                })

    # Embankment
    road = unary_union([r["g"] for r in src["roads"] if r["class"] == "tertiary"])
    wall = [ring(p.coords) for r in src["things"] if r["class"] == "wall" for p in parts(r["g"].intersection(land), "LineString")]
    crest = {r["id"]: r["g"] for r in src["roads"] if r["id"] in CREST}
    levee = []
    lines = [p for i in crest for p in parts(crest[i].intersection(land).difference(road.buffer(16)), "LineString") if p.length > 30]
    for p in lines:
        # Leave out what runs beside another candidate that is nearer to the river
        keep = p
        for q in lines:
            if q is p:
                continue
            for near in parts(p.intersection(q.buffer(26)), "LineString"):
                m = near.interpolate(0.5, normalized=True)
                if q.distance(river) < 1e9 and river.distance(m) > river.distance(nearest_points(m, q)[1]):
                    keep = keep.difference(near.buffer(0.5))
        levee += [ring(k.simplify(0.4).coords) for k in parts(keep, "LineString") if k.length > 30]
    ridge = unary_union([LineString(p) for p in levee])

    # Cabins on both banks, bunkers, sheds
    cabins, bunkers = [], []
    for r in src["buildings"]:
        g = r["g"]
        c = g.centroid
        if not land.contains(c) or g.area < 7:
            continue
        if r["name"].startswith("LI/"):
            bunkers.append({"name": r["name"], "x": round(c.x, 1), "z": round(c.y, 1)})
            continue
        rect = g.minimum_rotated_rectangle.exterior.coords
        a, b = [(rect[1][0] - rect[0][0], rect[1][1] - rect[0][1]), (rect[2][0] - rect[1][0], rect[2][1] - rect[1][1])]
        far = river.distance(c)
        shore = nearest_points(river, c)[0]
        to = (shore.x - c.x, shore.y - c.y)
        # The front is the side that looks most towards the river
        (fx, fz), (sx, sz) = (a, b) if abs(a[0] * to[0] + a[1] * to[1]) / math.hypot(*a) > abs(b[0] * to[0] + b[1] * to[1]) / math.hypot(*b) else (b, a)
        if fx * to[0] + fz * to[1] < 0:
            fx, fz = -fx, -fz
        cabins.append({"x": round(c.x, 1), "z": round(c.y, 1), "w": round(math.hypot(sx, sz), 1), "d": round(math.hypot(fx, fz), 1), "yaw": round(math.atan2(fx, fz), 3),
                       "shore": round(far, 1), "far": 0 if east.contains(c) else 1, **({"open": 1} if r["class"] == "shelter" else {})})

    # Trees: dense where one gets close, thin deeper in the woods
    wood = unary_union([r["g"].buffer(0) for r in src["woods"]]).intersection(land)
    free = unary_union([lakes.buffer(1.2), ridge.buffer(9.5), unary_union([Point(c["x"], c["z"]).buffer(max(c["w"], c["d"]) * 0.75 + 2.5) for c in cabins + [{"x": b["x"], "z": b["z"], "w": 9, "d": 9} for b in bunkers]])]
                       + [LineString(r["pts"]).buffer(r["width"] / 2 + 1.8) for r in roads + village["roads"] if len(r["pts"]) > 1]
                       + [LineString(w).buffer(2.5) for w in wall] + [LineString(s["pts"]).buffer(2.4) for s in streams])
    # Open ground at the harbour, so that one sees the water from the car park (guess)
    free = free.union(Point(HARBOUR).buffer(48))
    ways = unary_union([river] + [LineString(r["pts"]) for r in roads if r["surface"] != "ground"])
    rand, trees, taken = random.Random(484), [], {}
    for near, spots, reach in ((0, ways.buffer(26), 6.2), (1, ways.buffer(120), 13.5), (2, land, 21)):
        ground = wood.intersection(spots).difference(free)
        shapely.prepare(ground)
        x0, z0, x1, z1 = ground.bounds
        for _ in range(int((x1 - x0) * (z1 - z0) / (reach * reach) * 2.2)):
            x, z = rand.uniform(x0, x1), rand.uniform(z0, z1)
            cell = (int(x // reach), int(z // reach), near)
            if any((cell[0] + i, cell[1] + j, near) in taken and math.hypot(taken[(cell[0] + i, cell[1] + j, near)][0] - x, taken[(cell[0] + i, cell[1] + j, near)][1] - z) < reach * 0.8 for i in (-1, 0, 1) for j in (-1, 0, 1)):
                continue
            if not ground.contains(Point(x, z)):
                continue
            taken[cell] = (x, z)
            r = rand.uniform(2.4, 4.4)
            trees.append([round(x, 1), round(z, 1), round(r, 1), 0, round(rand.uniform(9, 12) + r * 1.6, 1)])

    out = {
        "source": f"Overture Maps {src['release']} (OpenStreetMap, ODbL)",
        "bounds": dict(zip(("minX", "minZ", "maxX", "maxZ"), BOUNDS.bounds)),
        "border": [ring(p.coords) for p in parts(border, "LineString") if p.length > 5],
        "flow": flow, "roads": roads,
        "areas": [{"name": w["name"], "kind": "water", "cx": round(w["g"].representative_point().x, 1), "cz": round(w["g"].representative_point().y, 1), "pts": ring(w["g"].exterior.coords[:-1], 2)} for w in water],
        "waterways": streams, "levee": levee, "wall": wall,
        "pier": [ring(r["g"].coords) for r in src["things"] if r["class"] == "pier" and land.contains(r["g"])],
        "gates": [[round(r["g"].x, 1), round(r["g"].y, 1)] for r in src["things"] if r["class"] == "swing_gate"],
        "cabins": cabins, "bunkers": bunkers, "trees": trees,
        "woods": [ring(p.exterior.coords, 0) for p in parts(wood.simplify(4), "Polygon") if p.area > 400],
    }
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print({k: len(v) for k, v in out.items() if isinstance(v, list)}, os.path.getsize(OUT) // 1024, "KB; river", round(river.intersection(BOUNDS).area), "m2; levee", [round(LineString(p).length) for p in levee])


if "--extract" in sys.argv:
    extract()
build()
