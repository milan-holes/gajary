"""
Second level of the streets: which road passes over which, and how high every point of it lies.

Measured: which stretch of a way is a bridge or a tunnel and on which level it lies (OpenStreetMap by way of Overture Maps), and the land underneath. Estimated: the clearance over
what passes below, and the slopes of the ramps. `fetch` keeps the levels in scripts/places/<id>_levels.json; `apply` adds to the finished map

    road["up"]   metres above the zero of the terrain for each point of a road that leaves the ground, null where it lies on it
    road["open"] numbers of the pieces of it (from point i to i + 1) one can pass under; the other lifted pieces are banks of earth

One condition holds for each overpass: the upper way has room for the lower one under it. From there its height runs out along everything that is joined to it, level on the bridge
itself and with the slope of a ramp beyond, so that slip roads and side streets climb along with the road they meet.
"""

import heapq
import json
import math
import os
from collections import Counter, defaultdict

import numpy as np
import shapely
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree

from overture import ring

STEP = 5.0
# Room from surface to surface, metres: 4.5 m and more for lorries and trams, wires of a railway, people on foot, each with the slab above
ROOM = {"drive": 5.4, "walk": 3.5, "rail": 7.2, "tram": 6.0}
# Slopes of ramps: the first is wanted, the steeper ones are for where the ways below are close
DRIVE, WALK = (0.05, 0.065, 0.085, 0.11), (0.1, 0.16, 0.26, 0.42, 0.6)
ON_BRIDGE, BESIDE = 0.006, 0.02
# Lower than this is no step worth a model
LOW = 0.3


def fetch(rows, parts):
    """Every stretch of a way that does not lie on the ground: [kind, level, bridge, tunnel, line]."""
    found = []
    for r, g in rows("transportation", "segment"):
        kind = {"road": "road", "rail": "rail"}.get(r["subtype"])
        lines = parts(g, "LineString")
        if not kind or not lines:
            continue
        if kind == "rail" and r["class"] == "tram":
            kind = "tram"
        flags = r["road_flags"] if r["subtype"] == "road" else r["rail_flags"]
        rules = [(q.get("between") or [0, 1], "level", q["value"]) for q in r["level_rules"] or []] + [(q.get("between") or [0, 1], v[3:], 1) for q in flags or [] for v in q["values"] or [] if v in ("is_bridge", "is_tunnel")]
        if not rules:
            continue
        cuts = sorted({0, 1, *(round(t, 6) for b, *_ in rules for t in b)})
        # A way cut off at the edge of the map has lost its measure: what is left counts as a whole there
        for line in lines:
            for a, b in zip(cuts, cuts[1:]):
                here = {k: v for (f, t), k, v in rules if f <= (a + b) / 2 <= t}
                if here:
                    p = shapely.ops.substring(line, a, b, normalized=True)
                    if p.length > 0.5:
                        found.append([kind, here.get("level", 1 if "bridge" in here else 0), here.get("bridge", 0), here.get("tunnel", 0), ring(p.coords, 2)])
    return found


class Ground:
    def __init__(self, t):
        self.t = t
        self.h = np.array(t["h"], dtype=float).reshape(t["nz"], t["nx"]) / 100 if t else None

    def at(self, x, z):
        """The same two triangles to a square as Land.at in the game."""
        if self.h is None:
            return 0.0
        t, h = self.t, self.h
        u, v = max(0, min(t["nx"] - 1.001, (x - t["x0"]) / t["step"])), max(0, min(t["nz"] - 1.001, (z - t["z0"]) / t["step"]))
        i, j = int(u), int(v)
        f, g = u - i, v - j
        b, c, d = h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]
        return float(h[j, i] + f * (b - h[j, i]) + g * (c - h[j, i]) if f + g < 1 else d + (1 - f) * (c - d) + (1 - g) * (b - d))


