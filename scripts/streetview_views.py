#!/usr/bin/env python3
"""Pairs of pictures, Street View and the same view in the game, for the skill streetview-check.

    R="uv run --with shapely --with pillow scripts/streetview_views.py"
    $R pick  <folder> <place> [--ids 1,2] [--street NAME] [--at X,Z] [--random N] [--kinds apartments,commercial]   # free: chooses a camera for each
    $R fetch <folder> <place> --max N      # costs up to N pictures of the monthly amount; those already there are not asked for again
    node scripts/streetview_game.mjs <folder> <place>      # free: the same views in the game
    $R sheet <folder> <place>              # free: sheets of pairs, Street View left and game right
    $R clean <folder>                      # deletes the pictures and sheets, leaves the lists

`pick` needs <folder>/<place>-panos.json, which `POSITIONS=<folder> python3 scripts/streetview_check.py streets <place>` writes, and keeps its list in
<folder>/<place>-views.json. --at is for what is no building: a fence, a lamp, a stop, a lake. The folder must lie outside the repository.
"""
import argparse
import contextlib
import glob
import io
import json
import math
import os
import random
import sys

import streetview_check as check

KINDS = "apartments,commercial,municipal,house,school"


def listed(folder, place):
    with open(os.path.join(folder, f"{place}-views.json"), encoding="utf-8") as f:
        return json.load(f)


