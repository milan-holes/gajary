#!/usr/bin/env python3
"""
Height of the ground of a place, for the hills of the game: writes scripts/places/<id>_terrain.json, which build_place.py puts into the map.

    uv run --with shapely --with numpy --with pillow --with pyproj scripts/build_terrain.py stare-mesto <folder with the lidar squares>

Measured: below every roof the state lidar gives the height of its top above the sea and above the ground; the difference is the ground beside the house (ÚGKK SR, traced by Freemap).
Between the houses a coarser model fills in (Terrarium tiles of Mapzen/AWS, zoom 14), moved to fit the measured points around it: **estimated**, to some two metres.
The level of the Danube is the lowest part of that model within its outline.
`waters` of a place are [x, z, metres above the sea], a point in a water and its published level, where there is more than one: a reservoir stands above the river below its dam, and
above the land behind its banks.
`heights` of a place are single points [x, z, metres above the sea] for what that model is too coarse for, such as the rock of a castle; each pulls the ground within some 25 m.
"""

import io
import json
import math
import os
import re
import sys
import urllib.request

import numpy as np
from PIL import Image
from pyproj import Transformer
from shapely import contains_xy, distance, points
from shapely.geometry import Point, shape
from shapely.ops import unary_union

from overture import COS, K, LAT0, LON0

HERE = os.path.dirname(os.path.abspath(__file__))
at = lambda ident, what: os.path.join(HERE, "places", f"{ident}{what}.json")
STEP, MARGIN, ZOOM = 16, 320, 14
BANK = 26
TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"


