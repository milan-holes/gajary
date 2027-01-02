#!/usr/bin/env python3
"""Compare a place with Google Street View at no cost.

    python3 scripts/streetview_check.py streets stupava marianka          # free: where the car drove, when, and whether it sits on our streets
    python3 scripts/streetview_check.py look <folder> stupava X Z LOOKX LOOKZ [PITCH]   # one picture of a spot, for the eye only

`streets` asks the Metadata API only, which is free without limit. `look` asks it first as well, and then for one picture out of the free monthly amount of
10,000: this script stops at 1,000 pictures a month by itself (the user agreed on 2027-01-02), counted in ~/.cache/gajary-streetview.json. Pictures are never kept: look at them and delete
the folder, which must lie outside the repository. Write down only the pano id and what was seen.
The key comes from VITE_GOOGLE_MAPS_API_KEY (environment, .env.local or .env) and is never printed.
"""
import concurrent.futures
import datetime
import json
import math
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://maps.googleapis.com/maps/api/streetview"
LEDGER = os.path.expanduser("~/.cache/gajary-streetview.json")
MONTHLY = 1000
STEP = 40


def load_key():
    found = os.environ.get("VITE_GOOGLE_MAPS_API_KEY", "").strip()
    for name in (".env.local", ".env"):
        path = os.path.join(ROOT, name)
        if not found and os.path.exists(path):
            m = re.search(r"^VITE_GOOGLE_MAPS_API_KEY=[\"']?([^\"'\s]+)", open(path, encoding="utf-8").read(), re.M)
            found = m[1] if m else ""
    if not found:
        sys.exit("No key: VITE_GOOGLE_MAPS_API_KEY is neither in the environment nor in .env.local or .env. Nothing was asked of Google.")
    return found


def ask(path, tries=1, **query):
    """Only free questions may be asked again when the line breaks: a picture counts each time."""
    for n in range(tries):
        try:
            with urllib.request.urlopen(f"{API}{path}?{urllib.parse.urlencode(query)}", timeout=20) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            # The address of the request holds the key, so only the number is told
            sys.exit(f"Google answered {e.code}")
        except OSError as e:
            if n + 1 == tries:
                sys.exit(f"No connection to Google: {type(e).__name__}")
            time.sleep(1 + 2 * n)


def place(ident):
    with open(os.path.join(ROOT, f"public/data/{ident}-map.json"), encoding="utf-8") as f:
        m = json.load(f)
    a = m["meta"]
    k, c = a["metersPerDeg"], a["cosLat"]
    return m, lambda x, z: (a["lat0"] - z / k, a["lon0"] + x / (k * c)), lambda lat, lon: ((lon - a["lon0"]) * k * c, (a["lat0"] - lat) * k)


def pano(key, lat, lon, radius=20):
    d = json.loads(ask("/metadata", 5, location=f"{lat:.6f},{lon:.6f}", radius=radius, source="outdoor", key=key))
    if d["status"] in ("REQUEST_DENIED", "OVER_QUERY_LIMIT"):
        sys.exit(f"Google: {d['status']}. Stopped.")
    # Pictures of the car have short numbers; longer ones are photospheres of visitors
    return d if d["status"] == "OK" and len(d["pano_id"]) == 22 else None


def off(p, q, x, z):
    dx, dz = q[0] - p[0], q[1] - p[1]
    t = max(0, min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz or 1)))
    return math.hypot(x - p[0] - dx * t, z - p[1] - dz * t)


def inside(pts, x, z):
    hit = False
    for (x1, z1), (x2, z2) in zip(pts, pts[1:] + pts[:1]):
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1:
            hit = not hit
    return hit


