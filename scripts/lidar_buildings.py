#!/usr/bin/env python3
"""
Replace the rough OpenStreetMap building outlines with roofs measured by the Slovak national lidar survey.

Input   gajary_lidar_raw.json  roof outlines, ridge heights and roof shapes (LLS: ÚGKK SR, traced by Freemap's
                               roof-trace) plus the mean height of each roof from the same survey's surface model
                               and the roof colour from the state orthophoto (GKÚ, NLC). 
Used by build_gajary_map.py:   buildings = lidar_buildings.apply(buildings, dist_to_named_road)

OSM keeps supplying what lidar cannot: identity, names, house numbers, use, and buildings newer than the survey.
Needs shapely and numpy.
"""
import json
import math
import os

import numpy as np
import shapely
from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import split, unary_union
from shapely.strtree import STRtree

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "gajary_lidar_raw.json")
WEST = os.path.join(HERE, "gajary_lidar_west.json")   # the quarter beyond the bus terminus, made by extend_west.py


# Renders of outbuildings nobody has described: grey, cream, brick
PLASTER = ["#c9c4ba", "#b9b2a6", "#d8d4cb", "#ddd0b4", "#e4e4e1", "#b58a72", "#c2b8a5"]

# Public buildings: how the frames and the orthophoto show them. Outline, height and roof come from lidar.
LOOK = {
    69871598: {"kind": "municipal", "wall": "#efe6cf"},     # Obecný úrad and post office
    69871708: {"kind": "commercial", "wall": "#efe3ce", "roof": "hip"},    # COOP Jednota, Hlavná
    69871937: {"kind": "commercial", "wall": "#f3f2ee"},    # COOP Jednota, Záhradná
    69871118: {"kind": "commercial", "wall": "#f2efe9"},    # Hostinec U Čermáka
    904706064: {"kind": "commercial", "wall": "#b9ada0"},   # Pizzeria Kino
    69870151: {"kind": "fire_station", "wall": "#eae4d6"},  # DHZO
    69872363: {"wall": "#8b9299"},                          # KOVIAN halls, grey cladding
    69871286: {"wall": "#8b9299"},
    # Production halls and stores OpenStreetMap only calls "building": size, low roof and yard seen from the air. The use is
    # estimated, but none of them is a house with living-room windows.
    **{i: {"kind": "industrial"} for i in (
        69872175, 69871985, 69871642, 69871738, 69870412, 69872148, 69870691, 435450667, 69870847, 69871989, 69870480,
        69871469, 69871584, 69871504, 69870382)},
}

# One roof the survey traced as two or three outlines, split along the ridge or a hip. Checked by eye on the aerial photo on
# 2026-12-25 (the first list, `pairs` in the raw file, came from the survey's own slopes). Numbers are positions in the raw list.
# "one" is a gable with a single ridge although the outline has corners, "box" the same on a plain rectangle.
ONE_ROOF = {
    (54, 55): "gabled", (204, 206): "one", (326, 328): "gabled", (933, 935): "gabled", (1082, 1083): "gabled",
    (1860, 1861): "gabled", (2231, 2234): "gabled", (2285, 2286): "gabled", (2355, 2356): "gabled", (2499, 2500): "one",
    (2533, 2534): "gabled", (2696, 2697): "box", (3129, 3130): "gabled", (3136, 3140): "gabled", (621, 622): "gabled",
    (1228, 1230): "gabled", (1008, 1009): "hipped", (1132, 1133): "hipped", (2757, 2758): "hipped", (800, 801): "hipped", (3242, 3243): "hipped",
}

# Roof forms the height ratio gets wrong, by id: form, and "one" where a single ridge runs along the whole house although the
# outline has corners. Read off the aerial photo.
FORMS = {
    307671394: ("gabled", ""), 7000003469: ("gabled", ""), 7000003462: ("gabled", ""), 7000000458: ("gabled", ""),
    69872175: ("gabled", ""), 1621323966561: ("gabled", "one"),
    69870518: ("hipped", ""), 771889707: ("hipped", ""), 771889795: ("hipped", ""), 69872214: ("hipped", ""),
    69872356: ("hipped", ""), 69871700: ("hipped", ""), 69871297: ("hipped", "one"),
    69871999: ("hipped", ""),   # Továrenská 2, seen in the street photo
}


def neutral(hexstr):
    """The orthophoto is hazy and blue in the shadows: grey roofs back to grey, tiles a little richer."""
    c = [int(hexstr[i:i + 2], 16) for i in (1, 3, 5)]
    lum = sum(c) / 3
    if c[1] - c[0] > 15 and c[1] - c[2] > 8 or c[1] - c[0] >= 50 and lum < 190:
        # Greener than haze or shade can make a grey roof: painted sheet metal
        return "#%02x%02x%02x" % tuple(round(v * 0.86) for v in c)
    warm = c[0] - c[2]
    k = 1.25 if warm > 22 else 0.12 if warm < 8 else 0.12 + (warm - 8) / 14 * 1.13
    dark = 0.8 if lum < 150 else 0.86
    return "#%02x%02x%02x" % tuple(max(0, min(255, round((lum + (v - lum) * k) * dark))) for v in c)


def biggest(g):
    if g.geom_type == "Polygon":
        return g
    parts = [p for p in getattr(g, "geoms", []) if p.geom_type == "Polygon"]
    return max(parts, key=lambda p: p.area) if parts else Polygon()


def sound(p):
    """Without the crossing that rounding can leave in an outline."""
    return p if p.is_valid else biggest(p.buffer(0))


