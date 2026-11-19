#!/usr/bin/env python3
"""Write Showcase papers for Registry companies that have none yet.

Grounded only in registry.json (descriptions, facts, links) and the scraped
homepage in sites.json; the model may only link to URLs we pass in. Usage:
  python3 scripts/showcase-generate.py [LIMIT]
Then run scripts/spotlight-links.py to add the Company links block.
"""
import json, sys, html, re, os
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "/tmp")
from lovable_ai import call_ai_json

REG = "public/canton/data/registry.json"; SITES = "public/canton/data/sites.json"
IDX = "public/canton/research/spotlights.json"; DIR = "public/canton/research/spotlights"
DATE = "November 19, 2026"
FACT_KEYS = ["Legal Name", "Founded", "Headquarters", "Founders", "Team Size", "Status"]

def ctx(p, site):
    urls = [l["url"] for l in p.get("links", []) if l.get("url")] + [s["url"] for s in p.get("sources", []) if s.get("url")]
    d = {"name": p["name"], "tagline": p.get("tagline"), "roles": p.get("roles"), "utilities": p.get("utilities"),
         "categories": p.get("categories"), "descriptions": [x["text"] for x in p.get("descriptions", [])],
         "facts": {k: (v.get("value") if isinstance(v, dict) else v) for k, v in (p.get("facts") or {}).items()},
         "news": [n.get("title") if isinstance(n, dict) else n for n in (p.get("news") if isinstance(p.get("news"), list) else [])][:6]}
    if site: d["homepage"] = {k: site.get(k) for k in ("title", "description", "headings", "text") if site.get(k)}
    return d, list(dict.fromkeys(urls))

PROMPT = """Write a Showcase profile of {name} for a Canton Network ecosystem research site.
Use ONLY the facts in DATA. Never invent numbers, partners, products, dates or people. If data is thin, write less rather than speculate; say plainly what is not publicly stated.
Return JSON: {{"tagline": short title tagline (max 9 words), "desc": one-sentence summary (max 35 words), "intro": paragraph, "sections": [{{"q": heading, "html": 1-2 <p> paragraphs}}]}}
Sections, in order: "What does {name} do?", "How does {name} fit into the Canton Network?", "Who is {name} built for?", "What should readers watch?".
Total 450-750 words. Inline links: only <a href> to these URLs: {urls}. Plain HTML <p>/<a> only.
DATA: {data}"""

ALLOWED_TAGS = re.compile(r"</?(p|a|em|strong)(\s[^>]*)?>", re.I)

def clean(h, urls):
    h = re.sub(r"<(?!/?(p|a|em|strong)\b)[^>]*>", "", h)
    def fix(m):
        u = m.group(1)
        return m.group(0) if u in urls else "<a>"
    h = re.sub(r'<a\s+href="([^"]*)"[^>]*>', fix, h)
    return re.sub(r"<a>(.*?)</a>", r"\1", h, flags=re.S)

def build(p, site):
    data, urls = ctx(p, site)
    j = call_ai_json(PROMPT.format(name=p["name"], urls=json.dumps(urls), data=json.dumps(data)[:9000]),
                     model="google/gemini-2.5-flash")
    if isinstance(j, str): j = json.loads(j)
    n = html.escape(p["name"])
    intro = clean(j["intro"], urls)
    body = [f'<p class="rs-byline"><em>By Infiniti Research · Published {DATE}</em></p>',
            intro if intro.startswith("<p") else f"<p>{intro}</p>"]
    for s in j["sections"]:
        body.append(f"<h2>{html.escape(s['q'])}</h2>{clean(s['html'], urls)}")
    facts = data["facts"]; li = [f"<li>{k}: {html.escape(str(facts[k]))}</li>" for k in FACT_KEYS if facts.get(k)]
    if p.get("categories"): li.append(f"<li>Category: {html.escape(', '.join(p['categories']) if isinstance(p['categories'], list) else str(p['categories']))}</li>")
    if li: body.append("<h2>Key facts</h2><ul>" + "".join(li) + "</ul>")
    web = p.get("website") or next((l["url"] for l in p.get("links", []) if l.get("type") == "website"), None)
    src = []
    if web: src.append(f'<li><a href="{html.escape(web)}">{n} Official Website</a></li>')
    for s in p.get("sources", []):
        src.append(f'<li><a href="{html.escape(s["url"])}">{n} Project Profile - {html.escape(s["name"])}</a></li>')
    body.append("<h2>Sources</h2><ul>" + "".join(src) + "</ul>")
    body.append(f"<h2>About the author</h2>\n<p><strong>Infiniti Research</strong></p>\n<p><em>On sources: this showcase is based on {n}&#39;s public website and the Canton ecosystem directory. Last reviewed {DATE}.</em></p>")
    if web: body.append(f'<p><a href="{html.escape(web)}">Visit {n}</a></p>')
    body.append('<aside class="rs-disclaimer"><strong>Disclaimer</strong><p>This research was prepared with the assistance of artificial intelligence and reviewed by Infiniti Research. It is provided for informational purposes only and does not constitute financial, investment, legal or tax advice, or an offer or solicitation to buy or sell any security or digital asset. AI-assisted content may contain errors or omissions; verify all information with the original sources before making any decision.</p></aside>')
    open(f"{DIR}/{p['id']}.article.html", "w").write("\n".join(body) + "\n")
    return {"id": f"spotlight-{p['id']}", "pid": p["id"], "title": f"Showcase: {p['name']} — {j['tagline']}",
            "desc": j["desc"], "name": p["name"], "file": f"research/spotlights/{p['id']}.article.html"}

def main():
    limit = int(sys.argv[1]) if len(sys.argv) > 1 else 10**6
    reg = json.load(open(REG))["projects"]; sites = {s["id"]: s for s in json.load(open(SITES))["sites"]}
    idx = json.load(open(IDX)); have = {e["pid"] for e in idx}
    todo = [p for p in reg if p["id"] not in have and not os.path.exists(f"{DIR}/{p['id']}.article.html")][:limit]
    def run(p):
        try: return build(p, sites.get(p["id"]))
        except Exception as e: print("FAIL", p["id"], e, file=sys.stderr); return None
    with ThreadPoolExecutor(8) as ex: out = [r for r in ex.map(run, todo) if r]
    idx += out
    json.dump(idx, open(IDX, "w"))
    print("wrote", len(out), "of", len(todo), "total", len(idx))

if __name__ == "__main__": main()
