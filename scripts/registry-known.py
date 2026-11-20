#!/usr/bin/env python3
"""Write src/registry-sync/known.json (ids, source slugs, normalised names, domains) from registry.json.
The daily directory check uses it to skip companies already in the Registry. Re-run after registry.json changes."""
import json, re
from urllib.parse import urlparse
reg = json.load(open("public/canton/data/registry.json"))["projects"]
norm = lambda s: re.sub(r"[^a-z0-9]", "", (s or "").lower())
def dom(u):
    h = urlparse(u or "").netloc.lower(); return h[4:] if h.startswith("www.") else h
SOCIAL = ("linkedin.com", "x.com", "twitter.com", "github.com", "t.me", "medium.com", "youtube.com", "discord")
out = {"ids": sorted({p["id"] for p in reg} | {s["slug"] for p in reg for s in p["sources"] if s.get("slug")}),
       "names": sorted({norm(p["name"]) for p in reg}),
       "domains": sorted({d for p in reg for d in [p.get("domain") or ""] + [dom(l["url"]) for l in p.get("links", []) if l.get("type") == "website"] if d and not any(s in d for s in SOCIAL)})}
# Carry the exclusion list forward: companies removed on purpose must never be re-discovered.
try:
    prev = json.load(open("src/registry-sync/known.json"))
    out["blocked"] = sorted(set(prev.get("blocked") or []) | set(out.get("blocked") or []))
except Exception:
    out["blocked"] = []
json.dump(out, open("src/registry-sync/known.json", "w"), separators=(",", ":"))
print({k: len(v) for k, v in out.items()})