def apply(m, pieces, skip=()):
    land = Ground(m.get("terrain"))
    ways = [{"kind": "drive" if r["drivable"] else "walk", "half": r["width"] / 2 if r["drivable"] else max(0.9, r["width"] / 2), "pts": [tuple(p) for p in r["pts"]], "road": r} for r in m["roads"] if len(r["pts"]) > 1]
    ways += [{"kind": "tram", "half": 1.6, "pts": [tuple(p) for p in t], "track": i} for i, t in enumerate(m.get("trams", {}).get("tracks", []))]
    rails = [{"kind": "rail", "half": 2.2, "pts": [tuple(p) for p in r["pts"]]} for r in m.get("rails", [])]
    every = ways + rails
    for w in every:
        w["line"] = LineString(w["pts"])
        w["levels"] = []
    tree = STRtree([w["line"] for w in every])
    for kind, level, bridge, tunnel, pts in pieces:
        p = LineString(pts)
        near = p.buffer(0.6, cap_style=2) if kind != "road" else p.buffer(0.35, cap_style=2)
        for k in tree.query(near, predicate="intersects"):
            w = every[k]
            if (w["kind"] in ("drive", "walk")) != (kind == "road") or kind != "road" and w["kind"] != kind:
                continue
            for g in shapely.get_parts(w["line"].intersection(near)):
                if g.geom_type == "LineString" and g.length > min(3.0, p.length * 0.6):
                    a, b = sorted(w["line"].project(Point(q)) for q in (g.coords[0], g.coords[-1]))
                    w["levels"].append((a - 0.4, b + 0.4, level, bridge, tunnel))

    def told(w, s):
        """Level and whether it is a bridge there."""
        here = [q for q in w["levels"] if q[0] <= s <= q[1]]
        return max(((q[2], q[3]) for q in here), key=lambda q: abs(q[0]) + q[1], default=(0, 0))

    # Where ways meet, and where one passes over the other
    marks = defaultdict(set)
    joints, over = [], []
    for i, w in enumerate(every):
        for k in tree.query(w["line"], predicate="dwithin", distance=0.5):
            if k <= i:
                continue
            o = every[k]
            if w["kind"] == "rail" and o["kind"] == "rail":
                continue
            hit = w["line"].intersection(o["line"])
            spots = [q.coords[0] for q in shapely.get_parts(hit) if q.geom_type == "Point"] + [q.interpolate(0.5, True).coords[0] for q in shapely.get_parts(hit) if q.geom_type == "LineString" and q.length]
            for a, b in ((w, o), (o, w)):
                spots += [e for e in (a["pts"][0], a["pts"][-1]) if b["line"].distance(Point(e)) < 0.5 and all(math.dist(e, s) > 1 for s in spots)]
            for x in spots:
                p = Point(x)
                s, t = w["line"].project(p), o["line"].project(p)
                shared = any(math.dist(x, q) < 0.3 for q in w["pts"]) and any(math.dist(x, q) < 0.3 for q in o["pts"])
                (la, ba), (lb, bb) = told(w, s), told(o, t)
                # Rails that lie in the street run on its bridge with it, whatever level the map gives them
                u, v = (q["line"].interpolate(min(q["line"].length, e + 1)).coords[0] + q["line"].interpolate(max(0, e - 1)).coords[0] for q, e in ((w, s), (o, t)))
                along = (u[0] - u[2]) * (v[0] - v[2]) + (u[1] - u[3]) * (v[1] - v[3])
                laid = {"drive", "tram"} == {w["kind"], o["kind"]} and abs(along) > 0.9 * math.dist(u[:2], u[2:]) * math.dist(v[:2], v[2:])
                if la != lb and not shared and not laid and (ba if la > lb else bb):
                    over.append((i, s, k, t) if la > lb else (k, t, i, s))
                elif "rail" not in (w["kind"], o["kind"]) and (la == lb or shared or laid):
                    joints.append((i, s, k, t))
                else:
                    continue
                # No common point where nobody can change from one way to the other
                apart = 0.0 if joints and joints[-1] == (i, s, k, t) else 0.7
                marks[i].add(min(w["line"].length, s + apart))
                marks[k].add(t)
    over = [q for q in over if every[q[0]]["kind"] != "rail" and every[q[0]].get("road", {}).get("id") not in skip]

    # Points of every way at most STEP apart, with one at every corner and every meeting
    nodes, first, steps = [], [], []
    links = defaultdict(list)
    for i, w in enumerate(every):
        line = w["line"]
        w["s"] = sorted({0.0, line.length, *(line.project(Point(p)) for p in w["pts"]), *marks[i]})
        keep = [w["s"][0]]
        for s in w["s"][1:]:
            if s - keep[-1] < 0.05:
                continue
            n = max(1, math.ceil((s - keep[-1]) / STEP))
            keep += [keep[-1] + (s - keep[-1]) * q / n for q in range(1, n)] + [s]
        w["s"], w["n0"] = keep, len(nodes)
        for s in keep:
            p = line.interpolate(s)
            nodes.append((p.x, p.y, i))
        for q in range(1, len(keep)):
            a, b, l = w["n0"] + q - 1, w["n0"] + q, keep[q] - keep[q - 1]
            kind = "bridge" if told(w, (keep[q] + keep[q - 1]) / 2)[1] else "walk" if w["kind"] == "walk" else "drive"
            links[a].append((b, l, kind))
            links[b].append((a, l, kind))
    node = lambda i, s: every[i]["n0"] + min(range(len(every[i]["s"])), key=lambda q: abs(every[i]["s"][q] - s))
    for i, s, k, t in joints:
        a, b = node(i, s), node(k, t)
        links[a].append((b, 0, "joint"))
        links[b].append((a, 0, "joint"))
    # Ways that touch side by side rise together: lanes of one road, a slip road before it has parted from it, the pavement on a bridge
    xy = np.array([n[:2] for n in nodes])
    spots = STRtree(shapely.points(xy))
    crossed = defaultdict(list)
    for i, s, k, t in over:
        crossed[min(i, k), max(i, k)].append(every[i]["line"].interpolate(s))
    heading = {}
    for i, w in enumerate(every):
        for q in range(len(w["s"])):
            a, b = xy[w["n0"] + max(0, q - 1)], xy[w["n0"] + min(len(w["s"]) - 1, q + 1)]
            l = math.hypot(*(b - a)) or 1
            heading[w["n0"] + q] = (b - a) / l
    for i, w in enumerate(ways):
        for q in range(len(w["s"])):
            a = w["n0"] + q
            for b in spots.query(Point(xy[a]), predicate="dwithin", distance=w["half"] + 7):
                k = nodes[b][2]
                if k <= i or every[k]["kind"] == "rail":
                    continue
                d = float(math.hypot(*(xy[a] - xy[b])))
                if d < w["half"] + every[k]["half"] + 0.3 and abs(float(heading[a] @ heading[b])) > 0.9 and all(c.distance(Point(xy[a])) > 30 for c in crossed.get((i, k), [])):
                    if told(w, w["s"][q])[0] != told(every[k], every[k]["s"][b - every[k]["n0"]])[0]:
                        continue
                    links[a].append((b, d, "beside"))
                    links[b].append((a, d, "beside"))

    ground = [land.at(x, z) for x, z, _ in nodes]
    around = lambda n, r: max(land.at(nodes[n][0] + dx, nodes[n][1] + dz) for dx in (-r, 0, r) for dz in (-r, 0, r))
    passes = [{"up": node(i, s), "low": node(k, t), "room": ROOM[every[k]["kind"]] - (0.3 if every[i]["kind"] == "walk" else 0), "steep": 0, "at": nodes[node(i, s)][:2], "kinds": (every[i]["kind"], every[k]["kind"])} for i, s, k, t in over]
    for p in passes:
        p["land"] = around(p["low"], 3)
        p["on"] = True

    def cone(source, top, steep):
        """Heights along the net that the height of one overpass asks for. Ramps close downhill as well: what the land falls comes on top of their slope."""
        cost = {"bridge": ON_BRIDGE, "drive": DRIVE[min(steep, len(DRIVE) - 1)], "walk": WALK[steep], "joint": 0, "beside": BESIDE}
        heap, done = [(-top, source)], {}
        while heap:
            h, n = heapq.heappop(heap)
            h = -h
            if n in done:
                continue
            done[n] = h
            for to, l, kind in links[n]:
                there = h - l * cost[kind] - (max(0.0, ground[n] - ground[to]) if kind in ("drive", "walk") else 0)
                if to not in done and there > ground[to] - 1:
                    heapq.heappush(heap, (-there, to))
        return done

    # Bridges over valleys and water run straight from one end to the other, whatever lies below; where the map ends in the middle of one, it stays level
    chain = defaultdict(list)
    for n, near in links.items():
        for to, l, kind in near:
            if kind in ("bridge", "joint"):
                chain[n].append((to, max(l, 0.01)))
    firm = lambda n: any(kind in ("drive", "walk") for _, _, kind in links[n])
    seen, spans = set(), []
    for n in range(len(nodes)):
        if n in seen or not any(k == "bridge" for _, _, k in links[n]):
            continue
        group, todo = [], [n]
        seen.add(n)
        while todo:
            q = todo.pop()
            group.append(q)
            if firm(q):
                continue
            for to, _ in chain[q]:
                if to not in seen:
                    seen.add(to)
                    todo.append(to)
        ends, inner = [q for q in group if firm(q)], [q for q in group if not firm(q)]
        # The ends belong to the next piece of bridge as well
        seen.difference_update(ends)
        if not ends or not inner:
            continue
        place, edge = {q: i for i, q in enumerate(inner)}, {q: i for i, q in enumerate(ends)}
        M, R = np.zeros((len(inner), len(inner))), np.zeros((len(inner), len(ends)))
        for q in inner:
            for to, l in chain[q]:
                M[place[q], place[q]] += 1 / l
                if to in place:
                    M[place[q], place[to]] -= 1 / l
                elif to in edge:
                    R[place[q], edge[to]] += 1 / l
        spans.append((inner, ends, np.linalg.solve(M, R)))
        seen.update(ends)

    def bridge_over(best, who):
        """Lays the bridges between their ends and lets what hangs on them follow."""
        heap = []
        for inner, ends, share in spans:
            for q, h in zip(inner, share @ np.array([max(ground[e], best.get(e, -1e9)) for e in ends])):
                if h > max(ground[q], best.get(q, -1e9)) + 0.05:
                    heap.append((-h, q))
        heapq.heapify(heap)
        cost = {"bridge": 0.05, "drive": 0.06, "walk": 0.3, "joint": 0, "beside": BESIDE}
        while heap:
            h, n = heapq.heappop(heap)
            h = -h
            if h <= best.get(n, -1e9) or h < ground[n]:
                continue
            best[n] = h
            who.pop(n, None)
            for to, l, kind in links[n]:
                there = h - l * cost[kind] - (max(0.0, ground[n] - ground[to]) if kind in ("drive", "walk") else 0)
                if there > max(ground[to], best.get(to, -1e9)) + 0.01:
                    heapq.heappush(heap, (-there, to))

    for p in passes:
        p.update(top=p["land"] + p["room"], tries=0, cone=None)
        # As gentle as it can be without lifting the way below along with itself
        for steep in range(len(WALK)):
            p["steep"] = p["least"] = steep
            p["cone"] = cone(p["up"], p["top"], steep)
            if p["cone"].get(p["low"], -1e9) < p["land"] + 0.3:
                break
        else:
            p["on"] = False
    for turn in range(60):
        best, who = {}, {}
        for n, p in enumerate(passes):
            if p["on"]:
                if p["cone"] is None:
                    p["cone"] = cone(p["up"], p["top"], p["steep"])
                for q, h in p["cone"].items():
                    if h > best.get(q, -1e9):
                        best[q], who[q] = h, n
        bridge_over(best, who)
        level = lambda n: max(ground[n], best.get(n, -1e9))
        wrong, out = 0, False
        for n, p in enumerate(passes):
            want = max(p["land"], level(p["low"])) + p["room"]
            if not p["on"] or level(p["up"]) >= want - 0.25:
                continue
            wrong += 1
            p["tries"] += 1
            s = who.get(p["low"])
            # Either the ramp that carries the lower way up as well gets steeper, or the upper way goes over a raised one in its turn
            if s is not None and p["tries"] % 2 and passes[s]["steep"] < len(WALK) - 1:
                passes[s]["steep"] += 1
                passes[s]["cone"] = None
            elif p["tries"] > (6 if "walk" in p["kinds"] else 10) or want > p["land"] + 2.4 * ROOM["drive"]:
                p["on"], out = False, True
                break
            else:
                p["top"], p["cone"] = want, None
        if out:
            # Without it the others may do with less
            for p in passes:
                if p["on"] and (p["steep"] > p["least"] or p["top"] > p["land"] + p["room"]):
                    p.update(top=p["land"] + p["room"], tries=0, steep=p["least"], cone=None)
        if not wrong:
            break
    dropped = [p for p in passes if not p["on"] or best.get(p["up"], -1e9) < max(p["land"], level(p["low"])) + p["room"] - 0.6]
    return finish(m, land, every, ways, nodes, links, ground, level, told, passes, dropped)


