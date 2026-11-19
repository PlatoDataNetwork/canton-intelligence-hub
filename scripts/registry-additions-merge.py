#!/usr/bin/env python3
"""Fold companies found by the daily directory check (registry_additions) into registry.json.
Then re-run: registry-known.py, focus-classify.py, card-copy.py, spotlight-links.py. Never overwrites existing entries."""
import json, os, urllib.request
env = dict(l.strip().split("=", 1) for l in open(".env") if "=" in l and not l.startswith("#"))
url, key = env["VITE_SUPABASE_URL"].strip('"'), env["VITE_SUPABASE_PUBLISHABLE_KEY"].strip('"')
req = urllib.request.Request(f"{url}/rest/v1/registry_additions?select=project&order=first_seen", headers={"apikey": key})
rows = json.load(urllib.request.urlopen(req))
p = "public/canton/data/registry.json"; d = json.load(open(p)); ids = {x["id"] for x in d["projects"]}
new = [r["project"] for r in rows if r["project"]["id"] not in ids]
d["projects"] += new
json.dump(d, open(p, "w"), ensure_ascii=False, separators=(",", ":"))
print("merged", len(new), "total", len(d["projects"]))
