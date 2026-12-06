#!/usr/bin/env python3
"""Step 2 of a GitHub refresh (after scripts/github-expand.py).

Merges /tmp/gh/inventory.json into public/canton/data/github.json:
  * every public repo of every Registry-linked account is listed (with its projects),
  * in-scope repos (existing in-scope ones, Canton/Daml keyword matches, and all recent
    repos of small accounts) are cloned without file contents and re-analysed from
    commit history; momentum activity/contributors/releases/process/docs are recomputed,
    responsiveness is kept from the earlier API pass when present.
Run: python3 scripts/github-analyse.py [--workers 8] [--limit N]
Resumable: per-repo analyses are cached in /tmp/gh/analysis/."""
import json, os, re, sys, math, time, hashlib, datetime, subprocess, collections
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.join(os.path.dirname(__file__), "..", "public", "canton", "data")
GH = os.path.join(ROOT, "github.json")
CACHE = "/tmp/gh/analysis"; os.makedirs(CACHE, exist_ok=True)
KW = re.compile(r"canton|daml|splice|\bcip-?\d|digital.?asset|global.?synchroni", re.I)
TODAY = datetime.date.today(); NOW = int(time.time())
arg = lambda k, d: type(d)(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
WORKERS, LIMIT, BUDGET = arg("--workers", 8), arg("--limit", 10**9), arg("--seconds", 10**9)
T0 = time.time()
sh = lambda cmd, cwd=None: subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=240).stdout

def analyse(full, branch):
    out = os.path.join(CACHE, full.replace("/", "__") + ".json")
    if os.path.exists(out): return json.load(open(out))
    if time.time() - T0 > BUDGET: return None
    d = f"/tmp/gh/clone/{full.replace('/', '__')}"
    try:
        if not os.path.exists(d):
            subprocess.run(["git", "clone", "--bare", "--filter=blob:none", "--quiet", f"https://github.com/{full}.git", d],
                           capture_output=True, timeout=240, env={**os.environ, "GIT_TERMINAL_PROMPT": "0"})
        log = sh(["git", "log", "--format=%an\t%ae\t%as", "HEAD"], d)
        tags = sh(["git", "for-each-ref", "refs/tags", "--sort=-creatordate", "--format=%(refname:short)\t%(creatordate:short)"], d)
        files = sh(["git", "ls-tree", "-r", "--name-only", "HEAD"], d).splitlines()
    except Exception as e:
        return {"error": str(e)[:100]}
    finally:
        subprocess.run(["rm", "-rf", d])
    if not log.strip(): res = {"error": "empty or unavailable"}
    else: res = build(log, tags, files)
    json.dump(res, open(out, "w")); return res

