"""Publish the RWA Spotlight Intelligence series into its own shared catalog.

Usage: python3 scripts/publish-rwa.py
Reads scripts/rwa-series.json and writes public/canton/research/rwa-2026.json plus article HTML,
reusing the research renderer so footers, citations and disclaimers stay identical.
"""
import importlib.util, json, re
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("publish_research", HERE / "publish-research.py")
pub = importlib.util.module_from_spec(spec); spec.loader.exec_module(pub)
DATE = pub.DATE = "November 15, 2026"
KIND = "RWA Spotlight"


def publish(articles):
    if len(articles) < 11 or len({a["id"] for a in articles}) != len(articles):
        raise ValueError("Expected an overview plus at least 10 distinct sector spotlights")
    catalog = []
    for a in articles:
        if not re.fullmatch(r"[a-z0-9-]+", a["id"]):
            raise ValueError("Invalid slug " + a["id"])
        if len(a["sources"]) < 2 or any(not s["url"].startswith("https://") for s in a["sources"]):
            raise ValueError(a["id"] + ": needs at least two HTTPS sources")
        file = a["id"] + ".article.html"
        pub.DATE = a.get("date", DATE)
        (pub.DEST / file).write_text(pub.render(a))
        catalog.append({"id": a["id"], "title": a["title"], "desc": a["desc"], "kind": KIND, "sector": a["sector"], "date": pub.DATE, "author": "Infiniti Research", "file": "research/" + file, "wordCount": pub.word_count(a["sections"])})
    (pub.DEST / "rwa-2026.json").write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")
    print(f"Published {len(catalog)} RWA spotlights")


if __name__ == "__main__":
    publish(json.loads((HERE / "rwa-series.json").read_text()))
