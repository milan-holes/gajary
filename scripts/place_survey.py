#!/usr/bin/env python3
"""
What the surveys of the state know of a place other than Gajary: roofs from the lidar, plots from the cadastre, and from both the fences and ways in.
The rules are those worked out for Gajary; this file only leads them to another place. Run after `build_place.py fetch|aerial`:

    P="uv run --with shapely --with numpy --with pillow --with pyproj scripts/place_survey.py"
    $P roofs malacky <folder with -580000_-1260000.geojson …>    # download.freemap.sk/lidar-budovy/<square>.geojson, squares of 20 km
    $P plots malacky <BratislavskyC.zip>                         # opendata.skgeodesy.sk/static/INSPIRE/Cadastral_parcels/
    uv run --with shapely --with numpy scripts/build_place.py bare malacky
    $P fences malacky                                            # fences on the plot boundaries, and what the ground before the walls says of doors
    uv run --with shapely --with numpy scripts/build_place.py map malacky

Credits, both on the start screen: LLS: ÚGKK SR (outlines traced by Freemap Slovakia roof-trace, CC BY 4.0); cadastre: ÚGKK SR, CC BY 4.0. Photo: Esri World Imagery.
Measured: outlines, ridges, most forms of roofs, plot boundaries. Estimated: eaves, forms of the other roofs, gates. Guess: what kind of fence it is.
"""
import json
import math
import os
import re
import sys
import zipfile

import numpy as np
from shapely.geometry import Polygon

import place_fences

HERE = os.path.dirname(os.path.abspath(__file__))
LAT0, LON0, COS, K = 48.46667, 16.92399, 0.66305562, 111320.0
at = lambda ident, what: os.path.join(HERE, "places", f"{ident}{what}.json")
MAP = lambda ident: os.path.join(HERE, "..", "public", "data", f"{ident}-map.json")
CACHE = os.environ.get("AERIAL_CACHE", os.path.expanduser("~/.cache/gajary-aerial"))


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save(path, data):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print(f"  {os.path.relpath(path, HERE)}: {os.path.getsize(path) // 1024} KB")


def roofs(ident, folder):
    from pyproj import Transformer

    from extend_west import Photo, look, record
    grid = Transformer.from_crs(8353, 4326, always_xy=True)
    x0, z0, x1, z1 = load(at(ident, ""))["bounds"]
    found = []
    for name in sorted(os.listdir(folder)):
        if not re.search(r"-?\d+_-?\d+\.geojson$", name):
            continue
        feats = [f for f in load(os.path.join(folder, name))["features"] if f["geometry"]["type"] == "Polygon" and (f["properties"].get("height") or 0) >= 1.8]
        first = np.array([f["geometry"]["coordinates"][0][0] for f in feats])
        lon, lat = grid.transform(first[:, 0], first[:, 1])
        x, z = (lon - LON0) * K * COS, (LAT0 - lat) * K
        for k in np.nonzero((x > x0 - 40) & (x < x1 + 40) & (z > z0 - 40) & (z < z1 + 40))[0]:
            ring = np.array(feats[k]["geometry"]["coordinates"][0][:-1])
            lon, lat = grid.transform(ring[:, 0], ring[:, 1])
            pts = np.c_[(lon - LON0) * K * COS, (LAT0 - lat) * K]
            p = Polygon(pts).buffer(0)
            if p.geom_type == "Polygon" and p.area >= 6 and x0 < p.centroid.x < x1 and z0 < p.centroid.y < z1:
                found.append((feats[k]["properties"], pts, p))
    # Zoom 19 is the orthophoto of the state, sharp enough for ridges; zoom 18 is newer and has the colours of today
    sharp = Photo(CACHE, x0 - 60, z0 - 60, x1 + 60, z1 + 60, 19)
    out = [record(t, pts, p, look(sharp, p)) for t, pts, p in found]
    del sharp
    today = Photo(CACHE, x0 - 60, z0 - 60, x1 + 60, z1 + 60, 18)
    for r, (_, _, p) in zip(out, found):
        r["c"] = "#%02x%02x%02x" % tuple(int(v) for v in look(today, p)[0])
    shapes = [r["s"] or "untagged" for r in out]
    print(f"  {len(out)} roofs:", {s: shapes.count(s) for s in sorted(set(shapes))})
    save(at(ident, "_lidar"), {"about": "Credit: LLS: ÚGKK SR (outlines traced by Freemap Slovakia roof-trace, CC BY 4.0). Fields as in gajary_lidar_raw.json; m is estimated.", "roofs": out})


