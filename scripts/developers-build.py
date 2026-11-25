"""Build public/canton/data/developers.json from the GitHub snapshot (github.json).
Developers are merged across repositories by commit identity id and by display name.
Re-run after scripts/github-sync.py refreshes github.json."""
import json, collections, datetime
src = json.load(open('public/canton/data/github.json'))
seen = set(); repos = []
for r in src['repos']:
    if r.get('analysis') and not r.get('out_of_scope') and r['full_name'] not in seen:
        seen.add(r['full_name']); repos.append(r)
def clean(n):
    n = n.strip()
    return n.split('@')[0] if '@' in n else n  # never publish commit e-mail addresses
parent = {}
def find(x):
    parent.setdefault(x, x)
    while parent[x] != x: parent[x] = parent[parent[x]]; x = parent[x]
    return x
def union(a, b): parent[find(a)] = find(b)
for r in repos:
    for c in r['analysis']['contributors']:
        union('i:' + c['id'], 'n:' + clean(c['name']).lower())
devs = collections.defaultdict(lambda: {'names': collections.Counter(), 'ids': set(), 'commits': 0, 'c365': 0, 'first': '9999', 'last': '0000', 'months': 0, 'repos': []})
repo_out = {}
for r in repos:
    a = r['analysis']
    repo_out[r['full_name']] = {'n': r['full_name'], 'd': (r.get('description') or '')[:200], 'l': r.get('language') or '', 's': r.get('stars') or 0, 'f': r.get('forks') or 0,
        'o': r['org'], 'u': r.get('url') or 'https://github.com/' + r['full_name'], 'st': r.get('state') or '', 'm': (r.get('momentum') or {}).get('score'), 'day': a['daily_371'], 'dayEnd': datetime.datetime.fromtimestamp(a['analyzed_at'], datetime.timezone.utc).date().isoformat(), 'c': a['commits_total'], 'k': a['windows']['all']['contributors'], **({'at': r['metadata_observed_at']} if r.get('metadata_observed_at') else {})}
    for c in a['contributors']:
        k = find('i:' + c['id']); d = devs[k]
        d['names'][clean(c['name'])] += c['commits']; d['ids'].add(c['id'])
        d['commits'] += c['commits']; d['c365'] += c.get('commits_365d') or 0
        d['first'] = min(d['first'], c['first']); d['last'] = max(d['last'], c['last']); d['months'] = max(d['months'], c.get('active_months') or 0)
        d['repos'].append([r['full_name'], c['commits'], c.get('commits_365d') or 0, c['first'], c['last']])
out = []
for k, d in devs.items():
    agg = {}
    for n, c, c365, f, l in d['repos']:
        a = agg.setdefault(n, [n, 0, 0, f, l]); a[1] += c; a[2] += c365; a[3] = min(a[3], f); a[4] = max(a[4], l)
    d['repos'] = sorted(agg.values(), key=lambda x: -x[1])
    out.append({'id': sorted(d['ids'])[0], 'name': d['names'].most_common(1)[0][0], 'aka': [n for n in d['names'] if n != d['names'].most_common(1)[0][0]],
        'commits': d['commits'], 'c365': d['c365'], 'first': d['first'], 'last': d['last'], 'months': d['months'], 'repos': d['repos']})
out.sort(key=lambda x: (-x['commits'], x['name'].lower()))
end = datetime.datetime.fromtimestamp(max(r['analysis']['analyzed_at'] for r in repos), datetime.timezone.utc).date().isoformat()
json.dump({'generated': src.get('generated'), 'dailyEnd': end, 'developers': out, 'repos': repo_out}, open('public/canton/data/developers.json', 'w'), separators=(',', ':'))
# Tiny summary for the Overview cards: the full file is ~1.2 MB, far too heavy for a first screen.
summary = {'generated': src.get('generated'), 'dailyEnd': end, 'developers': len(out), 'repos': len(repo_out),
    'commits_365d': sum(d['c365'] for d in out), 'tracked_repos': len(src.get('repos') or []), 'accounts': len(src.get('orgs') or {}),
    'commits_all': sum(((r.get('analysis') or {}).get('windows') or {}).get('all', {}).get('commits', 0) for r in (src.get('repos') or []) if r.get('analysis'))}
json.dump(summary, open('public/canton/data/developers-summary.json', 'w'), separators=(',', ':'))
print(len(out), 'developers,', len(repo_out), 'repos')
# Daily repo refresh list (src/research/github-sync.server.ts): every directory repo, kept in step with this build.
json.dump(sorted(repo_out), open('src/research/github-repos.json', 'w'))
