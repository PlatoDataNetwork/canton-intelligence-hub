"""Build the Developers directory data (public/canton/data/developers/) from the GitHub snapshot
(public/canton/data/github.json) plus the GitHub developer export of canton-signals-sandbox.

Rebuild (from the repo root, after scripts/github-sync.py / github-analyse.py refresh github.json):

    git -C ../canton-signals-sandbox pull --rebase
    GH_DEV_CACHE=.cache/gh-dev-cache python3 scripts/developers-build.py

Env: DEV_EXPORT  path of the export (default ../canton-signals-sandbox/data/developers/developers.json)
     GH_DEV_CACHE where GitHub REST responses are cached (default .cache/gh-dev-cache, git-ignored).
     DEV_OFFLINE=1 build from the cache only, no GitHub calls.
A first run with an empty cache costs about 2,300 GitHub calls (gh api, Keychain token) and waits
for the hourly budget; reruns only fetch what is missing. Tests: python3 -m unittest
scripts/test_developers_match.py and `npx vitest run src/developers`.

1. Existing developers: merged across analysed repositories by commit identity id and display name
   (unchanged; ids and /developers/$devId URLs stay stable). Commit e-mails are never published.
2. GitHub accounts from the export are matched to them (scripts/developers_match.py); a match only
   adds the login and avatar. Every other account becomes a new developer with id gh-<login>.
3. New developers' stats come from GitHub REST (scripts/developers_expand.py): stats/contributors for
   per-author weekly commits (top 100 per repo), stats/commit_activity for the repo heatmap. Outside the
   top 100 the export's commit count is used and unknown values (first, last-year commits) are left out.

Output (sizes matter, the list must stay fast):
  developers/index.json        Canton core + directory developers (the list page's default scope)
  developers/index-feed.json   feed + org-only developers, fetched when those scopes are picked
  developers/profiles.json     {id: [company, location, blog, x]} for every developer that has any (the CRM list filters on these)
  developers/d/<k>.json        profile detail shards (k = shard of the id, see shardOf in data.ts)
  developers/r/<k>.json        repository shards (k = shard of the lower-case repo name)
  developers-summary.json      totals for the Overview cards
  src/research/github-repos.json  daily repo refresh list: analysed repos only. The feed's big
                                  repositories are deliberately NOT added to the live sync (its
                                  6-repos-per-run batch cannot cover them daily).
"""
import collections, datetime, json, os, re, shutil, sys
sys.path.insert(0, os.path.dirname(__file__))
from developers_match import match_accounts
import developers_expand as gx

DEV_SHARDS, REPO_SHARDS = 512, 64
OUT = 'public/canton/data/developers'
SCOPES = ['canton_core', 'directory', 'feed', 'org']
EXPORT = os.environ.get('DEV_EXPORT') or '../canton-signals-sandbox/data/developers/developers.json'


def shard(s, n):
    """Same as shardOf in src/developers/data.ts."""
    h = 0
    for ch in s:
        h = (h * 31 + ord(ch)) % 4294967296
    return h % n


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
existing = []
for k, d in devs.items():
    agg = {}
    for n, c, c365, f, l in d['repos']:
        a = agg.setdefault(n, [n, 0, 0, f, l]); a[1] += c; a[2] += c365; a[3] = min(a[3], f); a[4] = max(a[4], l)
    d['repos'] = sorted(agg.values(), key=lambda x: -x[1])
    existing.append({'id': sorted(d['ids'])[0], 'name': d['names'].most_common(1)[0][0], 'aka': [n for n in d['names'] if n != d['names'].most_common(1)[0][0]],
        'commits': d['commits'], 'c365': d['c365'], 'first': d['first'], 'last': d['last'], 'months': d['months'], 'repos': d['repos']})
existing.sort(key=lambda x: (-x['commits'], x['name'].lower()))
end = datetime.datetime.fromtimestamp(max(r['analysis']['analyzed_at'] for r in repos), datetime.timezone.utc).date().isoformat()
canton_repos = set(json.load(open('src/research/github-canton-repos.json')))
for d in existing:
    d['scope'] = 'canton_core' if any(r[0].lower() in canton_repos for r in d['repos']) else 'directory'