def plots(ident, archive):
    """Every plot that touches the place, from all the cadastral districts it lies in."""
    x0, z0, x1, z1 = load(at(ident, ""))["bounds"]
    to = lambda lat, lon: ((lon - LON0) * K * COS, (LAT0 - lat) * K)
    z, out, used = zipfile.ZipFile(archive), [], []
    for name in z.namelist():
        if not name.endswith(".gml"):
            continue
        with z.open(name) as f:
            head = f.read(60_000).decode("utf-8", "replace")
            first = re.search(r"posList[^>]*>([\d.]+) ([\d.]+)", head)
            if not first or math.dist(to(float(first[1]), float(first[2])), ((x0 + x1) / 2, (z0 + z1) / 2)) > 12_000:
                continue
            text = head + f.read().decode("utf-8", "replace")
        before = len(out)
        for m in re.finditer(r"<cp:CadastralParcel .*?</cp:CadastralParcel>", text, re.S):
            rings = []
            for p in re.findall(r"posList[^>]*>([^<]+)<", m[0]):
                v = [float(c) for c in p.split()]
                rings.append([[round(c, 2) for c in to(v[k], v[k + 1])] for k in range(0, len(v), 2)])
            xs, zs = [q[0] for q in rings[0]], [q[1] for q in rings[0]]
            if len(rings[0]) > 3 and max(xs) > x0 and min(xs) < x1 and max(zs) > z0 and min(zs) < z1:
                out.append({"rings": rings})
        if len(out) > before:
            used.append(f"{name}: {len(out) - before}")
    print(f"  {len(out)} plots", used)
    save(at(ident, "_plots"), out)


def fences(ident):
    """Numbers of buildings change with the roofs, so this is done anew after every change of them, on a map without fences."""
    import derive_plot_fences as lines
    import derive_ways_in as ways
    from extend_west import Photo
    x0, z0, x1, z1 = load(at(ident, ""))["bounds"]
    sharp = Photo(CACHE, x0 - 60, z0 - 60, x1 + 60, z1 + 60, 19)
    photo = lines.Photo.__new__(lines.Photo)
    photo.im, photo.x0, photo.y0, photo.n = sharp.arr, sharp.u0, sharp.v0, sharp.world
    lines.MAP, lines.PARCELS, lines.FENCES, lines.SHOWS = MAP(ident), at(ident, "_plots"), at(ident, "_fences"), {}
    # Of 16 fences the photo did not show, 14 stood there in Street View, and of 8 it showed 7 (Lamač and Dúbravka): it does not tell, so every garden before a
    # house is closed but for what somebody has seen open
    lines.SHOWS_ELSEWHERE = 0
    lines.fences(photo, None, gardens=True)
    private(ident)
    ways.MAP, ways.OUT, ways.CACHE = MAP(ident), at(ident, "_ways"), CACHE
    # The same tiles under the name the other script gives them
    for name in os.listdir(CACHE):
        if m := re.fullmatch(r"z19_(\d+)_(\d+)\.jpg", name):
            twin = os.path.join(CACHE, f"19-{m[1]}-{m[2]}.jpg")
            if not os.path.exists(twin):
                os.link(os.path.join(CACHE, name), twin)
    ways.main(None)


