#!/usr/bin/env python3
"""
Map of a village or town other than Gajary, in the format of public/data/gajary-map.json.

    uv run --with shapely --with numpy --with pillow --with pyarrow scripts/build_place.py fetch malacky    # download, about a minute
    uv run --with shapely --with numpy --with pillow scripts/build_place.py aerial malacky                  # roofs and trees from the aerial photo
    uv run --with shapely --with numpy scripts/build_place.py map malacky                                   # write public/data/malacky-map.json

`levels` fetches which road passes over which, see place_levels.py. `materials` fetches what walls are of, see place_looks.py. `parts` fetches heights and floors of parts of buildings for towns with towers, see place_parts.py. `fetch` keeps what it needs of Overture Maps (OpenStreetMap, Microsoft, state register of addresses) in scripts/places/<id>_overture.json,
`aerial` writes scripts/places/<id>_aerial.json, and `map` works from those two alone. What only one place has stands in scripts/places/<id>.json.
Every place counts its metres from the same point, the one of Gajary: so nothing that stands at a fixed place in one of them can ever get in the way in another.

Measured: outlines, streets, addresses, stops, tracks, trees and colours of roofs. Estimated: heights, forms of roofs without a tag, width of streets without one.
Guess: colours of walls.
"""

import hashlib
import glob
import json
import math
import os
import re
import sys
from collections import Counter, defaultdict

import shapely
from shapely.geometry import LineString, Point, Polygon, box, shape
from shapely.ops import unary_union
from shapely.strtree import STRtree