def coarse(X, Z):
    """The coarse model at these points."""
    n = 2 ** ZOOM * 256
    u = (LON0 + X / (K * COS) + 180) / 360 * n
    v = (1 - np.arcsinh(np.tan(np.radians(LAT0 - Z / K))) / math.pi) / 2 * n
    tx0, ty0, tx1, ty1 = (int(q // 256) for q in (u.min() - 1, v.min() - 1, u.max() + 1, v.max() + 1))
    big = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256))
    for tx in range(tx0, tx1 + 1):
        for ty in range(ty0, ty1 + 1):
            with urllib.request.urlopen(TILES.format(z=ZOOM, x=tx, y=ty), timeout=30) as r:
                px = np.asarray(Image.open(io.BytesIO(r.read())).convert("RGB"), dtype=float)
            big[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = px[..., 0] * 256 + px[..., 1] + px[..., 2] / 256 - 32768
    u, v = u - tx0 * 256 - 0.5, v - ty0 * 256 - 0.5
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    f, g = u - i, v - j
    return (big[j, i] * (1 - f) + big[j, i + 1] * f) * (1 - g) + (big[j + 1, i] * (1 - f) + big[j + 1, i + 1] * f) * g


def measured(folder, x0, z0, x1, z1):
    grid, out = Transformer.from_crs(8353, 4326, always_xy=True), []
    for name in sorted(os.listdir(folder)):
        if not re.search(r"-?\d+_-?\d+\.geojson$", name):
            continue
        with open(os.path.join(folder, name), encoding="utf-8") as f:
            feats = [q for q in json.load(f)["features"] if q["geometry"]["type"] == "Polygon" and q["properties"].get("z_max") and (q["properties"].get("height") or 0) >= 1.8]
        mid = np.array([np.mean(q["geometry"]["coordinates"][0], axis=0)[:2] for q in feats])
        lon, lat = grid.transform(mid[:, 0], mid[:, 1])
        x, z = (lon - LON0) * K * COS, (LAT0 - lat) * K
        h = np.array([q["properties"]["z_max"] - q["properties"]["height"] for q in feats])
        keep = (x > x0) & (x < x1) & (z > z0) & (z < z1)
        out.append(np.c_[x, z, h][keep])
    return np.concatenate(out)


def blur(a, w, sigma):
    """Weighted mean of the neighbours, by separate passes."""
    r = int(3 * sigma) + 1
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    def both(m):
        for axis in (0, 1):
            m = np.apply_along_axis(lambda q: np.convolve(np.pad(q, r, mode="edge"), k, mode="valid"), axis, m)
        return m
    return both(a * w), both(w)


def main(ident, folder):
    with open(at(ident, ""), encoding="utf-8") as f:
        conf = json.load(f)
    x0, z0, x1, z1 = conf["bounds"]
    x0, z0, x1, z1 = (math.floor((x0 - MARGIN) / STEP) * STEP, math.floor((z0 - MARGIN) / STEP) * STEP, math.ceil((x1 + MARGIN) / STEP) * STEP, math.ceil((z1 + MARGIN) / STEP) * STEP)
    X, Z = np.meshgrid(np.arange(x0, x1 + 1, STEP, dtype=float), np.arange(z0, z1 + 1, STEP, dtype=float))
    # Smoothed: it shows blocks of flats as hills and steps between its tiles
    base = blur(coarse(X, Z), np.ones_like(X), 2.5)
    base = base[0] / base[1]
    own = measured(folder, x0, z0, x1, z1)
    off = own[:, 2] - coarse(own[:, 0], own[:, 1])
    # Roofs over ramps, courtyards below the street and errors of the trace: whoever stands alone with a height does not count
    near = np.zeros(len(own))
    cell = {}
    for k, (x, z, _) in enumerate(own):
        cell.setdefault((int(x // 60), int(z // 60)), []).append(k)
    for k, (x, z, _) in enumerate(own):
        round_ = [q for a in (-1, 0, 1) for b in (-1, 0, 1) for q in cell.get((int(x // 60) + a, int(z // 60) + b), [])]
        near[k] = abs(off[k] - np.median(off[round_])) if len(round_) > 3 else 0
    good = near < 5
    print(f"  {len(own)} roofs, {(~good).sum()} left out; ground {np.percentile(own[good, 2], 1):.1f} to {np.percentile(own[good, 2], 99):.1f} m; coarse model off by {np.median(off[good]):.1f} m, {np.std(off[good]):.1f} m scatter")
    sums, count = np.zeros_like(base), np.zeros_like(base)
    i, j = np.rint((own[good, 0] - x0) / STEP).astype(int), np.rint((own[good, 1] - z0) / STEP).astype(int)
    np.add.at(sums, (j, i), off[good])
    np.add.at(count, (j, i), 1)
    mean = np.divide(sums, count, out=np.zeros_like(sums), where=count > 0)
    w = np.minimum(count, 3)
    # From fine to coarse: where houses stand close their own heights decide, elsewhere those further away
    fix, left = np.zeros_like(base), np.ones_like(base)
    for sigma in (0.9, 2.5, 8, 30):
        a, b = blur(mean, w, sigma)
        sure = np.clip(b / 1.5, 0, 1)
        fix += left * sure * np.divide(a, b, out=np.zeros_like(a), where=b > 1e-6)
        left *= 1 - sure
    land = base + fix
    with open(at(ident, "_overture"), encoding="utf-8") as f:
        water = [shape(w["g"]) for w in json.load(f)["water"] if w["g"]["type"] in ("Polygon", "MultiPolygon")]
    # `broad`: smaller rivers that lie in a bed of their own too, in square metres
    river = unary_union([g.buffer(0) for g in water if g.area > conf.get("broad", 150_000)])
    a, b = blur(land, np.ones_like(land), 1.1)
    land = a / b
    if conf.get("plain"):
        # Banks of motorways and the noise of the coarse model would be all there is to see
        land = np.full_like(land, np.median(own[good, 2]))
    level = None
    if conf.get("waters"):
        level = conf["waters"][0][2]
        # The coarse model has holes beside reservoirs; villages behind a dyke do lie below the water
        land = np.maximum(land, min(min(q[2] for q in conf["waters"]) + 0.6, np.percentile(own[good, 2], 1) - 1))
        pools = [(next(g for g in water if g.contains(Point(x, z))), h) for x, z, h in conf["waters"]]
        # Banks a little higher than the water, falling away behind (estimated); only then the waters, so that the lower one cuts into the dam of the upper
        for g, h in pools:
            land = np.maximum(land, h + 1.6 - np.maximum(0, distance(g, points(X, Z)) - BANK) / 4)
        for g, h in pools:
            land[contains_xy(g, X, Z)] = h
        wet = np.zeros_like(X, dtype=bool)
    elif not river.is_empty:
        wet = contains_xy(river, X, Z)
        level = float(np.percentile(base[wet], 20))
        # Beyond the edge of the map its outline is unknown: the coarse model knows the water by its height
        land[wet | ((base < level + 1.2) & ((Z > z1 - MARGIN - 60) | (Z < z0 + MARGIN + 60)))] = level
        # The coarse model has holes beside broad rivers; nothing there lies below the water
        land = np.maximum(land, level)
    if conf.get("heights"):
        px, pz, ph = np.array(conf["heights"], dtype=float).T
        i, j = (px - x0) / STEP, (pz - z0) / STEP
        a, b = np.floor(i).astype(int), np.floor(j).astype(int)
        f, g = i - a, j - b
        # Several rounds, because neighbouring points pull at the same ground
        for _ in range(40):
            own_h = (land[b, a] * (1 - f) + land[b, a + 1] * f) * (1 - g) + (land[b + 1, a] * (1 - f) + land[b + 1, a + 1] * f) * g
            pull = np.exp(-((X[..., None] - px) ** 2 + (Z[..., None] - pz) ** 2) / (2 * 11.0 ** 2))
            land = land + 0.8 * (pull * (ph - own_h)).sum(-1) / np.maximum(pull.sum(-1), 0.35)
        print(f"  {len(ph)} single points, off by {np.abs(ph - own_h).max():.1f} m at most")
        if level is not None and not conf.get("waters"):
            land[wet] = level
            land = np.maximum(land, level)
    low = math.floor(float(land.min()))
    steep = np.hypot(*np.gradient(land, STEP))
    print(f"  {land.shape[1]} x {land.shape[0]} points, {land.min():.1f} to {land.max():.1f} m, river at {level and round(level, 1)}, steepest {steep.max():.2f}, {100 * (steep > 0.05).mean():.0f} % steeper than 5 %")
    out = {"x0": x0, "z0": z0, "step": STEP, "nx": land.shape[1], "nz": land.shape[0], "low": low, **({"river": round(level - low, 2)} if level else {}), "h": [int(v) for v in np.rint((land - low) * 100).ravel()]}
    with open(at(ident, "_terrain"), "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    Image.fromarray(np.uint8(255 * (land - land.min()) / np.ptp(land))).resize((land.shape[1] * 3, land.shape[0] * 3)).save(os.environ["SHOW"]) if "SHOW" in os.environ else None


if __name__ == "__main__":
    main(*sys.argv[1:3])
