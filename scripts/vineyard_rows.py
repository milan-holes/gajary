#!/usr/bin/env python3
"""Which way the rows of a vineyard run, read from the aerial photo.

Rows of vines are dark stripes two to three metres apart. The gradients of the picture stand square to them, so the main direction of all gradients inside a
vineyard (its structure tensor) is the direction across the rows. `sure` tells how clearly one direction wins: 0 none, 1 all of them.

    uv run --with numpy --with pillow --with shapely scripts/vineyard_rows.py raca

Writes scripts/places/<id>_rows.json, a list of {x, z, yaw, sure} by the middle of each piece of a vineyard. build_place.py puts it into the map.
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import Polygon, shape

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_place as bp  # noqa: E402

Z = 18
WORLD = 2 ** Z * 256
CACHE = os.environ.get("AERIAL_CACHE", os.path.expanduser("~/.cache/gajary-aerial"))


def to_px(x, z):
    lat, lon = math.radians(bp.LAT0 - z / bp.K), bp.LON0 + x / (bp.K * bp.COS)
    return (lon + 180) / 360 * WORLD, (1 - math.asinh(math.tan(lat)) / math.pi) / 2 * WORLD


def picture(box):
    """Grey picture of a box in pixels, from the tiles build_place.py aerial has left in the cache. Missing ones stay black and are not counted."""
    u0, v0, u1, v1 = (math.floor(box[0]), math.floor(box[1]), math.ceil(box[2]), math.ceil(box[3]))
    im, have = Image.new("L", (u1 - u0, v1 - v0)), Image.new("L", (u1 - u0, v1 - v0))
    for tx in range(u0 // 256, u1 // 256 + 1):
        for ty in range(v0 // 256, v1 // 256 + 1):
            f = os.path.join(CACHE, f"z{Z}_{tx}_{ty}.jpg")
            if os.path.exists(f):
                im.paste(Image.open(f).convert("L"), (tx * 256 - u0, ty * 256 - v0))
                have.paste(255, (tx * 256 - u0, ty * 256 - v0, tx * 256 - u0 + 256, ty * 256 - v0 + 256))
    return np.asarray(im, dtype=float), np.asarray(have) > 0, (u0, v0)


def rows(ident):
    out = []
    for u in bp.load(bp.at(ident, "_overture"))["use"]:
        if u["class"] != "vineyard":
            continue
        for p in bp.parts(shape(u["g"]), "Polygon"):
            inner = p.buffer(-3)
            if p.area < 150 or inner.is_empty:
                continue
            a, b = to_px(p.bounds[0], p.bounds[1]), to_px(p.bounds[2], p.bounds[3])
            grey, have, (u0, v0) = picture((a[0], a[1], b[0], b[1]))
            mask = Image.new("L", (grey.shape[1], grey.shape[0]))
            for q in bp.parts(inner, "Polygon"):
                ImageDraw.Draw(mask).polygon([(x - u0, y - v0) for x, y in (to_px(*c) for c in q.exterior.coords)], fill=1)
            on = (np.asarray(mask) > 0) & have
            if on.sum() < 200:
                continue
            gy, gx = np.gradient(grey)
            # The edge of a lane or a hut is one strong line: cut off, or it would outvote a hundred rows
            size = np.hypot(gx, gy)
            k = np.minimum(1, np.percentile(size[on], 70) / np.maximum(size, 1e-6))
            gx, gy = (gx * k)[on], (gy * k)[on]
            xx, yy, xy = (gx * gx).sum(), (gy * gy).sum(), (gx * gy).sum()
            across = 0.5 * math.atan2(2 * xy, xx - yy)
            m = p.centroid
            # Along the rows, as a way of looking in the game: 0 is along z, and a row has no front
            out.append({"x": round(m.x, 1), "z": round(m.y, 1), "yaw": round(math.atan2(-math.sin(across), math.cos(across)) % math.pi, 3), "sure": round(math.hypot(xx - yy, 2 * xy) / (xx + yy), 2)})
    return out


if __name__ == "__main__":
    for one in sys.argv[1:]:
        found = rows(one)
        with open(bp.at(one, "_rows"), "w", encoding="utf-8") as fh:
            json.dump(found, fh)
        print(one, len(found), "pieces, unclear:", sum(1 for f in found if f["sure"] < 0.15))
