"""Where one drives or walks from the street into a building, read off the aerial photo.

    uv run --with pillow --with numpy --with shapely scripts/derive_ways_in.py [--draw OUT.png X0 Z0 X1 Z1]

Before every wall that looks on a street (`front` in the game map) the ground between wall and carriageway is sampled in columns of 0.25 m. Grass is green, a
driveway or a garden path is not. A column counts as paved when hardly any of it is green all the way to the road. What comes out, per wall:
runs of paved ground as [from, to] in metres from the first corner, and the share of the wall with paved ground before it. Nothing about doors is decided here,
that is done by `ways_in` in build_gajary_map.py. Written to gajary_ways_in.json.

Photo: Esri World Imagery, zoom 19, which here is the state orthophoto (GKU, NLC) of 2020-08-22, 0.25 m a pixel (0.2 m after projection)."""
import concurrent.futures as cf
import io
import json
import math
import os
import sys
import urllib.request

import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree

HERE = os.path.dirname(os.path.abspath(__file__))
MAP = os.path.join(HERE, "..", "public", "data", "gajary-map.json")
OUT = os.path.join(HERE, "gajary_ways_in.json")
CACHE = os.environ.get("GAJARY_TILES", os.path.join(os.path.expanduser("~"), ".cache", "gajary-tiles"))
LAT0, LON0, COS, MPD, ZOOM = 48.46667, 16.92399, 0.66305562, 111320.0, 19
URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{}/{}/{}"
STEP = 0.25
FAR = 14.0      # a wall further from the carriageway has a front garden, and its drive bends
GREEN = 0.035   # (2G - R - B) / (R + G + B): lawns there score 0.05 to 0.2, asphalt, concrete and gravel -0.06 to 0.03


def tile_of(x, z):
    n = 2 ** ZOOM
    lat = np.radians(LAT0 - np.asarray(z) / MPD)
    return (LON0 + np.asarray(x) / (MPD * COS) + 180) / 360 * n, (1 - np.arcsinh(np.tan(lat)) / math.pi) / 2 * n


def fetch(t):
    path = os.path.join(CACHE, f"{ZOOM}-{t[0]}-{t[1]}.jpg")
    if not os.path.exists(path):
        with urllib.request.urlopen(URL.format(ZOOM, t[1], t[0]), timeout=30) as r:
            data = r.read()
        with open(path, "wb") as f:
            f.write(data)
    return t, np.asarray(Image.open(path).convert("RGB"))


class Photo:
    def __init__(self, points):
        os.makedirs(CACHE, exist_ok=True)
        u, v = tile_of(points[:, 0], points[:, 1])
        with cf.ThreadPoolExecutor(8) as pool:
            self.tiles = dict(pool.map(fetch, sorted({(int(a), int(b)) for a, b in zip(u, v)})))

    def at(self, x, z):
        u, v = tile_of(x, z)
        out = np.zeros(u.shape + (3,), np.float32)
        for k in np.ndindex(u.shape):
            t = self.tiles[int(u[k]), int(v[k])]
            out[k] = t[int(v[k] % 1 * 256), int(u[k] % 1 * 256)]
        return out


def grid(b, i, roads, tree):
    """Points before a wall: columns along it, rows from 0.8 m out to the edge of the carriageway."""
    pts = b["pts"]
    a, q = pts[i], pts[(i + 1) % len(pts)]
    turn = 1 if sum(p[0] * r[1] - r[0] * p[1] for p, r in zip(pts, pts[1:] + pts[:1])) > 0 else -1
    ln = math.dist(a, q)
    dx, dz = (q[0] - a[0]) / ln, (q[1] - a[1]) / ln
    nx, nz = dz * turn, -dx * turn
    m = Point((a[0] + q[0]) / 2, (a[1] + q[1]) / 2)
    ray = LineString([m, (m.x + nx * 26, m.y + nz * 26)])
    hits = [ray.intersection(roads[k][0]).distance(m) - roads[k][1] / 2 for k in tree.query(ray, predicate="intersects")]
    if not hits or not 1.4 < min(hits) < FAR:
        return None
    s, o = np.arange(STEP / 2, ln, STEP), np.arange(0.8, min(hits) - 0.2, STEP)
    s, o = np.meshgrid(s, o)
    return a[0] + dx * s + nx * o, a[1] + dz * s + nz * o


