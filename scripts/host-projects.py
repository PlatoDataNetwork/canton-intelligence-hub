#!/usr/bin/env python3
"""Build public/canton/data/host-projects.json: domain -> registry project id.

Lets the feed cards link a website signal straight to the company's registry
page without loading the full registry snapshot. Re-run after registry refresh.
"""
import json
from urllib.parse import urlparse

SRC = "public/canton/data/registry.json"
OUT = "public/canton/data/host-projects.json"


def host_of(url: str) -> str:
    try:
        h = urlparse(url if "://" in url else f"https://{url}").netloc.lower()
    except ValueError:
        return ""
    return h[4:] if h.startswith("www.") else h


def main() -> None:
    with open(SRC) as f:
        projects = json.load(f)["projects"]
    out: dict[str, str] = {}
    for p in projects:
        urls = [p.get("website") or ""]
        urls += [l.get("url", "") for l in p.get("links", []) if l.get("type") == "website"]
        for u in urls:
            h = host_of(u)
            if h and h not in out:
                out[h] = p["id"]
    with open(OUT, "w") as f:
        json.dump(out, f, separators=(",", ":"), sort_keys=True)
    print(f"{len(out)} hosts -> {OUT}")


if __name__ == "__main__":
    main()
