#!/usr/bin/env python3
"""Add CCTools (cctools.network) ecosystem projects missing from registry.json.
Usage: cctools-import.py <cache_dir> — cache_dir holds dir.md (directory page markdown) and pages/<slug>.html.
Matches existing entries by id, source slug, name and website domain; never overwrites existing projects."""
import json, re, sys, html, datetime as dt
from urllib.parse import urlparse
CACHE = sys.argv[1]; REG = "public/canton/data/registry.json"
d = json.load(open(REG)); reg = d["projects"]
now = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"); today = now[:10]
norm = lambda s: re.sub(r"[^a-z0-9]", "", (s or "").lower())
def dom(u):
    try: h = urlparse(u).netloc.lower()
    except Exception: return ""
    return h[4:] if h.startswith("www.") else h
ids = {p["id"] for p in reg}; names = {norm(p["name"]) for p in reg}
slugs = {s.get("slug") for p in reg for s in p["sources"] if s.get("slug")}
doms = {p.get("domain") for p in reg if p.get("domain")}
md = open(f"{CACHE}/dir.md").read()
status = {m.group(2): m.group(1) for m in re.finditer(r"·\s*(live|building|announced|inactive|beta|testnet)[^\]]*\]\(https://cctools\.network/ecosystem/([a-z0-9-]+)\)", md)}
ROLE = {"featured app": "Apps (Featured)", "service provider": "Service Provider", "validator": "Validator", "super validator": "Super Validator",
        "financial institution": "Financial Institutions", "foundation member": "Canton Foundation Member", "market infrastructure": "Market Infrastructure"}
UTIL = {"tokenized assets": "Tokenized Assets", "liquidity": "Liquidity", "developer tools": "Developer Tools", "payments": "Payments", "exchange": "Exchanges",
        "dex": "Exchanges", "wallet": "Wallets", "interoperability": "Interoperability", "stablecoin": "Stablecoins", "custody": "Custody",
        "compliance": "Compliance", "analytics": "Data & Analytics", "security": "Forensics & Security", "node operations": "NaaS Provider", "lending": "Financing"}
def linktype(u):
    h = dom(u)
    for k, t in (("x.com", "x"), ("twitter.com", "x"), ("github.com", "github"), ("linkedin.com", "linkedin"), ("discord", "discord"),
                 ("t.me", "telegram"), ("telegram", "telegram"), ("youtube", "youtube"), ("medium.com", "blog")):
        if k in h: return t
    if h.startswith("docs.") or "/docs" in u: return "docs"
    return "website"
added = []
for slug in sorted(status):
    try: raw = open(f"{CACHE}/pages/{slug}.html").read()
    except FileNotFoundError: continue
    lds = [json.loads(html.unescape(x)) for x in re.findall(r'<script type="application/ld\+json">(.*?)</script>', raw, re.S)]
    org = next((x for x in lds if x.get("@type") == "Organization"), None)
    if not org or not org.get("name"): continue
    name = org["name"].strip(); same = list(dict.fromkeys(org.get("sameAs") or []))
    site = next((u for u in same if linktype(u) == "website"), ""); domain = dom(site)
    if slug in ids or slug in slugs or norm(name) in names or (domain and domain in doms): continue
    faq = next((x for x in lds if x.get("@type") == "FAQPage"), {})
    answers = [q["acceptedAnswer"]["text"] for q in faq.get("mainEntity", []) if q.get("acceptedAnswer", {}).get("text")]
    url = f"https://cctools.network/ecosystem/{slug}"; src = "cctools.network"
    knows = org.get("knowsAbout") or []; kl = [k.lower() for k in knows]
    facts = {}
    for label, val in (("Legal Name", org.get("legalName")), ("Founded", org.get("foundingDate")),
                       ("Headquarters", (org.get("address") or {}).get("addressLocality")), ("Status", status[slug])):
        if val: facts[label] = {"value": str(val), "source": src, "url": url}
    links = [{"type": linktype(u), "url": u, "source": src, "source_url": url, "extracted_at": now,
              "status": "published_by_source_not_checked", "checked_at": None, "http": None} for u in same]
    desc = " ".join(dict.fromkeys([org.get("description", "")] + answers)).strip()
    p = {"id": slug, "name": name,
         "sources": [{"name": src, "kind": "independent directory", "url": url, "slug": slug, "fetched_at": now}],
         "descriptions": [{"source": src, "url": url, "text": desc}] if desc else [],
         "links": links, "facts": facts,
         "roles": sorted({ROLE[k] for k in kl if k in ROLE}),
         "utilities": sorted({UTIL[k] for k in kl if k in UTIL}),
         "categories": knows[:1] or ["Other"],
         "tagline": {"text": org.get("description", ""), "source": src} if org.get("description") else None,
         "logo": org.get("logo"), "wiki_sections": {}, "alternatives_listed": None,
         "verification": "independent_only", "last_verified": today, "website": site or None, "domain": domain or None,
         "unavailable": [], "completeness": 0,
         "adoption": {"stage": "listed", "stage_index": 0, "evidence": {"listed": [{"quote": "Listed in the independent directory", "source": src, "url": url}]},
                      "basis": "source claims, rule-classified; not independently verified", "news_mentions": 0},
         "news": [], "relationship_count": 0}
    have = {l["type"] for l in links} | {k.lower() for k in facts}
    p["unavailable"] = [f for f in d["schema_fields"] if f not in have and f not in ("description", "category", "logo", "website", "status") and f.replace("_", " ") not in have]
    p["completeness"] = round(100 * (len(d["schema_fields"]) - len(p["unavailable"])) / len(d["schema_fields"]))
    reg.append(p); ids.add(slug); names.add(norm(name)); domain and doms.add(domain); added.append(name)
reg.sort(key=lambda p: p["name"].lower())
d["coverage"]["records"]["cctools_extracted"] = d["coverage"]["records"].get("cctools_extracted", 0) + len(added)
d["coverage"]["records"]["canonical_projects"] = len(reg)
srcs = d["coverage"]["sources"]; srcs[:] = [s for s in srcs if s["source"] != "cctools"]
srcs.append({"source": "cctools", "discovered": len(status), "processed": len(status), "skipped": 0, "inaccessible": 0, "failed": 0, "last_success": now})
json.dump(d, open(REG, "w"), ensure_ascii=False)
print("added", len(added), "total", len(reg)); print(", ".join(added))
