#!/usr/bin/env python3
"""Consolidate every GitHub data set this project holds into one browser-ready snapshot.

Sources
  public/canton/data/github-projects.json  210 accounts, full repository inventory + deep pulls
  public/canton/data/github.json           1,408 repositories with git-history analysis + momentum
  public/canton/data/registry.json         project directory, links, names

Output
  public/canton/data/github-all.json       compact consolidated snapshot for the /github page

The output is columnar for the repository table (a list of short arrays sharing one header)
so the whole inventory ships in a couple of megabytes instead of tens.
Nothing is invented: a field that was never collected stays null and is counted as missing.
"""
import json
import os
import re
import collections
from datetime import datetime, timezone

CANTON_RE = re.compile(r"canton|daml|splice", re.I)

# GitHub lets anyone tag a repository, and large organisations push internal build
# identifiers into the topic field. Those are not subjects, so they stay out of the
# topic ranking.
JUNK_TOPIC_RE = re.compile(r"^(infraprj|omg\d|build-\d|vso-|devdiv-|ci-\d|sdl-\d)", re.I)


def topic_ok(t):
    t = (t or "").strip()
    return bool(t) and not JUNK_TOPIC_RE.match(t) and len(t) <= 40


def is_canton(full, desc, topics, deep):
    """A repository is Canton-relevant when its own text names Canton, Daml or Splice,
    or when the git-history pass already flagged it."""
    if (deep or {}).get("canton"):
        return True
    if CANTON_RE.search(full or "") or CANTON_RE.search(desc or ""):
        return True
    return any(CANTON_RE.search(t or "") for t in (topics or []))

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "public", "canton", "data")


