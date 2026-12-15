#!/usr/bin/env python3
"""SHARED FILE: identical in every site's repo.
Per-project GitHub summary for the Registry cards: repos, momentum score, 12-month commits,
contributors and last commit. Re-run after github.json changes (github-analyse.py / github-sync).
Usage: python3 scripts/registry-gh-summary.py [public/<site>/data]  (default: the one data folder under public/)"""
import json, math, pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
if len(sys.argv) > 1:
    d = root / sys.argv[1]
else:
    found = sorted(p.parent for p in root.glob("public/*/data/github.json"))
    if len(found) != 1: sys.exit(f"pass the data folder; found {[str(f) for f in found]}")
    d = found[0]
g = json.loads((d / "github.json").read_text())
by = {}
for r in g["repos"]:
    for pid in r.get("projects") or []: by.setdefault(pid, []).append(r)
out = {}
for pid, repos in by.items():
    w = s = 0.0; c = 0; ppl = 0; last = None
    for r in repos:
        a = r.get("analysis") or {}
        y = (a.get("windows") or {}).get("365d") or {}
        c += y.get("commits", 0); ppl = max(ppl, y.get("contributors", 0))
        lc = a.get("last_human_commit") or a.get("last_commit")
        if lc and (not last or lc > last): last = lc
        sc = (r.get("momentum") or {}).get("score")
        if not r.get("analysis") or sc is None: continue
        k = math.log1p(((r["analysis"].get("windows") or {}).get("365d") or {}).get("commits", 0)) + 1
        w += k; s += k * sc
    out[pid] = {"repos": len(repos), "score": (s / w) if w else None, "commits": c, "contributors": ppl, "last": last}
(d / "registry-gh.json").write_text(json.dumps({"generated_at": g.get("generated_at"), "gh": out}, separators=(",", ":")))
print(len(out), "projects")