# ---- GitHub accounts from the export -------------------------------------------------------
export = json.load(open(EXPORT)) if os.path.exists(EXPORT) else {'developers': [], 'meta': {}}
accounts = export['developers']
enrich, matched, new_accounts = match_accounts(existing, accounts)
analysed = {k.lower(): k for k in repo_out}

def detail_repos(a):
    """Per-repo contributions, deduplicated case-insensitively (the export lists some repos twice)."""
    out = {}
    for c in a.get('contributions_detail') or []:
        k = c['repo'].lower(); o = out.get(k)
        if o is None or (c.get('contributions') or 0) > (o.get('contributions') or 0) or (c.get('last_activity') and not o.get('last_activity')):
            out[k] = {**c, 'last_activity': c.get('last_activity') or (o or {}).get('last_activity')}
    return out

need_meta = sorted({r for a in new_accounts for r in detail_repos(a) if r not in analysed})
need_contrib = sorted({analysed[r] for a in new_accounts for r in detail_repos(a) if r in analysed})
# DEV_OFFLINE=1 builds from the cache only (no GitHub calls); missing stats fall back as unavailable.
fetched = gx.fetch(need_meta, need_contrib) if accounts and not os.environ.get('DEV_OFFLINE') else {'calls': 0, 'pending': [], 'canon': {}}
today = datetime.datetime.now(datetime.timezone.utc).date()
DAY = datetime.timedelta(days=1)