def private(ident):
    """Keep only fences of homes. A town has more plots than gardens: verges, squares, church grounds and the lawns between blocks of flats are divided in the
    cadastre as well, and nothing stands on those lines. One side has to be the plot of a house, or a garden or shed that borders on one; towards the street
    the house has to be on that very plot or at its edge, or on it a shed. That such a home is fenced at all stays a guess."""
    from shapely.geometry import LineString, Point
    from shapely.strtree import STRtree
    buildings, kept, dropped = load(MAP(ident))["buildings"], [], 0.0
    plots = [Polygon(r["rings"][0], r["rings"][1:]).buffer(0) for r in load(at(ident, "_plots"))]
    solid = [Polygon(b["pts"]).buffer(0) for b in buildings]
    tree, walls = STRtree(plots), STRtree(solid)
    on = [{buildings[k]["kind"] for k in walls.query(p) if p.intersection(solid[k]).area > 0.3 * solid[k].area} for p in plots]
    home = [bool({"house"} & kinds) for kinds in on]
    beside = lambda i: any(home[j] and plots[i].boundary.intersection(plots[j].boundary).length > 3 for j in tree.query(plots[i]) if j != i)
    garden = [not home[i] and on[i] <= {"shed"} and p.area < 4000 and beside(i) for i, p in enumerate(plots)]
    # A garden on a plot of its own right at the wall of a house closes towards the street too, with nothing built on it
    own = lambda i: garden[i] and any(home[j] and plots[i].boundary.intersection(plots[j].boundary).length > 3 and sum(plots[j].intersection(solid[k]).area for k in walls.query(plots[j])) > 0.5 * plots[j].area for j in tree.query(plots[i]) if j != i)
    # Forecourts one drives onto from the street: petrol stations stand on plots of their own beside those of houses
    open_ground = [Point(x, z).buffer(r) for x, z, r in load(at(ident, "")).get("unfenced", [])]
    for f in load(at(ident, "_fences")):
        line = LineString(f["pts"])
        if any(line.intersects(q) for q in open_ground):
            dropped += line.length
            continue
        m, n = line.interpolate(0.5, normalized=True), line.interpolate(line.length / 2 + min(0.3, line.length / 4))
        d = m.distance(n) or 1
        nx, nz = (m.y - n.y) / d, (n.x - m.x) / d
        sides = [i for s in (1.2, -1.2) for i in tree.query(Point(m.x + nx * s, m.y + nz * s), predicate="within")]
        if any(home[i] or garden[i] and (not f.get("front") or on[i] or own(i)) for i in sides):
            kept.append(f)
        else:
            dropped += line.length
    print(f"  {len(kept)} fence lines belong to a home, {dropped / 1000:.0f} km on other ground dropped")
    save(at(ident, "_fences"), kept)


def rules(ident):
    """The builder of Gajary, told to look at another place and to forget what somebody has seen of single houses at home."""
    import build_gajary_map as home
    home.PARCELS_PATH, home.WAYS_IN_PATH = at(ident, "_plots"), at(ident, "_ways")
    home.OBSERVED, home.OBSERVED_AT, home.GARAGE_DOORS, home.WAYS_SEEN, home.EXTRA_BARRIERS = {}, [], {}, {}, []
    return home


def calm(r):
    """Roofs of halls and blocks are traced with dozens of small steps, for which no set of wings can be found. The outline gets simpler until it has few enough; a roof that never does is drawn flat."""
    from lidar_buildings import main_axis

    def steps(q, u, v):
        out = []
        for t in sorted(x * u + z * v for x, z in q):
            if not out or t - out[-1] > 0.6:
                out.append(t)
        return len(out)

    p = Polygon(r["pts"]).buffer(0)
    for tolerance in (0, 0.3, 0.6, 1, 1.5, 2.2):
        q = p.simplify(tolerance) if tolerance else p
        if q.geom_type != "Polygon" or q.is_empty:
            break
        pts = list(q.exterior.coords)[:-1]
        u, v = main_axis(pts)
        if steps(pts, u, v) * steps(pts, -v, u) <= 130:
            return r if not tolerance else {**r, "pts": [list(c) for c in pts]}
    return {**r, "s": "flat"}