def pick(a):
    from shapely.geometry import LineString, Point, Polygon
    from shapely.strtree import STRtree

    buildings = [b for b in check.place(a.place)[0]["buildings"] if len(b["pts"]) > 2]
    shapes = [Polygon(b["pts"]).buffer(0) for b in buildings]
    tree = STRtree(shapes)
    with open(os.path.join(a.folder, f"{a.place}-panos.json"), encoding="utf-8") as f:
        panos = json.load(f)
    newest = max((int(p[1][:4]) for p in panos.values() if p[1]), default=0)

    def camera(shape, h, own=None):
        """The newest camera at a good distance with nothing between it and the thing."""
        c, want, best = shape.centroid, min(70, max(14 if own is not None else 9, h * 1.1 + 6, math.sqrt(shape.area) * 0.75)), None
        # Its own annexes hide nothing
        mine = {int(j) for j in tree.query(shape.buffer(1), predicate="intersects")} if own is not None else set()
        for ident, (street, date, x, z) in panos.items():
            away = shape.distance(Point(x, z))
            if away < (6 if own is not None else 3) or away > (want * 2.2 if own is not None else 30):
                continue
            sight = LineString([(x, z), (c.x, c.y)])
            if any(j not in mine and buildings[j]["h"] > 3 and shapes[j].intersection(sight).length > 1 for j in tree.query(sight)):
                continue
            score = abs(math.log(away / want)) + (newest - int(date[:4] or 2010)) * 0.08
            if best is None or score < best[0]:
                best = (score, ident, date, x, z, away)
        return best and {"pano": best[1], "date": best[2], "x": best[3], "z": best[4], "tx": round(c.x, 1), "tz": round(c.y, 1), "dist": round(best[5]),
                         "pitch": round(min(28, max(0 if own is None else 4, math.degrees(math.atan((h * 0.45 - (1.5 if own is None else 0)) / (best[5] + 4))))))}

    out = []

    def add(i, quiet=False):
        b = buildings[i]
        seen = camera(shapes[i], b["h"], i)
        name = b.get("name") or f"{b.get('street', '')} {b.get('num', '')}".strip()
        if seen:
            out.append({"id": b["id"], "name": name, "kind": b["kind"], "h": b["h"], "roof": b["roof"], **seen})
        elif not quiet:
            print(f"no free view of {b['id']} {name}")
        return bool(seen)

    at = {b["id"]: i for i, b in enumerate(buildings)}
    for ident in map(int, filter(None, a.ids.split(","))):
        if ident in at:
            add(at[ident])
        else:
            print(f"no building {ident}")
    for i, b in enumerate(buildings):
        if a.street and b.get("street") == a.street and b.get("num") and b["kind"] != "shed":
            add(i)
    for spot in a.at:
        x, z = map(float, spot.split(","))
        seen = camera(Point(x, z).buffer(0.5), 2)
        if seen:
            out.append({"id": None, "name": f"{x:g}, {z:g}", "kind": "spot", "h": 2, "roof": "", **seen})
        else:
            print(f"no free view of {spot}")
    # Spread over the place, and the same ones each time
    pool = [i for i, b in enumerate(buildings) if b["kind"] in a.kinds.split(",") and b["area"] > 60 and b["id"] not in {o["id"] for o in out}]
    random.Random(7).shuffle(pool)
    got, b = [], check.place(a.place)[0]["meta"]["bounds"]
    apart = 0.6 * math.sqrt((b["maxX"] - b["minX"]) * (b["maxZ"] - b["minZ"]) / max(1, a.random))
    for i in pool:
        if len(got) >= a.random:
            break
        if all(shapes[i].centroid.distance(shapes[j].centroid) > apart for j in got) and add(i, True):
            got.append(i)
    with open(os.path.join(a.folder, f"{a.place}-views.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    for i, o in enumerate(out):
        print(i, o["id"], o["name"], o["kind"], f"{o['h']} m", o["roof"], o["date"], f"from {o['dist']} m")


def fetch(a):
    left = a.max
    for i, v in enumerate(listed(a.folder, a.place)):
        # The list may be picked anew: the camera and the target belong to the name
        path = picture(a.folder, a.place, v)
        if os.path.exists(path):
            continue
        if left <= 0:
            print(f"--max {a.max} reached, view {i} and what follows not fetched")
            break
        left -= 1
        said = io.StringIO()
        with contextlib.redirect_stdout(said):
            check.look(a.folder, a.place, v["x"], v["z"], v["tx"], v["tz"], v["pitch"])
        made, pano, *rest = said.getvalue().split()
        os.rename(made, path)
        print(i, v["name"], "" if pano == v["pano"] else f"OTHER CAMERA {pano}", *rest)


def picture(folder, place, v, game=False):
    # Halves are rounded up, as in JavaScript: streetview_game.mjs writes the same names
    x, z = (math.floor(v[k] + 0.5) for k in ("tx", "tz"))
    return os.path.join(folder, f"{'game' if game else 'real'}-{place}-{v['pano']}-{x}-{z}.{'png' if game else 'jpg'}")


def sheet(a):
    from PIL import Image, ImageDraw

    views, w, h, per = listed(a.folder, a.place), 640, 440, 6
    for n in range(0, len(views), per):
        part = views[n:n + per]
        page = Image.new("RGB", (2 * w, len(part) * h))
        for row, v in enumerate(part):
            for col in (0, 1):
                path = picture(a.folder, a.place, v, col == 1)
                if os.path.exists(path):
                    page.paste(Image.open(path).convert("RGB").resize((w - 4, h - 4)), (col * w, row * h))
            ImageDraw.Draw(page).text((8, row * h + 6), f"{n + row}  {v['id'] or ''}  {v['h']} m  {v['date']}", fill=(255, 0, 0))
        path = os.path.join(a.folder, f"sheet-{a.place}-{n // per}.jpg")
        page.save(path, quality=88)
        print(path)


def clean(a):
    gone = [p for kind in ("real-*.jpg", "game-*.png", "sheet-*.jpg") for p in glob.glob(os.path.join(a.folder, kind))]
    for p in gone:
        os.remove(p)
    print(f"{len(gone)} pictures deleted")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    steps = parser.add_subparsers(dest="step", required=True)
    for step in (pick, fetch, sheet, clean):
        p = steps.add_parser(step.__name__)
        p.set_defaults(run=step)
        p.add_argument("folder", type=os.path.abspath)
        if step is not clean:
            p.add_argument("place")
        if step is pick:
            p.add_argument("--ids", default="")
            p.add_argument("--street", default="")
            p.add_argument("--at", action="append", default=[])
            p.add_argument("--random", type=int, default=0)
            p.add_argument("--kinds", default=KINDS)
        if step is fetch:
            p.add_argument("--max", type=int, required=True)
    args = parser.parse_args()
    if os.path.commonpath([args.folder, check.ROOT]) == check.ROOT:
        sys.exit("The folder must lie outside the repository: these pictures are not kept.")
    args.run(args)
