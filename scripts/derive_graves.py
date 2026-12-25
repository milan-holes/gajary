#!/usr/bin/env python3
"""Finds the grave slabs of the village cemetery in the orthophoto (Ortofotomozaika SR, GKU, NLC).

usage: derive_graves.py <ortho.png> <ortho.json>   (json: [tile x, tile y, zoom] of the top left corner)
Writes gajary_graves.json: [x, z, width across, colour] per slab; all lie square to the main path.
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, uniform_filter

HERE = os.path.dirname(os.path.abspath(__file__))
LAT0, LON0, M, C = 48.46667, 16.92399, 111320.0, 0.66305562
Image.MAX_IMAGE_PIXELS = None

# Main path from the forecourt to the back; graves lie across it with the headstone at the north-west end
A, B = (278.0, -346.5), (341.0, -438.0)
WALL = [(271, -343), (302, -317), (303, -329), (342, -366), (390, -414), (401, -431), (270, -500), (262, -494), (203, -396), (232, -374), (256, -355)]
PATHS = [((272, -344), (285, -363), 2.0), ((285, -363), (341, -440), 2.0),
         ((198, -394), (232, -374), 2.4), ((232, -374), (256, -353), 2.6), ((256, -353), (268, -344), 5.0), ((268, -344), (303, -315), 2.0),
         ((233, -377), (285, -437.5), 1.3), ((251.5, -363), (299, -427), 0.8), ((284, -437.5), (322, -416), 0.8)]
STEP = 0.1


def main():
    tx, ty, zoom = json.load(open(sys.argv[2]))
    img = np.asarray(Image.open(sys.argv[1]).convert("RGB"), dtype=np.float32)
    n = 2 ** zoom
    l = math.hypot(B[0] - A[0], B[1] - A[1])
    ux, uz = (B[0] - A[0]) / l, (B[1] - A[1]) / l       # along the path
    vx, vz = uz, -ux                                     # across it, towards the headstones
    if vx > 0:
        vx, vz = -vx, -vz
    us, vs = np.arange(-40, 170, STEP), np.arange(-75, 95, STEP)
    U, V = np.meshgrid(us, vs, indexing="ij")
    X, Z = A[0] + ux * U + vx * V, A[1] + uz * U + vz * V
    lon, lat = LON0 + X / (M * C), np.radians(LAT0 - Z / M)
    px = ((lon + 180) / 360 * n - tx) * 256 - 0.5
    py = ((1 - np.log(np.tan(lat) + 1 / np.cos(lat)) / math.pi) / 2 * n - ty) * 256 - 0.5
    rgb = np.stack([map_coordinates(img[:, :, k], [py, px], order=1, mode="nearest") for k in range(3)], -1)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    # Stone is neutral to bluish; dry grass and sand are yellowish, live grass green
    stone = np.clip((b - r + 4) / 12, 0, 1) * np.clip((18 - (g - (r + b) / 2)) / 6, 0, 1)
    stone *= np.clip(((r + g + b) / 3 - 60) / 30, 0, 1)
    inside = np.zeros(X.shape, bool)
    j = len(WALL) - 1
    for i, (xi, zi) in enumerate(WALL):
        xj, zj = WALL[j]
        inside ^= ((zi > Z) != (zj > Z)) & (X < (xj - xi) * (Z - zi) / (zj - zi) + xi)
        j = i
    for (a, c, w) in PATHS:
        dx, dz = c[0] - a[0], c[1] - a[1]
        t = np.clip(((X - a[0]) * dx + (Z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1)
        inside &= np.hypot(X - a[0] - dx * t, Z - a[1] - dz * t) > w
    stone *= inside

    found = []
    free = np.ones(stone.shape, np.float32)
    # Double graves first, then single ones; smaller marks are too uncertain
    for width, length, need in ((1.9, 2.1, 0.8), (1.0, 2.1, 0.74)):
        size = (max(1, round(width / STEP)), max(1, round(length / STEP)))
        while True:
            s = uniform_filter(stone * free, size)
            # Edges against the ground around decide between equally full places
            ring = uniform_filter(stone * free, (size[0] + 8, size[1] + 8))
            score = np.where(s >= need, s - 0.5 * ring, 0)
            order = np.argsort(score, axis=None)[::-1][:60000]
            added = 0
            for k in order:
                i, m = divmod(int(k), stone.shape[1])
                if score[i, m] <= 0:
                    break
                a0, a1 = i - size[0] // 2, i + size[0] // 2 + 1
                c0, c1 = m - size[1] // 2, m + size[1] // 2 + 1
                if a0 < 0 or c0 < 0 or free[a0:a1, c0:c1].min() < 1:
                    continue
                free[max(0, a0 - 1):a1 + 1, max(0, c0 - 2):c1 + 2] = 0
                q = np.median(rgb[a0:a1, c0:c1].reshape(-1, 3), 0)
                found.append([round(float(X[i, m]), 2), round(float(Z[i, m]), 2), width, "#%02x%02x%02x" % tuple(int(v) for v in q)])
                added += 1
            if added < 5:
                break
    out = {"yaw": round(math.atan2(vx, vz), 4), "slabs": found}
    with open(os.path.join(HERE, "gajary_graves.json"), "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(len(found), "slabs, yaw", out["yaw"], {w: sum(1 for s in found if s[2] == w) for w in (1.9, 1.0)})


if __name__ == "__main__":
    main()
