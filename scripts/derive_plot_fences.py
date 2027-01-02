#!/usr/bin/env python3
"""Where the fences and garden walls stand: along the plot boundaries of the state cadastre.

Source: ÚGKK SR, INSPIRE cadastral parcels (register C), CC BY 4.0
  https://opendata.skgeodesy.sk/static/INSPIRE/Cadastral_parcels/BratislavskyC.zip  (814482.gml = Gajary)

  uv run --with shapely --with numpy --with pillow scripts/derive_plot_fences.py extract <BratislavskyC.zip>
  uv run --with shapely --with numpy --with pillow scripts/derive_plot_fences.py fences <orthophoto.png> <orthophoto.json> [west of x]

With a third argument, e.g. -850, only fences west of that line are replaced; the photo then only has to cover that strip.

`extract` writes scripts/gajary_parcels.json. `fences` writes scripts/gajary_plot_fences.json, which
build_gajary_map.py copies into the game map. The orthophoto (state orthophoto tiles stitched, json = [x0, y0, zoom])
only decides where the driveway is and whether a line inside one yard shows. The boundary is measured;
what kind of fence stands on it is not.
"""
import json
import math
import os
import re
import sys
import zipfile

import numpy as np
from shapely.geometry import LineString, MultiLineString, Point, Polygon
from shapely.ops import linemerge, nearest_points, substring, unary_union
from shapely.strtree import STRtree

HERE = os.path.dirname(os.path.abspath(__file__))
PARCELS = os.path.join(HERE, "gajary_parcels.json")
FENCES = os.path.join(HERE, "gajary_plot_fences.json")
# How clearly a low street fence has to stand out in the aerial photo. Set from the Street View frames: the open
# lawns there score 0.8 to 1.8, a solid front 4. On 1. mája the photo shows open lawns on both sides.
SHOWS = {"1. mája": 2.2}
SHOWS_ELSEWHERE = 1.3
MAP = os.path.join(HERE, "..", "public", "data", "gajary-map.json")
LAT0, LON0, COS, MPD = 48.46667, 16.92399, 0.66305562, 111320.0

PUBLIC_KINDS = {"church", "bastion", "school", "kindergarten", "community", "municipal", "clinic",
                "commercial", "fire_station", "chapel", "gym", "apartments"}


