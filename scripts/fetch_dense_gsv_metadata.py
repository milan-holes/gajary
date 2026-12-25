#!/usr/bin/env python3
"""
Dense 15 m Street View Metadata Sweep ($0.00 FREE tier — Metadata API only!)
Covers ALL 15 named streets + ALL unnamed residential/unclassified streets in Gajary.

- Reads VITE_GOOGLE_MAPS_API_KEY from .env / .env.local / environment (never prints or logs it).
- Samples every 15 m along every drivable named street and unnamed residential/unclassified street.
- Queries Google Street View Metadata API (free, unlimited, 0 image quota used).
- Deduplicates snapped panos by panoId so every unique Google Street View car stop along
  every street is cleanly indexed with exact snapped lat/lon, street-aligned heading, date,
  and snap distance.
- Preserves the 16 existing stored frames untouched and writes:
    references/streetview/dense-manifest.json
"""

import concurrent.futures
import json
import math
import os
import re
import time
import unicodedata
import requests

ROOT = "/home/twd/dev/gta-gajary"
MAP_PATH = os.path.join(ROOT, "public/data/gajary-map.json")
OLD_MANIFEST_PATH = os.path.join(ROOT, "references/streetview/manifest.json")
OUT_PATH = os.path.join(ROOT, "references/streetview/dense-manifest.json")

SPACING_M = 15.0
MIN_SAMPLE_GAP_M = 12.0
SNAP_RADIUS_M = 20


def load_api_key() -> str:
    key = os.environ.get("VITE_GOOGLE_MAPS_API_KEY", "").strip()
    if key:
        return key
    for fn in (".env.local", ".env"):
        p = os.path.join(ROOT, fn)
        if os.path.exists(p):
            for line in open(p, encoding="utf-8"):
                s = line.strip()
                if s.startswith("VITE_GOOGLE_MAPS_API_KEY="):
                    val = s.split("=", 1)[1].strip().strip('"').strip("'")
                    if val:
                        return val
    raise RuntimeError("VITE_GOOGLE_MAPS_API_KEY not found in env or .env/.env.local")


