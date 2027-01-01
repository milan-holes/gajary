#!/usr/bin/env python3
"""
The west end of Gajary (Pivovar beyond the bus terminus, with the ponds Habán), which the first extracts cut off at x = -860.

  uv run --with shapely --with numpy --with pillow scripts/extend_west.py <overpass.json> <lidar square.geojson> <tile cache dir>

Input   Overpass extract of the strip (buildings, highways, landuse, natural, barriers, tagged nodes; © OpenStreetMap contributors)
        https://download.freemap.sk/lidar-budovy/-600000_-1260000.geojson   (LLS: ÚGKK SR, traced by Freemap Slovakia, CC BY)
        Esri World Imagery tiles, zoom 19, for roof colours and for roofs whose shape the survey does not name
Output  gajary_osm_west.json, gajary_lidar_west.json   (read by build_gajary_map.py and lidar_buildings.py)

Measured: outlines, ridge heights, tagged roof shapes and rises. Estimated: the mean roof height `m` of untagged roofs. The east
part takes it from the surface model; here it follows from the usual slope, so walls under untagged roofs are less certain.
"""
import concurrent.futures as cf
import json
import math
import os
import sys
import time
import urllib.request

import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import Polygon
from shapely.strtree import STRtree

HERE = os.path.dirname(os.path.abspath(__file__))
LAT0, LON0, COS, MPD = 48.46667, 16.92399, 0.66305562, 111320.0
EDGE = -862.6     # the stored lidar roofs end here (centre of the outline)
WEST, NORTH, SOUTH = -1400.0, -420.0, 640.0
Z = 19
WORLD = 2 ** Z * 256
URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
SLOPE = 0.77

# S-JTSK (EPSG:8353) to metres of the game, fitted on 1,479 roofs that both files hold; median error 2 mm, largest 5 cm.
# Rows: 1, dx, dy, dx², dy², dx·dy in km from ORIGIN; columns x, z.
ORIGIN = (-583431.2169, -1243618.0382)
FIT = np.array([[185.88850027370788, -149.575045284228], [992.8463872818445, -103.40203056141705],
                [-103.09905425671924, -995.7608905627054], [0.018625135155161843, 0.0873222023244864],
                [-0.017832912510300503, 0.0012255665304010677], [0.1731703562889777, -0.017331524775661578]])


def local(pts):
    d = (np.asarray(pts) - ORIGIN) / 1000
    return np.c_[np.ones(len(d)), d, d ** 2, d.prod(1)] @ FIT


def px(x, z, world=WORLD):
    lat = np.radians(LAT0 - np.asarray(z) / MPD)
    lon = LON0 + np.asarray(x) / (MPD * COS)
    return (lon + 180) / 360 * world, (1 - np.arcsinh(np.tan(lat)) / math.pi) / 2 * world


