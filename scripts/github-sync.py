#!/usr/bin/env python3
"""Resumable GitHub sync for public/canton/data/github-projects.json.

Run: python3 scripts/github-sync.py [--max-minutes N]
Needs LOVABLE_API_KEY + GITHUB_API_KEY (connector gateway). The output file is
the checkpoint: every repo records which data sets have been fetched
(`sync` timestamps), so re-running continues where the last run stopped.
On rate limits it sleeps until the reset time and resumes.
"""
import json, os, re, sys, time, datetime, urllib.request, urllib.error

PATH = os.path.join(os.path.dirname(__file__), "..", "public", "canton", "data", "github-projects.json")
GW = "https://connector-gateway.lovable.dev/github/"
HDR = {"Authorization": "Bearer " + os.environ["LOVABLE_API_KEY"], "X-Connection-Api-Key": os.environ["GITHUB_API_KEY"],
       "Accept": "application/vnd.github+json", "User-Agent": "canton-intelligence-sync"}
DEADLINE = time.time() + 60 * float(sys.argv[sys.argv.index("--max-minutes") + 1]) if "--max-minutes" in sys.argv else float("inf")
now = lambda: datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
calls = 0

class Stop(Exception): pass

def get(path):
    """Returns (status, json, headers). Sleeps through rate limits."""
    global calls
    while True:
        if time.time() > DEADLINE: raise Stop()
        req = urllib.request.Request(GW + path, headers=HDR)
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                calls += 1
                body = r.read()
                return r.status, (json.loads(body) if body else None), r.headers
        except urllib.error.HTTPError as e:
            calls += 1
            rem, reset = e.headers.get("x-ratelimit-remaining"), e.headers.get("x-ratelimit-reset")
            if e.code in (403, 429) and (rem == "0" or e.headers.get("retry-after")):
                wait = int(e.headers.get("retry-after") or max(5, int(reset or 0) - time.time() + 3))
                if time.time() + wait > DEADLINE: raise Stop()
                print(f"rate limited, sleeping {wait}s", flush=True); time.sleep(wait); continue
            if e.code in (502, 503, 504): time.sleep(5); continue
            if e.code in (401, 403) and not e.headers.get("x-github-request-id"):
                print("gateway refused the GitHub connection:", e.read()[:200], flush=True); raise Stop()
            return e.code, None, e.headers
        except (urllib.error.URLError, TimeoutError):
            time.sleep(5)

def last_page(headers):
    m = re.search(r'[?&]page=(\d+)>; rel="last"', headers.get("link", "") or "")
    return int(m.group(1)) if m else None

def slim(r, old):
    keep = {k: v for k, v in (old or {}).items()}
    keep.update(name=r["name"], full=r["full_name"], desc=r.get("description"), lang=r.get("language"),
                stars=r.get("stargazers_count"), forks=r.get("forks_count"), watchers=r.get("subscribers_count", r.get("watchers_count")),
                issues=r.get("open_issues_count"), size=r.get("size"), license=(r.get("license") or {}).get("spdx_id"),
                topics=r.get("topics") or [], fork=r.get("fork"), archived=r.get("archived"),
                created=(r.get("created_at") or "")[:10], pushed=(r.get("pushed_at") or "")[:10], homepage=r.get("homepage"))
    keep.setdefault("sync", {})
    return keep

