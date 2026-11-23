"""Publish the Validator Node series and Canton for Dummies deep dive into its own shared catalog.

Usage: python3 scripts/publish-rwa.py
Reads scripts/validator-series.json and writes public/canton/research/validators-2026.json plus article HTML,
reusing the research renderer so footers, citations and disclaimers stay identical.
"""
import importlib.util, json, re
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("publish_research", HERE / "publish-research.py")
pub = importlib.util.module_from_spec(spec); spec.loader.exec_module(pub)
pub.DATE = "November 17, 2026"
KIND = "Validator Series"


def publish(articles):
    if len(articles) < 6 or len({a["id"] for a in articles}) != len(articles):
        raise ValueError("Expected an at least six distinct articles")
    catalog = []
    for a in articles:
        if not re.fullmatch(r"[a-z0-9-]+", a["id"]):
            raise ValueError("Invalid slug " + a["id"])
        if len(a["sources"]) < 2 or any(not s["url"].startswith("https://") for s in a["sources"]):
            raise ValueError(a["id"] + ": needs at least two HTTPS sources")
        file = a["id"] + ".article.html"
        (pub.DEST / file).write_text(pub.render(a))
        catalog.append({"id": a["id"], "title": a["title"], "desc": a["desc"], "kind": ("Infiniti Deep Dive" if a["id"]=="canton-for-dummies" else KIND), "sector": a["sector"], "date": pub.DATE, "author": "Infiniti Research", "file": "research/" + file, "wordCount": pub.word_count(a["sections"])})
    (pub.DEST / "validators-2026.json").write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")
    print(f"Published {len(catalog)} validator series articles")


if __name__ == "__main__":
    publish(json.loads((HERE / "validator-series.json").read_text()))
