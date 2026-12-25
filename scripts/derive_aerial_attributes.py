#!/usr/bin/env python3
"""
Derive per-building roof attributes and real tree positions for Gajary from the same
ESRI World Imagery layer the game shows as its ground (zoom 18, ~0.4 m/px).

Output: scripts/gajary_aerial_attributes.json, consumed by build_gajary_map.py
  roofs: { building_id: {"c": "#rrggbb", "flat": 0|1, "ridge": 0|1} }
         ridge 0 = along the long footprint axis, 1 = across it
  trees: [[x, z, crown_radius_m], ...]

Needs: pillow numpy shapely (~15 s with cached tiles).   Usage: derive_aerial_attributes.py [tile_cache_dir] [only trees west of x]
"""
import concurrent.futures as cf
import json
import math
import os
import sys
import time
import urllib.request

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from shapely.geometry import LineString, Polygon

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser("~/.cache/gajary-aerial")
MAP = os.path.join(HERE, "../public/data/gajary-map.json")
OUT = os.path.join(HERE, "gajary_aerial_attributes.json")
# With a second argument, e.g. -818, only trees west of that line are written, to gajary_trees_west.json:
# the rest of the village keeps the trees that were checked against it.
WEST = float(sys.argv[2]) if len(sys.argv) > 2 else None
URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
Z = 18
WORLD = 2 ** Z * 256

data = json.load(open(MAP, encoding="utf-8"))
m = data["meta"]
b = dict(m["bounds"])
if len(sys.argv) > 2:
    b["maxX"] = float(sys.argv[2]) + 60
    data["buildings"] = [x for x in data["buildings"] if x["cx"] < b["maxX"]]


def to_px(x, z):
    lat = math.radians(m["lat0"] - z / m["metersPerDeg"])
    lon = m["lon0"] + x / (m["metersPerDeg"] * m["cosLat"])
    return (lon + 180) / 360 * WORLD, (1 - math.asinh(math.tan(lat)) / math.pi) / 2 * WORLD


