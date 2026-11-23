"""Writes src/research/github-canton-repos.json: repos with Canton evidence (seed org, Canton reference in code, or Canton/Daml/Splice in name/description/topics). GitHub Signals are limited to this list."""
import json, re
T = lambda v: str(v) == 'True'
rx = re.compile(r'canton|daml|splice', re.I)
g = json.load(open('public/canton/data/github.json'))
out = sorted({r['full_name'].lower() for r in g['repos'] if not T(r.get('archived')) and (T(r.get('seed')) or T(r.get('canton_reference')) or rx.search(' '.join(str(r.get(k) or '') for k in ('name', 'description', 'topics'))))})
json.dump(out, open('src/research/github-canton-repos.json', 'w'))
print(len(out), 'Canton repositories')