def load(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as f:
        return json.load(f)


def bucket_stars(s):
    if s == 0:
        return "0"
    if s < 5:
        return "1-4"
    if s < 25:
        return "5-24"
    if s < 100:
        return "25-99"
    if s < 500:
        return "100-499"
    if s < 1000:
        return "500-999"
    return "1000+"


STAR_ORDER = ["0", "1-4", "5-24", "25-99", "100-499", "500-999", "1000+"]


def month_of(d):
    return (d or "")[:7]


def dig(obj, *keys):
    """Walk nested dicts, tolerating nulls at any level."""
    cur = obj
    for k in keys:
        if not isinstance(cur, dict):
            return None
        cur = cur.get(k)
    return cur


def main():
    gp = load("github-projects.json")
    gh = load("github.json")
    reg = load("registry.json")

    owners = gp.get("owners") or {}
    projects_map = gp.get("projects") or {}
    sync = gp.get("sync") or {}

    # ---- registry lookups -------------------------------------------------
    proj_name = {p["id"]: p.get("name") or p["id"] for p in reg.get("projects", [])}

    # owner login -> project ids (from the per-project owner map + registry links)
    owner_projects = collections.defaultdict(set)
    for pid, logins in projects_map.items():
        for lg in logins or []:
            owner_projects[lg.lower()].add(pid)

    def gh_owner_of(url):
        m = re.search(r"github\.com/([^/?#]+)", url or "", re.I)
        return m.group(1).lower() if m else None

    for p in reg.get("projects", []):
        for l in p.get("links", []) or []:
            if l.get("type") == "github":
                o = gh_owner_of(l.get("url"))
                if o:
                    owner_projects[o].add(p["id"])

    # ---- deep git-history analysis, keyed by full_name --------------------
    analysed = {}
    for r in gh.get("repos", []):
        a = r.get("analysis")
        if a:
            analysed[r["full_name"].lower()] = {
                "score": dig(r.get("momentum"), "score"),
                "c90": dig(a, "windows", "90d", "commits"),
                "c365": dig(a, "windows", "365d", "commits"),
                "contrib": dig(a, "windows", "365d", "contributors"),
                "last": a.get("last_human_commit"),
                "tag": dig(a, "tags", "latest", "date"),
                "state": r.get("state"),
                "canton": bool(r.get("canton_reference") or r.get("seed")),
            }

    # ---- walk the full inventory -----------------------------------------
    repos = []
    seen = set()
    langs = collections.Counter()
    langs_files = collections.Counter()
    licenses = collections.Counter()
    topics = collections.Counter()
    created_year = collections.Counter()
    pushed_month = collections.Counter()
    stars_buckets = collections.Counter()
    owner_roll = {}
    totals = collections.Counter()
    canton_langs = collections.Counter()
    coverage = collections.Counter()
    activity = collections.Counter()
    types = collections.Counter()

    for login, o in owners.items():
        rl = login.lower()
        orow = {
            "login": o.get("login") or login,
            "name": o.get("name") or o.get("login") or login,
            "type": o.get("type") or "User",
            "avatar": o.get("avatar"),
            "url": o.get("url") or ("https://github.com/" + login),
            "followers": o.get("followers") or 0,
            "repos": 0,
            "stars": 0,
            "forks": 0,
            "open_issues": 0,
            "active_90d": 0,
            "archived": 0,
            "forks_flag": 0,
            "with_deep": 0,
            "canton_repos": 0,
            "langs": collections.Counter(),
            "projects": sorted(owner_projects.get(rl, set())),
        }
        for r in o.get("repos") or []:
            full = r.get("full") or f"{login}/{r.get('name')}"
            key = full.lower()
            if key in seen:
                continue
            seen.add(key)

            lang = r.get("lang") or None
            stars = r.get("stars") or 0
            forks = r.get("forks") or 0
            issues = r.get("issues") or 0
            lic = r.get("license") or None
            archived = bool(r.get("archived"))
            is_fork = bool(r.get("fork"))
            created = r.get("created") or ""
            pushed = r.get("pushed") or ""
            size = r.get("size") or 0

            has_deep = bool(r.get("languages") or r.get("weekly") or r.get("contributors"))
            deep = analysed.get(key)
            c90 = None
            if deep:
                c90 = deep.get("c90")
            elif r.get("weekly"):
                c90 = sum(r["weekly"][-13:])
            canton = is_canton(full, r.get("desc"), r.get("topics"), deep)

            repos.append([
                full, login, lang, stars, forks, issues, lic,
                1 if archived else 0, 1 if is_fork else 0,
                created[:10], pushed[:10], size,
                1 if has_deep else 0,
                c90,
                (deep or {}).get("score"),
                1 if canton else 0,
            ])

            totals["repos"] += 1
            totals["stars"] += stars
            totals["forks"] += forks
            totals["open_issues"] += issues
            totals["size_kb"] += size
            if archived:
                totals["archived"] += 1
            if is_fork:
                totals["forks_flag"] += 1
            if has_deep:
                totals["with_deep"] += 1
                orow["with_deep"] += 1
            if deep:
                totals["analysed"] += 1
            if canton:
                totals["canton_repos"] += 1
                totals["canton_stars"] += stars
                orow["canton_repos"] += 1
                if lang:
                    canton_langs[lang] += 1
                if c90 and c90 > 0:
                    totals["canton_active_90d"] += 1
            if c90 and c90 > 0:
                totals["active_90d"] += 1
                orow["active_90d"] += 1
                activity["active_90d"] += 1
            elif pushed and pushed >= "2025-01-01":
                activity["quiet"] += 1
            else:
                activity["stale"] += 1

            if lang:
                langs[lang] += 1
                orow["langs"][lang] += 1
            for lg, n in (r.get("languages") or {}).items():
                langs_files[lg] += n
            if lic:
                licenses[lic] += 1
            for t in r.get("topics") or []:
                if topic_ok(t):
                    topics[t] += 1
            if created:
                created_year[created[:4]] += 1
            if pushed:
                pushed_month[pushed[:7]] += 1
            stars_buckets[bucket_stars(stars)] += 1

            orow["repos"] += 1
            orow["stars"] += stars
            orow["forks"] += forks
            orow["open_issues"] += issues
            if archived:
                orow["archived"] += 1
            if is_fork:
                orow["forks_flag"] += 1

        types[orow["type"]] += 1
        orow["langs"] = orow["langs"].most_common(4)
        owner_roll[login] = orow

    # ---- repositories that only the git-history pass saw ------------------
    def owner_row_for(login):
        rl = login.lower()
        for k, v in owner_roll.items():
            if k.lower() == rl:
                return v
        o = (gh.get("orgs") or {}).get(login) or {}
        meta = o.get("meta") or {}
        row = {
            "login": login, "name": meta.get("name") or login,
            "type": meta.get("type") or "Organization", "avatar": None,
            "url": meta.get("html_url") or ("https://github.com/" + login),
            "followers": 0, "repos": 0, "stars": 0, "forks": 0, "open_issues": 0,
            "active_90d": 0, "archived": 0, "forks_flag": 0, "with_deep": 0,
            "canton_repos": 0, "langs": collections.Counter(),
            "projects": sorted(owner_projects.get(rl, set())),
        }
        owner_roll[login] = row
        types[row["type"]] += 1
        return row

    for r in gh.get("repos", []):
        full = r.get("full_name")
        key = (full or "").lower()
        if not full or key in seen:
            continue
        seen.add(key)
        login = r.get("org") or full.split("/")[0]
        orow = owner_row_for(login)
        a = r.get("analysis") or {}
        lang = r.get("language") or None
        stars = r.get("stars") or 0
        forks = r.get("forks") or 0
        issues = r.get("open_issues_and_prs") or 0
        lic = r.get("license") or None
        archived = bool(r.get("archived"))
        is_fork = bool(r.get("fork"))
        created = r.get("created_at") or ""
        pushed = r.get("pushed_at") or ""
        size = r.get("size_kb") or 0
        c90 = dig(a, "windows", "90d", "commits")
        has_deep = bool(a)
        deep = {"canton": bool(r.get("canton_reference") or r.get("seed"))}
        canton = is_canton(full, r.get("description"), r.get("topics"), deep)

        repos.append([
            full, login, lang, stars, forks, issues, lic,
            1 if archived else 0, 1 if is_fork else 0,
            created[:10], pushed[:10], size,
            1 if has_deep else 0,
            c90,
            dig(r.get("momentum"), "score"),
            1 if canton else 0,
        ])

        totals["repos"] += 1
        totals["stars"] += stars
        totals["forks"] += forks
        totals["open_issues"] += issues
        totals["size_kb"] += size
        if archived:
            totals["archived"] += 1
        if is_fork:
            totals["forks_flag"] += 1
        if has_deep:
            totals["with_deep"] += 1
            orow["with_deep"] += 1
        if a:
            totals["analysed"] += 1
        if canton:
            totals["canton_repos"] += 1
            totals["canton_stars"] += stars
            orow["canton_repos"] += 1
            if lang:
                canton_langs[lang] += 1
        if c90 and c90 > 0:
            totals["active_90d"] += 1
            orow["active_90d"] += 1
            activity["active_90d"] += 1
            if canton:
                totals["canton_active_90d"] += 1
        elif pushed and pushed >= "2025-01-01":
            activity["quiet"] += 1
        else:
            activity["stale"] += 1

        if lang:
            langs[lang] += 1
            orow["langs"][lang] += 1
        tree = a.get("tree") or {}
        for lg, n in (tree.get("languages_by_file_count") or {}).items():
            langs_files[lg] += n
        if lic:
            licenses[lic] += 1
        for t in r.get("topics") or []:
            if topic_ok(t):
                topics[t] += 1
        if created:
            created_year[created[:4]] += 1
        if pushed:
            pushed_month[pushed[:7]] += 1
        stars_buckets[bucket_stars(stars)] += 1

        orow["repos"] += 1
        orow["stars"] += stars
        orow["forks"] += forks
        orow["open_issues"] += issues
        if archived:
            orow["archived"] += 1
        if is_fork:
            orow["forks_flag"] += 1

    for o in owner_roll.values():
        if isinstance(o["langs"], collections.Counter):
            o["langs"] = o["langs"].most_common(4)

    # ---- accounts that exist only in github.json --------------------------
    for login, o in (gh.get("orgs") or {}).items():
        if login.lower() in {k.lower() for k in owner_roll}:
            continue
        meta = o.get("meta") or {}
        owner_roll[login] = {
            "login": login,
            "name": meta.get("name") or login,
            "type": meta.get("type") or "Organization",
            "avatar": None,
            "url": meta.get("html_url") or ("https://github.com/" + login),
            "followers": 0,
            "repos": o.get("repo_count") or meta.get("public_repos") or 0,
            "stars": 0, "forks": 0, "open_issues": 0, "active_90d": 0,
            "archived": 0, "forks_flag": 0, "with_deep": 0,
            "langs": [],
            "projects": sorted(owner_projects.get(login.lower(), set())),
        }

    # ---- coverage --------------------------------------------------------
    for f in ("languages", "contributors", "releases", "pulls_total", "weekly", "codefreq"):
        coverage[f] = sum(1 for o in owners.values() for r in (o.get("repos") or []) if r.get(f))

    out = {
        "generated": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "generated_at": int(datetime.now(timezone.utc).timestamp()),
        "sync": sync,
        "columns": ["full", "owner", "lang", "stars", "forks", "issues", "license",
                    "archived", "is_fork", "created", "pushed", "size_kb", "deep",
                    "commits_90d", "momentum", "canton"],
        "totals": dict(totals),
        "coverage": dict(coverage),
        "activity": dict(activity),
        "account_types": dict(types),
        "langs": langs.most_common(40),
        "langs_files": langs_files.most_common(20),
        "canton_langs": canton_langs.most_common(20),
        "licenses": licenses.most_common(20),
        "topics": topics.most_common(30),
        "created_year": sorted(created_year.items()),
        "pushed_month": sorted(pushed_month.items())[-18:],
        "stars_buckets": [[b, stars_buckets.get(b, 0)] for b in STAR_ORDER],
        "owners": sorted(owner_roll.values(), key=lambda x: -x["repos"]),
        "projects": [
            {"id": pid, "name": proj_name.get(pid, pid),
             "owners": sorted(set(projects_map.get(pid) or [])),
             "repos": sum(len(owners[o].get("repos") or []) for o in (projects_map.get(pid) or []) if o in owners)}
            for pid in sorted(set(list(projects_map) + list(proj_name)))
        ],
        "repos": repos,
    }

    dst = os.path.join(DATA, "github-all.json")
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    print("repos", len(repos), "| owners", len(out["owners"]), "| projects", len(out["projects"]))
    print("bytes", os.path.getsize(dst))
    print("totals", json.dumps(out["totals"]))
    print("coverage", json.dumps(out["coverage"]))


if __name__ == "__main__":
    main()
