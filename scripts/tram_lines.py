#!/usr/bin/env -S uv run --with shapely --with numpy
"""
Trams of Bratislava for the maps of its boroughs, used by build_place.py. Tracks, which way they are used and platforms are mapped (Overture/OpenStreetMap);
the order of the stops is that of the timetable (scripts/places/trams.json). The way of a line is the shortest one over the tracks, in their direction,
that passes its platforms on the right.

    uv run --with shapely --with numpy scripts/tram_lines.py <borough> …     only tells what it finds
"""
import heapq
import json
import math
import os
import sys
from collections import defaultdict

from shapely.geometry import LineString, Point, box, shape

HERE = os.path.dirname(os.path.abspath(__file__))
# A platform belongs to a track no further than this from its middle; ends of tracks this close are one track with a gap in the records
REACH, GAP = 17, 9


def dist(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def tracks(raw, street=(), joins=(), turned=()):
    """Pieces of track in the direction they are used, each once. `street`: records of a one-way carriageway that do not say that a track lies in it."""
    out, seen = [], set()
    # Two bridges are recorded as bridges only, with the tram in their tags
    rows = [(r["id"], r["g"], "is_tunnel" in r.get("flags", [])) for r in raw["rails"] if r["class"] == "tram"]
    rows += [(json.dumps(t["g"]), t["g"], False) for t in raw["things"] if t["class"] == "bridge" and (t.get("tags") or {}).get("railway") == "tram"]
    rows += [(r["id"], r["g"], False) for r in raw["roads"] if r.get("id") in street]
    rows += [("joined", {"type": "LineString", "coordinates": c}, False) for c in joins]
    for ident, g, under in rows:
        for p in getattr(shape(g), "geoms", [shape(g)]):
            pts = [tuple(round(v, 2) for v in c[:2]) for c in p.coords] if p.geom_type == "LineString" else []
            # Two points that nearly fall together make the line jump back
            pts = [q for i, q in enumerate(pts) if i in (0, len(pts) - 1) or dist(q, pts[i - 1]) > 0.6]
            if len(pts) < 2 or pts[0] + pts[-1] + (round(p.length),) in seen:
                continue
            seen.add(pts[0] + pts[-1] + (round(p.length),))
            out.append({"id": ident, "pts": pts[::-1] if ident in turned else pts, "under": under})
    return out


class Rails:
    """Directed graph over the corners of the tracks; no tram turns round at a switch."""

    def __init__(self, pieces):
        self.next, self.edges = defaultdict(list), []
        key = lambda p: (round(p[0] * 2), round(p[1] * 2))
        ends, starts = {}, {}
        for t in pieces:
            for a, b in zip(t["pts"], t["pts"][1:]):
                if dist(a, b) > 0.02:
                    self.add(a, b)
            starts[key(t["pts"][0])], ends[key(t["pts"][-1])] = t["pts"], t["pts"]
        # A short gap is closed if both sides point the same way
        for k, e in ends.items():
            if any(n in self.next for n in [k]):
                continue
            here, ux, uz = e[-1], e[-1][0] - e[-2][0], e[-1][1] - e[-2][1]
            for s in starts.values():
                d = dist(here, s[0])
                if 0 < d < GAP and (ux * (s[1][0] - s[0][0]) + uz * (s[1][1] - s[0][1])) / (math.hypot(ux, uz) * dist(*s[:2])) > 0.8 and ux * (s[0][0] - here[0]) + uz * (s[0][1] - here[1]) > 0:
                    print(f"    gap of {d:.1f} m closed at {here}")
                    self.add(here, s[0])
    def add(self, a, b):
        key = lambda p: (round(p[0] * 2), round(p[1] * 2))
        self.edges.append((a, b))
        self.next[key(a)].append(len(self.edges) - 1)

    def follow(self, e):
        a, b = self.edges[e]
        for n in self.next[(round(b[0] * 2), round(b[1] * 2))]:
            c, d = self.edges[n]
            if (b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1]) > -0.2 * dist(a, b) * dist(c, d):
                yield n

    def reach(self, e):
        """Distance from the beginning of edge `e` to that of every other, and the way back."""
        far, back, open_ = {e: 0}, {}, [(0, e)]
        while open_:
            d, n = heapq.heappop(open_)
            if d > far[n]:
                continue
            for m in self.follow(n):
                s = d + dist(*self.edges[n])
                if s < far.get(m, 1e9):
                    far[m], back[m] = s, n
                    heapq.heappush(open_, (s, m))
        return far, back