canon = {}             # lower name -> canonical full name used as the repos{} key
unavailable = []       # repos without stats (404, empty, or still computing)
for r in need_meta:
    hit = gx.cached(f'repos/{r}') or {}
    body = hit.get('body') if hit.get('status') == 200 else None
    if not isinstance(body, dict):
        name = r
        unavailable.append((r, f"repo {hit.get('status', 'unfetched')}"))
        repo_out.setdefault(name, {'n': name, 'd': '', 'l': '', 's': None, 'f': None, 'o': name.split('/')[0], 'u': f'https://github.com/{name}', 'st': '', 'm': None, 'day': [], 'x': 1})
        canon[r] = name
        continue
    name = body['full_name']
    if name.lower() in analysed:
        canon[r] = analysed[name.lower()]
        continue
    canon[r] = name
    act = gx.cached(f'repos/{name}/stats/commit_activity') or {}
    day, day_end = [], None
    if act.get('status') == 200 and isinstance(act.get('body'), list) and act['body']:
        for w in act['body']:
            start = datetime.datetime.fromtimestamp(w['week'], datetime.timezone.utc).date()
            for i, v in enumerate(w['days']):
                if start + i * DAY <= today:
                    day.append(v); day_end = start + i * DAY
    else:
        unavailable.append((name, f"commit_activity {act.get('status', '202 pending')}"))
    repo_out.setdefault(name, {'n': name, 'd': (body.get('description') or '')[:200], 'l': body.get('language') or '', 's': body.get('stargazers_count') or 0,
        'f': body.get('forks_count') or 0, 'o': body['owner']['login'], 'u': body.get('html_url') or f'https://github.com/{name}', 'st': 'archived' if body.get('archived') else '',
        'm': None, 'day': day, **({'dayEnd': day_end.isoformat()} if day_end else {}), 'at': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')})
for r in analysed:
    canon.setdefault(r, analysed[r])

def weekly(name):
    """login(lower) -> [total, c365, first, last, months] from stats/contributors (top 100 authors).
    Weekly data: first/last are the start (Sunday) of the first/last active week, never a later day."""
    hit = gx.cached(f'repos/{name}/stats/contributors') or {}
    if hit.get('status') != 200 or not isinstance(hit.get('body'), list):
        return None
    cutoff = today - datetime.timedelta(days=365)
    out = {}
    for row in hit['body']:
        login = ((row.get('author') or {}).get('login') or '').lower()
        weeks = [(datetime.datetime.fromtimestamp(w['w'], datetime.timezone.utc).date(), w['c']) for w in row.get('weeks') or [] if w.get('c')]
        if not login or not weeks:
            continue
        out[login] = [row.get('total') or sum(c for _, c in weeks), sum(c for d, c in weeks if d >= cutoff), weeks[0][0].isoformat(),
                      weeks[-1][0].isoformat(), len({(d.year, d.month) for d, _ in weeks})]
    return out
stats = {}
for name in {canon[r] for a in new_accounts for r in detail_repos(a)}:
    stats[name] = weekly(name)
    if stats[name] is None and not any(n == name for n, _ in unavailable):
        hit = gx.cached(f'repos/{name}/stats/contributors') or {}
        unavailable.append((name, f"contributors {hit.get('status', '202 pending')}"))

EMAIL = re.compile(r'[^\s@]+@[^\s@]+\.[a-z]{2,}', re.I)

def profile_extras(a):
    """Public profile fields only. public_email and bio-like free text that may carry contacts are not shipped."""
    gid = a.get('github_id')
    out = {'login': a['github_login'], **({'gid': gid} if gid else {})}
    for k, f in (('company', 'company'), ('location', 'location'), ('blog', 'blog'), ('x', 'twitter_username')):
        v = (a.get(f) or '').strip()
        if v and not EMAIL.search(v):  # never an e-mail address
            out[k] = v[:120]
    return out

new_devs = []
for a in new_accounts:
    login = a['github_login']; low = login.lower(); rows = []; partial = False
    for r, c in detail_repos(a).items():
        name = canon.get(r, r); w = (stats.get(name) or {}).get(low)
        if w:
            rows.append([name, w[0], w[1], w[2], c.get('last_activity') or w[3], w[4]])
        else:  # outside the stats top 100, or stats unavailable: commit count from the export only
            partial = True
            rows.append([name, c.get('contributions') or 0, None, None, c.get('last_activity'), None])
    merged = {}
    for row in rows:  # two export repos can resolve to one canonical repo (renames)
        m = merged.get(row[0])
        merged[row[0]] = row if m is None or row[1] > m[1] else m
    rows = sorted(merged.values(), key=lambda x: -x[1])
    known = lambda i: [x[i] for x in rows if x[i] is not None]
    lasts = [x for x in known(4) if x]
    name = (a.get('name') or '').strip()
    if EMAIL.search(name): name = ''  # some display names are e-mail addresses: show the login instead
    d = {'id': 'gh-' + low, 'name': name or login, 'aka': [], 'scope': a['scope'],
         'commits': sum(x[1] for x in rows), 'c365': sum(known(2)) if known(2) else None,
         'first': min(known(3)) if rows and len(known(3)) == len(rows) else None,
         'last': max(lasts) if lasts else None, 'months': max(known(5)) if known(5) else None,
         'repos': [x[:5] for x in rows], **profile_extras(a), 'aorgs': sorted({o for o in a.get('orgs') or [] if o.lower() != low}, key=str.lower)}  # own account is not an org
    if any(x[2] is None for x in rows): d['cp'] = 1           # last-year commits are a lower bound
    if rows and len(lasts) < len(rows): d['lp'] = 1           # last commit is the newest known one
    new_devs.append(d)

for d in existing:
    a = enrich.get(d['id'])
    if a:
        d.update(profile_extras(a))  # login and avatar only change; orgs stay those of their analysed repos
        d['aorgs'] = []

everyone = existing + new_devs
everyone.sort(key=lambda x: (-x['commits'], x['name'].lower()))
groups = {'canton': [d for d in everyone if d['scope'] in ('canton_core', 'directory')], 'feed': [d for d in everyone if d['scope'] == 'feed']}
for g, L in groups.items():
    for i, d in enumerate(L):
        d['rank'] = i + 1; d['rankOf'] = len(L); d['rankGroup'] = g

# ---- Works alongside: precomputed, top 12 by shared repos, ties to the bigger contributor -----
members = collections.defaultdict(list)
order = {d['id']: i for i, d in enumerate(everyone)}
for d in everyone:
    for r in d['repos']:
        members[r[0]].append(d['id'])
by_id = {d['id']: d for d in everyone}
for d in everyone:
    cnt = collections.Counter()
    for r in d['repos']:
        L = members[r[0]]
        cnt.update(L[:400])  # bounded per repo; members are in commit order
    cnt.pop(d['id'], None)
    top = sorted(cnt.items(), key=lambda kv: (-kv[1], order[kv[0]]))[:12]
    d['peers'] = [[p, by_id[p]['name'], by_id[p].get('login'), by_id[p].get('gid'), n] for p, n in top]

# ---- Write -------------------------------------------------------------------------------------
shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(OUT + '/d'); os.makedirs(OUT + '/r')
dump = lambda obj, path: json.dump(obj, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
SC = {s: i for i, s in enumerate(SCOPES)}

def index(rows):
    names = sorted({r[0] for d in rows for r in d['repos']})
    pos = {n: i for i, n in enumerate(names)}
    table = [[n, repo_out[n]['o'], repo_out[n]['l']] for n in names]
    out = []
    for d in rows:
        flags = d.get('cp', 0) | (2 if d.get('lp') else 0)
        row = [d['id'], d['name'], d.get('login') or 0, d.get('gid') or 0, SC[d['scope']], d['commits'], d['c365'], d['last'], d['months'],
               [pos[r[0]] for r in d['repos']], d['aka'] or 0, flags, d['aorgs'] if d['scope'] == 'org' else 0]
        while row and row[-1] == 0 and len(row) > 10: row.pop()
        out.append(row)
    return {'repos': table, 'devs': out}

meta = {'generated': src.get('generated'), 'dailyEnd': end, 'exported': (export.get('meta') or {}).get('generated_at'), 'shards': DEV_SHARDS, 'repoShards': REPO_SHARDS,
        'counts': {s: sum(1 for d in everyone if d['scope'] == s) for s in SCOPES}, 'rankOf': {g: len(L) for g, L in groups.items()}}
dump({**meta, **index(groups['canton'])}, OUT + '/index.json')
dump({**meta, **index([d for d in everyone if d['scope'] in ('feed', 'org')])}, OUT + '/index-feed.json')
PROFILE_KEYS = ('company', 'location', 'blog', 'x')
dump({d['id']: [d.get(k) or '' for k in PROFILE_KEYS] for d in everyone if any(d.get(k) for k in PROFILE_KEYS)}, OUT + '/profiles.json')
shards = collections.defaultdict(dict)
for d in everyone:
    shards[shard(d['id'], DEV_SHARDS)][d['id']] = {k: v for k, v in d.items() if v is not None and v != [] or k == 'repos'}
for k, v in shards.items(): dump(v, f'{OUT}/d/{k}.json')
rshards = collections.defaultdict(dict)
used = {r[0] for d in everyone for r in d['repos']}
for n in used: rshards[shard(n.lower(), REPO_SHARDS)][n] = repo_out[n]
for k, v in rshards.items(): dump(v, f'{OUT}/r/{k}.json')

summary = {'generated': src.get('generated'), 'dailyEnd': end, 'developers': len(everyone), 'repos': len(used),
    'commits_365d': sum(d['c365'] or 0 for d in everyone), 'tracked_repos': len(src.get('repos') or []), 'accounts': len(src.get('orgs') or {}),
    'commits_all': sum(((r.get('analysis') or {}).get('windows') or {}).get('all', {}).get('commits', 0) for r in (src.get('repos') or []) if r.get('analysis')),
    'by_scope': meta['counts'], 'canton_developers': len(groups['canton'])}
dump(summary, 'public/canton/data/developers-summary.json')
# Daily repo refresh list (src/research/github-sync.server.ts): analysed directory repos only (see header).
json.dump(sorted(k for k in repo_out if k in analysed.values()), open('src/research/github-repos.json', 'w'))
report = {'existing': len(existing), 'accounts': len(accounts), 'matched_accounts': len(matched), 'enriched_existing': len(enrich),
          'new': len(new_devs), 'new_by_scope': dict(collections.Counter(d['scope'] for d in new_devs)), 'total': len(everyone),
          'by_scope': meta['counts'], 'repos': len(used), 'api_calls_this_run': fetched['calls'], 'stats_pending': len(fetched['pending']),
          'unavailable': sorted(set(unavailable))}
dump(report, os.path.join(gx.cache_dir(), 'build-report.json'))
print(json.dumps({k: v for k, v in report.items() if k != 'unavailable'}), f"{len(report['unavailable'])} repos without full stats")