def measured_roofs(ident, buildings, streets, keep, tint):
    """The buildings with outline, height and roof of the lidar. Those in `keep` have a model made for the outline of the map."""
    import lidar_buildings
    from shapely.geometry import Point, box
    from shapely.strtree import STRtree
    if not os.path.exists(at(ident, "_lidar")):
        return buildings
    raw = load(at(ident, "_lidar"))["roofs"]
    own = [b for b in buildings if b["id"] in keep]
    solid = [Polygon(b["pts"]).buffer(0) for b in own]
    free, over = [], {}
    # Platforms and ramparts the survey took for roofs
    level = [box(*q) for q in load(at(ident, "")).get("levelled", [])]
    for r in raw:
        p = Polygon(r["pts"]).buffer(0)
        if any(q.contains(p.centroid) for q in level):
            continue
        # The survey lies up to a metre beside the map: whatever overlaps at all and is no bigger is part of the landmark
        k = next((k for k, q in enumerate(solid) if (a := q.intersection(p).area) > 0.3 * p.area or a > 1 and p.area < q.area), None)
        if k is None:
            free.append(calm(r))
        else:
            over.setdefault(own[k]["name"] or own[k]["id"], []).append((r["h"], round(p.area)))
    print("  heights of the landmarks:", {k: sorted(v, reverse=True)[:4] for k, v in over.items()})
    tree = STRtree(streets)
    told = {b["id"]: b for b in buildings}
    done = lidar_buildings.merge([b for b in buildings if b["id"] not in keep], lambda x, z: streets[tree.nearest(Point(x, z))].distance(Point(x, z)), {"roofs": free, "later": {}, "gone": []}, tint)
    for b in done:
        if b["id"] in told and told[b["id"]].get("reg") and b["num"]:
            b["reg"] = told[b["id"]]["reg"]
        # Many blocks of flats have no use in the map. Walls of three floors and more give them away (estimated)
        if b["kind"] == "house" and (b["h"] > 9.5 or b["h"] > 8 and b["area"] > 300):
            b["kind"] = "apartments"
        # Numbers the game knows single houses of Gajary by
        if 7_000_000_000 <= b["id"] < 7_500_000_000:
            b["id"] += 1_000_000_000
    # Tall unmatched lidar parts (>= 6.5 m) are never garden sheds: inherit adjacent building kind or mark as industrial/apartments
    dpolys = [Polygon(b["pts"]).buffer(0) for b in done]
    dtree = STRtree(dpolys)
    for i, b in enumerate(done):
        if b["kind"] == "shed" and b["h"] >= 6.5:
            p = dpolys[i]
            nbrs = [done[k] for k in dtree.query(p.buffer(1.0)) if k != i and done[k]["kind"] != "shed" and dpolys[k].distance(p) < 1.0]
            if nbrs:
                nk = max(nbrs, key=lambda x: x["area"])["kind"]
                b["kind"] = "apartments" if b["h"] >= 9.5 and nk == "house" else nk
            elif b["h"] >= 9.5:
                b["kind"] = "industrial"
    # Drop lidar tree canopies falsely traced as small unmatched buildings (after IDs are assigned so no ID shifts)
    g_pts = [(Point(Polygon(r["pts"]).centroid), r.get("g", 0.0)) for r in free if r.get("g", 0.0) >= 0.45]
    if g_pts:
        gtree = STRtree([pt for pt, _ in g_pts])
        kept_done = []
        dropped_trees = 0
        for b in done:
            if b["id"] >= 8_000_000_000 and not b["num"] and not b["name"] and b["area"] < 85:
                pt = Point(b["cx"], b["cz"])
                if any(g_pts[k][0].distance(pt) < 1.5 for k in gtree.query(pt.buffer(1.5))):
                    dropped_trees += 1
                    continue
            kept_done.append(b)
        if dropped_trees:
            print(f"  dropped {dropped_trees} green tree canopies traced by lidar")
        done = kept_done
    return done + own


def yards(ident, buildings, barriers, roads, bare=False):
    """Fences, gates, garages and doors, the way main() of build_gajary_map.py makes them. Without the plots only the walls towards a street are found."""
    home = rules(ident)
    if not os.path.exists(home.PARCELS_PATH):
        return None
    owners = home.wall_sides(buildings, roads)
    if bare or not os.path.exists(at(ident, "_ways")):
        return []
    out = home.close_yards(home.open_ways(load(at(ident, "_fences")), roads), buildings, barriers, roads)
    out = home.clear_fronts(home.tidy_fences(out, buildings, barriers), buildings)
    home.ways_in(buildings, out, roads, *owners)
    out = home.keep_ways_free(home.gates_before(out, buildings, roads), buildings, roads)
    home.yards_reached(out, buildings, *owners[:2])
    from shapely.geometry import LineString, Point
    open_ground = [Point(x, z).buffer(r) for x, z, r in load(at(ident, "")).get("unfenced", [])]
    if open_ground:
        out = [f for f in out if not any(LineString(f["pts"]).intersects(q) for q in open_ground)]
    conf = load(at(ident, ""))
    place_fences.entrances(buildings, conf.get("ways", {}))
    return place_fences.apply(out, conf.get("fences", {}))


if __name__ == "__main__":
    step, one, *rest = sys.argv[1:]
    {"roofs": roofs, "plots": plots, "fences": fences}[step](one, *rest)