def platforms(raw):
    """Name and middle of every platform a tram may stop at."""
    out = defaultdict(list)
    for t in raw["things"]:
        if t["class"] in ("platform", "bus_stop") and t.get("name"):
            g = shape(t["g"])
            c = g.interpolate(0.5, normalized=True) if g.geom_type == "LineString" else g.centroid
            if all(dist(c.coords[0], q) > 4 for q in out[t["name"]]):
                out[t["name"]].append((c.x, c.y))
    return out


def spots(rails, at):
    """Where a tram stands at this platform: [edge, metres along it], on each track that has it on the right."""
    found = []
    for n, (a, b) in enumerate(rails.edges):
        l = dist(a, b)
        ux, uz = (b[0] - a[0]) / l, (b[1] - a[1]) / l
        k = (at[0] - a[0]) * ux + (at[1] - a[1]) * uz
        side = (at[1] - a[1]) * ux - (at[0] - a[0]) * uz
        if -1 <= k <= l + 1 and 0.8 < side < REACH:
            found.append((side, n, max(0, min(l, k))))
    return [(n, k, side) for side, n, k in sorted(found)[:4]]


def circle(rails, stops, where):
    """The shortest way past these stops and back to the very spot where it begins."""
    ways = [serve(rails, ["", *stops[1:], ""], {**where, "": [p]}, at=s) for p in where[stops[0]] for s in spots(rails, p)]
    pts, seen = min((w for w in ways if w), key=lambda w: w[1][-1][1] - w[1][0][1])
    return pts, [[stops[0], at] if not name else [name, at] for name, at in seen]


def serve(rails, stops, where, first=None, last=None, at=None):
    """The shortest way past these stops in this order. `first`/`last`: edges at the edge of the map where it may begin and end; `at`: the spot for the stop without a name."""
    layers = ([[(n, 0, 0, None) for n in first]] if first else []) + [[(*at, "")] if not name else [(n, k, side, name) for p in where[name] for n, k, side in spots(rails, p)] for name in stops] + ([[(n, dist(*rails.edges[n]), 0, None) for n in last]] if last else [])
    best = [{i: (0, None) for i in range(len(layers[0]))}]
    legs = {}
    for a, b in zip(layers, layers[1:]):
        now = {}
        for i, (n, k, side, _) in enumerate(a):
            if i not in best[-1]:
                continue
            far, back = legs.setdefault(n, rails.reach(n)) if n not in legs else legs[n]
            for j, (m, q, other, _) in enumerate(b):
                d = far.get(m)
                if d is None or (m == n and q < k):
                    continue
                # A platform further from the track is the less likely one
                cost = best[-1][i][0] + d - k + q + other * 6
                if cost < now.get(j, (1e9,))[0]:
                    now[j] = (cost, i)
        best.append(now)
        if not now:
            print("    NO WAY between", a[0][3] if a else "?", "and", b[0][3] if b else "?")
            return None
    j = min(best[-1], key=lambda q: best[-1][q][0])
    chain = [j]
    for layer in reversed(best[1:]):
        chain.append(layer[chain[-1]][1])
    chain = [layers[i][j] for i, j in enumerate(reversed(chain))]
    way, seen, pts = [], [], [list(rails.edges[chain[0][0]][0])]
    length = 0
    for q, here in enumerate(chain):
        if q:
            leg, e = [], here[0]
            back = legs[chain[q - 1][0]][1]
            while e != chain[q - 1][0]:
                leg.append(e)
                e = back[e]
            way += reversed(leg)
        else:
            way.append(here[0])
        if here[3] is not None:
            seen.append((here[3], len(way) - 1, here[1]))
    along = [0]
    for e in way:
        length += dist(*rails.edges[e])
        along.append(length)
        pts.append(list(rails.edges[e][1]))
    return pts, [[name, round(along[i] + k, 1)] for name, i, k in seen]


