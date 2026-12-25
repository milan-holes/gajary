#!/usr/bin/env python3
"""Compare the buildings of the game map with the sources, house by house.

  uv run --with shapely scripts/check_buildings.py

Lists OpenStreetMap buildings the game lacks, addresses without a building, buildings that overlap, buildings standing on a
carriageway, and heights or shapes that cannot be right. It only reads; corrections go into build_gajary_map.py.
"""
import json
import math
import os
from collections import Counter

from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree

import build_gajary_map as m

HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    game = json.load(open(os.path.join(HERE, "../public/data/gajary-map.json"), encoding="utf-8"))
    raw = json.load(open(m.RAW_PATH, encoding="utf-8"))["elements"]
    b = game["meta"]["bounds"]
    houses = game["buildings"]
    shapes = [Polygon(h["pts"]).buffer(0) for h in houses]
    tree = STRtree(shapes)
    nodes = {e["id"]: m.to_xz(e["lat"], e["lon"]) for e in raw if e["type"] == "node"}
    label = lambda h: f"{h['id']} {h['kind']} {h['street']} {h['num']} at {h['cx']:.0f}, {h['cz']:.0f}"

    missing, unnumbered = [], []
    total = numbered = 0
    here = {(h["street"], h["num"]) for h in houses if h["num"]}
    drawn = {h["id"] for h in houses}
    for e in raw:
        t = e.get("tags", {})
        if e["type"] != "way" or "building" not in t:
            continue
        pts = [nodes[n] for n in e["nodes"] if n in nodes]
        if len(pts) < 4:
            continue
        p = Polygon(pts).buffer(0)
        c = p.centroid
        if not (b["minX"] < c.x < b["maxX"] and b["minZ"] < c.y < b["maxZ"]):
            continue
        total += 1
        covered = sum(shapes[i].intersection(p).area for i in tree.query(p)) / max(p.area, 0.1)
        num = t.get("addr:streetnumber") or t.get("addr:conscriptionnumber", "")
        where = f"{e['id']} {t.get('addr:street', '')} {num} {t.get('name', '')} at {c.x:.0f}, {c.y:.0f}, {p.area:.0f} m2"
        # Drawn under its own id but shifted off the OpenStreetMap spot: not missing
        if covered < 0.3 and p.area >= 6 and e["id"] not in drawn:
            missing.append(f"{where}, {covered:.0%} covered")
        if num:
            numbered += 1
            if (t.get("addr:street", ""), num) not in here:
                unnumbered.append(where)

    pairs = []
    for i, p in enumerate(shapes):
        for j in tree.query(p):
            if j > i and (a := p.intersection(shapes[j]).area) > 1:
                pairs.append(f"{a:.1f} m2: {label(houses[i])} / {label(houses[j])}")
    on_road = []
    roads = [(r, LineString(r["pts"]).buffer(r["width"] / 2 - 0.3)) for r in game["roads"] if r["drivable"]]
    for r, area in roads:
        for i in tree.query(area):
            if (a := area.intersection(shapes[i]).area) > 1:
                on_road.append(f"{a:.1f} m2: {label(houses[i])} on {r['name'] or r['type']} {r['id']}")
    odd = [f"{label(h)}: wall {h['h']} m, {h['area']:.0f} m2" for h in houses
           if h["kind"] in ("house", "apartments", "school") and not 2.2 <= h["h"] <= 13 or not 5 <= h["area"] <= 6000]
    twins = [f"{k[0]} {k[1]}: {n} buildings" for k, n in Counter((h["street"], h["num"]) for h in houses if h["num"]).items() if n > 1]

    print(f"{len(houses)} buildings in the game, {total} mapped in OpenStreetMap inside the playable area, {numbered} with a number")
    for title, rows in (("mapped but not in the game", missing), ("house number without a building", unnumbered), ("overlapping by more than 1 m2", pairs),
                        ("standing on a carriageway", on_road), ("impossible size", odd), ("house number used twice", twins)):
        print(f"\n{title}: {len(rows)}")
        for r in rows[:60]:
            print("  " + r)


if __name__ == "__main__":
    main()
