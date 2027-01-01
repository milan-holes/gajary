"""
Towers and the low terraces around them, for build_place.py. The survey gives every outline one height, its highest point: a terrace that touches a tower stood as high as the tower.
OpenStreetMap draws such buildings in parts and counts their floors; `split` takes the two apart. Where nothing speaks against the survey, the survey stays as it is.

    uv run --with shapely --with pyarrow scripts/build_place.py parts <id>        # the parts, to scripts/places/<id>_parts.json

Heights set here are estimated from floors, unless the survey measured the part or OpenStreetMap has its height.
"""

from shapely.geometry import Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree

def outline(g):
    return [[round(x, 2), round(z, 2)] for x, z in g.exterior.coords[:-1]]


WIDE = ("commercial", "industrial", "municipal", "school", "fire_station")


def fetch(rows):
    """Whatever says how high it is: parts of buildings, and buildings without parts. `t` is the height of the whole where the parts do not tell where it is reached."""
    out, whole, low = [], {}, {}
    for r, g in rows("buildings", "building"):
        if g.geom_type != "Polygon":
            continue
        if r.get("has_parts"):
            whole[r["id"]] = (r["height"], r["num_floors"], g)
        elif r["height"] or r["num_floors"]:
            out.append({"h": r["height"], "f": r["num_floors"], "pts": outline(g)})
    for r, g in rows("buildings", "building_part"):
        if g.geom_type == "Polygon" and (r["height"] or r["num_floors"]):
            out.append({"h": r["height"], "f": r["num_floors"], "pts": outline(g)})
            low.setdefault(r["building_id"], []).append((r["height"] or r["num_floors"] * 3.1, g, out[-1]))
    for i, (h, f, g) in whole.items():
        top = h or (f or 0) * 3.1
        if top and i in low and all(q < 0.7 * top for q, _, _ in low[i]):
            # Only the low parts are drawn: the rest of the whole is the tower, or nobody knows where it stands
            rest = solid(g.difference(unary_union([q for _, q, _ in low[i]])), 80)
            out += [{"h": h, "f": f, "pts": outline(p)} for p in rest]
            for _, _, q in [] if rest else low[i]:
                q["t"] = round(top, 1)
    return [{k: v for k, v in q.items() if v} for q in out]


def solid(g, least=12):
    """The pieces one could build: no slivers, no holes (what stands in the hole covers it)."""
    g = g.buffer(-0.7, join_style=2).buffer(0.7, join_style=2)
    return [Polygon(p.exterior).simplify(0.25) for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and p.area >= least]


def rows_of_garages(parts):
    """Small things of the same height that touch count as one: every garage of a row is drawn by itself."""
    small, out = {}, []
    for q in parts:
        g = Polygon(q["pts"]).buffer(0)
        if g.area < 80:
            small.setdefault((q.get("h"), q.get("f"), q.get("t")), []).append(g.buffer(0.3, join_style=2))
        else:
            out.append(q)
    for (h, f, t), g in small.items():
        u = unary_union(g)
        out += [{k: v for k, v in {"h": h, "f": f, "t": t}.items() if v} | {"pts": outline(Polygon(p.exterior))} for p in getattr(u, "geoms", [u])]
    return out