def runs(paved):
    out, k = [], 0
    while k < len(paved):
        e = k
        while e < len(paved) and paved[e]:
            e += 1
        if e - k >= 3:
            out.append([round(k * STEP, 2), round(e * STEP, 2)])
        k = e + 1
    return out


def main(draw):
    with open(MAP, encoding="utf-8") as f:
        game = json.load(f)
    roads = [(LineString(r["pts"]), r["width"]) for r in game["roads"] if r["drivable"] and r["name"] and len(r["pts"]) > 1]
    tree = STRtree([r[0] for r in roads])
    walls = [(b, i, g) for b in game["buildings"] for i in b.get("front", []) for g in [grid(b, i, roads, tree)] if g]
    photo = Photo(np.concatenate([np.stack([g[0].ravel(), g[1].ravel()], 1) for _, _, g in walls]))
    out, seen = {}, []
    for b, i, (x, z) in walls:
        rgb = photo.at(x, z)
        index = (2 * rgb[..., 1] - rgb[..., 0] - rgb[..., 2]) / (rgb.sum(-1) + 1)
        # Neighbouring columns steady each other; a fifth of a column may be green: weeds, a branch hanging in
        share = (index > GREEN).mean(0)
        paved = np.array([np.median(share[max(0, k - 1):k + 2]) for k in range(len(share))]) < 0.2
        out.setdefault(str(b["id"]), []).append([i, round(float(paved.mean()), 2), runs(paved)])
        seen.append((x, z, paved))
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("{\n" + ",\n".join(f'"{k}": {json.dumps(v, separators=(",", ":"))}' for k, v in out.items()) + "\n}\n")
    print(len(walls), "walls,", sum(len(w[2]) for v in out.values() for w in v), "runs of paved ground,", sum(w[1] > 0.75 for v in out.values() for w in v), "walls with nothing but paving before them")
    if draw:
        picture(draw, game, seen)


def picture(args, game, seen):
    name, (x0, z0, x1, z1) = args[0], map(float, args[1:5])
    (u0, u1), (v0, v1) = tile_of(np.array([x0, x1]), np.array([z0, z1]))
    im = Image.new("RGB", (int((u1 - u0) * 768), int((v1 - v0) * 768)))
    for a in range(int(u0), int(u1) + 1):
        for c in range(int(v0), int(v1) + 1):
            im.paste(Image.fromarray(fetch((a, c))[1]).resize((768, 768)), (int((a - u0) * 768), int((c - v0) * 768)))
    d = ImageDraw.Draw(im)
    px = lambda x, z: tuple((t - o) * 768 for t, o in zip(tile_of(x, z), (u0, v0)))
    for b in game["buildings"]:
        if x0 < b["cx"] < x1 and z0 < b["cz"] < z1:
            d.polygon([px(*p) for p in b["pts"]], outline=(255, 255, 0))
            d.text(px(b["cx"], b["cz"]), b["num"] or str(b["id"])[-5:], fill=(255, 255, 0))
    for x, z, paved in seen:
        if x0 < x[0, 0] < x1 and z0 < z[0, 0] < z1:
            for k, p in enumerate(paved):
                d.line([px(x[0, k], z[0, k]), px(x[-1, k], z[-1, k])], fill=(255, 40, 40) if p else (60, 255, 60))
    im.save(name)


if __name__ == "__main__":
    main(sys.argv[2:] if sys.argv[1:2] == ["--draw"] else None)