def ring(p):
    return [(x, z) for x, z in p.exterior.coords[:-1]]


def main_axis(pts):
    """Direction of the tightest edge-aligned box, along its long side."""
    best = None
    for i, (x1, z1) in enumerate(pts):
        x2, z2 = pts[(i + 1) % len(pts)]
        ln = math.hypot(x2 - x1, z2 - z1)
        if ln < 0.5:
            continue
        ux, uz = (x2 - x1) / ln, (z2 - z1) / ln
        u = [x * ux + z * uz for x, z in pts]
        v = [-x * uz + z * ux for x, z in pts]
        w, d = max(u) - min(u), max(v) - min(v)
        if best is None or w * d < best[0] - 1e-6:
            best = (w * d, ux, uz) if w >= d else (w * d, -uz, ux)
    return (best[1], best[2]) if best else (1.0, 0.0)


# ---------------------------------------------------------------- roof wings

def line_through(a, b):
    ln = math.hypot(b[0] - a[0], b[1] - a[1])
    return a, ((b[0] - a[0]) / ln, (b[1] - a[1]) / ln)


def meet(l1, l2):
    (p, d), (q, e) = l1, l2
    det = d[0] * e[1] - d[1] * e[0]
    if abs(det) < 0.2:
        return None
    t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / det
    return p[0] + d[0] * t, p[1] + d[1] * t


def fit_sides(quad, pts):
    """Lay each side of a rectangle onto the real wall line it stands for, so gables end on the wall."""
    lines = []
    for k in range(4):
        a, b = quad[k], quad[(k + 1) % 4]
        p, d = line_through(a, b)
        ln = math.hypot(b[0] - a[0], b[1] - a[1])
        best = None
        for i, c in enumerate(pts):
            e = pts[(i + 1) % len(pts)]
            el = math.hypot(e[0] - c[0], e[1] - c[1])
            if el < 1.2:
                continue
            f = ((e[0] - c[0]) / el, (e[1] - c[1]) / el)
            if abs(f[0] * d[0] + f[1] * d[1]) < 0.93:
                continue
            s = [(q[0] - p[0]) * d[0] + (q[1] - p[1]) * d[1] for q in (c, e)]
            o = [abs(-(q[0] - p[0]) * d[1] + (q[1] - p[1]) * d[0]) for q in (c, e)]
            lap = min(max(s), ln) - max(min(s), 0)
            if lap > 0.35 * ln and (o[0] + o[1]) / 2 < 1.3 and (best is None or lap > best[0]):
                best = (lap, (c, f))
        lines.append(best[1] if best else (p, d))
    corners = [meet(lines[k - 1], lines[k]) for k in range(4)]
    if any(c is None or math.dist(c, quad[k]) > 2.5 for k, c in enumerate(corners)):
        return quad
    return corners


def wings_of(poly):
    """Cover a footprint with the largest four-sided pieces; crossing pieces meet in real valleys."""
    rest, out, total = poly, [], poly.area
    dirs = []
    pts = ring(poly)
    m = main_axis(pts)
    dirs.append(m)
    for i, a in enumerate(pts):
        b = pts[(i + 1) % len(pts)]
        ln = math.dist(a, b)
        if ln < 3:
            continue
        d = ((b[0] - a[0]) / ln, (b[1] - a[1]) / ln)
        if all(max(abs(d[0] * e[0] + d[1] * e[1]), abs(d[0] * e[1] - d[1] * e[0])) < 0.995 for e in dirs):
            dirs.append(d)
    tries = 0
    # A sliver can be found again and again when its fitted form covers none of the rest
    while rest.area > max(3.0, total * 0.05) and len(out) < 5 and (tries := tries + 1) < 30:
        best = None
        for ux, uz in dirs[:5]:
            loc = [(x * ux + z * uz, -x * uz + z * ux) for x, z in pts]
            lp = Polygon(loc)
            lr = Polygon([(x * ux + z * uz, -x * uz + z * ux) for x, z in ring(biggest(rest))])

            def cuts(k):
                vals = []
                for v in sorted(p[k] for p in loc):
                    if not vals or v - vals[-1] > 0.6:
                        vals.append(v)
                return vals
            us, vs = cuts(0), cuts(1)
            if len(us) * len(vs) > 400:
                continue
            if len(us) == 2 and len(vs) == 2:
                ok = [[True]]
            else:
                grid = shapely.box([[u] * (len(vs) - 1) for u in us[:-1]], [vs[:-1]] * (len(us) - 1),
                                   [[u] * (len(vs) - 1) for u in us[1:]], [vs[1:]] * (len(us) - 1))
                ok = shapely.area(shapely.intersection(lp, grid)) >= 0.55 * shapely.area(grid)
            rects = []
            for i0 in range(len(us) - 1):
                for j0 in range(len(vs) - 1):
                    jm = len(vs) - 1
                    for i1 in range(i0, len(us) - 1):
                        for j in range(j0, jm):
                            if not ok[i1][j]:
                                jm = j
                                break
                        if jm == j0:
                            break
                        if min(us[i1 + 1] - us[i0], vs[jm] - vs[j0]) >= 1.4:
                            rects.append((us[i0], vs[j0], us[i1 + 1], vs[jm]))
            if not rects:
                continue
            g = shapely.box(*zip(*rects))
            size = shapely.area(g)
            if len(rects) > 60:  # only the largest can win
                keep = np.argsort(-size)[:60]
                g, size, rects = g[keep], size[keep], [rects[k] for k in keep]
            fresh = shapely.area(shapely.intersection(g, lr))
            score = fresh + 0.001 * size - 1.5 * (size - shapely.area(shapely.intersection(g, lp)))
            if out:
                # Crossing the main wing makes a valley; lying alongside it would only double the gable
                x = main[0] * ux + main[1] * uz
                y = -main[0] * uz + main[1] * ux
                wide = np.array([(b[2] - b[0]) >= (b[3] - b[1]) for b in rects])
                parallel = np.where(wide, abs(x), abs(y)) > 0.8
                score = score - np.where(parallel, 0.9 * np.maximum(0, shapely.area(shapely.intersection(g, lp)) - fresh), 0)
                score = np.where(parallel & (fresh < 0.6 * size), -1.0, score)
            k = int(np.argmax(score))
            if best is None or score[k] > best[0]:
                x0, y0, x1, y1 = rects[k]
                best = (float(score[k]), [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], ux, uz)
        if best is None or best[0] < max(2.0, total * 0.03):
            break
        _, q, ux, uz = best
        quad = [(u * ux - v * uz, u * uz + v * ux) for u, v in q]
        fit = fit_sides(quad, pts)
        fp = Polygon(fit)
        if not fp.is_valid or fp.difference(poly).area > Polygon(quad).difference(poly).area + 0.3:
            fit = quad
            fp = Polygon(quad)
        if not out:
            e = orient(fit)
            ln = math.dist(e[0], e[1]) or 1
            main = ((e[1][0] - e[0][0]) / ln, (e[1][1] - e[0][1]) / ln)
        elif min(math.dist(fit[0], fit[1]), math.dist(fit[1], fit[2])) < 1.8:
            rest = rest.difference(fp.buffer(0.05))
            continue  # A sliver: the flat cap at eave height covers it
        out.append(fit)
        rest = rest.difference(fp.buffer(0.05))
    return out


