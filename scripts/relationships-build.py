#!/usr/bin/env python3
"""Rebuild Registry relationships (MindMap + Graph) across every project.
Keeps existing evidence, adds links for new projects, refreshes relationship_count.
Re-run after any registry import (cctools-import, registry-additions-merge)."""
import json, re, itertools, pathlib
F = pathlib.Path(__file__).resolve().parent.parent / 'public/canton/data/registry.json'
R = json.loads(F.read_text()); P = R['projects']; ids = {p['id'] for p in P}
GENERIC = {'canton','network','digital','wallet','labs','capital','finance','bridge','protocol','global','markets','exchange','chain','token','node','vault','one','loop','zero','prime','base','core','link','pulse','nexus','apex','orbit','atlas','spark','swap','pay','trust','index','fund','data','cloud','alpha','delta','sigma','lighthouse','canton coin'}
rel = [e for e in R['relationships'] if e['a'] in ids and e['b'] in ids]
seen = {(min(e['a'],e['b']), max(e['a'],e['b']), e['kind']) for e in rel}
def add(a, b, kind, ev, url):
    if a == b: return
    k = (min(a,b), max(a,b), kind)
    if k in seen: return
    seen.add(k); rel.append({'a': k[0], 'b': k[1], 'kind': kind, 'evidence': ev, 'url': url})
def grp(key):
    g = {}
    for p in P:
        v = key(p)
        if v: g.setdefault(v, []).append(p)
    return g
for v, ps in grp(lambda p: ((p.get('facts') or {}).get('Legal Name') or {}).get('value','').strip().lower() or None).items():
    if len(ps) < 6:
        for a, b in itertools.combinations(ps, 2):
            add(a['id'], b['id'], 'same_legal_entity', f'Both profiles name the legal entity “{a["facts"]["Legal Name"]["value"]}”', a['facts']['Legal Name'].get('url'))
SKIP_DOM = {'linktr.ee','github.com','x.com','twitter.com','medium.com','notion.site','gitbook.io','canton.network','linkedin.com','t.me','discord.gg','vercel.app'}
def rootdom(p):
    d = (p.get('domain') or '').lower().removeprefix('www.')
    if not d or d in SKIP_DOM: return None
    parts = d.split('.'); r = '.'.join(parts[-2:])
    return None if r in SKIP_DOM else r
for d, ps in grp(rootdom).items():
    if len(ps) < 6:
        for a, b in itertools.combinations(ps, 2): add(a['id'], b['id'], 'shares_domain', f'Both list a website on {d}', None)
pats = [(p, re.compile(r'(?<![\w-])' + re.escape(p['name']) + r'(?![\w-])')) for p in P if len(p['name']) >= 5 and p['name'].lower() not in GENERIC]
for p in P:
    for d in p.get('descriptions') or []:
        t = d.get('text') or ''
        for q, rx in pats:
            if q['id'] == p['id'] or q['name'].lower() in p['name'].lower(): continue
            m = rx.search(t)
            if m:
                s = max(t.rfind('. ', 0, m.start()) + 2, 0); e = t.find('.', m.end()); sent = t[s:(e + 1 if e > 0 else len(t))].strip()[:280]
                add(p['id'], q['id'], 'mentioned_in_profile', f'{p["name"]}\'s {d.get("source","directory")} profile mentions {q["name"]}: “{sent}”', d.get('url'))
for n in R.get('news') or []:
    ps = [x['id'] if isinstance(x, dict) else x for x in (n.get('projects') or [])]; ps = [x for x in ps if x in ids]
    if 2 <= len(ps) <= 6:
        for a, b in itertools.combinations(ps, 2): add(a, b, 'co_announced', f'Named together in: “{n.get("title","")}”', n.get('url'))
# Every Registry entrant participates in the Canton Network, so each one is
# linked to the Canton Foundation hub; no profile shows an empty network section.
HUB = 'canton-foundation'
if HUB in ids:
    for p in P:
        if p['id'] != HUB:
            source = next((s for s in p.get('sources', []) if s.get('name') == 'canton.wiki'), None) or next((s for s in p.get('sources', []) if s.get('name') == 'cctools.network'), None) or (p.get('sources') or [{}])[0]
            source_name = source.get('name', 'Project Registry')
            add(p['id'], HUB, 'canton_network', f'{p["name"]} has a Canton Network ecosystem Registry record sourced from {source_name}', source.get('url'))
cnt = {}
for e in rel: cnt[e['a']] = cnt.get(e['a'], 0) + 1; cnt[e['b']] = cnt.get(e['b'], 0) + 1
for p in P: p['relationship_count'] = cnt.get(p['id'], 0)
R['relationships'] = rel
F.write_text(json.dumps(R, ensure_ascii=False, separators=(',', ':')))
from collections import Counter
print(len(rel), Counter(e['kind'] for e in rel), 'linked projects', sum(1 for p in P if cnt.get(p['id'])), '/', len(P))