X0, Y0 = (int(v // 256) for v in to_px(b["minX"] - 40, b["minZ"] - 40))
X1, Y1 = (int(v // 256) for v in to_px(b["maxX"] + 40, b["maxZ"] + 40))
MPP = 1 / (to_px(1, 0)[0] - to_px(0, 0)[0])


def img_px(p):
    u, v = to_px(*p)
    return u - X0 * 256, v - Y0 * 256


def img_to_world(u, v):
    ox, oy = img_px((0, 0))
    return (u - ox) * MPP, (v - oy) * MPP


def tile(t):
    f = os.path.join(CACHE, f"z{Z}_{t[0]}_{t[1]}.jpg")
    for attempt in range(3):
        if os.path.exists(f):
            break
        try:
            raw = urllib.request.urlopen(URL.format(z=Z, y=t[1], x=t[0]), timeout=10).read()
            with open(f, "wb") as fh:
                fh.write(raw)
        except OSError:
            time.sleep(0.5)
    return t, Image.open(f).convert("RGB")


def mosaic():
    os.makedirs(CACHE, exist_ok=True)
    tiles = [(x, y) for x in range(X0, X1 + 1) for y in range(Y0, Y1 + 1)]
    im = Image.new("RGB", ((X1 - X0 + 1) * 256, (Y1 - Y0 + 1) * 256))
    with cf.ThreadPoolExecutor(8) as ex:
        for t, part in ex.map(tile, tiles):
            im.paste(part, ((t[0] - X0) * 256, (t[1] - Y0) * 256))
    return im


def pixels(arr, poly):
    """RGB samples inside a world-space polygon, with their world coordinates."""
    pts = [img_px(p) for p in poly.exterior.coords]
    u0, v0 = (int(min(c)) for c in zip(*pts))
    u1, v1 = (int(max(c)) + 2 for c in zip(*pts))
    mask = Image.new("1", (u1 - u0, v1 - v0))
    ImageDraw.Draw(mask).polygon([(u - u0, v - v0) for u, v in pts], fill=1)
    vv, uu = np.nonzero(np.array(mask))
    wx, wz = img_to_world(uu + u0 + 0.5, vv + v0 + 0.5)
    return arr[vv + v0, uu + u0], wx, wz


def main():
    im = mosaic()
    arr = np.asarray(im, dtype=np.float32)

    roofs = {}
    for bd in data["buildings"]:
        poly = Polygon(bd["pts"]).buffer(0)
        inner = poly.buffer(-0.7)
        if inner.is_empty or inner.geom_type != "Polygon":
            inner = poly if poly.geom_type == "Polygon" else poly.convex_hull
        px, wx, wz = pixels(arr, inner)
        if len(px) < 6:
            continue
        lum = px @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
        # The sunlit part carries the material colour; the shaded slope only darkens it.
        lit = px[lum >= np.percentile(lum, 45)]
        col = np.median(lit, axis=0)

        rect = poly.minimum_rotated_rectangle
        c = list(rect.exterior.coords)
        e0 = np.array(c[1]) - np.array(c[0])
        e1 = np.array(c[2]) - np.array(c[1])
        long_, short = (e0, e1) if np.hypot(*e0) >= np.hypot(*e1) else (e1, e0)
        ratio = np.hypot(*long_) / max(np.hypot(*short), 0.1)
        cx, cz = rect.centroid.coords[0]

        def split(axis):
            """Luminance step between the two halves either side of a ridge along `axis`."""
            n = np.array([-axis[1], axis[0]]) / np.hypot(*axis)
            s = (wx - cx) * n[0] + (wz - cz) * n[1]
            lo, hi = lum[s < -0.6], lum[s > 0.6]
            return abs(np.median(lo) - np.median(hi)) if len(lo) > 4 and len(hi) > 4 else 0.0

        along, across = split(long_), split(short)
        sat = (col.max() - col.min()) / max(col.max(), 1)
        spread = np.percentile(lum, 85) - np.percentile(lum, 15)
        # Flat felt/concrete/sheet roofs: grey, bright or uniform, and no lit/shaded halves.
        flat = sat < 0.16 and max(along, across) < 9 and (spread < 42 or col.mean() > 165)
        ridge = 1 if ratio < 1.35 and across > along * 1.8 and across > 14 else 0
        roofs[str(bd["id"])] = {
            "c": "#%02x%02x%02x" % tuple(int(v) for v in col),
            "flat": int(flat),
            "ridge": ridge,
        }

    # Trees: dark, textured green. Fields and lawns are green too but smooth and brighter.
    small = im.filter(ImageFilter.GaussianBlur(3))
    s = np.asarray(small, dtype=np.float32)
    lum = s.mean(axis=2)
    green = s[..., 1] - (s[..., 0] + s[..., 2]) / 2
    raw = arr.mean(axis=2)
    dev = np.asarray(
        Image.fromarray(np.clip(np.abs(raw - lum) * 4, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4)),
        dtype=np.float32,
    ) / 4
    score = np.where((green > 8) & (lum < 74) & (dev > 4.5), green + dev * 1.5 + (82 - lum) * 0.25, 0)

    # Rasterise everything a tree cannot stand on, so exclusion is a single array lookup.
    ban = Image.new("L", im.size)
    dr = ImageDraw.Draw(ban)

    def fill(shape):
        for g in getattr(shape, "geoms", [shape]):
            if not g.is_empty:
                dr.polygon([img_px(p) for p in g.exterior.coords], fill=1)

    for x in data["buildings"]:
        fill(Polygon(x["pts"]).buffer(1.2))
        # Shadows fall north in this imagery and read as dark green: skip the shaded strip.
        for dz in (-2.5, -5.0):
            fill(Polygon([(px, pz + dz) for px, pz in x["pts"]]).buffer(0.8))
    for r in data["roads"]:
        if r["drivable"]:
            fill(LineString(r["pts"]).buffer(r["width"] / 2 + 2.4))
    for w in data["waterways"]:
        fill(LineString(w["pts"]).buffer(2.5))
    for a in data["areas"]:
        if a["kind"].startswith("pitch") or a["kind"] == "water":
            fill(Polygon(a["pts"]).buffer(0))
    score[np.asarray(ban) > 0] = 0

    # Local maxima on a lightly dithered 16-bit-ish score; MaxFilter window = minimum tree spacing.
    rng = np.random.default_rng(484666)
    q = Image.fromarray((score + (score > 0) * rng.random(score.shape) * 0.5).astype(np.float32))
    half = q.resize((im.width // 2, im.height // 2), Image.NEAREST)  # 0.8 m cells
    ha = np.asarray(half)
    peak = ha.copy()
    for dy in range(-3, 4):
        for dx in range(-3, 4):
            peak = np.maximum(peak, np.roll(ha, (dy, dx), (0, 1)))
    cover = np.asarray(
        Image.fromarray(((ha > 0) * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(4)), dtype=np.float32
    ) / 255
    vv, uu = np.nonzero((ha > 0) & (ha == peak) & (cover > 0.5))
    trees = []
    for v, u in zip(vv, uu):
        x, z = img_to_world(u * 2 + 1, v * 2 + 1)
        if b["minX"] <= x <= b["maxX"] and b["minZ"] <= z <= b["maxZ"]:
            trees.append([round(float(x), 1), round(float(z), 1), round(float(1.1 + cover[v, u] * 1.6), 1)])

    if WEST is not None:
        trees = [t for t in trees if t[0] < WEST]
        with open(os.path.join(HERE, "gajary_trees_west.json"), "w", encoding="utf-8") as fh:
            json.dump({"source": "ESRI World Imagery z18", "trees": trees}, fh, separators=(",", ":"))
        print(f"{len(trees)} trees west of {WEST}")
        return
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump({"source": "ESRI World Imagery z18", "roofs": roofs, "trees": trees}, fh, separators=(",", ":"))
    print(f"roofs {len(roofs)} flat {sum(r['flat'] for r in roofs.values())} "
          f"cross-ridge {sum(r['ridge'] for r in roofs.values())} trees {len(trees)}")


if __name__ == "__main__":
    main()