def finish(m, land, every, ways, nodes, links, ground, level, told, passes, dropped):
    """Write the heights into the roads, and take away what stands in the banks or ends at them."""
    pieces = []
    for i, w in enumerate(ways):
        count = len(w["s"])
        w["A"] = [level(w["n0"] + q) for q in range(count)]
        w["rel"] = [a - ground[w["n0"] + q] for q, a in enumerate(w["A"])]
        # A step that nowhere gets as high as a knee is none
        q = 0
        while q < count:
            e = q
            while e < count and w["rel"][e] > 0.02:
                e += 1
            if e > q and max(w["rel"][q:e]) < LOW:
                for k in range(q, e):
                    w["A"][k], w["rel"][k] = ground[w["n0"] + k], 0.0
            q = max(e, q + 1)
        w["open"] = [bool(told(w, (w["s"][q] + w["s"][q + 1]) / 2)[1]) and min(w["rel"][q:q + 2]) > 1.9 for q in range(count - 1)]
        for q in range(count - 1):
            if max(w["rel"][q:q + 2]) > LOW:
                a, b = nodes[w["n0"] + q][:2], nodes[w["n0"] + q + 1][:2]
                pieces.append({"way": i, "q": q, "open": w["open"][q], "shape": LineString([a, b]).buffer(w["half"] + 0.4, cap_style=2)})
    tree = STRtree([p["shape"] for p in pieces])

    def height(p, x, z):
        w, q = ways[p["way"]], p["q"]
        a, b = nodes[w["n0"] + q], nodes[w["n0"] + q + 1]
        ex, ez = b[0] - a[0], b[1] - a[1]
        t = max(0, min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez or 1)))
        return w["A"][q] + (w["A"][q + 1] - w["A"][q]) * t

    def shut(x, z, own, h, tall, reach=0.0):
        """Is there earth, or a bridge too low to pass under, where something `tall` goes at height h?"""
        for k in tree.query(Point(x, z).buffer(reach) if reach else Point(x, z), predicate="intersects"):
            p = pieces[k]
            if p["way"] != own and h < height(p, x, z) - 0.7 and (not p["open"] or h + tall > height(p, x, z) - 0.7):
                return True
        return False

    roads, cut, lifted, grounded = [], Counter(), 0.0, []
    for i, w in enumerate(ways):
        r = w.get("road")
        pts = [(round(x, 2), round(z, 2)) for x, z, _ in nodes[w["n0"]:w["n0"] + len(w["s"])]]
        up = [round(a, 2) if rel > 0.02 else None for a, rel in zip(w["A"], w["rel"])]
        tall = {"walk": 2.1, "tram": 4.6}.get(w["kind"], 3.6)
        stop = [shut(x, z, i, a, tall) for (x, z), a in zip(pts, w["A"])]
        if r is None:
            if any(stop):
                cut["tram in a bank"] += sum(stop)
            if any(v is not None for v in up):
                grounded.append((w["track"], pts, up, w["open"]))
            continue
        if not any(stop) and not any(v is not None for v in up):
            roads.append(r)
            continue
        runs, run = [], []
        for q in range(len(pts)):
            if stop[q]:
                runs.append(run)
                run = []
            else:
                run.append(q)
        runs.append(run)
        runs = [run for run in runs if len(run) > 1 and w["s"][run[-1]] - w["s"][run[0]] > 2]
        if any(stop):
            cut[w["kind"]] += 1
        for run in runs:
            roads.append({**r, **thin([pts[q] for q in run], [up[q] for q in run], [w["open"][q] for q in run[:-1]], [w["A"][q] for q in run])})
            lifted += sum(w["s"][q + 1] - w["s"][q] for q in run[:-1] if w["rel"][q] > LOW)
    m["roads"] = roads
    for t, pts, up, free in grounded:
        lean = thin(pts, up, free, [u if u is not None else land.at(*p) for p, u in zip(pts, up)])
        m["trams"]["tracks"][t] = lean.pop("pts")
        if lean:
            m["trams"].setdefault("up", {})[str(t)] = lean
    banks = shapely.unary_union([p["shape"] for p in pieces if not p["open"]])
    decks = shapely.unary_union([p["shape"].buffer(1) for p in pieces])
    low = shapely.unary_union([p["shape"] for p in pieces if p["open"] and min(ways[p["way"]]["rel"][p["q"]:p["q"] + 2]) < 3])
    solid = shapely.unary_union([banks, low])
    for g in (banks, decks, solid):
        shapely.prepare(g)
    gone = Counter()
    for key, where in (("trees", decks), ("benches", solid), ("powerPoles", decks), ("signals", solid), ("crossings", solid)):
        if m.get(key):
            kept = [q for q in m[key] if not where.contains(Point(q[:2]))]
            gone[key] = len(m[key]) - len(kept)
            m[key] = kept
    for key in ("barriers", "plotFences"):
        kept = []
        for f in m.get(key) or []:
            g = LineString(f["pts"])
            if not solid.intersects(g):
                kept.append(f)
                continue
            gone[key] += 1
            kept += [{**f, "pts": ring(q.coords)} for q in shapely.get_parts(g.difference(solid)) if q.geom_type == "LineString" and q.length > 1.5]
        if m.get(key):
            m[key] = kept
    kept = [s for s in m.get("stalls") or [] if not solid.intersects(shapely.Polygon(s))]
    gone["stalls"] = len(m.get("stalls") or []) - len(kept)
    m["stalls"] = kept
    inside = [b for b in m["buildings"] if banks.intersects(g := shapely.Polygon(b["pts"]).buffer(-0.6)) and banks.intersection(g).area > 4]
    print(f"  levels: {len(passes)} overpasses, {len(dropped)} left level {dict(Counter('>'.join(p['kinds']) for p in dropped))}, {lifted / 1000:.1f} km off the ground, highest {max((max(w['rel']) for w in ways), default=0):.1f} m; ends at a bank: {dict(cut)}; gone: {dict(gone)}; houses in a bank: {[(b['id'], b.get('name') or b.get('num')) for b in inside][:12]}")
    return m