def split(buildings, parts, keep):
    parts = rows_of_garages(parts)
    P = [Polygon(q["pts"]).buffer(0) for q in parts]
    tree = STRtree(P)
    B = [Polygon(b["pts"]).buffer(0) for b in buildings]
    btree = STRtree(B)
    rise = lambda b: max((w[8] for w in b.get("wings", [])), default=0.0)
    total = [b["h"] + rise(b) for b in buildings]
    # The least and the most a part can measure: low flats, or high old rooms under a steep roof
    low = lambda q: q["h"] * 0.7 - 2 if q.get("h") else q["f"] * 2.5
    high = lambda q: q["h"] * 1.3 + 4 if q.get("h") else q["f"] * 4.3 + 7
    guess = lambda q, kind: q["h"] if q.get("h") else q["f"] * (4.2 if kind in WIDE and q["f"] <= 4 else 3.05) + 1

    wrong = {}
    for i, b in enumerate(buildings):
        if b["id"] in keep or b["kind"] == "church" or b["area"] < 60 or b["heightSource"] == "observed":
            continue
        p, t = B[i], total[i]
        on = [(k, a) for k in tree.query(p) if (a := P[k].intersection(p).area) > min(0.04 * p.area, max(40, 0.5 * P[k].area)) and a > 15]
        if sum(a for _, a in on) < 0.5 * p.area:
            continue
        fits = [k for k, _ in on if low(parts[k]) <= t <= high(parts[k])]
        below = [k for k, _ in on if high(parts[k]) < t]
        above = [k for k, _ in on if low(parts[k]) > t and parts[k].get("f", 9) >= 5]
        on_ = dict(on)
        tall = unary_union([P[k] for k in fits + above]) if fits or above else Polygon()
        flat = sum(P[k].intersection(p).difference(tall).area for k in below)
        if flat > max(25, 0.15 * p.area):
            # OpenStreetMap knows the whole is that high, but not which part of it
            if not fits and any(abs(parts[k].get("t", 0) - t) < 0.3 * t for k in below):
                continue
            # A hall or a theatre is higher than its floors say. What is doubtful has something as high beside it, which the survey mixed in
            beside = any(j != i and total[j] > t - 3 and B[j].distance(p) < 3 for j in btree.query(p.buffer(3)))
            if not fits and not above and not beside and t <= 30 and max(parts[k].get("f", 1) for k in below) <= 4:
                continue
            wrong[i] = (on, fits)
        elif above and (b["heightSource"] != "lidar" or sum(on_[k] for k in above) > max(0.3 * p.area, sum(on_[k] for k in fits))):
            # Newer than the survey, or never measured
            wrong[i] = (on, fits)
    told = unary_union([B[i] for i in wrong]) if wrong else Polygon()
    right = [i for i in range(len(buildings)) if i not in wrong]
    rtree = STRtree([B[i] for i in right])

    out, done, count = [], set(), {"lowered": 0, "parted": 0, "raised": 0, "pieces": 0}
    for i, b in enumerate(buildings):
        if i not in wrong:
            out.append(b)
            continue
        on, fits = wrong[i]
        p, t = B[i], total[i]
        if len(on) == 1 and on[0][1] > 0.8 * p.area:
            # One part only: the outline and the form of the roof stay
            h = guess(parts[on[0][0]], b["kind"])
            count["lowered" if h < t else "raised"] += 1
            if rise(b) > 0.4 * h:
                b.pop("wings")
                b["roof"] = "flat"
            b["h"], b["heightSource"] = round(max(2.2, h - rise(b)), 2), "floors"
            out.append(b)
            continue
        count["parted"] += 1
        pieces, rest = [], p
        for k, _ in sorted(on, key=lambda e: -guess(parts[e[0]], b["kind"])):
            q = parts[k]
            rest = rest.difference(P[k])
            if k in done:
                continue
            done.add(k)
            # A tower is taken whole, and only where the survey has not got it already
            have = [right[j] for j in rtree.query(P[k]) if B[right[j]].intersection(P[k]).area > 5]
            seen = k in fits and b["heightSource"] == "lidar"
            h = t if seen else guess(q, b["kind"])
            if any(total[j] > h - 4 and B[j].intersection(P[k]).area > 0.5 * P[k].area for j in have):
                continue
            g = P[k] if k in fits else P[k].intersection(told)
            g = g.difference(unary_union([B[j] for j in have])) if have and k not in fits else g
            # What is higher hides what is under it
            g = g.difference(unary_union([s for s, e, _ in pieces if e >= h])) if pieces else g
            pieces += [(s, h, "lidar" if seen else "osm" if q.get("h") else "floors") for s in solid(g)]
        if rest.area > 20:
            least = t if b["heightSource"] != "lidar" else min([h for _, h, _ in pieces] or [guess(parts[k], b["kind"]) for k, _ in on])
            pieces += [(s, least, "floors") for s in solid(rest, 20)]
        for n, (s, h, source) in enumerate(sorted(pieces, key=lambda e: (-e[0].intersection(p).area if not fits else -e[1], -e[0].area))):
            c = s.centroid
            new = {k: v for k, v in b.items() if k != "wings"}
            new |= {"roof": "flat", "h": round(max(2.2, h), 2), "heightSource": source, "cx": round(c.x, 2), "cz": round(c.y, 2), "area": round(s.area, 1),
                    "pts": outline(s)}
            if n:
                new |= {"id": b["id"] + (n + 40) * 10**13, "name": "", "num": "", "street": ""}
                new.pop("reg", None)
            count["pieces"] += 1
            out.append(new)
    print("  towers and terraces:", count)
    return out


def towers_of(buildings, parts, wholes):
    """A block that is modelled in the game, as a stadium with towers on its edge: everything of it goes, and only its parts with at least `floors` floors come back."""
    for ident, w in wholes.items():
        ident, (x, z), r = int(ident), w["at"], w["r"]
        near = lambda a, b: (a - x) ** 2 + (b - z) ** 2 < r * r
        base = next(b for b in buildings if b["id"] == ident)
        buildings = [b for b in buildings if not (near(b["cx"], b["cz"]) and (b["id"] % 10**13 == ident % 10**13 or b["source"] == "lidar"))]
        for n, q in enumerate(q for q in parts if q.get("f", 0) >= w["floors"]):
            g = Polygon(q["pts"]).buffer(0)
            c = g.centroid
            if near(c.x, c.y):
                buildings.append({k: v for k, v in base.items() if k != "wings"} | {"id": ident + (60 + n) * 10**13, "name": "", "num": "", "street": "", "roof": "flat", "h": q.get("h") or round(q["f"] * 3.05 + 1, 2),
                                  "heightSource": "floors", "cx": round(c.x, 2), "cz": round(c.y, 2), "area": round(g.area, 1), "pts": outline(g)})
    return buildings
