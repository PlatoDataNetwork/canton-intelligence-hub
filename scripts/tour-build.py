#!/usr/bin/env python3
"""Rebuild the /tour screenshot set: copies captures into public/tour, makes WebP thumbnails and writes
src/tour/tour-manifest.json.

Usage: python scripts/tour-build.py <screens-dir> [<full-page-dir>]   (needs Pillow)

Both folders use <section>/<nn-page>/<file>.png. The screens folder may carry a README.txt whose
tab-separated rows give each page's route. Files named full.png, *-full.png are full-page captures;
view*.png are framed views; everything else is a single screen in scroll order.
"""
import json, os, re, shutil, sys
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
SECTIONS = {"1-website": "Website", "2-dashboard": "Dashboard", "3-detail-pages": "Detail pages"}
NAMES = {"cipx-index": "CIPX Index", "api": "API", "github": "GitHub", "mindmap": "MindMap", "canton-index": "Canton Index",
         "live-run-1m": "Live Run $1M", "canton-dna": "Canton DNA"}
OUT, MANIFEST = "public/tour", "src/tour/tour-manifest.json"


def nice(slug):
    return NAMES.get(slug) or " ".join(w.capitalize() for w in slug.split("-"))


def describe(stem):
    """(kind, part, sort key) for one file name without its extension."""
    full = stem == "full" or stem.endswith("-full")
    core = re.sub(r"-?full$", "", stem)
    m = re.match(r"^(tab|view|detail)(\d*)-?(.*?)-?(\d*)$", core)
    part = ""
    if m and m.group(1) == "detail":
        part = "Detail"
    elif m and m.group(3):
        part = {"tab": "Tab: ", "view": "View: "}[m.group(1)] + nice(m.group(3))
    group = 0 if not m else {"tab": 1, "detail": 2, "view": 3}[m.group(1)]
    return ("Full page" if full else "Screen"), part, (1 if full else 0, group, stem)


def main():
    sources = [a for a in sys.argv[1:] if os.path.isdir(a)]
    if not sources:
        sys.exit(__doc__)
    routes = {}
    readme = os.path.join(sources[0], "README.txt")
    if os.path.exists(readme):
        for line in open(readme, encoding="utf-8"):
            cols = line.rstrip("\n").split("\t")
            if len(cols) >= 2 and cols[0][:1].isdigit() and "/" in cols[0]:
                routes[cols[0]] = cols[1]
    shutil.rmtree(OUT, ignore_errors=True)
    manifest = []
    for sec in sorted(SECTIONS):
        pages = sorted({p for src in sources if os.path.isdir(os.path.join(src, sec)) for p in os.listdir(os.path.join(src, sec)) if os.path.isdir(os.path.join(src, sec, p))})
        for page in pages:
            slug = re.sub(r"^\d+-", "", page)
            files = {}
            for src in sources:
                folder = os.path.join(src, sec, page)
                if os.path.isdir(folder):
                    files.update({f: os.path.join(folder, f) for f in os.listdir(folder) if f.endswith(".png")})
            rows = sorted(((describe(f[:-4]), f) for f in files), key=lambda r: r[0][2])
            counts = {}
            for (kind, _part, _key), _f in rows:
                counts[kind] = counts.get(kind, 0) + 1
            seen = {}
            for (kind, part, _key), f in rows:
                seen[kind] = seen.get(kind, 0) + 1
                stem = f[:-4]
                rel = f"{sec}/{page}/{f}"
                thumb = f"thumbs/{sec}/{page}/{stem}.webp"
                os.makedirs(os.path.join(OUT, sec, page), exist_ok=True)
                os.makedirs(os.path.join(OUT, "thumbs", sec, page), exist_ok=True)
                shutil.copyfile(files[f], os.path.join(OUT, rel))
                im = Image.open(files[f]).convert("RGB")
                height = im.height
                if im.height > im.width * 9 // 16:
                    im = im.crop((0, 0, im.width, im.width * 9 // 16))  # thumbnail shows the top screen of a tall capture
                im.thumbnail((480, 270), Image.LANCZOS)
                im.save(os.path.join(OUT, thumb), "WEBP", quality=72, method=6)
                manifest.append({"section": SECTIONS[sec], "page": nice(slug), "route": routes.get(f"{sec}/{page}", ""), "part": part,
                                 "kind": kind, "h": height, "n": seen[kind], "of": counts[kind],
                                 "src": "/tour/" + rel, "thumb": "/tour/" + thumb, "file": f"canton-signals-{slug}-{stem}.png"})
    os.makedirs(os.path.dirname(MANIFEST), exist_ok=True)
    json.dump(manifest, open(MANIFEST, "w"), separators=(",", ":"))
    kinds = {}
    for m in manifest:
        kinds[m["kind"]] = kinds.get(m["kind"], 0) + 1
    print(len(manifest), "images", kinds)


if __name__ == "__main__":
    main()
