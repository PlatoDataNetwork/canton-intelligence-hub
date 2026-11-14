"""Publish an editorial batch from JSON; share its catalog across both research lists.

Usage: python3 scripts/publish-research.py /tmp/research-batch.json
The input is an array of {id,title,desc,sections:[{heading,text}],sources:[{title,url}]}.
"""
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "public/canton/research"
DATE = "November 14, 2026"


def word_count(sections):
    # Narrative only: headings, source markers and editorial footer are excluded.
    text = " ".join(section["text"] for section in sections)
    return len(re.sub(r"\[\d+\]", "", text).split())


def render(article):
    sources = article["sources"]

    def cite(text):
        def link(match):
            index = int(match.group(1)) - 1
            if index < 0 or index >= len(sources):
                raise ValueError(f"Invalid citation in {article['id']}")
            return f'<a href="{html.escape(sources[index]["url"], quote=True)}">[{index + 1}]</a>'
        return re.sub(r"\[(\d+)\]", link, html.escape(text))

    body = [f'<p class="rs-byline"><em>By Infiniti Research · Published {DATE}</em></p>']
    for section in article["sections"]:
        if section["heading"]:
            body.append(f'<h2>{html.escape(section["heading"])}</h2>')
        body.extend(f"<p>{cite(p)}</p>" for p in section["text"].split("\n\n") if p.strip())
    body.append('<h2>Sources</h2><ol>')
    body.extend(f'<li><a href="{html.escape(s["url"], quote=True)}">{html.escape(s["title"])}</a></li>' for s in sources)
    body.extend([
        '</ol><h2>About the author</h2><p><strong>Infiniti Research</strong></p>',
        f'<p><em>Prepared {DATE}. Source statements are attributed to their publishers; analysis and illustrative workflows are not independent verification of deployment or performance.</em></p>',
        '<aside class="rs-disclaimer"><strong>Disclaimer</strong><p>This research was prepared with the assistance of artificial intelligence. It is provided for informational purposes only and does not constitute financial, investment, legal or tax advice, or an offer or solicitation to buy or sell any security or digital asset. AI-assisted content may contain errors or omissions; verify information with the original sources before making any decision.</p></aside>',
    ])
    return "\n".join(body) + "\n"


def publish(articles):
    if len(articles) != 20 or len({a["id"] for a in articles}) != 20:
        raise ValueError("Expected 20 distinct research documents")
    catalog = []
    rendered = []
    for a in articles:
        if not re.fullmatch(r"[a-z0-9-]+", a["id"]):
            raise ValueError("Invalid article slug")
        count = word_count(a["sections"])
        if count != 1000:
            raise ValueError(f'{a["id"]}: expected 1000 narrative words, received {count}')
        if len(a["sources"]) < 3 or any(not s["url"].startswith("https://") for s in a["sources"]):
            raise ValueError("Each article needs at least three HTTPS sources")
        file = a["id"] + ".article.html"
        rendered.append((file, render(a)))
        catalog.append({"id": a["id"], "title": a["title"], "desc": a["desc"], "kind": "Research article", "date": DATE, "author": "Infiniti Research", "file": "research/" + file, "wordCount": count})
    for file, body in rendered:
        (DEST / file).write_text(body)
    (DEST / "editorial-2026.json").write_text(json.dumps(articles, indent=2, ensure_ascii=False) + "\n")
    (DEST / "library-2026.json").write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")
    print(f"Published {len(catalog)} articles with 1000 narrative words each")


if __name__ == "__main__":
    publish(json.loads(Path(sys.argv[1]).read_text()))