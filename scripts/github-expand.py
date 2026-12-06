#!/usr/bin/env python3
"""Step 1 of a GitHub refresh: inventory every GitHub account linked from registry.json.

Writes /tmp/gh/inventory.json ({login: {meta, repos, projects}}) via the connector
gateway (LOVABLE_API_KEY + GITHUB_API_KEY). Resumable: accounts already in the file are skipped.
Then run scripts/github-analyse.py to clone, analyse and merge into github.json."""
import json, os, re, sys, time, urllib.request, urllib.error
ROOT = os.path.join(os.path.dirname(__file__), "..", "public", "canton", "data")
OUT = "/tmp/gh/inventory.json"
GW = "https://connector-gateway.lovable.dev/github/"
HDR = {"Authorization": "Bearer " + os.environ["LOVABLE_API_KEY"], "X-Connection-Api-Key": os.environ["GITHUB_API_KEY"],
       "Accept": "application/vnd.github+json", "User-Agent": "canton-intelligence-sync"}
DEADLINE = time.time() + float(sys.argv[1]) if len(sys.argv) > 1 else float("inf")

def get(path):
    for _ in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(GW + path, headers=HDR), timeout=40) as r:
                return r.status, json.loads(r.read() or b"null")
        except urllib.error.HTTPError as e:
            if e.code in (403, 429) and e.headers.get("x-ratelimit-remaining") == "0":
                w = max(5, int(e.headers.get("x-ratelimit-reset") or 0) - time.time() + 3); print("rate limited", w, flush=True); time.sleep(min(w, 60)); continue
            if e.code in (502, 503, 504): time.sleep(3); continue
            return e.code, None
        except Exception:
            time.sleep(3)
    return 0, None

def accounts():
    reg = json.load(open(os.path.join(ROOT, "registry.json")))["projects"]
    acc, repo_filters = {}, {}
    for p in reg:
        for l in p.get("links", []):
            m = re.search(r"github\.com/([A-Za-z0-9_.-]+)(?:/([A-Za-z0-9_.-]+))?", l.get("url") or "")
            if m and m.group(1).lower() not in ("orgs", "sponsors", "features", "topics", "about"):
                acc.setdefault(m.group(1), set()).add(p["id"])
                # A link to owner/repository attributes that repository only; an account link keeps the whole public footprint.
                if m.group(2):
                    full = f"{m.group(1)}/{m.group(2).removesuffix('.git')}"
                    repo_filters.setdefault(m.group(1).lower(), {}).setdefault(p["id"], set()).add(full)
    return acc, repo_filters

def main():
    inv = json.load(open(OUT)) if os.path.exists(OUT) else {}
    linked, repo_filters = accounts()
    for login, pids in sorted(linked.items()):
        existing = next((k for k in inv if k.lower() == login.lower()), None)
        if existing:
            inv[existing]["projects"] = sorted(set(inv[existing].get("projects") or []) | pids)
            if repo_filters.get(login.lower()):
                inv[existing]["project_repos"] = {pid: sorted(repos) for pid, repos in repo_filters[login.lower()].items()}
            continue
        if time.time() > DEADLINE: break
        st, u = get(f"users/{login}")
        if st != 200: inv[login] = {"status": f"http_{st}", "projects": sorted(pids), "repos": []}; continue
        kind = "orgs" if u.get("type") == "Organization" else "users"
        repos, page = [], 1
        while page < 6:
            s, d = get(f"{kind}/{u['login']}/repos?per_page=100&type=public&sort=pushed&page={page}")
            if s != 200 or not d: break
            repos += d
            if len(d) < 100: break
            page += 1
        filters = repo_filters.get(login.lower(), {})
        if filters and all(pid in filters for pid in pids):
            allowed = {name.lower() for repos_for_project in filters.values() for name in repos_for_project}
            repos = [r for r in repos if (r.get("full_name") or "").lower() in allowed]
        inv[u["login"]] = {"status": "ok", "projects": sorted(pids), "meta": {k: u.get(k) for k in ("name", "blog", "type", "bio", "public_repos", "created_at", "html_url", "avatar_url", "followers")},
                           "repos": [{k: r.get(k) for k in ("id", "full_name", "name", "description", "html_url", "created_at", "pushed_at", "default_branch", "language", "stargazers_count", "forks_count", "open_issues_count", "archived", "fork", "size", "topics", "has_discussions", "license")} for r in repos]}
        if repo_filters.get(login.lower()):
            inv[u["login"]]["project_repos"] = {pid: sorted(repos) for pid, repos in repo_filters[login.lower()].items()}
        if len(inv) % 20 == 0: json.dump(inv, open(OUT, "w"))
    json.dump(inv, open(OUT, "w"))
    print("accounts", len(inv), "repos", sum(len(v["repos"]) for v in inv.values()), "failed", sum(v["status"] != "ok" for v in inv.values()))
main()
