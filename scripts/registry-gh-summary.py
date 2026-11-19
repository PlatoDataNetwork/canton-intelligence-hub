#!/usr/bin/env python3
"""Per-project GitHub summary for the native Registry list (repos + momentum score).
Re-run after github.json changes (github-analyse.py / github-sync)."""
import json, math, pathlib
d = pathlib.Path(__file__).resolve().parent.parent / "public/canton/data"
g = json.loads((d / "github.json").read_text())
by = {}
for r in g["repos"]:
    for pid in r.get("projects") or []: by.setdefault(pid, []).append(r)
out = {}
for pid, repos in by.items():
    w = s = 0.0
    for r in repos:
        sc = (r.get("momentum") or {}).get("score")
        if not r.get("analysis") or sc is None: continue
        k = math.log1p(((r["analysis"].get("windows") or {}).get("365d") or {}).get("commits", 0)) + 1
        w += k; s += k * sc
    out[pid] = {"repos": len(repos), "score": (s / w) if w else None}
(d / "registry-gh.json").write_text(json.dumps({"generated_at": g.get("generated_at"), "gh": out}, separators=(",", ":")))
print(len(out), "projects")
