"""GitHub REST fetches for developers who are not in the commit-history analysis (github.json).

Used by scripts/developers-build.py. For every repository a new developer contributes to:
  - not analysed in github.json:  GET /repos/{r}, /repos/{r}/stats/commit_activity, /repos/{r}/stats/contributors
  - already analysed:              GET /repos/{r}/stats/contributors (per-author weeks for the new people)
No cloning: LLVM- or winget-sized repos are far too heavy for a local clone.

Responses are cached as JSON files under the cache dir (env GH_DEV_CACHE, default .cache/gh-dev-cache),
so a rerun is resumable and costs no calls for what is already cached. Stats endpoints answer 202 while
GitHub computes them; those are retried with backoff and never cached. Calls go through `gh api`
(the token stays in the Keychain/gh, never printed). The run pauses when the shared hourly budget
falls under RESERVE so other sessions keep some headroom.
"""
import hashlib, json, os, subprocess, sys, threading, time
from concurrent.futures import ThreadPoolExecutor

RESERVE = 300
_lock = threading.Lock()
_state = {'calls': 0, 'remaining': None, 'reset': 0}


def cache_dir():
    d = os.environ.get('GH_DEV_CACHE') or os.path.join('.cache', 'gh-dev-cache')
    os.makedirs(d, exist_ok=True)
    return d


def _path(p):
    return os.path.join(cache_dir(), hashlib.sha1(p.encode()).hexdigest()[:20] + '.json')


def cached(p):
    f = _path(p)
    if os.path.exists(f):
        with open(f) as fh:
            return json.load(fh)
    return None


def _wait_budget():
    while True:
        with _lock:
            rem, reset = _state['remaining'], _state['reset']
        if rem is None or rem > RESERVE:
            return
        pause = max(5, reset - time.time() + 5)
        print(f'  rate limit: {rem} left, sleeping {int(pause)}s', file=sys.stderr, flush=True)
        time.sleep(min(pause, 300))
        with _lock:
            if time.time() > _state['reset']:
                _state['remaining'] = None


def call(p):
    """GET p through gh. Returns (status, body). 2xx/404/409/451/422 are cached; 202 and 5xx are not."""
    hit = cached(p)
    if hit is not None:
        return hit['status'], hit['body']
    _wait_budget()
    for attempt in range(4):
        r = subprocess.run(['gh', 'api', '--include', '-H', 'Accept: application/vnd.github+json', p], capture_output=True, text=True)
        raw = r.stdout
        head, _, body = raw.partition('\r\n\r\n') if '\r\n\r\n' in raw else raw.partition('\n\n')
        lines = head.splitlines()
        try:
            status = int(lines[0].split()[1])
        except (IndexError, ValueError):
            time.sleep(2 + attempt * 3)
            continue
        hdr = {k.strip().lower(): v.strip() for k, _, v in (l.partition(':') for l in lines[1:])}
        with _lock:
            _state['calls'] += 1
            if 'x-ratelimit-remaining' in hdr:
                _state['remaining'] = int(hdr['x-ratelimit-remaining'])
                _state['reset'] = int(hdr.get('x-ratelimit-reset', 0))
        if status == 403 and _state['remaining'] == 0:
            _wait_budget()
            continue
        if status >= 500 or status == 403:
            time.sleep(3 + attempt * 5)
            continue
        try:
            data = json.loads(body) if body.strip() else None
        except json.JSONDecodeError:
            data = None
        if status != 202:
            tmp = _path(p) + '.tmp'
            with open(tmp, 'w') as fh:
                json.dump({'status': status, 'body': data, 'at': int(time.time())}, fh, separators=(',', ':'))
            os.replace(tmp, _path(p))
        return status, data
    return 599, None


def fetch(meta_repos, contrib_repos, workers=4, rounds=10):
    """meta_repos: names needing repo + commit_activity + contributors; contrib_repos: contributors only.
    Returns {'calls': n, 'pending': [stats paths still 202 after all retries]}."""
    paths = [f'repos/{r}' for r in meta_repos]
    with ThreadPoolExecutor(workers) as ex:
        list(ex.map(call, paths))
    # Renamed repos redirect; use the canonical name GitHub returns for the stats calls.
    canon = {}
    for r in meta_repos:
        hit = cached(f'repos/{r}') or {}
        body = hit.get('body')
        canon[r] = body['full_name'] if hit.get('status') == 200 and isinstance(body, dict) else None
    stats = [f'repos/{c}/stats/{k}' for r, c in canon.items() if c for k in ('commit_activity', 'contributors')]
    stats += [f'repos/{r}/stats/contributors' for r in contrib_repos]
    pending = [p for p in dict.fromkeys(stats) if cached(p) is None]
    delay = 20
    for i in range(rounds):
        if not pending:
            break
        print(f'stats round {i + 1}: {len(pending)} pending, {_state["calls"]} calls so far', file=sys.stderr, flush=True)
        with ThreadPoolExecutor(workers) as ex:
            list(ex.map(call, pending))
        pending = [p for p in pending if cached(p) is None]  # 202s and transient failures retry
        if pending:
            time.sleep(delay)
            delay = min(delay * 2, 180)
    return {'calls': _state['calls'], 'pending': pending, 'canon': canon}


def stats_paths_for(repo):
    return f'repos/{repo}/stats/commit_activity', f'repos/{repo}/stats/contributors'


if __name__ == '__main__':
    # Prefill the cache from a repo list: python3 scripts/developers_expand.py meta.json contrib.json
    meta, contrib = (json.load(open(a)) for a in sys.argv[1:3])
    out = fetch(meta, contrib)
    print(json.dumps({'calls': out['calls'], 'pending': out['pending']}))