def thin(pts, up, free, A):
    """Only the points that are needed: bends, changes of slope and of what one can pass under."""
    keep, last = [0], 0
    for q in range(1, len(pts) - 1):
        if free[q] != free[q - 1] or (up[q] is None) != (up[q - 1] is None) or (up[q] is None) != (up[q + 1] is None):
            keep.append(q)
            last = q
            continue
        a, b = pts[last], pts[q + 1]
        ex, ez = b[0] - a[0], b[1] - a[1]
        for k in range(last + 1, q + 1):
            t = max(0, min(1, ((pts[k][0] - a[0]) * ex + (pts[k][1] - a[1]) * ez) / (ex * ex + ez * ez or 1)))
            if math.hypot(pts[k][0] - a[0] - ex * t, pts[k][1] - a[1] - ez * t) > 0.03 or up[k] is not None and abs(A[last] + (A[q + 1] - A[last]) * t - A[k]) > 0.08:
                keep.append(q)
                last = q
                break
    keep.append(len(pts) - 1)
    out = {"pts": [list(pts[q]) for q in keep]}
    if any(up[q] is not None for q in keep):
        out["up"] = [up[q] for q in keep]
        spots = [n for n, (a, b) in enumerate(zip(keep, keep[1:])) if all(free[a:b])]
        if spots:
            out["open"] = spots
    return out