def orient(quad, across=False, along=None):
    """Rotate the corner order so that sides 0-1 and 2-3 are eaves and the ridge runs along them."""
    if along:
        d = lambda a, b: abs((b[0] - a[0]) * along[0] + (b[1] - a[1]) * along[1]) / (math.dist(a, b) or 1)
        return quad if d(quad[0], quad[1]) + d(quad[2], quad[3]) >= d(quad[1], quad[2]) + d(quad[3], quad[0]) else quad[1:] + quad[:1]
    a = math.dist(quad[0], quad[1]) + math.dist(quad[2], quad[3])
    b = math.dist(quad[1], quad[2]) + math.dist(quad[3], quad[0])
    if (a >= b) == across:
        quad = quad[1:] + quad[:1]
    return quad


def mid(a, b):
    return (a[0] + b[0]) / 2, (a[1] + b[1]) / 2


def half_span(q):
    r0, r1 = mid(q[3], q[0]), mid(q[1], q[2])
    ln = math.dist(r0, r1) or 1
    d = ((r1[0] - r0[0]) / ln, (r1[1] - r0[1]) / ln)
    return sum(abs(-(p[0] - r0[0]) * d[1] + (p[1] - r0[1]) * d[0]) for p in q) / 4


CUT = 64  # wing flag: the roof reaches past the footprint and the game cuts it to the walls