from build_gajary_map import PLASTER, drop_doubles, paint_annexes, road_width, roof_colour, squareness
import place_levels
import place_looks
import place_windows
import place_parts
import place_passages
import place_survey
from overture import COS, K, LAT0, LON0, RELEASE, parts, reader, ring
from tram_lines import trams

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../public/data")
at = lambda ident, what: os.path.join(HERE, "places", f"{ident}{what}.json")
PAD = 60


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save(path, data):
    # In one go: another place may be reading this one for its skyline
    with open(path + ".part", "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(path + ".part", path)
    print(f"  {os.path.relpath(path, HERE)}: {os.path.getsize(path) // 1024} KB")


# ---------------------------------------------------------------- fetch

def fetch(ident, conf):
    rows = reader(box(*conf["bounds"]).buffer(PAD))
    tags = lambda r: dict(r.get("source_tags") or [])

    def name(r):
        """Firms named after somebody stay out of the repository altogether; `unnamed` knows them by a fingerprint only."""
        n = (r.get("names") or {}).get("primary") or ""
        return "" if hashlib.sha1(n.encode()).hexdigest()[:10] in conf.get("unnamed", []) else n

    geo = lambda g: json.loads(shapely.to_geojson(shapely.set_precision(g, 0.01)))
    out = {"release": RELEASE, "bounds": conf["bounds"]}

    def source(r):
        s = (r.get("sources") or [{}])[0]
        return (s.get("record_id") or "").split("@")[0]

    out["buildings"] = [{k: v for k, v in {
        "id": source(r), "class": r["class"], "sub": r["subtype"], "name": name(r), "floors": r["num_floors"], "h": r["height"], "roof": r["roof_shape"], "roofColour": r["roof_color"], "colour": r["facade_color"], "g": geo(g),
    }.items() if v} for r, g in rows("buildings", "building") if not r["is_underground"]]
    out["addresses"] = [[round(g.x, 2), round(g.y, 2), r["street"] or "", r["number"]] for r, g in rows("addresses", "address")]

    def rule(rs, key="value"):
        """The value that holds for the longest part of the way."""
        best = max(rs or [], key=lambda q: (q["between"][1] - q["between"][0]) if q.get("between") else 1, default=None)
        return best[key] if best else None

    out["roads"], out["rails"] = [], []
    for r, g in rows("transportation", "segment"):
        flags = {v for q in (r["road_flags"] if r["subtype"] == "road" else r["rail_flags"]) or [] for v in q["values"] or []}
        item = {"id": source(r), "class": r["class"], "sub": r["subclass"], "name": name(r), "flags": sorted(flags), "g": geo(g)}
        if r["subtype"] == "rail":
            out["rails"].append({k: v for k, v in item.items() if v})
        elif r["subtype"] == "road":
            one = any(a["access_type"] == "denied" and (a["when"] or {}).get("heading") == "backward" and not (a["when"] or {}).get("mode") for a in r["access_restrictions"] or [])
            shut = any(a["access_type"] == "denied" and not any((a["when"] or {}).values()) for a in r["access_restrictions"] or [])
            out["roads"].append({k: v for k, v in {**item, "surface": rule(r["road_surface"]), "width": rule(r["width_rules"]), "one": one, "shut": shut}.items() if v})
    out["water"] = [{"class": r["class"], "name": name(r), "g": geo(g)} for r, g in rows("base", "water")]
    out["land"] = [{"class": r["class"], "g": geo(g)} for r, g in rows("base", "land") if r["class"] in ("forest", "tree", "tree_row", "wood", "scrub", "wetland")]
    out["use"] = [{k: v for k, v in {"class": r["class"], "name": name(r), "sport": tags(r).get("sport"), "surface": r.get("surface"), "g": geo(g)}.items() if v} for r, g in rows("base", "land_use")]
    wanted = {"bus_stop", "platform", "railway_station", "crossing", "traffic_signals", "parking", "parking_space", "power_pole", "power_tower", "street_lamp", "gate", "lift_gate", "swing_gate", "bench", "fence", "wall", "hedge",
              "retaining_wall", "city_wall", "fountain", "artwork", "water_tower", "communication_tower", "bridge", "post_box", "level_crossing", "apron", "runway", "taxiway", "helipad"}
    keep = ("shelter", "route_ref", "local_ref", "crossing", "crossing:markings", "ref", "height", "barrier", "material", "tunnel", "layer", "railway")
    out["things"] = [{k: v for k, v in {"class": r["class"], "name": name(r), "tags": {k: v for k, v in tags(r).items() if k in keep}, "g": geo(g)}.items() if v} for r, g in rows("base", "infrastructure") if r["class"] in wanted]
    # Shops and pubs only, and only their kind, name and place: no telephone numbers, nothing about people
    out["places"] = [[round(g.x, 1), round(g.y, 1), (r["taxonomy"] or {}).get("primary") or r["basic_category"] or "", name(r), round(r["confidence"] or 0, 2)] for r, g in rows("places", "place") if name(r) and (r["confidence"] or 0) >= 0.6 and r.get("operating_status") != "permanently_closed"
                     and ((r["taxonomy"] or {}).get("primary") or "") in SHOPS]
    print({k: len(v) for k, v in out.items() if isinstance(v, list)})
    save(at(ident, "_overture"), out)


# ---------------------------------------------------------------- aerial

TILE_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"


def aerial(ident, conf):
    """Colour and form of every roof, and every tree, from the picture the game shows on the ground. The rules are those of derive_aerial_attributes.py; the town is
    looked at in squares, because all of it at once does not fit into memory."""
    import concurrent.futures as cf
    import threading
    import time
    import urllib.request

    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter

    cache = os.environ.get("AERIAL_CACHE", os.path.expanduser("~/.cache/gajary-aerial"))
    os.makedirs(cache, exist_ok=True)
    raw, Z = load(at(ident, "_overture")), 18
    world = 2 ** Z * 256
    data = shapes(raw, conf)

    def to_px(x, z):
        lat, lon = math.radians(LAT0 - z / K), LON0 + x / (K * COS)
        return (lon + 180) / 360 * world, (1 - math.asinh(math.tan(lat)) / math.pi) / 2 * world

    mpp = 1 / (to_px(1, 0)[0] - to_px(0, 0)[0])

    def tile(t):
        f = os.path.join(cache, f"z{Z}_{t[0]}_{t[1]}.jpg")
        for _ in range(4):
            if os.path.exists(f):
                break
            try:
                body = urllib.request.urlopen(TILE_URL.format(z=Z, y=t[1], x=t[0]), timeout=15).read()
                # Whole or not at all: a neighbouring square may ask for the same tile
                part = f"{f}.{os.getpid()}.{threading.get_ident()}"
                with open(part, "wb") as fh:
                    fh.write(body)
                os.replace(part, f)
            except OSError:
                time.sleep(0.5)
        return t, Image.open(f).convert("RGB")

    x0, z0, x1, z1 = conf["bounds"]
    size, margin = 900, 50
    squares = [(x, z) for x in range(math.floor(x0), math.ceil(x1), size) for z in range(math.floor(z0), math.ceil(z1), size)]

    def square(q):
        qx, qz = q
        (u0, v0), (u1, v1) = to_px(qx - margin, qz - margin), to_px(qx + size + margin, qz + size + margin)
        tx0, ty0, tx1, ty1 = int(u0 // 256), int(v0 // 256), int(u1 // 256), int(v1 // 256)
        im = Image.new("RGB", ((tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256))
        for tx in range(tx0, tx1 + 1):
            for ty in range(ty0, ty1 + 1):
                im.paste(tile((tx, ty))[1], ((tx - tx0) * 256, (ty - ty0) * 256))
        px = lambda p: (to_px(*p)[0] - tx0 * 256, to_px(*p)[1] - ty0 * 256)
        ox, oy = px((qx, qz))
        wx_ = lambda u, v: (qx + (u - ox) * mpp, qz + (v - oy) * mpp)
        arr = np.asarray(im, dtype=np.float32)
        own = lambda x, z: qx <= x < qx + size and qz <= z < qz + size
        near = box(qx - margin, qz - margin, qx + size + margin, qz + size + margin)
        roofs = {}
        for b in data["buildings"]:
            if not own(b["cx"], b["cz"]):
                continue
            poly = Polygon(b["pts"]).buffer(0)
            inner = poly.buffer(-0.7)
            if inner.is_empty or inner.geom_type != "Polygon":
                inner = poly if poly.geom_type == "Polygon" else poly.convex_hull
            pts = [px(p) for p in inner.exterior.coords]
            a0, c0 = max(0, int(min(p[0] for p in pts))), max(0, int(min(p[1] for p in pts)))
            a1, c1 = min(im.width, int(max(p[0] for p in pts)) + 2), min(im.height, int(max(p[1] for p in pts)) + 2)
            if a1 <= a0 or c1 <= c0:
                continue
            mask = Image.new("1", (a1 - a0, c1 - c0))
            ImageDraw.Draw(mask).polygon([(u - a0, v - c0) for u, v in pts], fill=1)
            vv, uu = np.nonzero(np.array(mask))
            if len(vv) < 6:
                continue
            sample = arr[vv + c0, uu + a0]
            wx, wz = wx_(uu + a0 + 0.5, vv + c0 + 0.5)
            lum = sample @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
            col = np.median(sample[lum >= np.percentile(lum, 45)], axis=0)
            rect = list(poly.minimum_rotated_rectangle.exterior.coords)
            e0, e1 = np.array(rect[1]) - np.array(rect[0]), np.array(rect[2]) - np.array(rect[1])
            long_, short = (e0, e1) if np.hypot(*e0) >= np.hypot(*e1) else (e1, e0)
            c = poly.minimum_rotated_rectangle.centroid

            def split(axis):
                n = np.array([-axis[1], axis[0]]) / max(np.hypot(*axis), 0.01)
                s = (wx - c.x) * n[0] + (wz - c.y) * n[1]
                lo, hi = lum[s < -0.6], lum[s > 0.6]
                return abs(np.median(lo) - np.median(hi)) if len(lo) > 4 and len(hi) > 4 else 0.0

            along, across = split(long_), split(short)
            sat, spread = (col.max() - col.min()) / max(col.max(), 1), np.percentile(lum, 85) - np.percentile(lum, 15)
            flat = sat < 0.16 and max(along, across) < 9 and (spread < 42 or col.mean() > 165)
            ratio = np.hypot(*long_) / max(np.hypot(*short), 0.1)
            roofs[str(b["id"])] = ["#%02x%02x%02x" % tuple(int(v) for v in col), int(flat), int(ratio < 1.35 and across > along * 1.8 and across > 14)]

        s = np.asarray(im.filter(ImageFilter.GaussianBlur(3)), dtype=np.float32)
        lum, green = s.mean(axis=2), s[..., 1] - (s[..., 0] + s[..., 2]) / 2
        dev = np.asarray(Image.fromarray(np.clip(np.abs(arr.mean(axis=2) - lum) * 4, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4)), dtype=np.float32) / 4
        score = np.where((green > 8) & (lum < 74) & (dev > 4.5), green + dev * 1.5 + (82 - lum) * 0.25, 0)
        ban = Image.new("L", im.size)
        dr = ImageDraw.Draw(ban)

        def fill(g):
            for p in getattr(g, "geoms", [g]):
                if not p.is_empty and p.geom_type == "Polygon":
                    dr.polygon([px(c) for c in p.exterior.coords], fill=1)

        for b in data["buildings"]:
            if near.contains(Point(b["cx"], b["cz"])):
                fill(Polygon(b["pts"]).buffer(1.2))
                for dz in (-2.5, -5.0):
                    fill(Polygon([(x, z + dz) for x, z in b["pts"]]).buffer(0.8))
        for r in data["roads"]:
            line = LineString(r["pts"])
            if r["drivable"] and line.intersects(near):
                fill(line.buffer(r["width"] / 2 + 2.4))
        for r in data["rails"]:
            line = LineString(r["pts"])
            if line.intersects(near):
                fill(line.buffer(3.6))
        for w in data["waterways"]:
            line = LineString(w["pts"])
            if line.intersects(near):
                fill(line.buffer(2.5))
        for a in data["areas"]:
            if a["kind"].startswith("pitch") or a["kind"] == "water":
                fill(Polygon(a["pts"]).buffer(0))
        score[np.asarray(ban) > 0] = 0
        rng = np.random.default_rng(484666)
        half = Image.fromarray((score + (score > 0) * rng.random(score.shape) * 0.5).astype(np.float32)).resize((im.width // 2, im.height // 2), Image.NEAREST)
        ha = np.asarray(half)
        peak = ha.copy()
        for dy in range(-3, 4):
            for dx in range(-3, 4):
                peak = np.maximum(peak, np.roll(ha, (dy, dx), (0, 1)))
        cover = np.asarray(Image.fromarray(((ha > 0) * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(4)), dtype=np.float32) / 255
        trees = []
        for v, u in zip(*np.nonzero((ha > 0) & (ha == peak) & (cover > 0.5))):
            x, z = wx_(u * 2 + 1, v * 2 + 1)
            if own(x, z) and x0 <= x <= x1 and z0 <= z <= z1:
                trees.append([round(float(x), 1), round(float(z), 1), round(float(1.1 + cover[v, u] * 1.6), 1)])
        return roofs, trees

    roofs, trees = {}, []
    with cf.ThreadPoolExecutor(4) as ex:
        for r, t in ex.map(square, squares):
            roofs.update(r)
            trees += t
    print(f"  roofs {len(roofs)}, flat {sum(r[1] for r in roofs.values())}, trees {len(trees)}")
    save(at(ident, "_aerial"), {"source": "ESRI World Imagery z18", "roofs": roofs, "trees": trees})


# ---------------------------------------------------------------- map

SHOPS = {
    "grocery_store": "shop", "convenience_store": "shop", "supermarket": "shop", "clothing_store": "shop", "shoe_store": "shop", "furniture_store": "shop", "electronics_store": "shop", "flowers_and_gifts_store": "shop", "florist": "shop",
    "bakery": "shop", "bike_store": "shop", "pet_store": "shop", "hardware_store": "shop", "building_supply_store": "shop", "drugstore": "shop", "butcher_shop": "shop", "bookstore": "shop", "toy_store": "shop",
    "restaurant": "restaurant", "pizza_restaurant": "restaurant", "fast_food_restaurant": "restaurant", "burger_restaurant": "restaurant", "buffet_restaurant": "restaurant", "european_restaurant": "restaurant",
    "cafe": "cafe", "coffee_shop": "cafe", "ice_cream_shop": "ice_cream", "bar": "pub", "pub": "pub", "beer_bar": "pub", "wine_bar": "pub", "pharmacy": "clinic", "hospital": "clinic", "post_office": "post_office", "package_locker": "locker",
    "automotive_repair": "car_repair", "gas_station": "fuel",
}
KIND = {
    "apartments": "apartments", "residential": "apartments", "house": "house", "detached": "house", "semidetached_house": "house", "terrace": "house", "bungalow": "house", "allotment_house": "shed", "garage": "shed", "garages": "shed", "shed": "shed",
    "industrial": "industrial", "warehouse": "industrial", "commercial": "commercial", "retail": "commercial", "supermarket": "commercial", "office": "municipal", "government": "municipal", "public": "municipal", "civic": "municipal",
    "library": "municipal", "hospital": "clinic", "church": "church", "chapel": "chapel", "school": "school", "kindergarten": "kindergarten", "sports_centre": "gym", "sports_hall": "gym", "grandstand": "gym", "monastery": "municipal",
    "synagogue": "synagogue", "train_station": "municipal", "fire_station": "fire_station", "service": "shed", "barn": "industrial", "farm_auxiliary": "shed",
}
WALK = {"footway", "path", "cycleway", "pedestrian", "steps"}
WAY = {"motorway": "primary", "trunk": "primary", "unknown": "track", "standard_gauge": ""}
HARD = {"paved": "asphalt", "metal": "asphalt"}
WIDE = {"parking_aisle": 5.0, "driveway": 3.4, "alley": 3.4, "sidewalk": 1.8, "crosswalk": 2.4, "cycle_crossing": 2.4}


def number(source, serial):
    """A number of its own for every outline: that of the way in OpenStreetMap; relations and outlines of Microsoft are counted elsewhere."""
    m = re.match(r"([wr])(\d+)$", source or "")
    return int(m[2]) + (9 * 10**12 if m[1] == "r" else 0) if m else 7_500_000_000 + serial


def plain_street(s):
    """The register says "Hlavná ulica", the map "Hlavná"."""
    return re.sub(r"^(ulica|ul\.)\s+|\s+(ulica|ul\.)$", "", s.strip(), flags=re.I)


def simple(poly):
    """Courtyards: an outline cannot have a hole, so it is cut through the middle of each into pieces that have none."""
    if not poly.interiors:
        return [poly]
    c = Polygon(poly.interiors[0]).centroid
    x0, z0, x1, z1 = poly.bounds
    halves = [poly.intersection(box(x0 - 1, z0 - 1, c.x, z1 + 1)), poly.intersection(box(c.x, z0 - 1, x1 + 1, z1 + 1))]
    return [q for h in halves for p in parts(h, "Polygon") if p.area > 4 for q in simple(p)]


def shapes(raw, conf):
    """Outlines, streets, tracks and areas in the format of the game, without what the aerial photo adds."""
    bounds = conf["bounds"]
    land = box(*bounds)
    fix = conf.get("buildings", {})
    G = lambda q: shape(q["g"])
    buildings, serial = [], 0
    for b in raw["buildings"]:
        for g in parts(G(b), "Polygon"):
            if b.get("class") in ("roof", "shelter", "carport") or not land.contains(g.centroid):
                continue
            pieces = simple(g)
            for n, p in enumerate(pieces):
                serial += 1
                p = p.simplify(0.12)
                pts, area = ring(p.exterior.coords[:-1], 2), p.area
                if area < 6 or len(pts) < 3:
                    continue
                ident = number(b.get("id"), serial) + n * 10**13
                xs = [q[0] for q in pts]
                zs = [q[1] for q in pts]
                buildings.append({"id": ident, "name": "" if b.get("name") in conf.get("notPlaces", []) or re.match(r"(TS|RS|PS|Blok)[ -]?\d", b.get("name") or "") else b.get("name", ""), "class": b.get("class") or b.get("sub") or "", "floors": b.get("floors"), "height": b.get("h"), "roofTag": b.get("roof"), "wallTag": b.get("colour"), "roofPaint": b.get("roofColour"),
                                  "source": "osm" if re.match(r"[wr]\d", b.get("id") or "") else "aerial-detection", "cx": round(sum(xs) / len(xs), 2), "cz": round(sum(zs) / len(zs), 2), "area": round(area, 1), "pts": pts, **fix.get(str(ident), {})})
    roads = []
    rename = conf.get("streetNames", {})
    for r in raw["roads"]:
        cls, sub = r["class"], r.get("sub")
        flags = r.get("flags", [])
        if cls in conf.get("without", []) or "is_tunnel" in flags and (cls in WALK or conf.get("district") and (not r.get("name") or r["name"] in conf.get("noTunnels", []))) or cls == "steps" and not conf.get("steps") or r.get("shut") and cls in WALK or "is_abandoned" in flags:
            continue
        kind = WAY.get(cls, cls)
        drivable = cls not in WALK
        rname = rename.get(r.get("name", ""), r.get("name", ""))
        surface = r.get("surface") or ("gravel" if cls in ("track", "unknown") else "ground" if cls == "path" else "asphalt" if drivable or cls == "cycleway" else "paving_stones")
        width = r.get("width") or WIDE.get(sub) or (11.0 if cls == "motorway" and sub != "link" else 6.0 if cls == "motorway" else road_width(kind))
        if drivable and cls in ("residential", "living_street") and width < 4.2:
            width = 4.2
        width = conf.get("widths", {}).get(rname, width)
        for p in parts(G(r), "LineString"):
            if p.length > 0.5:
                roads.append({"id": number(r.get("id"), 0), "name": rname if drivable or cls == "pedestrian" else "", "type": kind, "drivable": drivable, "width": round(width, 1), "lanes": 1 if r.get("one") else 0, "surface": HARD.get(surface, surface),
                              "pts": ring(p.coords, 2), "widthSource": "osm" if r.get("width") else "default", **({"oneway": 1} if r.get("one") else {}), **({"bridge": 1} if "is_bridge" in flags else {}), **({"sub": sub} if sub else {})})
    rails = [{"main": 1 if "is_passenger" in r.get("flags", []) else 0, "pts": ring(p.coords, 2)} for r in raw["rails"] if r["class"] == "standard_gauge" and not {"is_disused", "is_abandoned"} & set(r.get("flags", []))
             for p in parts(G(r), "LineString") if p.length > 2]
    # Several records may tell of the same metal
    seen, own = [], []
    for r in sorted(rails, key=lambda r: (-r["main"], -LineString(r["pts"]).length)):
        line = LineString(r["pts"])
        if any(line.buffer(0.4).intersection(o).length > 0.8 * line.length for o in seen):
            continue
        seen.append(line)
        own.append(r)
    areas, waterways = [], []
    word = {"farmland": "farmland", "meadow": "meadow", "grass": "grass", "forest": "forest", "park": "park", "village_green": "park", "playground": "playground", "cemetery": "cemetery", "industrial": "industrial"}
    for u in raw["use"]:
        kind = word.get(u["class"])
        if u["class"] == "pitch":
            kind = f"pitch_{(u.get('sport') or 'multi').split(';')[0]}"
        if u["class"] == "track":
            kind = "track_running"
        if kind:
            for p in parts(G(u), "Polygon"):
                if p.area > 20:
                    areas.append({"name": u.get("name", ""), "kind": kind, "cx": round(p.centroid.x, 2), "cz": round(p.centroid.y, 2), "pts": ring(p.exterior.coords[:-1], 1)})
    for u in raw["land"]:
        if u["class"] in ("forest", "wood", "wetland"):
            for p in parts(G(u), "Polygon"):
                areas.append({"name": "", "kind": "wetland" if u["class"] == "wetland" else "forest", "cx": round(p.centroid.x, 2), "cz": round(p.centroid.y, 2), "pts": ring(p.exterior.coords[:-1], 1)})
    for w in raw["water"]:
        for p in parts(G(w), "Polygon"):
            if p.area > 30 and w["class"] != "swimming_pool":
                river = not w["name"] and w["class"] == "river" and p.area > 50_000
                areas.append({"name": river_name(conf, p) if river else w["name"], "kind": "water", "cx": round(p.centroid.x, 2), "cz": round(p.centroid.y, 2), "pts": ring(p.exterior.coords[:-1], 1)})
                told = next((h for x, z, h in conf.get("waters", []) if p.contains(Point(x, z))), None)
                if told is not None:
                    areas[-1]["level"] = told
                islands = [ring(h.coords[:-1], 1) for h in p.interiors if Polygon(h).area > 40]
                if islands:
                    areas[-1]["holes"] = islands
        for p in parts(G(w), "LineString"):
            waterways.append({"name": w["name"], "type": w["class"], "pts": ring(p.coords, 1)})
    return {"buildings": buildings, "roads": roads, "rails": own, "areas": areas, "waterways": waterways}


def drop_hidden(buildings, keep):
    """Large halls are traced several times over, by the map and by more than one pass of the survey. What stands inside another building and is no higher cannot be seen, or flickers with it."""
    polys = [Polygon(b["pts"]).buffer(0) for b in buildings]
    tree, gone = STRtree(polys), set()
    # Names and numbers stay; of two alike the one of the map, whose numbers are the smaller ones
    for i in sorted(range(len(buildings)), key=lambda i: (polys[i].area, -buildings[i]["id"])):
        b = buildings[i]
        if b["num"] or b["name"] or b["id"] in keep:
            continue
        for j in tree.query(polys[i]):
            c = buildings[j]
            if j == i or j in gone:
                continue
            shared = polys[i].intersection(polys[j]).area / polys[i].area
            twin = shared > 0.8 and polys[j].area < 1.25 * polys[i].area
            if twin and not c["num"] and not c["name"] and c["id"] not in keep and b["id"] < c["id"]:
                continue
            if twin and b["area"] > 250 and abs(b["h"] - c["h"]) > 0.4 and c["id"] not in keep:
                # Masts and chimneys on a roof count as its height in one pass and not in the other
                c["h"] = min(b["h"], c["h"])
                gone.add(i)
                break
            if b["h"] <= c["h"] + 0.4 and shared > (0.8 if twin else 0.92):
                gone.add(i)
                break
    print(f"  dropped {len(gone)} hidden inside another building")
    return [b for i, b in enumerate(buildings) if i not in gone]


def river_name(conf, water):
    """Broad rivers have no name of their own in the source. Where two meet, `river` of the place says which square belongs to which; the first that holds the middle counts."""
    river = conf.get("river", "")
    return river if isinstance(river, str) else next((name for name, sq in river.items() if box(*sq).contains(water.representative_point())), "")


def addresses(buildings, raw, streets, rename):
    """Every number of the register of addresses goes to the building it stands in, or else to the nearest within 14 m that has none and can be a house."""
    polys = [Polygon(b["pts"]).buffer(0) for b in buildings]
    tree, found = STRtree(polys), defaultdict(list)
    shortest = {plain_street(s).lower(): s for s in streets}
    loose = 0
    for x, z, street, num in raw["addresses"]:
        p = Point(x, z)
        hit = next((int(k) for k in tree.query(p, predicate="intersects")), None)
        if hit is None:
            near = sorted((polys[int(k)].distance(p), int(k)) for k in tree.query(p.buffer(14)) if polys[int(k)].area > 40)
            hit = near[0][1] if near else None
        if hit is None:
            loose += 1
            continue
        name = rename.get(street, plain_street(street))
        found[hit].append((shortest.get(name.lower(), name), str(num)))
    order = lambda n: (int(re.match(r"\d*", n)[0] or 0), n)
    for k, list_ in found.items():
        street, num = min(list_, key=lambda a: (not a[0], order(a[1].split("/")[-1])))
        reg, _, own = num.partition("/")
        buildings[k].update({"street": street, "num": own or reg, **({"reg": reg} if own else {})})
        if len({n for _, n in list_}) > 2:
            buildings[k]["doors"] = len({n for _, n in list_})
    print(f"  {len(raw['addresses'])} addresses, {len(found)} buildings have one, {loose} stand where no building is")


def vineyards(ident, raw):
    """Vineyards with the way their rows run, if vineyard_rows.py has looked at them. Where the photo shows no rows the vineyard lies fallow."""
    if not os.path.exists(at(ident, "_rows")):
        return []
    told = {(r["x"], r["z"]): r for r in load(at(ident, "_rows"))}
    out = []
    for u in raw["use"]:
        if u["class"] != "vineyard":
            continue
        for p in parts(shape(u["g"]), "Polygon"):
            r = told.get((round(p.centroid.x, 1), round(p.centroid.y, 1)))
            out.append({"name": u.get("name", ""), "kind": "vineyard", "cx": round(p.centroid.x, 2), "cz": round(p.centroid.y, 2), "pts": ring(p.exterior.coords[:-1], 1), **({"rows": r["yaw"]} if r and r["sure"] >= 0.15 else {})})
    return out


def classify(buildings, areas, roads):
    named = [LineString(r["pts"]) for r in roads if r["drivable"] and r["name"]]
    st = STRtree(named)
    zones = [(a["kind"], Polygon(a["pts"]).buffer(0)) for a in areas if a["kind"] == "industrial"]
    zt = STRtree([z[1] for z in zones]) if zones else None
    for b in buildings:
        name, area = b["name"].lower(), b["area"]
        kind = b.pop("kind", None) or KIND.get(b["class"])
        if re.search(r"kostol", name):
            kind = "church"
        elif re.search(r"kaplnka|dom smútku", name):
            kind = "chapel"
        elif re.search(r"synagóga", name):
            kind = "synagogue"
        elif re.search(r"materská škola|\bmš\b", name):
            kind = "kindergarten"
        elif re.search(r"škola|gymnázium|\bzš\b", name):
            kind = "school"
        elif re.search(r"poliklinika|nemocnic|zdravotn", name):
            kind = "clinic"
        elif re.search(r"\boz\b|\bor hazz\b|hasič", name):
            kind = "fire_station"
        elif re.search(r"kultúrny|sokolovňa|\bkino\b|malina", name):
            kind = "community"
        road = st.nearest(Point(b["cx"], b["cz"])) if named else None
        far = named[road].distance(Point(b["cx"], b["cz"])) if road is not None else 99
        works = zt is not None and len(zt.query(Point(b["cx"], b["cz"]), predicate="within")) > 0
        if not kind:
            if b.get("num"):
                # A block of flats has several entrances, each with a number of its own
                kind = "apartments" if b.get("doors", 0) > 2 and area > 220 else "industrial" if works and area > 250 else "commercial" if area > 420 else "house"
            else:
                kind = "industrial" if works and area > 60 or area > 700 else "commercial" if area > 380 else "house" if area >= 75 and far < 24 else "shed"
        b["kind"] = kind
        yield b, far


def height(b):
    """No open source reachable from here has the heights of these places; a tag of OpenStreetMap wins, then the number of floors, then the kind of house (estimate)."""
    kind, area = b["kind"], b["area"]
    if b["height"]:
        return max(2.2, float(b["height"])), "osm"
    if b["floors"]:
        return round(b["floors"] * (2.9 if kind == "apartments" else 3.1) + (0.9 if kind == "apartments" else 0.6 if b["floors"] > 1 else 0.3), 1), "osm"
    fixed = {"church": 9.0, "chapel": 4.2, "synagogue": 9.0, "school": 8.0, "community": 7.8, "municipal": 7.2, "gym": 7.5, "fire_station": 6.4, "clinic": 7.0, "kindergarten": 6.4, "industrial": 7.0 if area > 900 else 5.0, "commercial": 5.0, "shed": 2.6}
    if kind == "apartments":
        return (12.5 if area > 300 else 9.6), "estimate"
    if kind in fixed:
        return fixed[kind], "estimate"
    # Squarish houses with a number date from the 1960s on: raised ground floor, every third with an upper one (guess)
    if squareness(b["pts"]) < 1.6 and area > 70:
        return (6.0 if area > 95 and (b["id"] * 2654435761 >> 9) % 3 == 0 else 4.0), "estimate"
    return 3.2, "estimate"


def roof(b, air):
    if b["roofTag"] in ("flat", "gabled", "hipped", "pyramidal"):
        return {"flat": "flat", "gabled": "gable", "hipped": "hip", "pyramidal": "hip"}[b["roofTag"]]
    if air[1] or b["kind"] in ("industrial", "gym") and b["area"] > 400 or b["kind"] in ("apartments", "commercial", "clinic") and b["area"] > 450:
        return "flat"
    if air[2]:
        return "cross"
    return "hip" if b["kind"] == "house" and squareness(b["pts"]) < 1.2 and b["area"] > 70 else "gable"


def fronts(buildings, roads):
    """Which walls look on a street: a named one lies straight ahead within 26 m with nothing built between."""
    streets = [LineString(r["pts"]) for r in roads if r["drivable"] and r["name"] and len(r["pts"]) > 1]
    polys = [Polygon(b["pts"]).buffer(0) for b in buildings]
    st, bt = STRtree(streets), STRtree(polys)
    for b, own in zip(buildings, polys):
        pts = b["pts"]
        turn = 1 if sum(a[0] * q[1] - q[0] * a[1] for a, q in zip(pts, pts[1:] + pts[:1])) > 0 else -1
        front = []
        for i, (a, q) in enumerate(zip(pts, pts[1:] + pts[:1])):
            ln = math.dist(a, q)
            if ln < 2.2:
                continue
            nx, nz = (q[1] - a[1]) / ln * turn, -(q[0] - a[0]) / ln * turn
            mx, mz = (a[0] + q[0]) / 2, (a[1] + q[1]) / 2
            ray = LineString([(mx + nx * 0.3, mz + nz * 0.3), (mx + nx * 26, mz + nz * 26)])
            hits = [streets[int(k)].intersection(ray) for k in st.query(ray, predicate="intersects")]
            if hits:
                near = min(Point(ray.coords[0]).distance(h) for h in hits)
                way = LineString([ray.coords[0], ray.interpolate(near)])
                if not any(polys[int(k)] is not own for k in bt.query(way, predicate="intersects")):
                    front.append(i)
        if front:
            b["front"] = front


def limits(conf, raw, roads):
    """Where the boards with the name of the place stand: a main road leaves the ground around the houses (estimated)."""
    built = shapely.unary_union([Point(x, z).buffer(90) for x, z, *_ in raw["addresses"]])
    built = max(parts(built, "Polygon"), key=lambda g: g.area)
    inner, out = box(*conf["bounds"]).buffer(-25), []
    for r in roads:
        if r["type"] in ("secondary", "tertiary", "primary") and r["surface"] == "asphalt" and r["width"] < 11:
            hit = LineString(r["pts"]).intersection(built.exterior)
            for p in getattr(hit, "geoms", [hit]):
                if not p.is_empty and p.geom_type == "Point" and inner.contains(p) and all(math.dist(o, (p.x, p.y)) > 120 for o in out):
                    out.append([round(p.x, 1), round(p.y, 1)])
    return out


class Net:
    """The streets as a bus uses them."""

    def __init__(self, roads):
        self.next, self.pos = defaultdict(list), {}
        for r in roads:
            if not r["drivable"] or r["type"] == "track" or r.get("sub") in ("driveway", "parking_aisle"):
                continue
            cost = {"primary": 1, "secondary": 1, "tertiary": 1, "residential": 1.4, "unclassified": 1.2, "service": 1.8}.get(r["type"], 1.6)
            for a, b in zip(r["pts"], r["pts"][1:]):
                ka, kb = tuple(a), tuple(b)
                d = math.dist(a, b)
                self.next[ka].append((kb, d * cost))
                if not r.get("oneway"):
                    self.next[kb].append((ka, d * cost))
                else:
                    self.next[kb] += []
        self.points = list(self.next)

    def near(self, p):
        return min(self.points, key=lambda q: math.dist(p, q))

    def way(self, a, b, block=()):
        import heapq
        best, prev, heap = {a: 0}, {}, [(0, a)]
        while heap:
            d, p = heapq.heappop(heap)
            if p == b:
                out = [p]
                while p in prev:
                    p = prev[p]
                    out.append(p)
                return out[::-1]
            if d > best[p]:
                continue
            for q, w in self.next[p]:
                if q not in block and d + w < best.get(q, 1e18):
                    best[q], prev[q] = d + w, p
                    heapq.heappush(heap, (d + w, q))
        raise SystemExit(f"no way from {a} to {b}")


def lines(conf, roads, stops):
    """Bus lines: the way there and back along real streets, through the points the config names and past the real stops."""
    net, out = Net(roads), []
    for l in conf.get("lines", []):
        ways, served = {}, {}
        for side in ("out", "back"):
            via = [net.near(p) for p in l[side]]
            way = [via[0]]
            for a, b in zip(via, via[1:]):
                way += net.way(a, b)[1:]
            line = LineString(way)
            ways[side] = [list(p) for p in way]
            got = []
            for s in stops:
                if l["no"] in s["route"].split(";") and line.distance(Point(s["x"], s["z"])) < 14:
                    at_ = line.project(Point(s["x"], s["z"]))
                    p, q = line.interpolate(max(0, at_ - 1)), line.interpolate(at_ + 1)
                    # The bus stops on its right
                    if (q.x - p.x) * (s["z"] - p.y) - (q.y - p.y) * (s["x"] - p.x) > 0:
                        got.append((at_, s))
            served[side] = [[s["name"], s["x"], s["z"]] for _, s in sorted(got, key=lambda t: t[0])]
        out.append({"no": l["no"], "to": l["to"], "from": l["from"], "out": ways["out"], "back": ways["back"], "stopsOut": served["out"], "stopsBack": served["back"], "loop": l.get("loop", 0), **({"boards": l["boards"]} if "boards" in l else {})})
        print(f"  line {l['no']}: {round(LineString(ways['out']).length)} m there, {[s[0] for s in served['out']]}; {round(LineString(ways['back']).length)} m back, {[s[0] for s in served['back']]}")
    return out


def build(ident, conf, bare=False):
    raw = load(at(ident, "_overture"))
    air = load(at(ident, "_aerial"))
    data = shapes(raw, conf)
    x0, z0, x1, z1 = conf["bounds"]
    inside = lambda x, z, pad=0: x0 - pad <= x <= x1 + pad and z0 - pad <= z <= z1 + pad
    roads, areas = data["roads"], data["areas"] + vineyards(ident, raw)
    addresses(data["buildings"], raw, {r["name"] for r in roads if r["name"]}, conf.get("streetNames", {}))
    buildings = []
    for b, _ in classify(data["buildings"], areas, roads):
        look = air["roofs"].get(str(b["id"]), ["#8a7a6c", 0, 0])
        h, source = (b["wallHeight"], "observed-estimate") if b.get("wallHeight") else height(b)
        buildings.append({"id": b["id"], "name": b["name"], "street": b.get("street", ""), "num": b.get("num", ""), **({"reg": b["reg"]} if b.get("reg") else {}),
                          "wall": b["wallTag"] if re.match(r"#[0-9a-f]{6}$", b.get("wallTag") or "") else PLASTER[(b["id"] * 2654435761 >> 7) % len(PLASTER)],
                          "roof": b.get("roof") or roof(b, look), **({"roofTag": b["roofTag"]} if b.get("roofTag") else {}), "roofColor": b["roofPaint"] if re.match(r"#[0-9a-f]{6}$", b.get("roofPaint") or "") else roof_colour(look[0]), "kind": b["kind"], "h": h, "source": b["source"], "heightSource": source,
                          "cx": b["cx"], "cz": b["cz"], "area": b["area"], "pts": b["pts"]})
    buildings = place_survey.measured_roofs(ident, buildings, [LineString(r["pts"]) for r in roads if r["drivable"] and r["name"] and len(r["pts"]) > 1], conf.get("keep", []), roof_colour)
    for b in buildings:
        b.pop("roofTag", None)
        ov = conf.get("buildings", {}).get(str(b["id"]))
        if ov:
            for k in ("name", "kind", "wall", "roofColor", "blank"):
                if k in ov:
                    b[k] = ov[k]
            if ov.get("roof") == "flat" and b["roof"] != "flat":
                rise = max((w[8] for w in b.get("wings", [])), default=0.0)
                b["h"] = round(b["h"] + rise, 2)
                b["roof"] = "flat"
                b.pop("wings", None)
            if "h" in ov:
                b["h"] = ov["h"]
                b["heightSource"] = "observed"
                if b["roof"] == "flat":
                    b.pop("wings", None)
    if os.path.exists(at(ident, "_parts")):
        told = load(at(ident, "_parts"))["parts"]
        buildings = place_parts.split(place_parts.towers_of(buildings, told, conf.get("modelled", {})), told, conf.get("keep", []) + conf.get("whole", []))
    # Outlines drawn by hand from the aerial picture; an empty list takes away what the survey took for a house, such as a dense tree
    for i, pieces in conf.get("pieces", {}).items():
        whole = next((b for b in buildings if b["id"] == int(i)), None)
        if not whole:
            print(f"  {i} has pieces but is not there")
            continue
        buildings.remove(whole)
        for n, q in enumerate(pieces):
            g = Polygon(q["pts"])
            buildings.append({**{k: v for k, v in whole.items() if (n == 0 or k not in ("num", "reg")) and not (k == "wings" and "roof" in q)}, **{k: q[k] for k in ("roof", "roofColor") if k in q}, "id": whole["id"] + n * 10**13, "num": whole["num"] if n == 0 else "", "pts": ring(q["pts"]), "h": q["h"], "heightSource": "estimated",
                              "cx": round(g.centroid.x, 2), "cz": round(g.centroid.y, 2), "area": round(g.area, 1)})
    buildings = drop_hidden(drop_doubles(buildings), set(conf.get("keep", [])) | {int(i) for i in conf.get("buildings", {})})
    # Two pieces of one building may come back from the cutting with the same number
    used = set()
    for b in buildings:
        while b["id"] in used:
            b["id"] += 30 * 10**13
        used.add(b["id"])
    # Rows of garages are single houses with a number of their own in OpenStreetMap: small, flat, no street in the address, wall to wall with two others (seen in Agátová)
    small = [b for b in buildings if b["kind"] in ("house", "shed") and 12 < b["area"] < 46 and b["h"] < 4.6 and b["roof"] == "flat" and not b["street"]]
    if small and conf.get("garages"):
        row = STRtree([Polygon(b["pts"]).buffer(0.3) for b in small])
        beside = [set(row.query(g, predicate="intersects")) for g in row.geometries]
        rows = {i for i, n in enumerate(beside) if len(n) > 2}
        # The last one of a row has a neighbour on one side only
        lined = [b for i, b in enumerate(small) if b["kind"] == "house" and (i in rows or beside[i] & (rows - {i}))]
        for b in lined:
            b["kind"] = "shed"
        print(f"  {len(lined)} garages in rows")
    # Remove unverified ML footprints and tiny lidar street-glitches blocking named drivable roads (after IDs are fixed)
    named_dr = [(r, LineString(r["pts"]), LineString(r["pts"]).buffer(r["width"] / 2 - 0.3)) for r in roads if r["drivable"] and r["name"] and len(r["pts"]) > 1]
    keep_ids = set(conf.get("keep", []))
    if named_dr:
        dr_tree = STRtree([g for _, _, g in named_dr])
        clean_b, dropped_r = [], 0
        for b in buildings:
            if b["id"] not in keep_ids and not b["num"] and not b["name"]:
                bp = Polygon(b["pts"]).buffer(0)
                if b["source"] == "aerial-detection":
                    if any(bp.intersection(named_dr[k][2]).area > 1.5 for k in dr_tree.query(bp, predicate="intersects")):
                        dropped_r += 1
                        continue
                elif b["id"] >= 8_000_000_000 and b["area"] < 65 and b["kind"] in ("shed", "apartments", "commercial"):
                    if any(named_dr[k][1].distance(bp) < 0.9 for k in dr_tree.query(bp, predicate="intersects")):
                        dropped_r += 1
                        continue
            clean_b.append(b)
        if dropped_r:
            print(f"  dropped {dropped_r} road-blocking unnumbered footprints")
        buildings = clean_b
    # Houses a street goes through, and lanes that end inside a hall; what src/ knows by its number stays whole
    rooms = {int(i) for f in glob.glob(os.path.join(OUT, "../../src/**/*.ts"), recursive=True) for i in re.findall(r"(?<![\d.])\d{6,16}(?![\d.])", open(f, encoding="utf-8").read().replace("_", ""))}
    buildings, roads, overhead = place_passages.apply(buildings, roads, rooms | keep_ids | set(conf.get("whole", [])) | {int(i) for i in conf.get("buildings", {})})
    # Narrow default-width residential lanes where real buildings stand closer than half the default carriageway
    b_polys_all = [Polygon(b["pts"]).buffer(0) for b in buildings]
    b_tree_all = STRtree(b_polys_all)
    for r in roads:
        if r["drivable"] and r["name"] and r.get("widthSource") == "default" and r["type"] in ("residential", "living_street") and r["name"] not in conf.get("widths", {}) and len(r["pts"]) > 1:
            rl = LineString(r["pts"])
            half = r["width"] / 2
            dists = [rl.distance(b_polys_all[k]) for k in b_tree_all.query(rl.buffer(half - 0.3), predicate="intersects") if b_polys_all[k].intersection(rl.buffer(half - 0.3)).area > 2.5]
            near_d = [d for d in dists if d >= 0.9]
            if near_d:
                r["width"] = max(3.6, round(min(r["width"], min(near_d) * 2 - 0.2), 1))
    paint_annexes(buildings)

    things = lambda *kinds: [(t, shape(t["g"])) for t in raw["things"] if t["class"] in kinds]
    points = lambda *kinds: [[round(g.centroid.x, 1), round(g.centroid.y, 1)] for t, g in things(*kinds) if inside(g.centroid.x, g.centroid.y)]
    short = lambda s: re.sub(rf"^{conf['name']},\s*", "", s)
    stops = [{"name": short(t.get("name", "")) or conf["name"], "x": round(g.centroid.x, 2), "z": round(g.centroid.y, 2), "shelter": t.get("tags", {}).get("shelter") == "yes", "route": t.get("tags", {}).get("route_ref", "")}
             for t, g in things("bus_stop") if inside(g.centroid.x, g.centroid.y)]
    crossings = []
    named_lines = STRtree([LineString(r["pts"]) for r in roads if r["drivable"] and r["name"]])
    for p in points("crossing"):
        if all(math.dist(p, q) > 5 for q in crossings) and len(named_lines.query(Point(p), predicate="dwithin", distance=2.5)):
            crossings.append(p)
    barriers = []
    # Only what is near a fence is taken from it: a whole city in one piece takes minutes
    solid = STRtree([Polygon(b["pts"]).buffer(0.05) for b in buildings])
    ways = STRtree([LineString(r["pts"]).buffer(r["width"] / 2 if r["drivable"] else 1.1) for r in roads if r.get("sub") != "crosswalk"])
    less = lambda g, tree: g.difference(shapely.unary_union(tree.geometries[tree.query(g)]))
    open_ground = shapely.unary_union([Point(x, z).buffer(r) for x, z, r in conf.get("unfenced", [])]) if conf.get("unfenced") else None
    for t, g in things("fence", "wall", "hedge", "retaining_wall"):
        if g.geom_type == "Polygon":
            g = g.exterior
        # Where a street or a path goes through there is a gate, whether the map knows it or not
        cut = less(less(g, ways), solid)
        if open_ground is not None:
            cut = cut.difference(open_ground)
        for p in parts(cut, "LineString"):
            if p.length > 1.5:
                barriers.append({"kind": "hedge" if t["class"] == "hedge" else "fence" if t["class"] == "fence" else "wall", "pts": ring(p.coords)})
    fences = place_survey.yards(ident, buildings, barriers, roads, bare)
    if fences is None:
        fronts(buildings, roads)
    parkings = [{"cx": round(g.centroid.x, 2), "cz": round(g.centroid.y, 2), "pts": ring(p.exterior.coords[:-1])} for t, g in things("parking") for p in parts(less(g, solid), "Polygon") if p.area > 25]
    stalls = [ring(g.minimum_rotated_rectangle.exterior.coords[:4]) for t, g in things("parking_space") if g.geom_type == "Polygon" and g.area < 40]

    pois, locker = [], 0
    geo = lambda x, z: {"lat": round(LAT0 - z / K, 6), "lon": round(LON0 + x / (K * COS), 6)}
    houses = STRtree([Polygon(b["pts"]).buffer(0) for b in buildings])
    word = {"church": "church", "school": "school", "community": "community", "clinic": "clinic", "fire_station": "fire_station", "commercial": "shop"}
    named = {}
    for b in buildings:
        if b["name"] and b["kind"] in word and not any(p["name"] == b["name"] and math.dist((p["x"], p["z"]), (b["cx"], b["cz"])) < 60 for p in pois):
            pkind = word[b["kind"]]
            low_n = b["name"].lower()
            if pkind == "shop":
                if re.search(r"restaurant|grill|pizzeri|bistro|reštaur", low_n):
                    pkind = "restaurant"
                elif re.search(r"vináreň|hostinec|\bpub\b|\bbar\b|krčm", low_n):
                    pkind = "pub"
                elif re.search(r"cafe|kaviareň|gelato|zmrzlin", low_n):
                    pkind = "cafe"
                elif re.search(r"^hotel |pozagas|^nafta$|^oc |obchodné centrum|dom obchodných", low_n):
                    continue
            pois.append({"name": b["name"], "kind": pkind, "x": b["cx"], "z": b["cz"], **geo(b["cx"], b["cz"])})
            named[b["id"]] = 1
    for x, z, cat, name, sure in sorted(raw["places"], key=lambda p: -p[4]):
        kind = SHOPS[cat]
        if not inside(x, z) or sure < conf.get("sure", 0.6) or name in conf.get("notPlaces", []) or len(name) > 34:
            continue
        if kind == "locker":
            kind = "alzabox" if "alza" in name.lower() else "zbox"
        low = re.sub(r"\W+", "", name.lower())
        if any((re.sub(r"\W+", "", p["name"].lower())[:7] == low[:7] or math.dist((p["x"], p["z"]), (x, z)) < (12 if kind != "zbox" else 4)) and math.dist((p["x"], p["z"]), (x, z)) < 140 for p in pois):
            continue
        # A sign needs a wall: the place is moved into the building it belongs to
        k = houses.nearest(Point(x, z))
        if kind not in ("zbox", "alzabox", "fuel") and houses.geometries[k].distance(Point(x, z)) > 18:
            continue
        pois.append({"name": name, "kind": "shop" if kind == "fuel" else kind, "x": round(x, 2), "z": round(z, 2), **geo(x, z)})
    for p in conf.get("pois", []):
        pois.append({**p, **geo(p["x"], p["z"])})

    # Bare rock, where the picture takes scrub and shadows for trees
    bald = conf.get("noTrees", [])
    trees = [t for t in air["trees"] if not any(math.hypot(t[0] - x, t[1] - z) < r for x, z, r in bald)]
    # Seen in Street View and missing in the aerial photo: x, z, half the width of the crown
    trees += [t for t in conf.get("plant", []) if all(math.dist(t[:2], o[:2]) > 2.5 for o in trees)]
    # Fences and walls of OpenStreetMap that look otherwise and stand in `fences` instead: every line within a metre of such a point
    for x, z in conf.get("noFences", []):
        barriers = [b for b in barriers if LineString(b["pts"]).distance(Point(x, z)) > 1]
    # Brooks in a pipe under the streets: inside these circles, and wherever the line leads through houses
    pipes = shapely.unary_union([Point(x, z).buffer(r) for x, z, r in conf.get("piped", [])] + [g.buffer(3) for g in houses.geometries])
    data["waterways"] = [{**w, "pts": ring(p.coords, 1)} for w in data["waterways"] for p in parts(LineString(w["pts"]).difference(pipes), "LineString") if p.length > 4]
    # Railings of a bridge that has a model of its own
    for i in conf.get("noBarriers", []):
        deck = LineString(next(r["pts"] for r in roads if r["id"] == i)).buffer(4)
        barriers = [b for b in barriers if not deck.contains(LineString(b["pts"]))]
    road_ground = shapely.unary_union([LineString(r["pts"]).buffer(r["width"] / 2 + 0.8) for r in roads if r["drivable"] and len(r["pts"]) > 1])
    walk_ground = shapely.unary_union([LineString(r["pts"]).buffer(r["width"] / 2 + 0.45) for r in roads if not r["drivable"] and r["type"] in ("footway", "cycleway", "pedestrian") and r["surface"] not in ("ground", "dirt", "grass", "unpaved") and len(r["pts"]) > 1])
    shapely.prepare(road_ground)
    shapely.prepare(walk_ground)
    trees = [t for t in trees if not walk_ground.contains(Point(t[:2]))]
    # A crown over the street or over a roof has its trunk beside it: moved there if that is near, else it is no tree of its own
    taken = STRtree([road_ground.buffer(-0.6), *(Polygon(b["pts"]).buffer(0.3) for b in buildings)] if not road_ground.is_empty else [Polygon(b["pts"]).buffer(0.3) for b in buildings])
    pieces = STRtree([g for t in taken.geometries for g in (t.geoms if hasattr(t, "geoms") else [t])])
    beside = []
    for t in trees:
        p = Point(t[:2])
        for _ in range(3):
            k = pieces.query(p, predicate="within")
            if not len(k):
                beside.append([round(p.x, 1), round(p.y, 1), *t[2:]])
                break
            edge = pieces.geometries[k[0]].boundary
            q = edge.interpolate(edge.project(p))
            d = p.distance(q)
            if d > 3.5:
                break
            p = Point(q.x + (q.x - p.x) / max(d, 0.01) * 0.25, q.y + (q.y - p.y) / max(d, 0.01) * 0.25)
    trees = beside
    cells = defaultdict(list)
    for q in trees:
        cells[int(q[0] // 3), int(q[1] // 3)].append(q)
    alone = lambda p: all(math.dist(p.coords[0], q[:2]) > 2.5 for i in (-1, 0, 1) for k in (-1, 0, 1) for q in cells.get((int(p.x // 3) + i, int(p.y // 3) + k), ()))
    for t in raw["land"]:
        g = shape(t["g"])
        spots = [g] if t["class"] == "tree" and g.geom_type == "Point" else [g.interpolate(d) for d in range(3, int(g.length), 8)] if t["class"] == "tree_row" and g.geom_type == "LineString" else []
        for p in spots:
            if inside(p.x, p.y) and not road_ground.contains(p) and not walk_ground.contains(p) and not len(solid.query(p, predicate="within")) and alone(p):
                trees.append([round(p.x, 1), round(p.y, 1), 2.6])
                cells[int(p.x // 3), int(p.y // 3)].append(trees[-1])
    # Woods are drawn as thick as the photo shows them only near streets; further in every second tree will do
    near = shapely.unary_union([LineString(r["pts"]).buffer(45) for r in roads if r["name"]])
    shapely.prepare(near)
    tram = trams(ident, conf, raw)
    rail_ground = shapely.unary_union([LineString(r["pts"]).buffer(3.2) for r in data["rails"]] + [LineString(t).buffer(1.9) for t in (tram or {"tracks": []})["tracks"]])
    trees = [t for i, t in enumerate(trees) if (i % 2 == 0 or near.contains(Point(t[:2]))) and not rail_ground.intersects(Point(t[:2]))]

    platforms = [q for t, g in things("platform") for p in parts(g if g.geom_type != "LineString" else g.buffer(1.8, cap_style=2), "Polygon") if any(LineString(r["pts"]).distance(p) < 6 for r in data["rails"]) for q in straight(p)]
    for r in roads:
        r.pop("sub", None)
    # Concrete of an airfield; the widths of runway and taxiways are the usual ones, not measured
    concrete = shapely.unary_union([g if g.geom_type == "Polygon" else g.buffer(22.5 if t["class"] == "runway" else 11.5, cap_style=2) for t, g in things("apron", "runway", "taxiway", "helipad") if g.geom_type != "Point"] + [Polygon(q) for q in conf.get("ground", {}).get("concrete", [])])
    concrete = less(concrete.intersection(box(x0, z0, x1, z1)).simplify(0.3), solid) if not concrete.is_empty else concrete
    airfield = [{"kind": "concrete", "pts": ring(q.exterior.coords[:-1], 1)} for p in parts(concrete, "Polygon") for q in simple(p) if q.area > 30]
    # Other ground drawn by hand from the aerial picture
    airfield += [{"kind": k, "pts": ring(q)} for k, l in conf.get("ground", {}).items() if k != "concrete" for q in l]
    hills = load(at(ident, "_terrain")) if os.path.exists(at(ident, "_terrain")) else None
    out = {
        "meta": {"village": conf["name"], "district": conf.get("district", "Malacky"), "region": "Záhorie / Bratislavský kraj, Slovakia", "lat0": LAT0, "lon0": LON0, "cosLat": COS, "metersPerDeg": K, "bounds": {"minX": x0, "maxX": x1, "minZ": z0, "maxZ": z1}, "place": ident},
        "roads": roads, "buildings": buildings, "areas": areas, "waterways": data["waterways"], "barriers": barriers, "plotFences": fences or [], "parkings": parkings, "stalls": stalls, "crossings": crossings, "powerPoles": points("power_pole"), "pois": pois,
        "benches": points("bench"), "busStops": stops, "cityLimits": limits(conf, raw, roads), "trees": trees, "lines": lines(conf, roads, stops), "rails": data["rails"], "railPlatforms": platforms, "signals": points("traffic_signals"),
    }
    if overhead:
        out["overhead"] = overhead
    if tram:
        out["trams"] = tram
    if airfield:
        out["surfaces"] = airfield
    if hills:
        out["terrain"] = hills
    print(ident, {k: len(v) for k, v in out.items() if k != "meta"}, dict(Counter(b["kind"] for b in buildings)))
    # Last of all the second level: bridges, and the ramps that lead up to them
    if not bare and os.path.exists(at(ident, "_materials")):
        if conf.get("newFlat"):
            place_looks.new_houses(out["buildings"], conf.get("looks", {}))
        if conf.get("tiled"):
            place_looks.tiled(out["buildings"], conf.get("looks", {}))
        if conf.get("masts"):
            place_looks.lower_masts(out["buildings"], *conf["masts"])
        place_looks.apply(out["buildings"], {b["id"]: b["floors"] for b in data["buildings"] if b.get("floors")}, conf.get("looks", {}), load(at(ident, "_materials")), conf.get("blocks", False), conf.get("modern", False))
        if conf.get("windows"):
            place_windows.apply(out["buildings"], conf["windows"])
    if not bare and os.path.exists(at(ident, "_levels")):
        place_levels.apply(out, load(at(ident, "_levels")))
    save(os.path.join(OUT, f"{ident}-map.json"), out)


def straight(p):
    """A platform as four corners. One that bends with its tracks comes in straight pieces of about 24 m that overlap a little."""
    whole = p.minimum_rotated_rectangle
    if p.area > 0.75 * whole.area:
        return [ring(whole.exterior.coords[:4])]
    c = list(whole.exterior.coords[:4])
    if math.dist(c[0], c[1]) < math.dist(c[1], c[2]):
        c = c[1:] + c[:1]
    long, n = math.dist(c[0], c[1]), max(1, round(math.dist(c[0], c[1]) / 24))
    ux, uz, found = (c[1][0] - c[0][0]) / long, (c[1][1] - c[0][1]) / long, []
    side = (c[3][0] - c[0][0], c[3][1] - c[0][1])
    at = lambda d, k: (c[0][0] + ux * d + side[0] * k, c[0][1] + uz * d + side[1] * k)
    for i in range(n):
        d0, d1 = i * long / n - 0.4, (i + 1) * long / n + 0.4
        for q in parts(p.intersection(Polygon([at(d0, -0.1), at(d1, -0.1), at(d1, 1.1), at(d0, 1.1)])), "Polygon"):
            if q.area > 12:
                found.append(ring(q.minimum_rotated_rectangle.exterior.coords[:4]))
    return found


def squares(ident, m):
    """Paved ground of a city: the squares of the map, and what lies within 9 m of a pedestrian street and is not green. The width of 9 m is estimated."""
    raw = load(os.path.join(HERE, "places", f"{ident}_overture.json"))
    G = lambda r: shape(r["g"]).buffer(0)
    paved = [G(u).simplify(0.3) for u in raw["use"] if u["class"] in ("plaza", "pedestrian")] + [LineString(r["pts"]).buffer(r["width"] / 2 + 9, 3).simplify(0.4) for r in m["roads"] if r["type"] == "pedestrian" and len(r["pts"]) > 1]
    if not paved:
        return []
    green = unary_union([Polygon(a["pts"]).buffer(0) for a in m["areas"] if a["kind"] in ("grass", "park", "forest", "playground", "cemetery", "water")])
    ground, found = unary_union(paved).difference(green).buffer(-0.4).buffer(0.4), []

    def cut(p, left=12):
        """The game draws outlines without holes, so a piece with a hole is cut through it."""
        if p.area < 12:
            return
        if not p.interiors or not left:
            found.append({"kind": "paver", "pts": ring(p.exterior.coords[:-1], 1)})
            return
        c, (x0, z0, x1, z1) = Polygon(p.interiors[0]).centroid, p.bounds
        halves = (box(x0, z0, c.x, z1), box(c.x, z0, x1, z1)) if x1 - x0 > z1 - z0 else (box(x0, z0, x1, c.y), box(x0, c.y, x1, z1))
        for h in halves:
            for q in parts(p.intersection(h), "Polygon"):
                cut(q, left - 1)

    for p in parts(ground, "Polygon"):
        cut(p)
    print(f"  {len(found)} pieces of paved ground, {sum(Polygon(s['pts']).area for s in found):.0f} m²")
    return found


def beyond(ident, conf):
    """The tall houses of the boroughs next door as plain boxes, so that a city does not end at the edge of its map: middle, turn, sides, height, ground above the sea."""
    path = os.path.join(HERE, "..", "public", "data", f"{ident}-map.json")
    m, found, (x0, z0, x1, z1) = load(path), [], conf["bounds"]
    for other in conf.get("beyond", []):
        o = load(os.path.join(HERE, "..", "public", "data", f"{other}-map.json"))
        t = o["terrain"]
        for b in o["buildings"]:
            away = math.hypot(max(x0 - b["cx"], 0, b["cx"] - x1), max(z0 - b["cz"], 0, b["cz"] - z1))
            # Only what stands out over the others from so far away
            if away > 2400 or b["area"] < 90 or b["h"] < 11 + away / 90 or b["id"] in conf.get("drawn", []):
                continue
            p, q = max(zip(b["pts"], b["pts"][1:] + b["pts"][:1]), key=lambda e: math.dist(*e))
            yaw = -math.atan2(q[1] - p[1], q[0] - p[0])
            c, s = math.cos(yaw), math.sin(yaw)
            us, vs = [x * c - z * s for x, z in b["pts"]], [x * s + z * c for x, z in b["pts"]]
            w, d, u, v = max(us) - min(us), max(vs) - min(vs), (max(us) + min(us)) / 2, (max(vs) + min(vs)) / 2
            k = math.sqrt(b["area"] / (w * d))
            i, j = (max(0, min(n - 1, round((a - o_) / t["step"]))) for a, o_, n in ((b["cx"], t["x0"], t["nx"]), (b["cz"], t["z0"], t["nz"])))
            found.append([round(u * c + v * s, 1), round(-u * s + v * c, 1), round(yaw, 2), round(w * k, 1), round(d * k, 1), round(b["h"], 1), round(t["low"] + t["h"][j * t["nx"] + i] / 100, 1)])
    m["beyond"] = found
    m["surfaces"] = [s for s in m.get("surfaces", []) if s["kind"] != "paver"] + squares(ident, m)
    save(path, m)
    print(f"  {len(found)} houses beyond the edge of {ident}")


def levels(ident, conf):
    found = place_levels.fetch(reader(box(*conf["bounds"]).buffer(60)), parts)
    save(at(ident, "_levels"), found)
    print(f"  {len(found)} stretches of ways off the ground")


def materials(ident, conf):
    found = place_looks.fetch(reader(box(*conf["bounds"])))
    save(at(ident, "_materials"), found)
    print(f"  {len(found)} walls")


def heights(ident, conf):
    found = place_parts.fetch(reader(box(*conf["bounds"])))
    save(at(ident, "_parts"), {"release": RELEASE, "parts": found})
    print(f"  {len(found)} outlines with a height or floors")


if __name__ == "__main__":
    step, ids = sys.argv[1], sys.argv[2:]
    for one in ids or ["kostoliste", "jakubov", "malacky"]:
        {"fetch": fetch, "parts": heights, "levels": levels, "materials": materials, "aerial": aerial, "map": build, "bare": lambda *a: build(*a, bare=True), "beyond": beyond}[step](one, load(at(one, "")))
