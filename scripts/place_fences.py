"""Fences, walls, garages and entrances of a place other than Gajary, as somebody has seen them in Google Street View. Called by place_survey.yards().

In scripts/places/<id>.json, all points in metres of the map (`streetview_views.py where` reads them off a picture):

    "fences": {
      "open":   ["Street"],                          houses there stand behind open ground: no fence along the pavement
      "streets": {"Street": {"kind": "railing"}},   what stands before the houses of a street where all seen there look alike; `seen` goes before it
      "remove": [[x, z, r]],                         nothing stands within r metres
      "seen":   [[x, z, {"kind": "railing"}]],       the line nearest to the point, within 6 m. Also h, wallColor, colour (bars, gate), gate (metres along the
                                                     line, or null for none), gateW, door (the same, or false), doorColor; see PlotFenceData in src/types.ts
      "add":    [{"pts": [[x, z], [x, z]], "kind": "masonry"}],
      "low":    ["railing", ...], "high": [...]      what stands before houses set back and between houses, as often as named; instead of USUAL below
    },
    "ways": {"<number of the building>": [[x, z, "door"], [x, z, "garage", 2.5]]}    all its entrances: door, garage, gate; an empty list is a house without one
"""
import math

KINDS = {"concrete", "masonry", "corrugated", "wood", "hedge", "picket", "mesh", "railing"}
PIECE = 10 ** 13
# What stood along the street in Lamač and Dúbravka: 38 fences in 45 pictures of January 2027. Bars on a low wall, then boards, whole walls and wire.
# Corrugated sheet was not among them. For every other place this is estimated.
USUAL = {
    "low": ["railing", "railing", "wood", "mesh", "railing", "picket", "masonry", "railing", "wood", "mesh", "masonry", "railing"],
    "high": ["masonry", "railing", "wood", "masonry", "railing", "wood", "masonry", "mesh"],
}
TALL = {"railing": 1.5, "wood": 1.5, "masonry": 1.6, "mesh": 1.5, "picket": 1.4, "concrete": 1.6, "hedge": 1.5, "corrugated": 1.6}


def apply(fences, seen):
    from shapely.geometry import LineString, Point
    from shapely.strtree import STRtree
    count, lost = {"open": 0, "removed": 0, "streets": 0, "seen": 0, "added": 0}, []
    alike = seen.get("streets", {})
    bare, spots = set(seen.get("open", [])), [Point(x, z).buffer(r) for x, z, r in seen.get("remove", [])]
    out = []
    for f in fences:
        if f.get("front") == "low" and f.get("s") in bare:
            count["open"] += 1
        elif spots and any(LineString(f["pts"]).intersects(p) for p in spots):
            count["removed"] += 1
        else:
            out.append(f)
    for f in seen.get("add", []):
        assert f.get("kind") in KINDS, f
        out.append(dict(f))
        count["added"] += 1
    for f in out:
        if f.get("front") and "kind" not in f and f.get("s") in alike:
            f.update(alike[f["s"]])
            count["streets"] += 1
    lines = [LineString(f["pts"]) for f in out]
    tree = STRtree(lines)
    for x, z, look in seen.get("seen", []):
        assert look.get("kind", "wood") in KINDS, look
        p = Point(x, z)
        near = [k for k in tree.query(p, predicate="dwithin", distance=6)]
        if not near:
            lost.append((x, z))
            continue
        # A line towards the street before one between two gardens
        f = out[min(near, key=lambda k: lines[k].distance(p) + (0 if out[k].get("front") else 3))]
        f.setdefault("front", "low")
        for k, v in look.items():
            if v is None:
                f.pop(k, None)
            else:
                f[k] = v
        count["seen"] += 1
    for f in out:
        if f.get("front") and "kind" not in f:
            (x, z), far = f["pts"][0], f["pts"][-1]
            usual = seen.get(f["front"]) or USUAL[f["front"]]
            f["kind"] = usual[int(abs(round(x * 73 + z * 179 + math.dist((x, z), far) * 31))) // 7 % len(usual)]
            if f["front"] == "low" or f["kind"] == "railing":
                f["h"] = TALL[f["kind"]] + (0 if f["front"] == "low" else 0.2)
    print(f"  fences seen: {count}" + (f"; no line at {lost}" if lost else ""))
    return out


def entrances(buildings, seen):
    """Each point goes to the nearest wall of its building; what is seen of a building is all it has."""
    from build_gajary_map import outwards
    by = {}
    for b in buildings:
        by.setdefault(str(b["id"] % PIECE), b)
    done, lost = 0, []
    for ident, ways in seen.items():
        b = by.get(ident)
        if not b:
            lost.append(ident)
            continue
        found = []
        for x, z, kind, *wide in ways:
            assert kind in ("door", "garage", "gate"), (ident, kind)
            best = None
            for i in range(len(b["pts"])):
                if math.dist(b["pts"][i], b["pts"][(i + 1) % len(b["pts"])]) < 1.2:
                    continue
                (ax, az), (dx, dz), _, ln = outwards(b, i)
                t = max(0.0, min(ln, (x - ax) * dx + (z - az) * dz))
                d = math.dist((x, z), (ax + dx * t, az + dz * t))
                if best is None or d < best[0] - 0.01:
                    best = (d, i, t, ln)
            d, i, t, ln = best
            assert d < 6, f"{ident}: {x}, {z} is {d:.1f} m from its walls"
            w = min(wide[0] if wide else 1.1 if kind == "door" else 2.6, ln - 0.3)
            found.append([i, round(min(max(t, w / 2 + 0.1), ln - w / 2 - 0.1), 2), round(w, 2), kind])
        b.pop("ways", None)
        b.pop("door", None)
        if found:
            b["ways"] = found
        if not any(w[3] == "door" for w in found):
            b["door"] = 0
        b["seen"] = sorted({*b.get("front", []), *(w[0] for w in found)})
        done += 1
    print(f"  entrances seen at {done} buildings" + (f"; not there: {lost}" if lost else ""))
