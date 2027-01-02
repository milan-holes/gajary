"""Windows of single walls, measured in Google Street View. Called by build_place.py (`windows` in scripts/places/<id>.json) and build_gajary_map.py
(scripts/gajary_windows_seen.json, the same form).

    "<number of the building>": {"pano": "...", "frame": "white" | "brown" | "dark",
                                 "plinth": ["#d9a08d", 1.0],
                                 "at": [[x, z, sill, width, height], [x, z, sill, width, height, "balcony"], [x, z]]}

`streetview_views.py measure` writes it from pixels. x, z is the middle of the window on the wall, in metres of the map; the sill is metres above the ground. A wall with an
entry gets exactly these windows, all other walls keep the generated ones; [x, z] alone is a wall seen without any. Kinds: `balcony` (a glass door, slab and railing stick
out), `loggia` (cut into the wall, with a parapet). `plinth` is the foot of these walls: colour and
height. Measured with an error of about 0.2 m in size and 0.3 m in place.
"""
import math

PIECE = 10 ** 13


def apply(buildings, seen):
    from build_gajary_map import outwards
    by, count, lost = {}, 0, []
    for b in buildings:
        by.setdefault(str(b["id"] % PIECE), b)
    for ident, look in seen.items():
        b = by.get(ident)
        if not b:
            lost.append(ident)
            continue
        out = []
        for x, z, *rest in look["at"]:
            best = None
            for i in range(len(b["pts"])):
                if math.dist(b["pts"][i], b["pts"][(i + 1) % len(b["pts"])]) < 1:
                    continue
                (ax, az), (dx, dz), _, ln = outwards(b, i)
                t = max(0.0, min(ln, (x - ax) * dx + (z - az) * dz))
                d = math.dist((x, z), (ax + dx * t, az + dz * t))
                if best is None or d < best[0] - 0.01:
                    best = (d, i, t, ln)
            d, i, t, ln = best
            assert d < 2, f"{ident}: {x}, {z} is {d:.1f} m from its walls"
            if not rest:
                out.append([i, 0, 0, 0, 0])
                continue
            sill, w, h, *kind = rest
            assert 0 <= sill < b["h"] + 8 and 0.25 <= w < 14 and 0.25 <= h < 5 and (not kind or kind[0] in ("balcony", "loggia")), (ident, rest)
            w = min(w, ln - 0.2)
            out.append([i, round(min(max(t, w / 2 + 0.1), ln - w / 2 - 0.1), 2), sill, round(w, 2), h, *kind])
            count += 1
        b["windows"] = out
        if look.get("frame") in ("brown", "dark"):
            b["frame"] = look["frame"]
        if "plinth" in look:
            b["plinth"] = look["plinth"]
    print(f"  windows measured: {count} on {len(seen) - len(lost)} buildings" + (f"; not there: {lost}" if lost else ""))