def days(s): return (TODAY - datetime.date.fromisoformat(s)).days
def build(log, tags, files):
    commits, bot = [], 0
    for line in log.splitlines():
        p = line.split("\t")
        if len(p) < 3: continue
        n, e, dt = p
        if "[bot]" in n.lower() or "[bot]" in e.lower() or n.lower().endswith("bot"): bot += 1; continue
        commits.append((n.strip(), e.strip().lower(), dt))
    if not commits: return {"error": "no human commits"}
    def win(k):
        c = [x for x in commits if days(x[2]) < k]; return {"commits": len(c), "contributors": len({x[1] or x[0] for x in c})}
    people = {}
    for n, e, dt in commits:
        key = e or n.lower(); p = people.setdefault(key, {"id": hashlib.sha1(key.encode()).hexdigest()[:12], "name": n, "commits": 0, "commits_365d": 0, "first": dt, "last": dt, "months": set()})
        p["commits"] += 1; p["commits_365d"] += days(dt) < 365; p["first"] = min(p["first"], dt); p["last"] = max(p["last"], dt); p["months"].add(dt[:7])
    contrib = sorted(people.values(), key=lambda p: -p["commits"])
    for p in contrib: p["active_months"] = len(p.pop("months"))
    tot = len(commits); share = [p["commits"] / tot for p in contrib]
    half, acc = 0, 0
    for s in share:
        half += 1; acc += s
        if acc >= .5: break
    k90 = {x[1] or x[0] for x in commits if days(x[2]) < 90}; kprev = {x[1] or x[0] for x in commits if 90 <= days(x[2]) < 180}
    firsts = {k: min(x[2] for x in commits if (x[1] or x[0]) == k) for k in k90}
    daily = [0] * 371
    for x in commits:
        dd = days(x[2])
        if 0 <= dd < 371: daily[370 - dd] += 1
    months = []
    y, m = TODAY.year, TODAY.month
    for _ in range(36):
        months.append(f"{y:04d}-{m:02d}"); m -= 1
        if not m: y, m = y - 1, 12
    months.reverse()
    mc = collections.Counter(x[2][:7] for x in commits); mk = collections.defaultdict(set)
    for x in commits: mk[x[2][:7]].add(x[1] or x[0])
    tg = [t.split("\t") for t in tags.splitlines() if "\t" in t and t.split("\t")[1]]
    lower = [f.lower() for f in files]
    has = lambda rx: any(re.search(rx, f) for f in lower)
    ext = collections.Counter()
    LANG = {".ts": "TypeScript", ".tsx": "TypeScript", ".js": "JavaScript", ".py": "Python", ".go": "Go", ".rs": "Rust", ".scala": "Scala", ".java": "Java", ".daml": "Daml", ".sol": "Solidity", ".kt": "Kotlin", ".sh": "Shell", ".hs": "Haskell", ".nix": "Nix"}
    for f in lower:
        e = os.path.splitext(f)[1]
        if e in LANG: ext[LANG[e]] += 1
    dates = sorted(x[2] for x in commits)
    return {"analyzed_at": NOW, "commits_total": tot + bot, "commits_bot": bot, "first_commit": dates[0], "last_commit": dates[-1], "last_human_commit": dates[-1],
        "windows": {"7d": win(7), "30d": win(30), "90d": win(90), "365d": win(365), "all": {"commits": tot, "contributors": len(people)}},
        "commits_prev_90d": sum(1 for x in commits if 90 <= days(x[2]) < 180),
        "retention_90d": round(len(k90 & kprev) / len(kprev), 3) if kprev else None,
        "new_contributors_90d": sum(1 for k, f in firsts.items() if days(f) < 90 and not any((x[1] or x[0]) == k and days(x[2]) >= 90 for x in commits)),
        "concentration": {"top1_share": round(share[0], 3), "top3_share": round(sum(share[:3]), 3), "contributors_for_half": half},
        "monthly": [{"m": mm, "commits": mc.get(mm, 0), "contributors": len(mk.get(mm, ()))} for mm in months],
        "daily_371": daily, "contributors": contrib[:40], "contributors_total": len(people),
        "tags": {"total": len(tg), "last_365d": sum(1 for t in tg if days(t[1]) < 365),
                 "latest": {"name": tg[0][0], "date": tg[0][1], "days_ago": days(tg[0][1])} if tg else None, "recent": [{"name": t[0], "date": t[1]} for t in tg[:5]]},
        "tree": {"files": len(files), "languages_by_file_count": dict(ext.most_common(6)), "ci": has(r"^\.github/workflows/|^\.circleci/|^\.gitlab-ci|jenkinsfile"),
                 "tests": has(r"(^|/)(tests?|__tests__|spec)/|\.test\.|_test\.|\.spec\."), "readme": has(r"^readme"), "docs_dir": has(r"^docs?/"),
                 "contributing": has(r"^contributing"), "license_file": has(r"^(license|copying)"), "security_policy": has(r"(^|/)security\.md"),
                 "codeowners": has(r"codeowners$"), "dependency_bot": has(r"^\.github/dependabot|renovate\.json"), "lockfile": has(r"(package-lock\.json|yarn\.lock|pnpm-lock|cargo\.lock|poetry\.lock|go\.sum)$"),
                 "daml_project": has(r"daml\.yaml$"), "container": has(r"dockerfile|docker-compose")}}

W = {"activity": 25, "contributors": 20, "releases": 15, "responsiveness": 15, "process": 15, "docs_integration": 10}
def momentum(a, old):
    w = a["windows"]; idle = days(a["last_commit"])
    rec = max(0.0, 1 - max(0, idle - 7) / 358)
    c = {"activity": round(0.5 * min(1, math.log1p(w["90d"]["commits"]) / math.log1p(200)) + 0.25 * rec + 0.25 * min(1, math.log1p(w["365d"]["commits"]) / math.log1p(600)), 3),
         "contributors": round(0.6 * min(1, math.log1p(w["90d"]["contributors"]) / math.log1p(25)) + 0.4 * min(1, (a["concentration"]["contributors_for_half"] - 1) / 4) * (w["90d"]["contributors"] > 0), 3)}
    t = a["tags"]
    if t["last_365d"]: c["releases"] = round(min(1, 0.5 + 0.5 * min(1, t["last_365d"] / 6)) * max(0.3, 1 - t["latest"]["days_ago"] / 365), 3)
    old_c = (old or {}).get("components") or {}
    if old_c.get("responsiveness") is not None: c["responsiveness"] = old_c["responsiveness"]
    tr = a["tree"]
    c["process"] = round(sum([tr["ci"], tr["tests"], tr["lockfile"], tr["dependency_bot"] or tr["codeowners"]]) / 4, 3)
    c["docs_integration"] = round(sum([tr["readme"], tr["docs_dir"], tr["license_file"], tr["contributing"] or tr["security_policy"], tr["daml_project"]]) / 5, 3)
    cov = sum(W[k] for k in c)
    return {"score": round(sum(W[k] * v for k, v in c.items()) / cov * 100, 1), "components": c, "weight_covered": cov, "method": "momentum-1.1",
            "calculated": TODAY.isoformat(), "missing": [k for k in W if k not in c]}

