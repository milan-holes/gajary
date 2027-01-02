#!/usr/bin/env python3
"""
Walls of the castle of Devín for src/world/landmarks/DevinWalls.ts.

    OVERTURE_DIR=... uv run --with shapely --with pyproj --with pyarrow scripts/build_devin_castle.py <folder with the lidar squares>

Measured: where every wall stands (OpenStreetMap by way of Overture Maps) and how high it is, from the piece of the state lidar that stands on the same spot (ÚGKK SR, traced by Freemap).
A wall that the lidar has no piece for is a low one: two metres, estimated. The lidar knows the highest point of a piece only; that the top of a ruin goes up and down is a guess.
"""

import json
import os
import sys

from pyproj import Transformer
from shapely import segmentize
from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

from overture import COS, K, LAT0, LON0, reader

AREA, ZERO, TREES = box(3884, 32480, 4165, 32700), (3960, 32570), 30
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../src/world/landmarks/DevinWalls.ts")


def lidar(folder):
    grid, back = Transformer.from_crs(4326, 8353, always_xy=True), Transformer.from_crs(8353, 4326, always_xy=True)
    mx, my = grid.transform(LON0 + AREA.centroid.x / (K * COS), LAT0 - AREA.centroid.y / K)
    for name in ("-600000_-1280000", "-580000_-1280000"):
        with open(f"{folder}/{name}.geojson", encoding="utf-8") as f:
            feats = json.load(f)["features"]
        for q in feats:
            c = q["geometry"]["coordinates"][0]
            if abs(c[0][0] - mx) < 200 and abs(c[0][1] - my) < 200:
                ring = [((a - LON0) * K * COS, (LAT0 - b) * K) for a, b in (back.transform(x, y) for x, y in c)]
                yield Polygon(ring).buffer(0), q["properties"]["height"], q["properties"]["z_max"]


def main(folder):
    pieces = [(p, h) for p, h, _ in lidar(folder) if h < TREES and not p.intersects(box(3895, 32622, 3930, 32660))]
    for p, h, top in lidar(folder):
        m = p.representative_point()
        if box(3885, 32500, 4062, 32695).contains(m):
            print(f"  ground [{m.x:.0f},{m.y:.0f},{top - h:.1f}] piece of {p.area:.0f} m2, {h} m high")
    walls, high = [], lambda p: max((h for q, h in pieces if q.distance(p) < 1.2), default=2.0)
    # Gates are where the paths go through
    ways = unary_union([g.buffer(1.9 if r["class"] == "service" else 1.2) for r, g in reader(AREA)("transportation", "segment") if r["subtype"] == "road"])
    for r, g in reader(AREA)("base", "infrastructure"):
        tags = dict(r["source_tags"] or [])
        if r["class"] not in ("wall", "city_wall") or tags.get("wall") == "flood_wall":
            continue
        for part in getattr(g, "geoms", [g]):
            p = part if part.geom_type == "Polygon" else part.buffer(0.45, cap_style="flat", join_style="mitre")
            p = p.buffer(0.12, join_style="mitre").simplify(0.35).difference(ways)
            for q in getattr(p, "geoms", [p]):
                line = list(segmentize(orient(q), 4).exterior.coords)[:-1]
                if q.area < 0.8:
                    continue
                # The tower over the confluence has a model of its own
                if q.distance(Point(3888.6, 32588)) < 1 and q.area < 20:
                    continue
                walls.append([[round(x - ZERO[0], 1), round(z - ZERO[1], 1), round(high(Point(x, z)), 1)] for x, z in line])
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("/** Written by scripts/build_devin_castle.py, do not edit. Every wall of the castle as an outline: metres east and south of (3960, 32570), and its height there. */\n")
        f.write("export const DEVIN_WALLS: [x: number, z: number, h: number][][] = [\n")
        for w in walls:
            f.write("  " + json.dumps(w, separators=(",", ":")).replace(".0,", ",").replace(".0]", "]") + ",\n")
        f.write("];\n")
    print(f"  {len(walls)} walls, {sum(map(len, walls))} points, {os.path.getsize(OUT) // 1024} KB")


if __name__ == "__main__":
    main(sys.argv[1])