def main():
    g = json.load(open(PATH))
    meta = g.setdefault("sync", {})
    meta["started"] = meta.get("started") or now()
    def save():
        meta["last_sync"] = now()
        pend = {"inventory": 0, "languages": 0, "deep": 0}
        for o in g["owners"].values():
            if not (o.get("sync") or {}).get("inventory"): pend["inventory"] += 1
            for r in o.get("repos", []):
                if r.get("fork"): continue
                s = r.get("sync") or {}
                if not s.get("languages"): pend["languages"] += 1
                if not all(s.get(k) for k in ("contributors", "weekly", "releases", "pulls")): pend["deep"] += 1
        meta["pending"] = pend
        meta["complete"] = not any(pend.values())
        g["generated"] = meta["last_sync"][:10]
        tmp = PATH + ".tmp"; json.dump(g, open(tmp, "w"), separators=(",", ":")); os.replace(tmp, PATH)
        print("saved", calls, "calls, pending", pend, flush=True)
    # Legacy records: flag what already exists so it is not refetched.
    for o in g["owners"].values():
        for r in o.get("repos", []):
            s = r.setdefault("sync", {})
            if r.get("languages") is not None: s.setdefault("languages", g["generated"])
            if r.get("detailed"):
                for k, f in (("contributors", "contributors"), ("weekly", "weekly"), ("releases", "releases")):
                    if r.get(f) is not None: s.setdefault(k, g["generated"])
                if r.get("pulls_total") is not None: s.setdefault("pulls", g["generated"])
    try:
        # 1. Full repository inventory, every page.
        for login, o in g["owners"].items():
            if (o.get("sync") or {}).get("inventory"): continue
            kind = "orgs" if o.get("type") == "Organization" else "users"
            old = {r["name"]: r for r in o.get("repos", [])}
            repos, page = [], 1
            while True:
                st, data, _ = get(f"{kind}/{login}/repos?per_page=100&type=public&sort=pushed&page={page}")
                if st == 404 and kind == "orgs": kind = "users"; continue
                if st != 200 or not data: break
                repos += [slim(r, old.get(r["name"])) for r in data]
                if len(data) < 100: break
                page += 1
            if repos or st == 200:
                o["repos"] = repos; o.setdefault("sync", {})["inventory"] = now()
            if calls % 25 < 2: save()
        save()
        # 2. Work queue, round-robin across owners by stars so every account advances.
        queues = []
        for o in g["owners"].values():
            own = sorted([r for r in o["repos"] if not r.get("fork")], key=lambda r: -(r.get("stars") or 0))
            queues.append(own)
        order = [q[i] for i in range(max(map(len, queues), default=0)) for q in queues if i < len(q)]
        pending_weekly = []
        for n, r in enumerate(order):
            s, full = r["sync"], r["full"]
            if not s.get("languages"):
                st, d, _ = get(f"repos/{full}/languages")
                if st == 200: r["languages"] = d or {}; s["languages"] = now()
            if not s.get("contributors"):
                st, d, _ = get(f"repos/{full}/contributors?per_page=30")
                if st in (200, 204):
                    r["contributors"] = [{"login": c.get("login"), "n": c.get("contributions"), "avatar": c.get("avatar_url")} for c in (d or []) if c.get("type") != "Bot"]
                    s["contributors"] = now()
            if not s.get("releases"):
                st, d, _ = get(f"repos/{full}/releases?per_page=10")
                if st == 200:
                    r["releases"] = [{"tag": x.get("tag_name"), "date": (x.get("published_at") or "")[:10], "url": x.get("html_url")} for x in d or []]
                    s["releases"] = now()
            if not s.get("pulls"):
                st, d, h = get(f"repos/{full}/pulls?state=all&per_page=1")
                if st == 200: r["pulls_total"] = last_page(h) or len(d or []); s["pulls"] = now()
            if not s.get("weekly"):
                st, d, _ = get(f"repos/{full}/stats/commit_activity")
                if st == 200 and isinstance(d, list): r["weekly"] = [w.get("total", 0) for w in d][-52:]; s["weekly"] = now()
                elif st == 204: r["weekly"] = [0] * 52; s["weekly"] = now()  # GitHub: empty repository
                elif st == 202: pending_weekly.append(r)  # GitHub is computing; retry later
            if all(s.get(k) for k in ("contributors", "weekly", "releases", "pulls")): r["detailed"] = True
            if n % 40 == 39: save()
        for r in pending_weekly:  # second pass for stats GitHub was still computing
            st, d, _ = get(f"repos/{r['full']}/stats/commit_activity")
            if st == 200 and isinstance(d, list):
                r["weekly"] = [w.get("total", 0) for w in d][-52:]; r["sync"]["weekly"] = now()
                if all(r["sync"].get(k) for k in ("contributors", "releases", "pulls")): r["detailed"] = True
    except Stop:
        print("time budget reached; re-run to resume", flush=True)
    save()

if __name__ == "__main__":
    main()
