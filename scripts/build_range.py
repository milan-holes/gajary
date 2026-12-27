#!/usr/bin/env python3
"""
The land east of the village as far as the shooting range: writes public/data/range.json, which the game adds to the village map when it starts.

  uv run --with pyarrow --with shapely scripts/build_range.py --extract   fetch the area anew from Overture Maps (needs the network)
  uv run --with shapely scripts/build_range.py                            rebuild from the stored extract

Measured (OpenStreetMap by way of Overture Maps): roads, woods, streams, outlines of buildings. The range itself stands in src/world/ShootingRange.ts, measured on the
state orthophoto of 2020. Guesses: heights and roofs of the buildings, and single trees (scattered inside the real outlines of the woods, half of them pines).
"""

import json
import os
import sys

from shapely.geometry import LineString, Polygon, box, shape
from shapely.ops import unary_union

from overture import extract, parts, ring, scatter

HERE = os.path.dirname(os.path.abspath(__file__))
EXTRACT = os.path.join(HERE, "gajary_overture_range.json")
MAP = os.path.join(HERE, "../public/data/gajary-map.json")
OUT = os.path.join(HERE, "../public/data/range.json")
# Third part of the playable world: from the eastern edge of the village map to the woods behind the range
BOUNDS = box(1120, -760, 2960, 800)
# Embankments, lawn and yard of the range, where the wood must not grow
RANGE = Polygon([(2672, -224), (2742, -268), (2822, -140), (2786, -88), (2738, -104)])
# The roof over the firing line, drawn by the game itself
SHELTER = "w1297677898"


def build():
    src = json.load(open(EXTRACT, encoding="utf-8"))
    village = json.load(open(MAP, encoding="utf-8"))
    for k in ("water", "woods", "buildings", "roads"):
        for r in src[k]:
            r["g"] = shape(r["g"])

    have = unary_union([LineString(r["pts"]).buffer(4) for r in village["roads"] if len(r["pts"]) > 1])
    roads = []
    for r in src["roads"]:
        main, foot = r["class"] in ("tertiary", "unclassified", "residential"), r["class"] in ("path", "footway", "steps", "cycleway")
        for line in parts(r["g"], "LineString"):
            for p in parts(line.intersection(BOUNDS.buffer(20)).difference(have), "LineString"):
                if p.length < 6:
                    continue
                roads.append({
                    "id": int(r["id"][1:] or 0), "name": "", "type": r["class"] or "track", "drivable": not foot, "width": 6 if main else 1.4 if foot else 3.4,
                    "surface": "asphalt" if "paved" in r["surface"] or main else "gravel" if "gravel" in r["surface"] else "ground", "pts": ring(p.simplify(0.25).coords, 2),
                })

    houses = unary_union([Polygon(b["pts"]).buffer(1) for b in village["buildings"] if b["cx"] > 1000])
    buildings = []
    for r in src["buildings"]:
        g = r["g"]
        if g.geom_type != "Polygon" or not BOUNDS.contains(g) or houses.intersects(g) or r["id"] == SHELTER or g.area < 6:
            continue
        g, big = Polygon(g.exterior).simplify(0.2), g.area > 60
        buildings.append({
            "id": 9100000000 + len(buildings), "name": "", "street": "", "num": "", "wall": "#d3cec2" if big else "#b9b7ae", "roof": "gable" if big else "flat", "roofColor": "#8f8a84",
            "kind": "industrial" if big else "shed", "h": 4.2 if big else 2.7, "source": "osm", "heightSource": "estimate", "blank": "all",
            "cx": round(g.centroid.x, 2), "cz": round(g.centroid.y, 2), "area": round(g.area, 1), "pts": ring(g.exterior.coords[:-1], 2),
        })

    drawn = unary_union([LineString(w["pts"]).buffer(6) for w in village["waterways"]])
    streams = [{"name": r["name"], "type": r["class"], "pts": ring(p.simplify(0.5).coords)} for r in src["water"] for line in parts(r["g"], "LineString")
               for p in parts(line.intersection(BOUNDS).difference(drawn), "LineString") if p.length > 8]

    wood = unary_union([r["g"].buffer(0) for r in src["woods"]]).intersection(BOUNDS)
    lines = unary_union([LineString(r["pts"]) for r in roads])
    free = unary_union([RANGE] + [LineString(r["pts"]).buffer(r["width"] / 2 + 1.8) for r in roads + village["roads"] if len(r["pts"]) > 1] + [Polygon(b["pts"]).buffer(4) for b in buildings])
    trees = scatter(wood, free, ((unary_union([lines.buffer(16), RANGE.buffer(45)]), 6.2), (lines.buffer(70), 13.5), (BOUNDS, 24)), 100, 0.5)

    out = {
        "source": f"Overture Maps {src['release']} (OpenStreetMap, ODbL)", "bounds": dict(zip(("minX", "minZ", "maxX", "maxZ"), BOUNDS.bounds)),
        "roads": roads, "buildings": buildings, "waterways": streams, "trees": trees, "woods": [ring(p.exterior.coords, 0) for p in parts(wood.simplify(4), "Polygon") if p.area > 400],
    }
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print({k: len(v) for k, v in out.items() if isinstance(v, list)}, os.path.getsize(OUT) // 1024, "KB")


if "--extract" in sys.argv:
    extract(BOUNDS, EXTRACT)
build()