def streets(idents):
    key = load_key()
    for ident in idents:
        m, geo, flat = place(ident)
        roads = [r for r in m["roads"] if r["drivable"] and len(r["pts"]) > 1]
        b = m["meta"]["bounds"]
        spots = []
        for r in roads:
            if not r["name"]:
                continue
            rest = STEP / 2
            for p, q in zip(r["pts"], r["pts"][1:]):
                long = math.dist(p, q)
                while rest < long:
                    x, z = p[0] + (q[0] - p[0]) * rest / long, p[1] + (q[1] - p[1]) * rest / long
                    if b["minX"] < x < b["maxX"] and b["minZ"] < z < b["maxZ"]:
                        spots.append((r["name"], x, z))
                    rest += STEP
                rest -= long
        with concurrent.futures.ThreadPoolExecutor(8) as pool:
            found = list(pool.map(lambda s: pano(key, *geo(s[1], s[2])), spots))
        seen, far, housed = {}, [], []
        for (name, _, _), d in zip(spots, found):
            if d:
                seen[d["pano_id"]] = (name, d.get("date", ""), *flat(d["location"]["lat"], d["location"]["lng"]))
        for i, (name, date, x, z) in seen.items():
            away = min((off(p, q, x, z) - r["width"] / 2 for r in roads for p, q in zip(r["pts"], r["pts"][1:]) if min(p[0], q[0]) - 60 < x < max(p[0], q[0]) + 60 and min(p[1], q[1]) - 60 < z < max(p[1], q[1]) + 60), default=99)
            if away > 2.5:
                far.append((round(away, 1), name, round(x), round(z), i, date))
            if any(abs(h["cx"] - x) < 120 and abs(h["cz"] - z) < 120 and inside(h["pts"], x, z) for h in m["buildings"]):
                housed.append((name, round(x), round(z), i, date))
        if os.environ.get("POSITIONS"):
            # Number, street, date and place of each panorama, which may be kept
            with open(os.path.join(os.environ["POSITIONS"], f"{ident}-panos.json"), "w", encoding="utf-8") as f:
                json.dump({i: [v[0], v[1], round(v[2], 1), round(v[3], 1)] for i, v in seen.items()}, f, ensure_ascii=False)
        every, met = {s[0] for s in spots}, {s[0] for s, d in zip(spots, found) if d}
        print(f"{ident}: {len(spots)} spots, {len(seen)} panoramas, {len(met)} of {len(every)} streets, newest {max((v[1] for v in seen.values()), default='-')}")
        print("  streets without one:", ", ".join(sorted(every - met)) or "none")
        print("  camera off the street:", *sorted(far, reverse=True)[:25], sep="\n    ")
        print("  camera inside a house:", *housed[:25], sep="\n    ")


def look(folder, ident, x, z, to_x, to_z, pitch=8):
    folder = os.path.abspath(folder)
    if os.path.commonpath([folder, ROOT]) == ROOT:
        sys.exit("The folder must lie outside the repository: these pictures are not kept.")
    key, month = load_key(), datetime.date.today().strftime("%Y-%m")
    _, geo, flat = place(ident)
    d = pano(key, *geo(x, z), radius=40)
    if not d:
        sys.exit("No panorama of the car here.")
    used = json.load(open(LEDGER)) if os.path.exists(LEDGER) else {}
    if used.get(month, 0) >= MONTHLY:
        sys.exit(f"{MONTHLY} pictures this month already: stopped, so that it stays free.")
    os.makedirs(os.path.dirname(LEDGER), exist_ok=True)
    os.makedirs(folder, exist_ok=True)
    used[month] = used.get(month, 0) + 1
    with open(LEDGER, "w") as f:
        json.dump(used, f)
    cx, cz = flat(d["location"]["lat"], d["location"]["lng"])
    heading = math.degrees(math.atan2(to_x - cx, -(to_z - cz))) % 360
    out = os.path.join(folder, f"{ident}-{round(to_x)}-{round(to_z)}.jpg")
    with open(out, "wb") as f:
        f.write(ask("", pano=d["pano_id"], size="640x440", fov=80, pitch=pitch, heading=round(heading, 1), return_error_code="true", key=key))
    print(out, d["pano_id"], d.get("date"), f"{used[month]} of {MONTHLY} this month")


if __name__ == "__main__":
    if sys.argv[1:2] == ["streets"] and len(sys.argv) > 2:
        streets(sys.argv[2:])
    elif sys.argv[1:2] == ["look"] and len(sys.argv) in (8, 9):
        look(sys.argv[2], sys.argv[3], *map(float, sys.argv[4:9]))
    else:
        sys.exit(__doc__)
