"""Match GitHub accounts (canton-signals-sandbox export) to existing directory developers.

Rules (Amjad, 2026-12-10):
  1. the account login equals an existing developer's name or aka (case-insensitive); or
  2. the account's GitHub display name equals an existing developer's name (case-insensitive,
     trimmed) AND they share at least one repository (case-insensitive).
A matched account is never added a second time; the existing developer keeps its id and is
enriched with the login. When several accounts match one developer, the login match wins,
then the account with the most tracked contributions.
Tested by scripts/test_developers_match.py (python3 -m unittest scripts/test_developers_match.py).
"""


def _norm(s):
    return (s or '').strip().lower()


def match_accounts(existing, accounts):
    """existing: [{id, name, aka, commits, repos: [[repo, ...], ...]}]; accounts: export rows.
    Returns (enrich: {dev_id: account}, matched: {login_lower: dev_id}, new: [account])."""
    by_alias, by_name = {}, {}
    for d in sorted(existing, key=lambda d: -d.get('commits', 0)):  # ties go to the bigger profile
        for n in [d['name'], *d.get('aka', [])]:
            by_alias.setdefault(_norm(n), d)
        by_name.setdefault(_norm(d['name']), []).append(d)
    repos_of = {d['id']: {_norm(r[0]) for r in d.get('repos', [])} for d in existing}
    matched, how, new = {}, {}, []
    for a in accounts:
        login = _norm(a['github_login'])
        d = by_alias.get(login)
        kind = 'login'
        if d is None:
            name = _norm(a.get('name'))
            shared = {_norm(r) for r in a.get('repos') or []}
            d = next((x for x in by_name.get(name, []) if repos_of[x['id']] & shared), None) if name else None
            kind = 'name'
        if d is None:
            new.append(a)
            continue
        matched[login] = d['id']
        how.setdefault(d['id'], []).append((kind, a))
    enrich = {}
    for dev_id, hits in how.items():
        hits.sort(key=lambda h: (h[0] != 'login', -(h[1].get('contributions') or 0), _norm(h[1]['github_login'])))
        enrich[dev_id] = hits[0][1]
    return enrich, matched, new
