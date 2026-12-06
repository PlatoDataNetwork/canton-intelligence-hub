#!/usr/bin/env python3
"""Refresh project docs in src/lib/analyst/knowledge.json from registry.json so the
Analyst/Agent/MCP search indexes every Registry project. Keeps scraped site data."""
import json, pathlib, datetime, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
K = ROOT / 'src/lib/analyst/knowledge.json'
k = json.loads(K.read_text()); R = json.loads((ROOT / 'public/canton/data/registry.json').read_text())
old = {d['id']: d for d in k['docs'] if d['k'] == 'project'}
G = json.loads((ROOT / 'public/canton/data/github-projects.json').read_text())
owners = {login.lower(): owner for login, owner in G['owners'].items()}
gh = {}
for pid, logins in G['projects'].items():
    rows = []
    allowed = {x.lower() for x in (G.get('project_repos', {}).get(pid) or [])}
    for login in logins:
        o = owners.get(login.lower())
        if not o: continue
        repos = [r for r in (o.get('repos') or []) if not allowed or (r.get('full') or '').lower() in allowed]
        rows.append({'owner': o.get('login') or login, 'url': o.get('url') or 'https://github.com/' + login,
            'repos': len(repos), 'stars': sum(r.get('stars') or 0 for r in repos), 'forks': sum(r.get('forks') or 0 for r in repos),
            'followers': o.get('followers') or 0, 'last_push': max((r.get('pushed') or '' for r in repos), default=''),
            'languages': sorted({r['lang'] for r in repos if r.get('lang')}),
            'top': [{'n': r.get('full') or r['name'], 's': r.get('stars') or 0, 'd': r.get('desc') or ''} for r in sorted(repos, key=lambda r: -(r.get('stars') or 0))[:6]],
            'observed_at': o.get('metadata_observed_at') or (o.get('sync') or {}).get('inventory') or G.get('generated')})
    gh[pid] = rows
if '--github-only' in sys.argv:
    for doc in k['docs']:
        if doc['k'] == 'project': doc['github'] = gh.get(doc['id'], [])
    k['generated'] = datetime.datetime.now(datetime.timezone.utc).isoformat()
    K.write_text(json.dumps(k, ensure_ascii=False, separators=(',', ':')))
    print('GitHub statistics refreshed for', sum(bool(d.get('github')) for d in k['docs'] if d['k'] == 'project'), 'projects')
    sys.exit(0)
docs = []
for p in R['projects']:
    o = old.get(p['id'], {})
    desc = ' '.join(d.get('text', '') for d in (p.get('descriptions') or [])[:2])[:1200]
    links = [{'t': l.get('type') or l.get('kind') or l.get('label', ''), 'u': l.get('url')} for l in (p.get('links') or []) if isinstance(l, dict) and l.get('url')] or o.get('links', [])
    docs.append({'k': 'project', 'id': p['id'], 'title': p['name'], 'url': p.get('website') or o.get('url'),
                 'tagline': p.get('tagline') or o.get('tagline'), 'categories': p.get('categories') or [], 'roles': p.get('roles') or [],
                 'desc': desc or o.get('desc', ''), 'site': o.get('site'), 'github': gh.get(p['id'], []), 'links': links})
k['docs'] = docs + [d for d in k['docs'] if d['k'] != 'project']
k['generated'] = datetime.datetime.utcnow().isoformat() + 'Z'
K.write_text(json.dumps(k, ensure_ascii=False, separators=(',', ':')))
print('projects', len(docs), 'total docs', len(k['docs']))
