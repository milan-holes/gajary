#!/usr/bin/env python3
"""Pairs of pictures, Street View and the same view in the game, for the skill streetview-check.

    R="uv run --with shapely --with numpy --with pillow scripts/streetview_views.py"
    $R pick  <folder> <place> [--ids 1,2] [--street NAME] [--at X,Z] [--random N] [--kinds apartments,commercial] [--along N]   # free: chooses a camera for each
    $R fetch <folder> <place> --max N      # costs up to N pictures of the monthly amount; those already there are not asked for again
    node scripts/streetview_game.mjs <folder> <place>      # free: the same views in the game
    $R sheet <folder> <place> [--lines]    # free: sheets of pairs, Street View left and game right; --lines draws the walls and fences of the map over Street View
    $R grid  <folder> <place> VIEW...      # free: pictures twice as large with their pixels, and the numbers of the corners of the walls in the map, to read windows from
    $R measure <folder> <place> FILE       # free: windows and doors in metres from pixels read off the grid, ready for `windows` and `ways` in scripts/places/<id>.json
    $R todo  <folder> <place>              # free: what is written down of each view and what not yet
    $R where <folder> <place> VIEW PX PY   # free: what of the map lies behind a pixel (640 by 440) of a picture, and where the ground is if PX, PY is the foot of a thing
    $R clean <folder>                      # deletes the pictures and sheets, leaves the lists

`pick` needs <folder>/<place>-panos.json, which `POSITIONS=<folder> python3 scripts/streetview_check.py streets <place>` writes, and keeps its list in
<folder>/<place>-views.json. --at is for what is no building: a fence, a lamp, a stop, a lake. --along looks down streets of houses, for their fences: both sides in one picture. The folder must lie outside the repository.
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


# Half a picture in pixels, and how far before the eye it lies: 80 degrees from side to side
W, H, FAR = 320, 220, 320 / math.tan(math.radians(40))


class Eye:
    """The camera of a view over the ground of the map: from metres to pixels and back."""

    def __init__(self, v, m):
        from place_levels import Ground
        self.land, self.v = Ground(m.get("terrain")), v
        self.turn, self.pitch = math.atan2(v["tx"] - v["x"], v["z"] - v["tz"]), math.radians(v["pitch"])
        self.y = self.land.at(v["x"], v["z"]) + 2.5

    def fitted(self, corners):
        """Moves the camera until corners whose place is known, (x, height over the ground, z, px, py), lie where the picture has them. Google says where its car stood to within some
        metres and degrees: that much it may move, no more. Returns how many pixels the corners are off on average."""
        import numpy as np
        start, allowed = dict(self.v), np.array([2.5, 2.5, math.radians(2), math.radians(1.5), 0.35])
        turn, pitch, y = self.turn, self.pitch, self.y

        def off(q):
            self.v = {**start, "x": start["x"] + q[0], "z": start["z"] + q[1]}
            self.turn, self.pitch, self.y = turn + q[2], pitch + q[3], y + q[4]
            out = []
            for x, h, z, px, py in corners:
                a, b, c = self.rel(x, self.land.at(x, z) + h, z)
                c = max(c, 0.3)
                out += [(W + FAR * a / c - px) / 1.5, (H - FAR * b / c - py) / 1.5]
            return np.array(out + list(q / allowed))

        q = np.zeros(5)
        for _ in range(40):
            now = off(q)
            slope = np.stack([(off(q + d) - now) / 1e-4 for d in np.eye(5) * 1e-4], axis=1)
            q = q - np.linalg.lstsq(slope, now, rcond=None)[0]
        left = off(q)[:2 * len(corners)] * 1.5
        return float(np.sqrt((left.reshape(-1, 2) ** 2).sum(axis=1)).mean()), [round(float(k), 2) for k in q]

    def on_wall(self, a, b, px, py):
        """Where the sight through a pixel meets the wall from a to b: metres along it, and height over the ground there."""
        dx, rise, dz = self.ray(px, py)
        wx, wz, ox, oz = b[0] - a[0], b[1] - a[1], a[0] - self.v["x"], a[1] - self.v["z"]
        cross = dx * wz - dz * wx
        t, s = (ox * wz - oz * wx) / cross, (ox * dz - oz * dx) / cross
        x, z = a[0] + s * wx, a[1] + s * wz
        return s * math.hypot(wx, wz), self.y + rise * t - self.land.at(x, z), t > 0

    def rel(self, x, y, z):
        dx, dz, c, s = x - self.v["x"], z - self.v["z"], math.cos(self.turn), math.sin(self.turn)
        ahead, up = dx * s - dz * c, y - self.y
        return dx * c + dz * s, up * math.cos(self.pitch) - ahead * math.sin(self.pitch), ahead * math.cos(self.pitch) + up * math.sin(self.pitch)

    def line(self, p, q, near=0.4):
        """Two points (x, height over the ground, z) as pixels, cut off behind the camera; None if all of it is there."""
        a, b = (self.rel(x, self.land.at(x, z) + h, z) for x, h, z in (p, q))
        if max(a[2], b[2]) < near:
            return None
        if a[2] < near or b[2] < near:
            t = (near - a[2]) / (b[2] - a[2])
            cut = tuple(u + (w - u) * t for u, w in zip(a, b))
            a, b = (cut, b) if a[2] < near else (a, cut)
        return [(W + FAR * c[0] / c[2], H - FAR * c[1] / c[2]) for c in (a, b)]

    def ray(self, px, py):
        side, up = (px - W) / FAR, (H - py) / FAR
        ahead, rise = math.cos(self.pitch) - up * math.sin(self.pitch), math.sin(self.pitch) + up * math.cos(self.pitch)
        c, s = math.cos(self.turn), math.sin(self.turn)
        return ahead * s + side * c, rise, side * s - ahead * c


def over(image, v, m, reach=75):
    """Walls (yellow, with the last digits of the number), fences towards a street (red low, magenta high), other fences (cyan) and barriers (white) over a picture."""
    from PIL import ImageDraw
    eye, d = Eye(v, m), ImageDraw.Draw(image)
    near = lambda pts: any(math.dist(p, (v["x"], v["z"])) < reach for p in pts)

    def draw(pts, top, colour, closed=False):
        for p, q in zip(pts, pts[1:] + (pts[:1] if closed else [])):
            for a, b in (((p[0], 0, p[1]), (q[0], 0, q[1])), ((p[0], top, p[1]), (q[0], top, q[1])), ((p[0], 0, p[1]), (p[0], top, p[1]))):
                seen = eye.line(a, b)
                if seen:
                    d.line(seen, fill=colour, width=1)

    for b in m["buildings"]:
        if near(b["pts"]):
            draw(b["pts"], b["h"], (255, 225, 0) if b["kind"] != "shed" else (255, 150, 0), True)
            at = eye.line((b["cx"], b["h"], b["cz"]), (b["cx"], b["h"] + 0.1, b["cz"]))
            if at and b["kind"] != "shed":
                d.text(at[0], f"{b['id']}", fill=(255, 255, 0), stroke_width=1, stroke_fill=(0, 0, 0))
    for f in m.get("plotFences", []):
        if near(f["pts"]):
            draw(f["pts"], 1.2 if f.get("front") == "low" else 1.8, {"low": (255, 40, 40), "high": (255, 0, 255)}.get(f.get("front"), (0, 255, 255)))
    for f in m.get("barriers", []):
        if near(f["pts"]):
            draw(f["pts"], 1.2, (255, 255, 255))
    return image


def where(a):
    from shapely.geometry import LineString, Point
    m, v = check.place(a.place)[0], listed(a.folder, a.place)[a.view]
    eye = Eye(v, m)
    dx, rise, dz = eye.ray(a.px, a.py)
    flat = math.hypot(dx, dz)
    # Down the ray until it meets the ground
    for t in (0.1 * k for k in range(5, 1500)):
        x, z = v["x"] + dx * t, v["z"] + dz * t
        if eye.y + rise * t <= eye.land.at(x, z):
            print(f"foot on the ground: {x:.1f}, {z:.1f}, {flat * t:.1f} m away")
            break
    sight = LineString([(v["x"], v["z"]), (v["x"] + dx / flat * 90, v["z"] + dz / flat * 90)])
    hits = []
    for b in m["buildings"]:
        n = len(b["pts"])
        for i in range(n):
            wall = LineString([b["pts"][i], b["pts"][(i + 1) % n]])
            if wall.length > 0.1 and wall.intersects(sight):
                p = wall.intersection(sight).centroid
                away = Point(v["x"], v["z"]).distance(p)
                hits.append((away, f"{b['kind']} {b['id']} {b['street']} {b['num']} side {i} at {wall.project(p):.1f} of {wall.length:.1f} m, height {eye.y + rise / flat * away - eye.land.at(p.x, p.y):.1f} of {b['h']} ({p.x:.1f}, {p.y:.1f})"))
    for name in ("plotFences", "barriers"):
        for f in m.get(name, []):
            line = LineString(f["pts"])
            if line.intersects(sight):
                p = line.intersection(sight).centroid
                away = Point(v["x"], v["z"]).distance(p)
                hits.append((away, f"{name[:-1]} {f.get('front') or ''} {f.get('kind') or ''} {f.get('s') or ''} at {line.project(p):.1f} of {line.length:.1f} m ({p.x:.1f}, {p.y:.1f})"))
    for away, text in sorted(hits)[:8]:
        print(f"{away:5.1f} m  {text}")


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
    # Down streets of houses: a camera with house fronts on both sides ahead, turned along the street
    homes, streets = [i for i, b in enumerate(buildings) if b["kind"] == "house" and b.get("num")], [r for r in check.place(a.place)[0]["roads"] if r["drivable"] and r["name"]]
    near, lines = STRtree([shapes[i].centroid for i in homes]), STRtree([LineString(r["pts"]) for r in streets])
    spots, far = list(panos.items()), []
    random.Random(5).shuffle(spots)
    for ident, (street, date, x, z) in spots if a.along else []:
        if len(far) >= a.along:
            break
        if int(date[:4] or 0) < newest - 3 or any(math.dist((x, z), q) < a.apart for q in far):
            continue
        line = lines.geometries[lines.nearest(Point(x, z))]
        s, best = line.project(Point(x, z)), None
        for way in (1, -1):
            to = line.interpolate(s + 24 * way) if 0 <= s + 24 * way <= line.length else None
            if to is not None:
                count = len(near.query(to, predicate="dwithin", distance=24))
                if count >= 5 and (best is None or count > best[0]):
                    best = (count, to)
        if best:
            far.append((x, z))
            out.append({"id": None, "name": f"along {street}", "kind": "street", "h": 2, "roof": "", "pano": ident, "date": date, "x": x, "z": z, "tx": round(best[1].x, 1), "tz": round(best[1].y, 1), "dist": 24, "pitch": -4})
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

    views, w, h, per = listed(a.folder, a.place), 640, 440, a.per
    m = check.place(a.place)[0] if a.lines else None
    for n in range(0, len(views), per):
        part = views[n:n + per]
        page = Image.new("RGB", (2 * w, len(part) * h))
        for row, v in enumerate(part):
            for col in (0, 1):
                path = picture(a.folder, a.place, v, col == 1)
                if os.path.exists(path):
                    shot = Image.open(path).convert("RGB")
                    page.paste((over(shot, v, m) if m and not col else shot).resize((w - 4, h - 4)), (col * w, row * h))
            ImageDraw.Draw(page).text((8, row * h + 6), f"{n + row}  {v['id'] or ''}  {v['h']} m  {v['date']}", fill=(255, 0, 0))
        path = os.path.join(a.folder, f"sheet-{a.place}-{n // per}.jpg")
        page.save(path, quality=88)
        print(path)


def grid(a):
    from PIL import Image, ImageDraw
    from shapely.geometry import LineString, Polygon
    m, views = check.place(a.place)[0], listed(a.folder, a.place)
    for i in a.views:
        v = views[i]
        shot = Image.open(picture(a.folder, a.place, v)).convert("RGB")
        shot, eye = shot.resize((shot.width * 2, shot.height * 2), Image.LANCZOS), Eye(v, m)
        d = ImageDraw.Draw(shot)
        say = lambda x, y, t, c: d.text((2 * x + 2, 2 * y + 1), t, fill=c, stroke_width=2, stroke_fill=(255, 255, 255))
        for k in range(0, 2 * W, 20):
            d.line([(2 * k, 0), (2 * k, 4 * H)], fill=(255, 0, 255) if k % 100 == 0 else (235, 235, 235))
        for k in range(0, 2 * H, 20):
            d.line([(0, 2 * k), (4 * W, 2 * k)], fill=(255, 0, 255) if k % 100 == 0 else (235, 235, 235))
        for k in range(0, 2 * W, 40):
            say(k, 0, str(k), (220, 0, 0))
        for k in range(40, 2 * H, 40):
            say(0, k, str(k), (220, 0, 0))
        # Only corners the camera sees: the others lie behind a house
        near = [(b, Polygon(b["pts"]).buffer(-0.15)) for b in m["buildings"] if len(b["pts"]) > 2 and any(math.dist(p, (v["x"], v["z"])) < 70 for p in b["pts"])]
        for b, _ in near:
            for n, (x, z) in enumerate(b["pts"]) if b["kind"] != "shed" else ():
                sight = LineString([(v["x"], v["z"]), (x, z)])
                seen = eye.line((x, 0, z), (x, b["h"], z))
                if not seen or not 0 < seen[1][0] < 2 * W or any(q.intersects(sight) for _, q in near):
                    continue
                d.line([(2 * p, 2 * q) for p, q in seen], fill=(0, 0, 255), width=1)
                say(seen[1][0] + 2, seen[1][1], f"{b['id']}.{n}", (0, 0, 255))
        path = os.path.join(a.folder, f"sheet-grid-{a.place}-{i}.jpg")
        shot.save(path, quality=88)
        print(path, v["pano"], v["id"] or v["name"])


def measure(a):
    """FILE is a list, one entry for each picture, all pixels those of the 640 by 440 picture:

        [{"view": 4, "corners": [["170454282", 20, "top", 172, 66], ["170454282", 21, "top", 462, 70]],
          "windows": {"170454282": [[223, 99, 261, 138], ...]}, "doors": {"170454282": [[403, 294, 441, 367, "door"]]}, "blind": {"170454282": [300, 300]}}]

    A corner is the building, the number of its corner on the grid, top or foot (or a height in metres) and the pixel. A window is left, top, right, bottom, each read in its middle, and for a balcony or a loggia also that word."""
    m, views = check.place(a.place)[0], listed(a.folder, a.place)
    by = {str(b["id"]): b for b in m["buildings"]}
    with open(a.file, encoding="utf-8") as f:
        readings = json.load(f)
    windows, ways, sizes = {}, {}, []
    for r in readings:
        eye = Eye(views[r["view"]], m)
        corners = []
        for ident, n, where_, px, py in r["corners"]:
            b = by[str(ident)]
            (x, z), h = b["pts"][n], {"top": b["h"], "foot": 0}.get(where_, where_)
            corners.append((x, h, z, px, py))
        home, tall = (dict(eye.v), eye.turn, eye.pitch, eye.y), ""

        def fit(grow=0.0):
            eye.v, eye.turn, eye.pitch, eye.y = dict(home[0]), *home[1:]
            return eye.fitted([(x, h + grow if c[2] == "top" else h, z, px, py) for (x, h, z, px, py), c in zip(corners, r["corners"])])

        # With the foot of two corners in the picture their height is measured too: the survey is off where trees or a slope confused it
        if sum(c[2] == "foot" for c in r["corners"]) > 1 and any(c[2] == "top" for c in r["corners"]):
            grow = min((k / 10 for k in range(-30, 61)), key=lambda k: fit(k)[0])
            if abs(grow) > 0.6 and fit()[0] - fit(grow)[0] > 3:
                tall = f"; the walls are {grow:+.1f} m against the map: correct `h` first"
            else:
                grow = 0.0
            off, moved = fit(grow)
        else:
            off, moved = fit()
        print(f"view {r['view']}: {len(corners)} corners, {off:.1f} pixels off, camera moved by {moved}{tall}" + ("   DOUBTFUL: wrong corner, or the outline is not that of the house" if off > 5 else ""))

        def spot(b, px, py):
            """The nearest wall of the building this pixel shows from outside."""
            best = None
            for i, p in enumerate(b["pts"]):
                q = b["pts"][(i + 1) % len(b["pts"])]
                ln = math.dist(p, q)
                if ln < 1:
                    continue
                try:
                    along, high, ahead = eye.on_wall(p, q, px, py)
                except ZeroDivisionError:
                    continue
                if ahead and -0.6 < along < ln + 0.6:
                    s = along / ln
                    away = math.dist((eye.v["x"], eye.v["z"]), (p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1])))
                    if best is None or away < best[0]:
                        best = (away, p, q, ln, i)
            return best and best[1:]

        def box(b, x0, y0, x1, y1):
            wall = spot(b, (x0 + x1) / 2, (y0 + y1) / 2)
            if not wall:
                return None
            p, q, ln, i = wall
            (l0, _, _), (l1, _, _) = (eye.on_wall(p, q, x, (y0 + y1) / 2) for x in (x0, x1))
            (_, top, _), (_, sill, _) = (eye.on_wall(p, q, (x0 + x1) / 2, y) for y in (y0, y1))
            mid = (l0 + l1) / 2 / ln
            return [round(p[0] + mid * (q[0] - p[0]), 1), round(p[1] + mid * (q[1] - p[1]), 1)], max(0, sill), abs(l1 - l0), top - sill, i

        for ident, boxes in r.get("windows", {}).items():
            for x0, y0, x1, y1, *kind in boxes:
                got = box(by[str(ident)], x0, y0, x1, y1)
                if not got or not 0.25 < got[2] < 14 or not 0.25 < got[3] < 5:
                    print(f"  {ident}: {x0, y0, x1, y1} is no window: {got}")
                    continue
                at, sill, w, h, i = got
                sizes.append((w, h))
                windows.setdefault(ident, {"pano": views[r["view"]]["pano"], **({"frame": r["frame"]} if "frame" in r else {}), "at": []})["at"].append([*at, round(sill, 2), round(w, 2), round(h, 2), *kind])
        for ident in r.get("windows", {}):
            sills = sorted(q[2] for q in windows.get(ident, {"at": []})["at"] if len(q) > 2)
            steps = [b - a for a, b in zip(sills, sills[1:]) if b - a > 1.6]
            if steps:
                floor = sum(steps) / len(steps)
                print(f"  {ident}: floors {floor:.2f} m apart" + ("" if 2.6 <= floor <= 4.4 else "   DOUBTFUL: the scale is wrong, so is the size of every window; add a corner or a foot"))
        for ident, (px, py) in r.get("blind", {}).items():
            wall = spot(by[str(ident)], px, py)
            if wall:
                p, q, *_ = wall
                windows.setdefault(ident, {"pano": views[r["view"]]["pano"], "at": []})["at"].append([round((p[0] + q[0]) / 2, 1), round((p[1] + q[1]) / 2, 1)])
        for ident, boxes in r.get("doors", {}).items():
            for x0, y0, x1, y1, kind in boxes:
                got = box(by[str(ident)], x0, y0, x1, y1)
                if got:
                    print(f"  {ident}: {kind} {got[2]:.1f} m wide, {got[3]:.1f} m high, foot at {got[1]:.1f} m")
                    ways.setdefault(ident, []).append([*got[0], kind, round(got[2], 1)])
    if sizes:
        half = lambda k: sorted(s[k] for s in sizes)[len(sizes) // 2]
        print(f"{len(sizes)} windows, in the middle {half(0):.2f} m wide and {half(1):.2f} m high")
    print(json.dumps({"windows": windows, "ways": ways}, ensure_ascii=False))


def todo(a):
    """What a view was looked at for and is not written down: a picture costs once, so take everything out of it."""
    with open(os.path.join(check.ROOT, "scripts/places", f"{a.place}.json"), encoding="utf-8") as f:
        conf = json.load(f)
    fences, m = [(f[0], f[1]) for f in conf.get("fences", {}).get("seen", [])] + [p for f in conf.get("fences", {}).get("add", []) for p in f["pts"]], check.place(a.place)[0]
    street = conf.get("fences", {})
    for i, v in enumerate(listed(a.folder, a.place)):
        ids = {str(v["id"]), *(k for key in ("looks", "windows") for k, q in conf.get(key, {}).items() if q.get("pano") == v["pano"])}
        near = min((r for r in m["roads"] if r["name"]), key=lambda r: min(math.dist(p, (v["x"], v["z"])) for p in r["pts"]), default={"name": ""})["name"]
        said = {"looks": any(k in conf.get("looks", {}) for k in ids), "windows": any(k in conf.get("windows", {}) for k in ids), "entrances": any(k in conf.get("ways", {}) for k in ids),
                "fence": near in street.get("open", []) or near in street.get("streets", {}) or any(math.dist(p, (v["x"], v["z"])) < 25 for p in fences)}
        print(f"{i:3} {v['id'] or v['name']}: " + ("all written down" if all(said.values()) else "MISSING " + ", ".join(k for k, y in said.items() if not y)))


def clean(a):
    gone = [p for kind in ("real-*.jpg", "game-*.png", "sheet-*.jpg") for p in glob.glob(os.path.join(a.folder, kind))]
    for p in gone:
        os.remove(p)
    print(f"{len(gone)} pictures deleted")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    steps = parser.add_subparsers(dest="step", required=True)
    for step in (pick, fetch, sheet, grid, measure, todo, where, clean):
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
            p.add_argument("--along", type=int, default=0)
            p.add_argument("--apart", type=float, default=150)
        if step is sheet:
            p.add_argument("--lines", action="store_true")
            p.add_argument("--per", type=int, default=6)
        if step is grid:
            p.add_argument("views", type=int, nargs="+")
        if step is measure:
            p.add_argument("file")
        if step is where:
            p.add_argument("view", type=int)
            p.add_argument("px", type=float)
            p.add_argument("py", type=float)
        if step is fetch:
            p.add_argument("--max", type=int, required=True)
    args = parser.parse_args()
    if os.path.commonpath([args.folder, check.ROOT]) == check.ROOT:
        sys.exit("The folder must lie outside the repository: these pictures are not kept.")
    args.run(args)
