#!/usr/bin/env python3
"""Compact per-constituent snapshot (Registry, Showcase, GitHub) for /app/asset/<id>.
Re-run after the registry or GitHub snapshots refresh."""
import json, re
B = open('src/research/cip-basket.ts').read()
pids = sorted(set(re.findall(r'pid: "([a-z0-9-]+)"', B)))
reg = {p['id']: p for p in json.load(open('public/canton/data/registry.json'))['projects']}
gp = json.load(open('public/canton/data/github-projects.json'))
sp = json.load(open('public/canton/research/spotlights.json'))
sp_items = sp if isinstance(sp, list) else sp.get('items') or sp.get('articles') or list(sp.values())
sp_ids = {s.get('id') for s in sp_items if isinstance(s, dict)}
out = {}
for pid in pids:
    p = reg.get(pid, {})
    owners = []
    for login in gp['projects'].get(pid, []):
        o = gp['owners'].get(login)
        if not o: continue
        repos = sorted([r for r in o.get('repos', []) if not r.get('fork') and not r.get('archived')], key=lambda r: -(r.get('stars') or 0))
        owners.append({'login': o['login'], 'name': o.get('name'), 'avatar': o.get('avatar'), 'followers': o.get('followers'), 'public_repos': o.get('public_repos'), 'url': o.get('url'),
            'stars': sum(r.get('stars') or 0 for r in repos), 'forks': sum(r.get('forks') or 0 for r in repos),
            'repos': [{'n': r['name'], 'u': f"https://github.com/{r['full']}", 'd': (r.get('desc') or '')[:160], 'l': r.get('lang'), 's': r.get('stars') or 0, 'f': r.get('forks') or 0, 'p': (r.get('pushed') or '')[:10]} for r in repos[:6]]})
    desc = (p.get('descriptions') or [{}])[0].get('text', '')
    sid = next((x for x in (f'showcase-{pid}', f'spotlight-{pid}') if x in sp_ids), None)
    out[pid] = {'name': p.get('name'), 'tagline': p.get('tagline'), 'desc': desc[:600], 'logo': p.get('logo'), 'website': p.get('website'),
                'categories': p.get('categories') or [], 'showcase': sid, 'github': owners}
json.dump(out, open('src/asset-page/asset-snapshot.json', 'w'), separators=(',', ':'))
print(len(out), 'projects', sum(1 for v in out.values() if v['github']), 'with GitHub', sum(1 for v in out.values() if v['showcase']), 'with Showcase')