def cover(poly, quads, stretch=True):
    """Stretch wings over the strips and corners they miss, so that no wall top is left without a roof."""
    quads = [list(q) for q in quads]
    cut = [0] * len(quads)
    whole = poly.buffer(-0.05)
    for _ in range(12):
        rest = whole.difference(unary_union([Polygon(q).buffer(0.05) for q in quads]))
        pieces = [g for g in getattr(rest, "geoms", [rest]) if g.area > 0.3 and 2 * g.area / g.length > 0.1]
        if not pieces:
            break
        piece = max(pieces, key=lambda g: g.area)
        best = None
        for i, q in enumerate(quads):
            r0, r1 = mid(q[3], q[0]), mid(q[1], q[2])
            ln = math.dist(r0, r1)
            if ln < 0.3:
                continue
            ux, uz = (r1[0] - r0[0]) / ln, (r1[1] - r0[1]) / ln
            P = list(q) + ring(piece)
            U = [x * ux + z * uz for x, z in P]
            V = [-x * uz + z * ux for x, z in P]
            u0, u1, v0, v1 = min(U), max(U), min(V), max(V)
            wide = max(V[:4]) - min(V[:4])
            box = [(u * ux - v * uz, u * uz + v * ux) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
            fill = Polygon(box).intersection(poly).area / max(0.1, (u1 - u0) * (v1 - v0))
            if stretch and fill > 0.7 and v1 - v0 < 1.9 * wide and (best is None or fill > best[0]):
                best = (fill, i, box)
        if best:
            quads[best[1]], cut[best[1]] = best[2], CUT
            continue
        box = piece.minimum_rotated_rectangle
        if box.geom_type != "Polygon":
            break
        q = ring(box)
        if len(q) != 4 or min(math.dist(q[0], q[1]), math.dist(q[1], q[2])) < 0.5:
            break
        quads.append(orient(q))
        cut.append(CUT)
    return quads, cut


def tuck(q, main):
    """A side wing covering the corner of an L runs to the far wall of the main one: end it on the main ridge."""
    r0, r1 = mid(main[3], main[0]), mid(main[1], main[2])
    ln = math.dist(r0, r1) or 1
    d = ((r1[0] - r0[0]) / ln, (r1[1] - r0[1]) / ln)
    side = lambda p: -(p[0] - r0[0]) * d[1] + (p[1] - r0[1]) * d[0]
    e0, e1 = mid(q[3], q[0]), mid(q[1], q[2])
    w = math.dist(e0, e1) or 1
    if abs(((e1[0] - e0[0]) * d[0] + (e1[1] - e0[1]) * d[1]) / w) > 0.5:
        return q, 0
    s0, s1 = side(e0), side(e1)
    body = Polygon(main).buffer(0.8)
    for end, near, far in ((0, s0, s1), (1, s1, s0)):
        inner = e0 if end == 0 else e1
        if not body.contains(Point(inner)) or near * far > 0 and abs(near) >= abs(far):
            continue
        # Slide the inner end to the main ridge
        t = (0 - far) / (near - far) if abs(near - far) > 0.5 else 1
        t = min(1.0, max(0.3, t))
        a, b, c, e = q
        lerp = lambda p, r: (p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t)
        return ([lerp(b, a), b, c, lerp(c, e)], 1) if end == 0 else ([a, lerp(a, b), lerp(e, c), e], 2)
    return q, 0


# ---------------------------------------------------------------- walls

def walls_inside(poly, neighbours, over):
    """Lidar sees the roof edge. Walls stand `over` further in, except where the roof meets the next house."""
    touch = unary_union([n.buffer(0.35) for n in neighbours]) if neighbours else None
    pts = ring(poly)
    free = []
    for i, a in enumerate(pts):
        s = LineString([a, pts[(i + 1) % len(pts)]])
        if touch is not None:
            s = s.difference(touch)
        for g in getattr(s, "geoms", [s]):
            if g.length > 0.4:
                free.append(g)
    if not free:
        return poly
    cut = unary_union([g.buffer(over, cap_style="square", join_style="mitre") for g in free])
    w = biggest(poly.difference(cut)).buffer(0)
    w = biggest(set_precision(biggest(w).simplify(0.12), 0.01))
    # Stubs left between two cuts
    w2 = biggest(w.buffer(-0.25, join_style="mitre").buffer(0.25, join_style="mitre"))
    if w2.area > 0.93 * w.area:
        w = w2
    w = biggest(w.simplify(0.1))
    return w if w.area > 0.55 * poly.area else poly


def split_terrace(poly, parts):
    """Cut one long lidar roof between the house numbers OSM has under it."""
    ux, uz = main_axis(ring(poly))
    order = sorted(parts, key=lambda p: p[1].centroid.x * ux + p[1].centroid.y * uz)
    pieces, left = [], poly
    for (o1, p1), (o2, p2) in zip(order, order[1:]):
        hi = max(x * ux + z * uz for x, z in ring(p1))
        lo = min(x * ux + z * uz for x, z in ring(p2))
        u = (hi + lo) / 2
        c = left.centroid
        v = -c.x * uz + c.y * ux
        at = lambda k: (u * ux - (v + k) * uz, u * uz + (v + k) * ux)
        got = [g for g in split(left, LineString([at(-60), at(60)])).geoms]
        a = unary_union([g for g in got if g.centroid.x * ux + g.centroid.y * uz <= u])
        b = unary_union([g for g in got if g.centroid.x * ux + g.centroid.y * uz > u])
        if a.is_empty or b.is_empty or min(a.area, b.area) < 12:
            return None
        pieces.append((o1, biggest(a)))
        left = biggest(b)
    pieces.append((order[-1][0], left))
    return pieces


def join_halves(raw, pairs, pieces, polys):
    """Two outlines under one roof become one house, unless both have a house number. Returns the pieces used up and the
    roof form of each joined one. Pieces with two numbers stay apart and share the roof (`mates` in merge)."""
    joined, forms = set(), {}
    for group, form in [(tuple(p), "gabled") for p in pairs] + list(ONE_ROOF.items()):
        ns = [n for n, (r, _, _, _) in enumerate(pieces) if any(r is raw[i] for i in group)]
        homes = [n for n in ns if pieces[n][2] is not None and not pieces[n][3] and pieces[n][2]["num"]]
        if len(ns) != len(group) or len(homes) > 1:
            print(f"  ONE_ROOF {group}: {len(ns)} outlines, {len(homes)} house numbers, left apart")
            continue
        whole = unary_union([polys[n].buffer(0.25, join_style="mitre") for n in ns]).buffer(-0.25, join_style="mitre")
        size = sum(polys[n].area for n in ns)
        if biggest(whole).area < 0.97 * size:
            print(f"  ONE_ROOF {group}: the outlines do not touch, left apart")
            continue
        whole = Polygon(biggest(whole).exterior).simplify(0.15)
        if form == "box":
            whole = whole.minimum_rotated_rectangle
        # The house keeps the identity of the half with the number, else of the one known to OpenStreetMap, else of the larger
        first = max(ns, key=lambda n: (n in homes, pieces[n][2] is not None and not pieces[n][3], polys[n].area))
        a, b = sorted(ns, key=lambda n: -polys[n].area)[:2]
        seam = polys[a].buffer(0.4).intersection(polys[b].buffer(0.4))
        box = seam.minimum_rotated_rectangle
        record = dict(pieces[a][0], h=max(pieces[n][0]["h"] for n in ns), s=form,
                      m=sum(min(pieces[n][0]["m"], pieces[n][0]["h"]) * polys[n].area for n in ns) / size)
        for key in ("e", "q", "t"):
            record.pop(key, None)
        # The two slopes meet in the ridge, so the ridge runs along the seam
        ends = ring(box) if box.geom_type == "Polygon" else []
        record["d"] = list(main_axis(ends)) if form != "hipped" and len(ends) == 4 else 0
        pieces[first] = (record, whole, pieces[first][2], pieces[first][3])
        polys[first] = whole
        forms[first] = form
        for n in ns:
            if n != first:
                joined.add(n)
                polys[n] = Polygon()
    return joined, forms


def merge(osm, road_dist, data=None, tint=neutral):
    """`osm`: building dicts of the game map; `road_dist(x, z)`: metres to the nearest named street. `data`: roofs of another place, whose colours `tint` corrects."""
    home = data is None
    if home:
        with open(RAW, encoding="utf-8") as f:
            data = json.load(f)
    raw, later, gone = data["roofs"], data["later"], set(data["gone"])
    # Appended, never mixed in: `pairs` and the ids of unnamed buildings count on the order of the roofs
    if home:
        with open(WEST, encoding="utf-8") as f:
            raw = raw + json.load(f)["roofs"]
    osm = [dict(b) for b in osm if b["id"] not in gone]
    op = [Polygon(b["pts"]).buffer(0) for b in osm]
    roofs = []
    for r in raw:
        p = biggest(Polygon(r["pts"]).buffer(0))
        if p.area >= 6 and r["h"] >= 1.8:
            roofs.append((r, p))
    tree = STRtree([p for _, p in roofs])
    otree = STRtree(op)

    # How much of each OSM building does the survey know?
    hits = []
    for p in op:
        hits.append([(j, a) for j in tree.query(p) for a in [roofs[j][1].intersection(p).area] if a > 1.0])
    newer = {k for k, p in enumerate(op) if sum(a for _, a in hits[k]) < 0.35 * p.area}
    drop = set()
    for k in newer:
        big = op[k].buffer(0.5)
        if osm[k]["area"] > 40:
            drop |= {j for j, _ in hits[k] if roofs[j][1].intersection(big).area > 0.5 * roofs[j][1].area}

    under = {}  # lidar roof -> OSM buildings that have it as their main roof
    for k, p in enumerate(op):
        live = [(a, j) for j, a in hits[k] if j not in drop]
        if k not in newer and live:
            under.setdefault(max(live)[1], []).append(k)
        elif k not in newer:
            newer.add(k)

    carved = set()  # roofs shared by several house numbers
    out, pieces = [], []   # pieces: (roof record, outline, osm building or None, part of osm building)
    for j, (r, p) in enumerate(roofs):
        if j in drop:
            continue
        ks = under.get(j, [])
        ks = [k for k in ks if op[k].intersection(p).area > 0.12 * p.area] or ks[:1]
        if len(ks) > 1:
            homes = [k for k in ks if osm[k]["kind"] != "shed" or osm[k]["num"]]
            cut = split_terrace(p, [(osm[k], op[k]) for k in homes]) if len(homes) > 1 else None
            if not cut and len(homes) > 1:
                # Not a plain row: carve out the smaller houses along their OSM outline
                homes.sort(key=lambda k: -op[k].intersection(p).area)
                left, cut = p, []
                for k in homes[1:]:
                    q = biggest(left.intersection(op[k].buffer(0.8, join_style="mitre")))
                    rest = biggest(left.difference(q.buffer(0.02)))
                    if q.area > 25 and rest.area > 25 and rest.area + q.area > 0.93 * left.area:
                        cut.append((osm[k], q))
                        left = rest
                cut = cut + [(osm[homes[0]], left)] if cut else None
            if cut:
                carved.add(id(r))
                pieces += [(r, q, o, False) for o, q in cut]
                continue
            ks = sorted(ks, key=lambda k: (not osm[k]["name"], not osm[k]["num"], -op[k].intersection(p).area))
        if ks:
            pieces.append((r, p, osm[ks[0]], False))
            continue
        # Annexes: mostly inside an OSM outline whose main roof is another lidar one
        host = max(((op[k].intersection(p).area, k) for k in otree.query(p) if k not in newer), default=(0, -1))
        pieces.append((r, p, osm[host[1]] if host[0] > 0.45 * p.area else None, True))

    # House numbers whose outline shares a roof with a bigger neighbour go to the annex they cover best
    held = {o["id"] for _, _, o, annex in pieces if o is not None and not annex}
    for k, b in enumerate(osm):
        if k in newer or not b["num"] or b["id"] in held:
            continue
        cand = max(((op[k].intersection(q).area, n) for n, (_, q, _, annex) in enumerate(pieces) if annex and q.intersects(op[k])), default=(0, -1))
        if cand[0] > 8:
            r, q, _, _ = pieces[cand[1]]
            pieces[cand[1]] = (r, q, b, False)

    polys = [q for _, q, _, _ in pieces]
    joined, forms = join_halves(raw, data.get("pairs", []), pieces, polys) if home else (set(), {})
    pt = STRtree(polys)
    # One roof over several outlines: fit it to all of them together, each house then carries its own part
    mates = {}
    for a, b in data.get("pairs", []):
        ns = [n for n, (r, _, _, _) in enumerate(pieces) if r is raw[a] or r is raw[b]]
        mates.update({n: ns for n in ns if len(ns) > 1})
    for n, (r, _, _, _) in enumerate(pieces):
        if id(r) in carved:
            mates[n] = [k for k, piece in enumerate(pieces) if piece[0] is r]
    used = set()
    for n, (r, p, o, annex) in enumerate(pieces):
        if n in joined:
            continue  # Part of another piece now; its number stays unused, so the ids after it do not move
        area = p.area
        near = [polys[m] for m in pt.query(p.buffer(0.3)) if m != n and polys[m].distance(p) < 0.3]
        cx, cz = p.centroid.x, p.centroid.y
        if o is not None and not annex:
            kind, ident = o["kind"], o["id"]
            if ident in used:
                ident = 7_000_000_000 + n
            used.add(ident)
        else:
            ident = 7_000_000_000 + n
            if o is not None and o["kind"] in ("school", "kindergarten", "industrial", "apartments", "gym", "community", "municipal", "commercial", "clinic") and area > 25:
                kind = o["kind"]
            elif area > 420:
                kind = "industrial"
            elif area > 60 and r["m"] > 3.3 and road_dist(cx, cz) < 24:
                kind = "house"
            else:
                kind = "shed"
        if kind == "shed" and area > 70 and r["m"] > 3.4 and o is not None and o["num"]:
            kind = "house"

        shape, H, m = r["s"], r["h"], min(r["m"], r["h"])
        whole = None
        if n in mates:
            u = biggest(unary_union([polys[k].buffer(0.2, join_style="mitre") for k in mates[n]]).buffer(-0.2, join_style="mitre")).simplify(0.1)
            if u.area > 0.97 * sum(polys[k].area for k in mates[n]):
                whole = walls_inside(u, [], 0.3)
                H = max(pieces[k][0]["h"] for k in mates[n])
                m = min(H, sum(pieces[k][0]["m"] * polys[k].area for k in mates[n]) / sum(polys[k].area for k in mates[n]))
                # Do not force flat-roofed apartment blocks carved into entrances into gabled roofs
                if shape != "flat" and not any(pieces[k][0]["s"] == "flat" for k in mates[n]):
                    shape = "gabled"
        if not home and o is not None and not shape and o.get("roofTag") in ("flat", "gabled", "hipped", "pyramidal"):
            shape = o["roofTag"]
        if not home and not shape and H >= 15.0 and kind in ("apartments", "commercial", "municipal", "clinic", "industrial", "community", "gym"):
            # Tall modern blocks and halls in Malacky have flat roofs; rooftop plant/shadows mislead aerial ridge detection
            shape = "flat"
        if LOOK.get(ident, {}).get("roof") == "hip":
            shape = "hipped"
        single = ""
        if n in forms:
            shape, single = ("gabled", "one") if forms[n] in ("one", "box") else (forms[n], "")
        elif home and ident in FORMS:
            shape, single = FORMS[ident]
        ratio = m / H
        # Untagged roofs: a visible ridge (one half lit, one dark) decides, the height ratio only when it is unclear
        seen_ridge = r.get("q", 0.4)
        # The ridge test only works on plain rectangles; an L-shaped house has two ridges and nearly always a pitched roof
        compact = p.area > 0.88 * p.minimum_rotated_rectangle.area
        bare = ratio > 0.87 and seen_ridge <= 0.6 and (compact or kind != "house")
        if shape == "flat" or not shape and (bare or area < 14):
            roof = "flat"
        elif shape == "skillion":
            roof = "mono"
        elif shape in ("hipped", "pyramidal"):
            roof = "hip"
        else:
            roof = "gable"
        wall = walls_inside(p, near, 0.12 if kind == "shed" else 0.3)
        pts = [[round(x, 2), round(z, 2)] for x, z in ring(wall)]

        quads = []
        if roof != "flat":
            body = wall if whole is None else whole
            ridge = r["d"] if whole is None or id(r) in carved else None
            if single:
                # Without narrow extensions, which would pull the ridge off the middle of the house
                core = biggest(body.buffer(-2.2, join_style="mitre").buffer(2.2, join_style="mitre"))
                quads = [orient(ring((core if core.area > 0.6 * body.area else body).minimum_rotated_rectangle), along=(r["d"] or None) if n in forms else None)]
            else:
                quads = [orient(q, along=(ridge or None) if k == 0 else None) for k, q in enumerate(wings_of(body))]
            ends = [0] * len(quads)
            if roof == "gable":
                for k in range(1, len(quads)):
                    quads[k], ends[k] = tuck(quads[k], quads[0])
            quads, cut = cover(body, quads) if quads else ([], [])
            main_span = half_span(quads[0]) if quads else 0
            ends += [0] * (len(quads) - len(ends))
            if whole is not None:
                # Only the wings over this house, plus a small roof on whatever they leave open
                mine = [k for k, q in enumerate(quads) if Polygon(q).buffer(0).intersection(wall).area >= 0.5]
                ends = [ends[k] for k in mine]
                quads, _ = cover(wall, [quads[k] for k in mine], stretch=not mine)
                ends += [0] * (len(quads) - len(ends))
                cut = [CUT] * len(quads)
            if not quads:
                roof = "flat"
        if roof == "flat":
            h, rise = max(1.9, min(H, m + 0.15)), 0.0
            if r.get("e") and abs(r["e"] - h) < 1.2:
                h = (2 * h + r["e"]) / 3
        else:
            hs = main_span
            frac = 0.5
            if roof == "hip":
                ln = math.dist(mid(quads[0][3], quads[0][0]), mid(quads[0][1], quads[0][2]))
                frac = max(1 / 3, 0.5 - hs / (3 * max(ln, 0.1)))
            # ridge = eave + rise, mean = eave + frac * rise
            rise = (H - m) / (1 - frac)
            lo, hi = (0.27, 0.86) if kind == "house" else (0.12, 1.0)
            if not shape and ratio > 0.87:
                lo = 0.7 if kind == "house" else 0.3  # taller surroundings lifted the mean, so use the usual slope
            if roof == "mono":
                lo, hi, hs = 0.05, 0.35, 2 * hs
            free = rise
            rise = max(lo * hs, min(hi * hs, rise))
            low = 2.3 if kind == "house" else 1.8
            slope = next((pieces[k][0]["t"] for k in [n] + mates.get(n, []) if "t" in pieces[k][0]), None)
            if not slope and kind != "church" and roof != "mono" and 1.5 < hs < 6.6:
                # No clear relief: the slope from the mean height is noisy, so pull it towards the usual one
                usual = 0.77 if kind == "house" else 0.73
                slope = usual + 0.35 * (min(1.6, 2 * (H - m) / hs) - usual)
            if slope and roof != "mono" and kind != "church":
                # Measured slope: ridge and mean height each give the eave. A chimney or aerial spoils only the ridge.
                rise = min(slope * hs, H - 1.8)
                a, c = H - rise, m - frac * rise
                h = c if a - c > 0.5 else (a + c) / 2
                if kind == "house":
                    # Street photos and roof shadows agree: deep houses come out too low this way, narrow ones too high
                    k = min(0.65, max(-0.35, 0.15 * (hs - 4.4)))
                    h, rise = h + k, max(0.27 * hs, rise - k)
                e = r.get("e")
                if e and abs(e - h) < 1.2:
                    h = (2 * h + e) / 3
                h = max(low, h)
            else:
                h = None
            if h is None:
                rise = min(rise, max(0.25, H - low))
                # A roof too steep to be true means a chimney or aerial set the ridge height: trust the mean instead
                h = m - frac * rise if free > rise + 0.3 and m - frac * rise > low else H - rise
                if kind == "house" and roof != "mono" and hs > 4.4:
                    k = min(0.65, 0.15 * (hs - 4.4), rise - 0.27 * hs)
                    if k > 0:
                        h, rise = h + k, rise - k
            if not home and roof != "mono":
                # Outside Gajary `m` is estimated from a residential gable slope, which collapses wide halls and blocks to 1.8 m eaves
                if kind in ("industrial", "commercial", "gym", "fire_station", "municipal", "community", "school", "kindergarten", "clinic"):
                    cap = min(3.8, max(0.6, 0.36 * H), max(0.6, hs * 0.38))
                    floor = min(3.0, max(1.8, H - 0.6))
                    if rise > cap or h < floor:
                        rise = min(rise, cap)
                        h = max(floor, H - rise)
                        rise = max(0.3, H - h)
                elif kind == "apartments":
                    cap = min(4.2, max(0.6, 0.34 * H), max(0.6, hs * 0.45))
                    floor = min(3.2, max(2.2, H - 0.6))
                    if rise > cap or h < floor:
                        rise = min(rise, cap)
                        h = max(floor, H - rise)
                        rise = max(0.3, H - h)
                elif kind == "house" and H >= 4.8 and h < 2.8 and rise > 3.5 and "t" not in r:
                    rise = min(rise, 4.2, H - 2.8)
                    h = max(2.8, H - rise)
                    rise = max(0.3, H - h)
                elif kind == "shed" and H >= 3.2 and h < 2.0 and rise > 2.5:
                    rise = min(rise, 3.0, H - 2.0)
                    h = max(2.0, H - rise)
                    rise = max(0.25, H - h)
        side = 0
        wings = []
        for k, q in enumerate(quads):
            closed = ends[k]
            if roof == "mono":
                # High side against the taller neighbour, else away from the street
                e1, e2 = mid(q[0], q[1]), mid(q[2], q[3])
                tall = [polys[i] for i in pt.query(p.buffer(0.5)) if i != n and pieces[i][0]["h"] > H + 0.3 and polys[i].distance(p) < 0.5]
                if tall:
                    t = unary_union(tall)
                    side = 0 if Point(e1).distance(t) < Point(e2).distance(t) else 1
                else:
                    side = 0 if road_dist(*e1) > road_dist(*e2) else 1
                if side == 0:
                    q = q[2:] + q[:2]
            # Sides against another house carry no overhang
            mask = closed
            for s in range(4):
                c = mid(q[s], q[(s + 1) % 4])
                if any(g.distance(Point(c)) < 0.45 for g in near):
                    mask |= 4 << s
            mask |= cut[k]
            w = [round(v, 2) for c in q for v in c]
            wings.append(w + [round(min(rise, rise * half_span(q) / max(main_span, 0.1)), 2), mask])

        b = {
            "id": ident, "name": o["name"] if o and not annex else "", "street": o["street"] if o and not annex else "",
            "num": o["num"] if o and not annex else "", "wall": o["wall"] if o else PLASTER[int(abs(cx * 7 + cz * 13)) % len(PLASTER)],
            "roof": roof, "roofColor": tint(r["c"]), "kind": kind, "h": round(h, 2),
            "source": "lidar", "heightSource": "lidar", "cx": round(cx, 2), "cz": round(cz, 2),
            "area": round(area, 1), "pts": pts,
        }
        if o and not annex and "facade" in o:
            b["facade"] = o["facade"]
        b.update(LOOK.get(ident, {}))
        if wings:
            b["wings"] = wings
        out.append(b)

    taken = STRtree(polys)
    for k in sorted(newer):
        b, p = osm[k], op[k]
        seen = later.get(str(b["id"]))
        if seen:
            p = walls_inside(Polygon(seen["pts"]).buffer(0), [], 0.3)
            b["pts"] = [[round(x, 2), round(z, 2)] for x, z in ring(p)]
            b["roof"], b["roofColor"], b["area"] = seen["s"], neutral(seen["c"]), round(p.area, 1)
            b["cx"], b["cz"] = round(p.centroid.x, 2), round(p.centroid.y, 2)
            if b["kind"] == "shed" and p.area > 100 and b["source"] != "osm":
                b["kind"] = "house"
            if b["kind"] == "house":
                b["h"] = 3.1
        lap = sum(polys[j].intersection(p).area for j in taken.query(p))
        if lap > 0.3 * p.area and not b["num"] and not b["name"]:
            continue
        if lap > 1.0:
            q = biggest(p.difference(unary_union([polys[j] for j in taken.query(p)]).buffer(0.05)))
            if q.area < 10:
                continue
            p = biggest(q.simplify(0.15))
            b["pts"] = [[round(x, 2), round(z, 2)] for x, z in ring(p)]
        if b["roof"] != "flat":
            qs = [orient(q, b["roof"] == "cross" and i == 0) for i, q in enumerate(wings_of(p))]
            if qs:
                ends = [0] * len(qs)
                if b["roof"] != "hip":
                    for i in range(1, len(qs)):
                        qs[i], ends[i] = tuck(qs[i], qs[0])
                qs, cut = cover(p, qs)
                ends += [0] * (len(qs) - len(ends))
                hs0 = half_span(qs[0])
                rise = min(3.6, hs0 * (0.62 if b["kind"] == "house" else 0.35)) * (0.8 if b["roof"] == "hip" else 1)
                b["wings"] = []
                for i, q in enumerate(qs):
                    b["wings"].append([round(v, 2) for cc in q for v in cc] + [round(min(rise, rise * half_span(q) / max(hs0, 0.1)), 2), ends[i] | cut[i]])
                if b["roof"] == "cross":
                    b["roof"] = "gable"
        out.append(b)
    give_back_numbers(out, osm, op)
    drop_whiskers(out)
    return out


def drop_whiskers(out):
    """Cutting roofs apart can leave a tail a few centimetres wide, which would stand as a stray wall."""
    for b in list(out):
        p = Polygon(b["pts"]).buffer(0)
        q = p.buffer(-0.2, join_style="mitre").buffer(0.2, join_style="mitre").intersection(p)
        parts = sorted((g for g in getattr(q, "geoms", [q]) if g.geom_type == "Polygon" and g.area > 6), key=lambda g: -g.area)
        if not parts or p.length - sum(g.length for g in parts) < 2.5:
            continue
        if b.get("wings"):
            b["wings"] = [w[:9] + [w[9] | CUT] for w in b["wings"]]
        for k, g in enumerate(parts):
            g = g.simplify(0.05)
            c = b if k == 0 else dict(b, id=7_200_000_000 + len(out), name="", num="", kind="shed" if g.area < 40 else b["kind"])
            c["pts"] = [[round(x, 2), round(z, 2)] for x, z in ring(g)]
            c["cx"], c["cz"], c["area"] = round(g.centroid.x, 2), round(g.centroid.y, 2), round(g.area, 1)
            if k:
                out.append(c)


def give_back_numbers(out, osm, op):
    """Houses sharing one roof with a neighbour: cut their part out under the same roof, or take the annex on the spot."""
    have = {(b["street"], x) for b in out for x in b["num"].split(",") if x}
    for o, p in zip(osm, op):
        if not o["num"] or all((o["street"], x) in have for x in o["num"].split(",")):
            continue
        spot = [(sound(Polygon(b["pts"])), b) for b in out if abs(b["cx"] - o["cx"]) < 60 and abs(b["cz"] - o["cz"]) < 60]
        spot = sorted(((q.intersection(p).area, k) for k, (q, _) in enumerate(spot)), reverse=True), spot
        free = [spot[1][k][1] for a, k in spot[0] if a > 2 and not spot[1][k][1]["num"]]
        a, k = spot[0][0]
        host, b = spot[1][k]
        # The whole house lies in someone else's roof
        part = biggest(host.intersection(p.buffer(0.4, join_style="mitre"))).simplify(0.1)
        rest = host.difference(part.buffer(0.02, join_style="mitre"))
        if a > 0.55 * p.area and part.area > 20 and rest.area > 20:
            pieces = [g for g in getattr(rest, "geoms", [rest]) if g.area > 6]
            if b.get("wings"):
                b["wings"] = [w[:9] + [w[9] | CUT] for w in b["wings"]]
            for n, g in enumerate([part] + sorted(pieces, key=lambda g: -g.area)):
                c = b if n == 1 else dict(b, id=o["id"] if n == 0 else 7_100_000_000 + len(out), name="", num="", street=b["street"])
                if n == 0:
                    c.update(street=o["street"], num=o["num"], wall=o["wall"], kind="house")
                c["pts"] = [[round(x, 2), round(z, 2)] for x, z in ring(g)]
                c["cx"], c["cz"], c["area"] = round(g.centroid.x, 2), round(g.centroid.y, 2), round(g.area, 1)
                if n != 1:
                    out.append(c)
        elif free:
            free[0].update(street=o["street"], num=o["num"], kind="house" if free[0]["area"] > 40 else free[0]["kind"])
