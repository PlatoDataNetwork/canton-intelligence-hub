"""Build the small company list the Analyst page uses for its pickers and its "Know Canton" game.

Usage: python3 scripts/analyst-cards.py   (after registry-gh-summary.py; site-stats-build.py runs it too)
Reads registry.json + registry-gh.json, writes analyst-cards.json. Copies facts only; invents nothing."""
import json
from pathlib import Path

data = Path(__file__).resolve().parent.parent / "public/canton/data"


def build():
    registry = json.loads((data / "registry.json").read_text())
    gh = json.loads((data / "registry-gh.json").read_text())
    cards = []
    for p in registry["projects"]:
        tag = p.get("tagline") or {}
        line = " ".join(str(tag.get("text") if isinstance(tag, dict) else tag or "").split())
        g = gh["gh"].get(p["id"]) or {}
        card = {"id": p["id"], "name": p["name"], "cat": (p.get("categories") or [""])[0], "line": line[:180]}
        if g.get("repos"):
            card.update(repos=g["repos"], commits=g.get("commits") or 0, people=g.get("contributors") or 0)
        cards.append({k: v for k, v in card.items() if v != ""})
    cards.sort(key=lambda c: c["name"].lower())
    out = {"generated_at": gh.get("generated_at"), "cards": cards}
    (data / "analyst-cards.json").write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False))
    print(f"analyst-cards.json: {len(cards)} companies, {sum('repos' in c for c in cards)} with GitHub figures")


if __name__ == "__main__":
    build()
