#!/usr/bin/env python3
"""Refresh project docs in src/lib/analyst/knowledge.json from registry.json so the
Analyst/Agent/MCP search indexes every Registry project. Keeps scraped site data."""
import json, pathlib, datetime
ROOT = pathlib.Path(__file__).resolve().parent.parent
K = ROOT / 'src/lib/analyst/knowledge.json'
k = json.loads(K.read_text()); R = json.loads((ROOT / 'public/canton/data/registry.json').read_text())
old = {d['id']: d for d in k['docs'] if d['k'] == 'project'}
gh = {}
try:
    G = json.loads((ROOT / 'public/canton/data/github.json').read_text())
    for o in G.get('orgs') or []:
        for pid in (o.get('projects') or ([o['project']] if o.get('project') else [])): gh.setdefault(pid, []).append(o.get('login') or o.get('name'))
except Exception: pass
docs = []
for p in R['projects']:
    o = old.get(p['id'], {})
    desc = ' '.join(d.get('text', '') for d in (p.get('descriptions') or [])[:2])[:1200]
    links = [{'t': l.get('type') or l.get('kind') or l.get('label', ''), 'u': l.get('url')} for l in (p.get('links') or []) if isinstance(l, dict) and l.get('url')] or o.get('links', [])
    docs.append({'k': 'project', 'id': p['id'], 'title': p['name'], 'url': p.get('website') or o.get('url'),
                 'tagline': p.get('tagline') or o.get('tagline'), 'categories': p.get('categories') or [], 'roles': p.get('roles') or [],
                 'desc': desc or o.get('desc', ''), 'site': o.get('site'), 'github': o.get('github') or [g for g in gh.get(p['id'], []) if g], 'links': links})
k['docs'] = docs + [d for d in k['docs'] if d['k'] != 'project']
k['generated'] = datetime.datetime.utcnow().isoformat() + 'Z'
K.write_text(json.dumps(k, ensure_ascii=False, separators=(',', ':')))
print('projects', len(docs), 'total docs', len(k['docs']))
