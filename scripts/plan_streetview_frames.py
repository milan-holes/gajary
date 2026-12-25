#!/usr/bin/env python3
"""
Generate a Street View reference-frame capture plan for all 15 official Gajary streets.

Samples points along every named drivable OSM street centerline (denser in the village
core), with the camera heading pointing along the street. Output:
  references/streetview/manifest.json

Each frame keeps: id, street, requested lat/lon/heading/fov, local game x/z, and capture
fields (actual pano lat/lon from the Street View URL, address label, capture date, image path)
plus a 1:1 review status that we update as the game converges on reality.
"""

import json
import math
import os
import re
import unicodedata

ROOT = "/home/twd/dev/gta-gajary"
MAP_PATH = os.path.join(ROOT, "public/data/gajary-map.json")
OUT_DIR = os.path.join(ROOT, "references/streetview")
OUT_PATH = os.path.join(OUT_DIR, "manifest.json")

CORE_RADIUS = 260.0     # metres around Kostol Zvestovania Pána
CORE_SPACING = 55.0
OUTER_SPACING = 95.0
MIN_GAP = 35.0          # dedupe frames on overlapping ways
FOV = 90


def slug(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def main():
    with open(MAP_PATH, encoding="utf-8") as f:
        m = json.load(f)
    meta = m["meta"]

    def to_ll(x, z):
        return (
            meta["lat0"] - z / meta["metersPerDeg"],
            meta["lon0"] + x / (meta["metersPerDeg"] * meta["cosLat"]),
        )

    # Keep existing capture results if the manifest already exists
    existing = {}
    if os.path.exists(OUT_PATH):
        with open(OUT_PATH, encoding="utf-8") as f:
            for fr in json.load(f).get("frames", []):
                existing[fr["id"]] = fr

    frames = []
    by_street = {}
    for r in m["roads"]:
        if not r["drivable"] or not r["name"]:
            continue
        by_street.setdefault(r["name"], []).append(r)

    for street in sorted(by_street):
        placed = []
        idx = 0
        for r in by_street[street]:
            pts = r["pts"]
            carry = 8.0  # first sample 8 m in from the way start
            for i in range(len(pts) - 1):
                x1, z1 = pts[i]
                x2, z2 = pts[i + 1]
                seg = math.hypot(x2 - x1, z2 - z1)
                if seg < 0.01:
                    continue
                d = carry
                while d <= seg:
                    t = d / seg
                    x = x1 + (x2 - x1) * t
                    z = z1 + (z2 - z1) * t
                    spacing = CORE_SPACING if math.hypot(x, z) < CORE_RADIUS else OUTER_SPACING
                    if all(math.hypot(x - px, z - pz) >= MIN_GAP for px, pz in placed):
                        placed.append((x, z))
                        # Compass heading (0 = N, 90 = E); game: north = -Z, east = +X
                        heading = (math.degrees(math.atan2(x2 - x1, -(z2 - z1))) + 360) % 360
                        lat, lon = to_ll(x, z)
                        idx += 1
                        fid = f"{slug(street)}-{idx:02d}"
                        fr = {
                            "id": fid,
                            "street": street,
                            "req": {
                                "lat": round(lat, 6),
                                "lon": round(lon, 6),
                                "heading": round(heading, 1),
                                "fov": FOV,
                            },
                            "game": {"x": round(x, 2), "z": round(z, 2)},
                            "url": (
                                "https://www.google.com/maps/@?api=1&map_action=pano"
                                f"&viewpoint={lat:.6f},{lon:.6f}&heading={heading:.0f}&pitch=0&fov={FOV}"
                            ),
                            "capture": None,
                            "review": {"status": "todo", "notes": []},
                        }
                        if fid in existing:
                            fr["capture"] = existing[fid].get("capture")
                            fr["review"] = existing[fid].get("review", fr["review"])
                        frames.append(fr)
                    d += spacing
                carry = d - seg

    os.makedirs(os.path.join(OUT_DIR, "frames"), exist_ok=True)
    out = {
        "about": (
            "Google Street View reference frames for GTA: Gajary. Dev-only reference material "
            "(not shipped in the game build). Keep until each street reaches ~1:1 parity."
        ),
        "camera": {"eyeHeight": 2.5, "fovIsHorizontal": True},
        "frames": frames,
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)

    counts = {}
    for fr in frames:
        counts[fr["street"]] = counts.get(fr["street"], 0) + 1
    print(f"Planned {len(frames)} frames -> {OUT_PATH}")
    for s, c in sorted(counts.items(), key=lambda kv: -kv[1]):
        print(f"  {s:14s} {c}")


if __name__ == "__main__":
    main()