class Photo:
    """Tiles are read once and kept in the cache directory."""

    def __init__(self, cache, x0, z0, x1, z1, zoom=Z):
        os.makedirs(cache, exist_ok=True)
        self.world = 2 ** zoom * 256
        (a, b), (c, d) = px(x0, z0, self.world), px(x1, z1, self.world)
        self.u0, self.v0, u1, v1 = int(a // 256), int(b // 256), int(c // 256), int(d // 256)
        im = Image.new("RGB", ((u1 - self.u0 + 1) * 256, (v1 - self.v0 + 1) * 256))

        def tile(t):
            f = os.path.join(cache, f"z{zoom}_{t[0]}_{t[1]}.jpg")
            for _ in range(3):
                if os.path.exists(f):
                    break
                try:
                    raw = urllib.request.urlopen(URL.format(z=zoom, y=t[1], x=t[0]), timeout=10).read()
                    with open(f, "wb") as fh:
                        fh.write(raw)
                except OSError:
                    time.sleep(0.5)
            return t, Image.open(f).convert("RGB")

        with cf.ThreadPoolExecutor(8) as ex:
            for t, part in ex.map(tile, [(u, v) for u in range(self.u0, u1 + 1) for v in range(self.v0, v1 + 1)]):
                im.paste(part, ((t[0] - self.u0) * 256, (t[1] - self.v0) * 256))
        self.arr = np.asarray(im)

    def inside(self, poly):
        """Colours inside an outline with their place across it, -1 to 1 from one eave to the other."""
        r = poly.minimum_rotated_rectangle
        c = np.array(r.exterior.coords)
        e0, e1 = c[1] - c[0], c[2] - c[1]
        long_, short = (e0, e1) if np.hypot(*e0) >= np.hypot(*e1) else (e1, e0)
        o = np.array(r.centroid.coords[0])
        u, v = px(*np.array(poly.exterior.coords).T, self.world)
        u, v = u - self.u0 * 256, v - self.v0 * 256
        a, b = int(u.min()), int(v.min())
        mask = Image.new("1", (int(u.max()) - a + 2, int(v.max()) - b + 2))
        ImageDraw.Draw(mask).polygon(list(zip(u - a, v - b)), fill=1)
        vv, uu = np.nonzero(np.array(mask))
        mpp = 1 / (px(1, 0, self.world)[0] - px(0, 0, self.world)[0])
        ox, oz = px(0, 0, self.world)
        w = np.stack([(uu + a + self.u0 * 256 + 0.5 - ox) * mpp, (vv + b + self.v0 * 256 + 0.5 - oz) * mpp], 1) - o
        L, S = np.hypot(*long_), np.hypot(*short)
        return self.arr[np.clip(vv + b, 0, self.arr.shape[0] - 1), np.clip(uu + a, 0, self.arr.shape[1] - 1)].astype(np.float32), w @ (short / S) / (S / 2), w @ (long_ / L) / (L / 2), long_ / L, short / S, S / 2, L / 2


def look(photo, poly):
    """Colour of the lit part, share of green, and how clearly a ridge divides the roof along or across."""
    inner = poly.buffer(-0.5)
    rgb, s, t, along, across, hs, hl = photo.inside(inner if inner.geom_type == "Polygon" and inner.area > 4 else poly)
    lum = rgb.mean(1)
    col = np.median(rgb[lum >= np.percentile(lum, 45)], 0)
    green = float(np.mean(rgb[:, 1] - (rgb[:, 0] + rgb[:, 2]) / 2 > 9))

    def step(k):
        a, b = lum[k < -0.12], lum[k > 0.12]
        return 0.0 if min(len(a), len(b)) < 8 else float(abs(np.median(a) - np.median(b)) / (0.5 * (a.std() + b.std()) + 6))

    qa, qc = step(s), step(t)
    turned = hl / hs < 1.35 and qc > 1.6 * qa
    return col, green, min(2.0, max(qa, qc if turned else 0)), (across if turned else along), (hl if turned else hs)


def record(t, pts, p, seen=None, tint=lambda c: c):
    """One roof of the survey in the form lidar_buildings.py reads: `t` its properties, `seen` what `look` says of it, `tint` corrects the colour of the photo."""
    rec = {"pts": pts.round(2).tolist(), "h": t["height"], "m": 0, "s": t.get("roof:shape", ""), "x": int(t.get("roof:orientation") == "across"), "c": "#9a8478", "g": 0.0, "d": 0}
    side = min(math.dist(a, b) for a, b in zip(p.minimum_rotated_rectangle.exterior.coords, list(p.minimum_rotated_rectangle.exterior.coords)[1:])) / 2
    ridge = None
    if seen:
        col, green, q, ridge, side = seen
        rec["c"] = "#%02x%02x%02x" % tuple(int(v) for v in tint(col))
        rec["g"] = round(green, 2)
        if not rec["s"]:
            # On 134 roofs with a surveyed shape this tells gable from flat in 81 %
            pitched = q > 0.8 or col[0] - col[2] > 20
            rec["q"] = round(max(q, 0.7) if pitched else min(q, 0.5), 2)
    if rec["s"] in ("gabled", "hipped") and ridge is not None:
        u = np.array(p.minimum_rotated_rectangle.exterior.coords)
        e0, e1 = u[1] - u[0], u[2] - u[1]
        la, sh = (e0, e1) if np.hypot(*e0) >= np.hypot(*e1) else (e1, e0)
        ridge = (sh if rec["x"] else la) / np.hypot(*(sh if rec["x"] else la))
        side = np.hypot(*(la if rec["x"] else sh)) / 2
    if ridge is not None and (rec["s"] in ("gabled", "hipped") or rec.get("q", 0) > 0.6):
        rec["d"] = [round(float(v), 3) for v in ridge]
    flat = rec["s"] == "flat" or not rec["s"] and rec.get("q", 0) <= 0.6 and p.area > 0.88 * p.minimum_rotated_rectangle.area
    # The survey's roof height counts from the lowest edge point: 1.14 per metre where the relief shows 0.73 (468 gables, r = 0.58)
    slope = SLOPE if "roof:height" not in t else 0.73 + 0.58 * (0.64 * max(0.3, min(2.0, t["roof:height"] / max(0.5, side))) - 0.73)
    rise = min(slope * max(0.5, side - 0.3), t["height"] - 1.8)
    third = 1 / 3 if rec["s"] == "pyramidal" else 0.42 if rec["s"] == "hipped" else 0.5
    rec["m"] = round(t["height"] - (0.1 if flat else (1 - third) * max(0.2, rise)), 2)
    if t.get("roof:height") and rec["s"] in ("gabled", "hipped", "pyramidal"):
        rec["t"] = round(slope, 2)
    return rec


def main():
    osm = json.load(open(sys.argv[1], encoding="utf-8"))
    feats = json.load(open(sys.argv[2], encoding="utf-8"))["features"]
    stored = json.load(open(os.path.join(HERE, "gajary_lidar_raw.json"), encoding="utf-8"))["roofs"]
    have = {(e["type"], e["id"]) for e in json.load(open(os.path.join(HERE, "gajary_osm_raw.json"), encoding="utf-8"))["elements"]}

    # OpenStreetMap: only what the first extract does not hold. Whole-village landuse is left out.
    fresh = [e for e in osm["elements"] if (e["type"], e["id"]) not in have and e.get("tags", {}).get("landuse") not in ("residential", "farmland")]
    keep = ("type", "id", "lat", "lon", "nodes", "tags")
    with open(os.path.join(HERE, "gajary_osm_west.json"), "w", encoding="utf-8") as f:
        json.dump({"osm3s": osm["osm3s"], "elements": [{k: e[k] for k in keep if k in e} for e in fresh]}, f, ensure_ascii=False, separators=(",", ":"))

    photo = Photo(sys.argv[3], WEST - 30, NORTH - 30, -680, SOUTH + 30)
    # Learn on the roofs next door what the stored state orthophoto colours look like in this imagery
    A, B, Q = [], [], []
    for r in stored:
        p = Polygon(r["pts"]).buffer(0)
        if p.geom_type != "Polygon" or not (-860 < p.centroid.x < -690 and NORTH < p.centroid.y < SOUTH) or p.area < 25 or r["g"] > 0.2:
            continue
        col, _, q, _, _ = look(photo, p)
        A.append([*col, 1])
        B.append([int(r["c"][i:i + 2], 16) for i in (1, 3, 5)])
        if "q" in r:
            Q.append((q, r["q"]))
    k = np.linalg.lstsq(np.array(A), np.array(B), rcond=None)[0]
    err = np.abs(np.array(A) @ k - B).mean()
    Q = np.array(Q)
    print(f"  colours matched on {len(A)} roofs, mean error {err:.0f} of 255; ridge contrast: r = {np.corrcoef(Q.T)[0, 1]:.2f} on {len(Q)} roofs,"
          f" same side of 0.6 in {np.mean((Q[:, 0] > 0.6) == (Q[:, 1] > 0.6)):.0%}")

    old = [Polygon(r["pts"]).buffer(0) for r in stored]
    tree = STRtree(old)
    out = []
    for f in feats:
        if f["geometry"]["type"] != "Polygon":
            continue
        c0 = local([np.mean(f["geometry"]["coordinates"][0][:-1], 0)])[0]
        if not (WEST < c0[0] < EDGE + 6 and NORTH - 280 < c0[1] < SOUTH + 220):
            continue
        pts = local(f["geometry"]["coordinates"][0][:-1])
        p = Polygon(pts).buffer(0)
        if p.geom_type != "Polygon" or p.area < 6 or any(old[j].intersection(p).area > 0.3 * p.area for j in tree.query(p)):
            continue
        t = f["properties"]
        rec = record(t, pts, p, look(photo, p) if NORTH < c0[1] < SOUTH else None, lambda c: np.clip(np.array([*c, 1]) @ k, 0, 255))
        out.append(rec)
    with open(os.path.join(HERE, "gajary_lidar_west.json"), "w", encoding="utf-8") as f:
        json.dump({"about": "West end of Gajary, made by extend_west.py. Credit: LLS: ÚGKK SR (outlines traced by Freemap Slovakia roof-trace, CC BY 4.0); colours: Esri World Imagery, matched to the state orthophoto. Fields as in gajary_lidar_raw.json; m is estimated here.",
                   "roofs": out}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"  {len(fresh)} OSM elements, {len(out)} roofs: " + ", ".join(f"{s or 'untagged'} {sum(r['s'] == s for r in out)}" for s in sorted({r['s'] for r in out})))


if __name__ == "__main__":
    main()
