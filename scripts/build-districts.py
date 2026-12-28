#!/usr/bin/env python3
"""Build the compact 18-district polygon file used for server-side classification.

Source (official): Home Affairs Department — District boundary (JSON)
https://www.had.gov.hk/psi/hong-kong-administrative-boundaries/hksar_18_district_boundary.json
(data.gov.hk dataset: hk-had-json1-hong-kong-administrative-boundaries)

The original file is ~800 KB; we simplify each ring with Douglas–Peucker
(epsilon 0.0002°, ~22 m) to keep the bundle small while staying accurate for
AED coordinates. Output: src/lib/aed/districts.geo.json
"""

from __future__ import annotations

import json
import math
import pathlib
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE_URL = (
    "https://www.had.gov.hk/psi/hong-kong-administrative-boundaries/"
    "hksar_18_district_boundary.json"
)
OUT = ROOT / "src" / "lib" / "aed" / "districts.geo.json"
EPS = 0.0002


def perp_distance(p, a, b):
    ax, ay = a
    bx, by = b
    px, py = p
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        return math.hypot(px - ax, py - ay)
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def simplify(pts, eps):
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop()
        if j <= i + 1:
            continue
        md, mi = 0.0, -1
        for k in range(i + 1, j):
            d = perp_distance(pts[k], pts[i], pts[j])
            if d > md:
                md, mi = d, k
        if md > eps:
            keep[mi] = True
            stack.append((i, mi))
            stack.append((mi, j))
    return [[round(p[0], 5), round(p[1], 5)] for p, k in zip(pts, keep) if k]


def main():
    cache = ROOT / ".tmp-boundary.json"
    if cache.exists():
        raw = cache.read_text(encoding="utf-8")
    else:
        with urllib.request.urlopen(SOURCE_URL, timeout=60) as r:
            raw = r.read().decode("utf-8")
        cache.write_text(raw, encoding="utf-8")
    data = json.loads(raw)
    out = []
    for f in data["features"]:
        props = f["properties"]
        code = props["地區號碼"]
        rings = [simplify(ring, EPS) for ring in f["geometry"]["coordinates"]]
        outer = rings[0]
        xs = [p[0] for p in outer]
        ys = [p[1] for p in outer]
        out.append(
            {
                "code": code,
                "zh": props["地區"],
                "en": props["District"].replace(" District", ""),
                "rings": rings,
                "bbox": [round(min(xs), 5), round(min(ys), 5), round(max(xs), 5), round(max(ys), 5)],
            }
        )
    out.sort(key=lambda d: d["code"])
    OUT.write_text(json.dumps({"source": SOURCE_URL, "eps": EPS, "districts": out}, separators=(",", ":")), encoding="utf-8")
    cache.unlink(missing_ok=True)
    total = sum(len(r) for d in out for r in d["rings"])
    print(f"wrote {OUT.relative_to(ROOT)} · {len(out)} districts · {total} points · {OUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()
