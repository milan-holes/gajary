"""
Pieces of OpenStreetMap by way of Overture Maps, for ground around the village map. Shared by build_morava.py, build_range.py and build_place.py; nothing in here is particular to
Gajary but the point the metres are counted from.
"""

import json
import math
import os
import random

import shapely
from shapely.affinity import affine_transform
from shapely.geometry import Point, box

RELEASE = "2026-12-16.0"
# Zero of the game's coordinates, as in public/data/gajary-map.json: x metres to the east, z to the south
LAT0, LON0, COS, K = 48.46667, 16.92399, 0.66305562, 111320.0


def reader(bounds):
    """`rows(theme, kind)`: every record of one layer that touches the bounds, with its shape in the metres of the game.

    OVERTURE_DIR may name a folder with copies of the layers (`<kind>.parquet`), so that several places need only one download."""
    import pyarrow.compute as pc
    import pyarrow.dataset as ds
    import pyarrow.fs as fs

    local = os.environ.get("OVERTURE_DIR")
    s3 = None if local else fs.S3FileSystem(anonymous=True, region="us-west-2", proxy_options=os.environ.get("HTTPS_PROXY") or None, tls_ca_file_path=os.environ.get("SSL_CERT_FILE"))
    lon = lambda x: LON0 + x / (K * COS)
    lat = lambda z: LAT0 - z / K
    w, n, e, s = bounds.bounds
    area = box(w, n, e, s)

    def rows(theme, kind):
        f = lambda k: pc.field("bbox", k)
        data = ds.dataset(f"{local}/{kind}.parquet") if local else ds.dataset(f"overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={kind}/", filesystem=s3)
        for r in data.to_table(filter=(f("xmin") < lon(e)) & (f("xmax") > lon(w)) & (f("ymin") < lat(n)) & (f("ymax") > lat(s))).to_pylist():
            g = affine_transform(shapely.from_wkb(r["geometry"]), [K * COS, 0, 0, -K, -LON0 * K * COS, LAT0 * K]).intersection(area)
            if not g.is_empty:
                yield r, g

    return rows


def extract(bounds, path):
    rows, out = reader(bounds.buffer(150)), {"release": RELEASE}

    def item(r, g, **more):
        src = (r.get("sources") or [{}])[0].get("record_id") or ""
        return {"id": src.split("@")[0], "class": r.get("class"), "name": (r.get("names") or {}).get("primary") or "", **more, "g": json.loads(shapely.to_geojson(shapely.set_precision(g, 0.1)))}

    out["water"] = [item(r, g) for r, g in rows("base", "water")]
    out["woods"] = [item(r, g) for r, g in rows("base", "land") if r["subtype"] == "forest"]
    out["things"] = [item(r, g) for r, g in rows("base", "infrastructure") if r["class"] in ("wall", "pier", "swing_gate")]
    out["buildings"] = [item(r, g) for r, g in rows("buildings", "building")]
    out["roads"] = [item(r, g, surface=[s["value"] for s in r["road_surface"] or []]) for r, g in rows("transportation", "segment") if r["subtype"] == "road"]
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print({k: len(v) for k, v in out.items() if k != "release"})


def parts(g, kind):
    return [p for p in (g.geoms if hasattr(g, "geoms") else [g]) if p.geom_type == kind and not p.is_empty]


def ring(coords, digits=1):
    return [[round(x, digits), round(z, digits)] for x, z, *_ in coords]


def scatter(wood, free, zones, seed, conifers=0.0):
    """Trees at random inside real outlines of woods: [x, z, crown radius, kind, height]. Each zone is ground with a distance between trees, the densest first."""
    rand, trees, taken = random.Random(seed), [], {}
    for near, (spots, reach) in enumerate(zones):
        ground = wood.intersection(spots).difference(free)
        shapely.prepare(ground)
        x0, z0, x1, z1 = ground.bounds
        for _ in range(int((x1 - x0) * (z1 - z0) / (reach * reach) * 2.2)):
            x, z = rand.uniform(x0, x1), rand.uniform(z0, z1)
            cell = (int(x // reach), int(z // reach), near)
            if any((cell[0] + i, cell[1] + j, near) in taken and math.hypot(taken[(cell[0] + i, cell[1] + j, near)][0] - x, taken[(cell[0] + i, cell[1] + j, near)][1] - z) < reach * 0.8 for i in (-1, 0, 1) for j in (-1, 0, 1)):
                continue
            if not ground.contains(Point(x, z)):
                continue
            taken[cell] = (x, z)
            r = rand.uniform(2.4, 4.4)
            pine = conifers > 0 and rand.random() < conifers
            trees.append([round(x, 1), round(z, 1), round(r * (0.8 if pine else 1), 1), 1 if pine else 0, round(rand.uniform(9, 12) + r * 1.6, 1)])
    return trees