def extract(path):
    z = zipfile.ZipFile(path)
    out = []
    with z.open("814482.gml") as f:
        s = f.read().decode("utf-8", "replace")
    for m in re.finditer(r"<cp:CadastralParcel .*?</cp:CadastralParcel>", s, re.S):
        rings = []
        for p in re.findall(r"posList>([^<]+)<", m.group(0)):
            v = [float(c) for c in p.split()]
            rings.append([[round((v[k + 1] - LON0) * MPD * COS, 2), round(-(v[k] - LAT0) * MPD, 2)] for k in range(0, len(v), 2)])
        xs, zs = [q[0] for q in rings[0]], [q[1] for q in rings[0]]
        if max(xs) < -1400 or min(xs) > 1200 or max(zs) < -1100 or min(zs) > 800:
            continue
        out.append({"ref": re.search(r"cp:label>([^<]*)<", m.group(0)).group(1), "rings": rings})
    with open(PARCELS, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    print(len(out), "parcels")


class Photo:
    def __init__(self, png, meta):
        from PIL import Image
        Image.MAX_IMAGE_PIXELS = None
        self.im = np.asarray(Image.open(png).convert("RGB"))
        self.x0, self.y0, zoom = json.load(open(meta))
        self.n = 2 ** zoom * 256

    def at(self, x, z):
        lat = np.radians(LAT0 - np.asarray(z) / MPD)
        lon = LON0 + np.asarray(x) / (MPD * COS)
        u = ((lon + 180) / 360 * self.n - self.x0 * 256).astype(int).clip(0, self.im.shape[1] - 1)
        v = ((1 - np.arcsinh(np.tan(lat)) / math.pi) / 2 * self.n - self.y0 * 256).astype(int).clip(0, self.im.shape[0] - 1)
        return self.im[v, u].astype(np.float32)


class Near:
    """Shapes looked up around a line instead of one village-wide union."""

    def __init__(self, shapes):
        self.shapes = [g for g in shapes if not g.is_empty]
        self.tree = STRtree(self.shapes)

    def around(self, g, reach):
        return [self.shapes[k] for k in self.tree.query(g, predicate="dwithin", distance=reach)]

    def distance(self, g, limit=60.0):
        near = self.around(g, limit)
        return min((n.distance(g) for n in near), default=limit)

    def cut(self, g, grow=0.0):
        for n in self.around(g, grow + 0.01):
            g = g.difference(n.buffer(grow) if grow else n)
        return g


class Grid:
    """Lines already set, by 20 m squares."""

    def __init__(self):
        self.cells = {}

    def keys(self, g, r=0.0):
        a, b, c, d = g.bounds
        return [(i, j) for i in range(int((a - r) // 20), int((c + r) // 20) + 1) for j in range(int((b - r) // 20), int((d + r) // 20) + 1)]

    def add(self, g):
        for k in self.keys(g):
            self.cells.setdefault(k, []).append(g)

    def cut(self, g):
        near = self.close(g, 0.01)
        return g.difference(unary_union(near)) if near else g

    def close(self, g, r):
        seen = {id(t): t for k in self.keys(g, r) for t in self.cells.get(k, [])}
        return [t for t in seen.values() if t.distance(g) < r]


def lines(g):
    if g.is_empty:
        return []
    if g.geom_type == "LineString":
        return [g]
    return [s for p in getattr(g, "geoms", []) for s in lines(p)]


def visible(photo, a, b):
    """How much a thin line stands out in the photo from the ground 1 to 2 m either side of it."""
    n = max(4, int(math.dist(a, b) / 0.4))
    t = np.linspace(0.08, 0.92, n)
    dx, dz = b[0] - a[0], b[1] - a[1]
    ln = math.hypot(dx, dz)
    o = np.arange(-2.2, 2.21, 0.2)
    lum = photo.at(a[0] + dx * t[:, None] - dz / ln * o, a[1] + dz * t[:, None] + dx / ln * o).mean(2)
    prof = np.median(lum, 0)
    mid = np.abs(o) < 0.9
    base = np.median(prof[~mid])
    spread = np.std(lum, 0).mean() + 6
    return float(np.max(np.abs(prof[mid] - base)) / spread), float(abs(np.median(prof[o < -0.9]) - np.median(prof[o > 0.9])) / spread)


def fences(png, meta, west=None, gardens=False):
    photo = png if isinstance(png, Photo) else Photo(png, meta)
    with open(MAP, encoding="utf-8") as f:
        game = json.load(f)
    with open(PARCELS, encoding="utf-8") as f:
        raw = json.load(f)
    P = []
    for r in raw:
        p = Polygon(r["rings"][0], r["rings"][1:]).buffer(0)
        if p.area > 1:
            P.append(p)
    T = STRtree(P)
    B = [Polygon(b["pts"]).buffer(0) for b in game["buildings"]]
    BT = STRtree(B)
    kinds = [b["kind"] for b in game["buildings"]]
    named = [r for r in game["roads"] if r["drivable"] and r["name"]]
    drive = [r for r in game["roads"] if r["drivable"]]
    NL = [LineString(r["pts"]) for r in named]
    NT = STRtree(NL)
    # Nothing on a carriageway or a mapped footway
    keep_out = Near([LineString(r["pts"]).buffer(r["width"] / 2 + 0.5) for r in drive]
                           + [LineString(r["pts"]).buffer(1.1) for r in game["roads"] if not r["drivable"]]
                           + [Polygon(s["pts"]).buffer(0.3) for s in game.get("surfaces", [])] + [Polygon(p["pts"]).buffer(0.3) for p in game["parkings"]]
                           + [Polygon(a["pts"]).buffer(0).buffer(1.5) for a in game["areas"] if a["kind"] in ("park", "playground", "cemetery", "forest", "water") or a["kind"].startswith("pitch")]
                           + [LineString(b["pts"]).buffer(3.5) for b in game["barriers"] if len(b["pts"]) > 1])

    edge = Near([LineString(r["pts"]).buffer(r["width"] / 2 + 1.1 if r["drivable"] else 1.1) for r in game["roads"]])

    # Built-up share and use of every parcel
    built = [[(k, P[i].intersection(B[k]).area) for k in BT.query(P[i])] for i in range(len(P))]
    covered = [sum(a for _, a in v) for v in built]
    civic = [any(kinds[k] in PUBLIC_KINDS and a > 0.3 * B[k].area for k, a in v) for v in built]
    house = [any(kinds[k] == "house" and a > 12 for k, a in v) for v in built]

    # Public ground: parcels a street runs through, and the verges beside them
    streets = STRtree([LineString(r["pts"]) for r in drive])
    pub = [False] * len(P)
    for i, p in enumerate(P):
        run = sum(streets.geometries[k].intersection(p).length for k in streets.query(p))
        if run > 8 and covered[i] < 0.12 * p.area and (run > 0.5 * math.sqrt(p.area) or run > 60):
            pub[i] = True
    edges = {}
    for i, p in enumerate(P):
        for j in T.query(p):
            if j <= i:
                continue
            g = [s for s in lines(p.boundary.intersection(P[j].boundary)) if s.length > 0.05]
            if g:
                edges[(i, int(j))] = g
    near = {}
    for (i, j), g in edges.items():
        ln = sum(s.length for s in g)
        near.setdefault(i, []).append((j, ln))
        near.setdefault(j, []).append((i, ln))
    # Outside Gajary a house and the garden before it are often two plots. Such a garden lies along the street like a verge, but it ends at the wall of one
    # single house; taken for a verge it lost its fence, and the house got one at its wall (found in Lamač and Dúbravka with Street View)
    yard = [False] * len(P)
    if gardens:
        for i, p in enumerate(P):
            walls = [ln for j, ln in near.get(i, []) if house[j] and covered[j] > 0.5 * P[j].area and ln > 3]
            yard[i] = not pub[i] and len(walls) == 1 and p.area < 1500 and walls[0] > 0.08 * p.length
    for _ in range(3):
        for i, p in enumerate(P):
            if pub[i] or yard[i] or covered[i] > 0.04 * p.area:
                continue
            beside = sum(ln for j, ln in near.get(i, []) if pub[j])
            homes = sum(1 for j, _ in near.get(i, []) if house[j] or covered[j] > 40)
            if beside > 0.3 * p.length and (homes >= 3 or 2 * p.area / p.length < 3.2):
                pub[i] = True

    reach = [any(pub[j] for j, _ in near.get(i, [])) for i in range(len(P))]
    blds = Near(B)
    PT = Near([b for b, k in zip(B, kinds) if k in PUBLIC_KINDS])
    out = []

    def street_of(x, z):
        k = NT.nearest(Point(x, z))
        return named[k]["name"], NL[k].distance(Point(x, z)), NL[k]

    stats = {"front": 0.0, "side": 0.0, "back": 0.0}
    todo, scores = [], []
    for (i, j), g in edges.items():
        front = pub[i] != pub[j]
        if pub[i] and pub[j]:
            continue
        own = [k for k in (i, j) if not pub[k]]
        if any(civic[k] for k in own) and (front or civic[i] and civic[j]):
            continue
        if all(P[k].area > 6000 for k in own):
            continue
        # The outline of a house on its own small parcel is a wall, not a fence
        tight = any(covered[k] > 0.5 * P[k].area and P[k].area < 700 for k in own)
        if tight and any(civic[k] for k in own):
            continue
        # One plot or two? A yard and the garden behind it often belong together; then the photo decides.
        one = not front and reach[i] != reach[j]
        m = linemerge(MultiLineString(g)) if len(g) > 1 else g[0]
        for s in lines(m):
            c = s.interpolate(0.5, normalized=True)
            name, d, _ = street_of(c.x, c.y)
            if d > 170 or not blds.around(s, 45) or front and any(b.distance(s) < 6 for b in PT.around(s, 6)):
                continue
            todo.append((0 if front else 1, -s.length, s, one, tight, front, name))
    if west is not None:
        todo = [t for t in todo if t[2].interpolate(0.5, normalized=True).x < west]
    todo.sort(key=lambda t: t[:2])
    covered_lines, lawns = Grid(), Grid()
    for _, _, s, one, tight, front, name in todo:
        rest = keep_out.cut(set_back(s.simplify(0.12), edge, street_of) if front and gardens else s.simplify(0.12))
        rest = blds.cut(rest, 2.2 if tight and not front else 0.45)
        pieces = lines(rest)
        if front:
            pieces = [t for q in pieces for t in off_the_wall(q, street_of, BT, B, kinds, lawns)]
        elif pieces:
            # Fences between plots stop at the house line where the ground in front is open
            pieces = [t for q in pieces for t in lines(lawns.cut(q))]
        for q in pieces:
            if q.length < (0.7 if front else 2.0):
                continue
            # A second line close beside one already set (narrow strips between two plots)
            close = [] if front else covered_lines.close(q, 1.6)
            if close and q.difference(unary_union(close).buffer(1.6)).length < 0.35 * q.length:
                continue
            pts = [tuple(c) for c in q.coords]
            if not front:
                # A line inside one yard, along the street: only if the photo shows it
                parts = []
                for a, b in zip(pts, pts[1:]):
                    ln = math.dist(a, b)
                    mx, mz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
                    _, d, road = street_of(mx, mz)
                    r = road.interpolate(road.project(Point(mx, mz)))
                    out_x, out_z = (r.x - mx) / max(d, 0.1), (r.y - mz) / max(d, 0.1)
                    across = abs((b[0] - a[0]) * out_x + (b[1] - a[1]) * out_z) / max(ln, 0.01) < 0.55
                    ok = True
                    if one and across and d < 60:
                        line, step = visible(photo, a, b) if ln > 1.5 else (0, 0)
                        ok = line > 0.75 or step > 1.0
                    parts.append(ok)
                k = 0
                while k < len(parts):
                    if not parts[k]:
                        k += 1
                        continue
                    e = k
                    while e < len(parts) and parts[e]:
                        e += 1
                    run = LineString(pts[k:e + 1])
                    if run.length >= 2:
                        emit(out, covered_lines, run, None, None, name, blds, keep_out)
                        stats["side"] += run.length
                    k = e
                continue
            # Street side: is there a house behind it, set back from the street?
            c = q.interpolate(0.5, normalized=True)
            _, _, road = street_of(c.x, c.y)
            w = road.interpolate(road.project(c))
            ln = math.hypot(c.x - w.x, c.y - w.y) or 1
            nx, nz = (c.x - w.x) / ln, (c.y - w.y) / ln
            hits, deep = 0, []
            for t in (0.2, 0.35, 0.5, 0.65, 0.8):
                e = q.interpolate(t, normalized=True)
                ray = LineString([(e.x + nx * 1.6, e.y + nz * 1.6), (e.x + nx * 15, e.y + nz * 15)])
                far = [B[k].distance(Point(e)) for k in BT.query(ray) if kinds[k] == "house" and B[k].intersects(ray)]
                hits += bool(far)
                deep += [min(far)] if far else []
            low = q.length > 6 and hits >= 2
            if low:
                # Lawns in front of newer houses are often open: a fence shows as a thin line in the photo
                a = [visible(photo, (u.x, u.y), (v.x, v.y))[0] for u, v in ((q.interpolate(t), q.interpolate(min(q.length, t + 3))) for t in np.arange(0, q.length - 2, 3))]
                score = float(np.median(a))
                scores.append((round(score, 2), name, round(c.x), round(c.y), round(float(np.median(deep)), 1), [[round(x, 1), round(z, 1)] for x, z in q.coords]))
                if score < SHOWS.get(name, SHOWS_ELSEWHERE):
                    stats["open"] = stats.get("open", 0) + q.length
                    lawns.add(q.buffer(float(np.median(deep)) + 0.8))
                    continue
            gate = driveway(photo, q) if q.length > 3.4 else None
            emit(out, covered_lines, q, "low" if low else "high", gate, name, blds, keep_out)
            stats["front"] += q.length
    if os.environ.get("SCORES"):
        json.dump(scores, open(os.environ["SCORES"], "w"))
    if west is not None:
        middle = lambda f: (f["pts"][0][0] + f["pts"][-1][0]) / 2
        with open(FENCES, encoding="utf-8") as f:
            stored = [f for f in json.load(f) if middle(f) >= west]
        print(len(stored), "stored fence lines kept")
        out = stored + [f for f in out if middle(f) < west]
    with open(FENCES, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(len(out), "fence lines", {k: round(v) for k, v in stats.items()}, "public parcels", sum(pub), "gates", sum("gate" in o for o in out))


def off_the_wall(q, street_of, BT, B, kinds, lawns):
    """Where a house stands right behind the boundary its own wall is the street front: keep only the rest."""
    n = max(2, int(q.length / 0.4))
    keep = []
    for k in range(n):
        c = q.interpolate((k + 0.5) / n, normalized=True)
        _, d, road = street_of(c.x, c.y)
        w = road.interpolate(road.project(c))
        ln = math.hypot(c.x - w.x, c.y - w.y) or 1
        ray = LineString([(c.x, c.y), (c.x + (c.x - w.x) / ln * 3.2, c.y + (c.y - w.y) / ln * 3.2)])
        hit = [B[i].distance(c) for i in BT.query(ray) if kinds[i] != "shed" and B[i].intersects(ray)]
        keep.append(not hit)
        if hit and min(hit) > 0.5:
            lawns.add(c.buffer(min(hit) + 0.1))
    out, k = [], 0
    while k < n:
        e = k
        while e < n and keep[e]:
            e += 1
        if e > k:
            out.append(substring(q, k / n, e / n, normalized=True))
        k = e + 1
    return [g for g in out if g.geom_type == "LineString"]


def set_back(q, edge, street_of, most=1.7):
    """Streets and pavements are mapped to a metre or so: a boundary that lies just inside one moves back to its edge, and is not lost."""
    n = max(1, int(q.length))
    push = 0.0
    for k in range(n + 1):
        c = q.interpolate(k / n, normalized=True)
        _, _, road = street_of(c.x, c.y)
        w = road.interpolate(road.project(c))
        ln = math.hypot(c.x - w.x, c.y - w.y) or 1
        t = 0.0
        while t <= most and edge.around(Point(c.x + (c.x - w.x) / ln * t, c.y + (c.y - w.y) / ln * t), 0):
            t += 0.2
        # Where a street or a path runs through, no step aside helps
        if t <= most:
            push = max(push, t)
    if not push:
        return q
    out = []
    for x, z in q.coords:
        _, _, road = street_of(x, z)
        w = road.interpolate(road.project(Point(x, z)))
        ln = math.hypot(x - w.x, z - w.y) or 1
        out.append((x + (x - w.x) / ln * push, z + (z - w.y) / ln * push))
    return LineString(out)


def driveway(photo, q):
    """The least green three metres along the street side, looking at the ground on both sides."""
    best = None
    for t in np.arange(1.7, q.length - 1.65, 0.5) if q.length > 4 else [q.length / 2]:
        c, e = q.interpolate(t), q.interpolate(min(q.length, t + 0.4))
        s = q.interpolate(max(0, t - 0.4))
        dx, dz = e.x - s.x, e.y - s.y
        ln = math.hypot(dx, dz) or 1
        dx, dz = dx / ln, dz / ln
        l, o = np.meshgrid(np.arange(-1.3, 1.31, 0.4), np.concatenate([np.arange(-3.4, -0.5, 0.4), np.arange(0.6, 3.5, 0.4)]))
        rgb = photo.at(c.x + dx * l - dz * o, c.y + dz * l + dx * o)
        green = rgb[..., 1] - (rgb[..., 0] + rgb[..., 2]) / 2
        # Both halves have to be passable
        k = max(np.median(green[o < 0]), np.median(green[o > 0])) - 0.04 * np.median(rgb)
        if best is None or k < best[0]:
            best = (float(k), float(t))
    return round(best[1], 1)


def emit(out, covered_lines, q, front, gate, name, blds, keep_out):
    pts = [list(c) for c in q.coords]
    # Close the last step to the house wall
    for end in (0, -1):
        p = Point(pts[end])
        host = min(blds.around(p, 3.4 if front else 1.7), key=lambda b: b.distance(p), default=None)
        d = host.distance(p) if host is not None else 0
        if d > 0.05:
            w = nearest_points(host, p)[0]
            step = LineString([p, w])
            if not keep_out.around(step, 0):
                if end == 0:
                    pts.insert(0, [w.x, w.y])
                    if gate is not None:
                        gate = round(gate + d, 1)
                else:
                    pts.append([w.x, w.y])
    f = {"pts": [[round(x, 2), round(z, 2)] for x, z in pts]}
    if front:
        f["s"] = name
        f["front"] = front
        if gate is not None:
            f["gate"] = gate
    out.append(f)
    covered_lines.add(q)


if __name__ == "__main__":
    if sys.argv[1:2] == ["extract"]:
        extract(sys.argv[2])
    elif sys.argv[1:2] == ["fences"]:
        fences(sys.argv[2], sys.argv[3], float(sys.argv[4]) if len(sys.argv) > 4 else None)
    else:
        print(__doc__)