def main():
    g = json.load(open(GH)); inv = json.load(open("/tmp/gh/inventory.json"))
    by = {r["full_name"].lower(): r for r in g["repos"]}
    orgs_l = {k.lower(): k for k in g["orgs"]}
    for login, v in inv.items():
        if v["status"] != "ok": continue
        key = orgs_l.get(login.lower(), login)
        o = g["orgs"].setdefault(key, {"status": "ok", "evidence": [], "scope": None, "public_nonfork_repos": None})
        o["meta"] = {"name": v["meta"]["name"], "blog": v["meta"]["blog"], "type": v["meta"]["type"], "description": v["meta"]["bio"], "public_repos": v["meta"]["public_repos"],
                     "created_at": v["meta"]["created_at"], "is_verified": None, "html_url": v["meta"]["html_url"]}
        o["repo_count"] = len(v["repos"]); o["public_nonfork_repos"] = sum(not r["fork"] for r in v["repos"])
        for pid in v["projects"]:
            if not any(e.get("project") == pid for e in o["evidence"]):
                o["evidence"].append({"project": pid, "evidence": "GitHub link on the Registry profile", "url": v["meta"]["html_url"]})
        live = [r for r in v["repos"] if not r["fork"] and not r["archived"]]
        small = len(live) <= 10
        for r in v["repos"]:
            x = by.get(r["full_name"].lower())
            if x is None:
                x = {"seed": False, "evidence": [], "projects": [], "analysis": None, "activity": None, "momentum": None, "type": "software"}
                by[r["full_name"].lower()] = x; g["repos"].append(x)
                kwm = bool(KW.search(" ".join([r["name"], r["description"] or "", " ".join(r["topics"] or [])])))
                x["canton_reference"] = kwm
                x["out_of_scope"] = None if (r["fork"] or r["archived"]) else (None if kwm or (small and (r["pushed_at"] or "") >= "2024-11") else "unrelated")
            x.update(full_name=r["full_name"], name=r["name"], org=key, description=r["description"],
                     pushed_at=r["pushed_at"], default_branch=r["default_branch"], language=r["language"], license=(r["license"] or {}).get("spdx_id"),
                     stars=r["stargazers_count"], forks=r["forks_count"], open_issues_and_prs=r["open_issues_count"], archived=r["archived"], fork=r["fork"],
                     size_kb=r["size"], topics=r["topics"] or [], has_discussions=r["has_discussions"])
            current = set(x.get("projects") or [])
            for pid in v["projects"]:
                allowed = {name.lower() for name in (v.get("project_repos", {}).get(pid) or [])}
                if allowed and r["full_name"].lower() not in allowed: current.discard(pid)
                else: current.add(pid)
            x["projects"] = sorted(current)
    todo = [x for x in g["repos"] if not x.get("fork") and not x.get("archived") and not x.get("out_of_scope")][:LIMIT]
    print("analysing", len(todo), flush=True)
    done = 0
    with ThreadPoolExecutor(WORKERS) as ex:
        for x, a in zip(todo, ex.map(lambda x: analyse(x["full_name"], x.get("default_branch")), todo)):
            if a and not a.get("error"):
                x["analysis"] = a; x["momentum"] = momentum(a, x.get("momentum")); done += 1
            elif a and a.get("error") and not x.get("analysis"): x["unavailable_reason"] = a["error"]
    for x in g["repos"]:
        a = x.get("analysis")
        if x.get("fork"): x["state"] = "fork"
        elif x.get("archived"): x["state"] = "archived"
        elif x.get("out_of_scope"): x["state"] = "out_of_scope"
        elif not a: x["state"] = "not_analysed"; x["idle_days"] = None
        else:
            x["idle_days"] = days(a["last_commit"])
            x["state"] = "active" if a["windows"]["90d"]["commits"] else "slowing" if x["idle_days"] < 365 else "dormant"
    g["generated"] = TODAY.isoformat(); g["generated_at"] = NOW; g["method"] = "momentum-1.1"
    json.dump(g, open(GH, "w"), separators=(",", ":"))
    print("analysed this run", done, "repos", len(g["repos"]), "orgs", len(g["orgs"]), "pending", sum(1 for x in todo if not os.path.exists(os.path.join(CACHE, x["full_name"].replace("/", "__") + ".json"))))
main()