def trams(ident, conf, raw):
    """Tracks, tunnels and lines of this borough, or None."""
    plan = json.load(open(os.path.join(HERE, "places", "trams.json")))
    x0, z0, x1, z1 = conf["bounds"]
    land = box(x0, z0, x1, z1)
    pieces = tracks(raw, plan["inStreet"], [c for c in plan["joins"] if land.intersects(LineString(c))], plan["turned"])
    # The turning loop may lie on the next map
    for other in conf.get("tramsFrom", []):
        pieces += tracks(json.load(open(os.path.join(HERE, "places", f"{other}_overture.json"))))
    if not pieces:
        return None
    rails, where = Rails(pieces), platforms(raw)
    for name, at in conf.get("tramStops", {}).items():
        where[name] = [tuple(p) for p in at]
    reached = {(round(b[0] * 2), round(b[1] * 2)) for _, b in rails.edges}
    outside = lambda p: not box(x0 + 1, z0 + 1, x1 - 1, z1 - 1).contains(Point(p))
    enter = [n for n, (a, b) in enumerate(rails.edges) if outside(a) and (round(a[0] * 2), round(a[1] * 2)) not in reached]
    leave = [n for n, (a, b) in enumerate(rails.edges) if outside(b) and not rails.next.get((round(b[0] * 2), round(b[1] * 2)))]
    out = []
    for l in plan["lines"]:
        if ident not in l["towns"]:
            continue
        i, n = l["towns"].index(ident), len(l["towns"])
        was, on = l["towns"][i - 1] if i else "", l["towns"][i + 1] if i + 1 < n else ""
        # Only stops whose place on the track lies on this map
        here = lambda names: [s for s in names if any(land.contains(Point(rails.edges[e][0])) for p in where.get(s, []) for e, _, _ in spots(rails, p))]
        there, home = here(l["out"]), here(l["back"])
        missing = [s for s in l["out"] + l["back"] if any(land.contains(Point(p)) for p in where.get(s, [])) and s not in there + home]
        ways = []
        if was and on:
            ways = [(there, was, on, [1] * len(there)), (home, on, was, [0] * len(home))]
        elif was:
            ways = [(there + home, was, was, [1] * (len(there) - 0) + [0] * len(home))]
        elif on:
            ways = [(home + there, on, on, [0] * len(home) + [1] * len(there))]
        else:
            ways = [(there + home, "", "", [1] * len(there) + [0] * len(home))]
        for names, a, b, side in ways:
            got = serve(rails, names, where, enter if a else None, leave if b else None) if a or b else circle(rails, names, where)
            if not got:
                print(f"  tram {l['no']}: no way {names}")
                continue
            pts, stops = got
            if not a and not b:
                stops, pts = close(pts, stops)
            pts = [[round(v, 2) for v in p] for p in pts]
            out.append({"no": l["no"], "from": a, "to": b, "pts": pts, "stops": [[s, at, l["boards"][0 if o else 1]] for (s, at), o in zip(stops, side)], **({} if a or b else {"loop": 1})})
            print(f"  tram {l['no']} {a or 'here'} → {b or 'here'}: {round(LineString(pts).length)} m, {stops}", "missing:" if missing else "", *missing)
    cut = []
    for t in pieces:
        for g in getattr(LineString(t["pts"]).intersection(land), "geoms", [LineString(t["pts"]).intersection(land)]):
            if g.geom_type == "LineString" and g.length > 1:
                cut.append([[round(v, 2) for v in c] for c in g.coords])
    return {"tracks": cut, "lines": out, **({"tunnel": conf["tramTunnel"]} if "tramTunnel" in conf else {}), **({"bed": conf["tramBed"]} if "tramBed" in conf else {})}


def close(pts, stops):
    """A round trip that begins and ends at the same stop: cut so that its end meets its beginning."""
    line, (a, b) = LineString(pts), (stops[0][1], stops[-1][1])
    from shapely.ops import substring
    return [[n, round(s - a, 1)] for n, s in stops[:-1]], [list(p) for p in substring(line, a, b).coords]


if __name__ == "__main__":
    for ident in sys.argv[1:]:
        print(ident)
        trams(ident, json.load(open(os.path.join(HERE, "places", f"{ident}.json"))), json.load(open(os.path.join(HERE, "places", f"{ident}_overture.json"))))