def slug(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def main():
    api_key = load_api_key()
    with open(MAP_PATH, encoding="utf-8") as f:
        gmap = json.load(f)
    meta = gmap["meta"]

    def to_ll(x, z):
        return (
            meta["lat0"] - z / meta["metersPerDeg"],
            meta["lon0"] + x / (meta["metersPerDeg"] * meta["cosLat"]),
        )

    def to_xz(lat, lon):
        return (
            (lon - meta["lon0"]) * meta["metersPerDeg"] * meta["cosLat"],
            -(lat - meta["lat0"]) * meta["metersPerDeg"],
        )

    # Load existing stored captures (16 frames) keyed by panoId or close position
    stored_by_pano = {}
    stored_list = []
    if os.path.exists(OLD_MANIFEST_PATH):
        old_m = json.load(open(OLD_MANIFEST_PATH, encoding="utf-8"))
        for fr in old_m.get("frames", []):
            cap = fr.get("capture")
            if cap and cap.get("status") == "ok" and cap.get("file"):
                pid = cap.get("panoId") or (fr.get("gsvMeta") or {}).get("panoId")
                if pid:
                    stored_by_pano[pid] = cap
                stored_list.append((fr["street"], cap))

    # Build dense 15 m sample points across all 15 named streets + unnamed residential/unclassified streets
    samples = []
    by_group = {}
    for r in gmap["roads"]:
        if not r.get("drivable"):
            continue
        name = r.get("name") or ""
        if not name and r.get("type") not in ("residential", "living_street", "unclassified"):
            continue
        group_name = name if name else "Vedľajšie ulice (bez názvu)"
        by_group.setdefault(group_name, []).append(r)

    for group_name in sorted(by_group):
        placed = []
        idx = 0
        for r in by_group[group_name]:
            pts = r["pts"]
            carry = 4.0
            for i in range(len(pts) - 1):
                x1, z1 = pts[i]
                x2, z2 = pts[i + 1]
                seg = math.hypot(x2 - x1, z2 - z1)
                if seg < 0.1:
                    continue
                d = carry
                while d <= seg:
                    t = d / seg
                    x = x1 + (x2 - x1) * t
                    z = z1 + (z2 - z1) * t
                    if all(math.hypot(x - px, z - pz) >= MIN_SAMPLE_GAP_M for px, pz in placed):
                        placed.append((x, z))
                        hdg = (math.degrees(math.atan2(x2 - x1, -(z2 - z1))) + 360.0) % 360.0
                        lat, lon = to_ll(x, z)
                        idx += 1
                        samples.append({
                            "id": f"{slug(group_name)}-{idx:03d}",
                            "street": group_name,
                            "req": {
                                "lat": round(lat, 6),
                                "lon": round(lon, 6),
                                "heading": round(hdg, 1),
                                "fov": 90,
                            },
                            "game": {"x": round(x, 2), "z": round(z, 2)},
                        })
                    d += SPACING_M
                carry = d - seg

    print(f"Sampled {len(samples)} points at {SPACING_M}m spacing across {len(by_group)} street groups. Querying $0 Metadata API...")

    session = requests.Session()

    def query_one(s):
        for attempt in range(3):
            try:
                r = session.get(
                    "https://maps.googleapis.com/maps/api/streetview/metadata",
                    params={
                        "location": f"{s['req']['lat']},{s['req']['lon']}",
                        "radius": SNAP_RADIUS_M,
                        "source": "outdoor",
                        "key": api_key,
                    },
                    timeout=15,
                )
                js = r.json()
                st = js.get("status")
                if st in ("UNKNOWN_ERROR", "OVER_QUERY_LIMIT") and attempt < 2:
                    time.sleep(0.5 * (attempt + 1))
                    continue
                return s, js
            except Exception as e:
                if attempt < 2:
                    time.sleep(0.5)
                    continue
                return s, {"status": "ERROR", "error_message": str(e)}
        return s, {"status": "ERROR"}

    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:
        for res in ex.map(query_one, samples):
            results.append(res)

    # Deduplicate by (street, panoId) while keeping ZERO_RESULTS counts per street
    seen_panos = set()
    frames = []
    stats = {}
    ok_raw = 0
    zero_raw = 0
    err_raw = 0

    for s, js in results:
        st = js.get("status")
        sname = s["street"]
        st_rec = stats.setdefault(sname, {"sampled": 0, "ok_raw": 0, "unique_panos": 0, "zero": 0, "dates": set()})
        st_rec["sampled"] += 1

        if st == "OK":
            ok_raw += 1
            st_rec["ok_raw"] += 1
            pid = js.get("pano_id")
            if pid in seen_panos:
                continue
            seen_panos.add(pid)
            st_rec["unique_panos"] += 1
            loc = js["location"]
            lat, lon = loc["lat"], loc["lng"]
            gx, gz = to_xz(lat, lon)
            d_lat = (lat - s["req"]["lat"]) * 111320
            d_lon = (lon - s["req"]["lon"]) * 111320 * math.cos(math.radians(s["req"]["lat"]))
            snap_m = round(math.hypot(d_lat, d_lon), 1)
            dt = js.get("date", "")
            if dt:
                st_rec["dates"].add(dt)

            # Attach stored capture if one of the 16 existing PNGs matches this pano
            cap = stored_by_pano.get(pid)
            if not cap:
                for _, sc in stored_list:
                    if sc.get("lat") is not None and math.hypot((sc["lat"] - lat) * 111320, (sc["lon"] - lon) * 111320 * 0.663) < 6.0:
                        cap = sc
                        break

            frames.append({
                "id": s["id"],
                "street": sname,
                "req": s["req"],
                "game": {"x": round(gx, 2), "z": round(gz, 2)},
                "capture": cap,
                "gsvMeta": {
                    "status": "OK",
                    "panoId": pid,
                    "lat": round(lat, 7),
                    "lon": round(lon, 7),
                    "date": dt,
                    "snapDistM": snap_m,
                    "copyright": js.get("copyright", ""),
                },
            })
        elif st == "ZERO_RESULTS":
            zero_raw += 1
            st_rec["zero"] += 1
        else:
            err_raw += 1

    # Measure building coverage within 25m of any unique pano!
    pano_xy = [(fr["game"]["x"], fr["game"]["z"]) for fr in frames]
    b_near_25 = sum(
        1 for b in gmap["buildings"]
        if any(math.hypot(b["cx"] - px, b["cz"] - pz) <= 25.0 for px, pz in pano_xy)
    )
    b_near_35 = sum(
        1 for b in gmap["buildings"]
        if any(math.hypot(b["cx"] - px, b["cz"] - pz) <= 35.0 for px, pz in pano_xy)
    )

    out = {
        "about": (
            "Dense 15 m official Google Street View Metadata index for all Gajary streets "
            "(15 named + unnamed residential). Fetched via $0 free Metadata API; live viewing uses $0 Maps Embed API."
        ),
        "camera": {"eyeHeight": 2.5, "fovIsHorizontal": False},
        "summary": {
            "sampledPoints": len(samples),
            "uniquePanos": len(frames),
            "buildingsWithin25m": b_near_25,
            "buildingsWithin35m": b_near_35,
            "totalBuildings": len(gmap["buildings"]),
        },
        "frames": frames,
    }
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))

    print(f"\nDONE ($0.00 Metadata API): sampled={len(samples)}, ok={ok_raw}, zero={zero_raw}, err={err_raw}")
    print(f"Unique official Street View panos saved: {len(frames)} -> {OUT_PATH}")
    print(f"Building coverage <=25m: {b_near_25}/{len(gmap['buildings'])} ({100*b_near_25/len(gmap['buildings']):.1f}%)")
    print(f"Building coverage <=35m: {b_near_35}/{len(gmap['buildings'])} ({100*b_near_35/len(gmap['buildings']):.1f}%)")
    print("\nPer-street dense coverage:")
    for sname in sorted(stats):
        r = stats[sname]
        pct = 100.0 * r["ok_raw"] / max(1, r["sampled"])
        print(f"  {sname:28s}: {r['unique_panos']:3d} unique panos ({r['ok_raw']:3d}/{r['sampled']:3d} = {pct:5.1f}% street cov) | dates={sorted(r['dates'])}")


if __name__ == "__main__":
    main()
