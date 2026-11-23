"""Builds the Infiniti feed source list from the uploaded spreadsheet.
Usage: python3 scripts/infiniti-sources.py <xlsx>  -> src/data/infiniti-sources.json + public copy + SQL seed in /tmp."""
import json, re, sys, hashlib
import pandas as pd
from urllib.parse import urlparse
from io import StringIO
df = pd.read_excel(sys.argv[1]) if sys.argv[1].endswith('.xlsx') else pd.read_html(StringIO(open(sys.argv[1]).read()), header=0)[0]
seen, out = set(), []
for _, r in df.iterrows():
    name, url = str(r.iloc[0]).strip(), str(r.iloc[1]).strip()
    if not name or name == 'nan' or not url.startswith('http'): continue
    host = urlparse(url).hostname.lower().removeprefix('www.')
    gh = host == 'github.com'
    key = url.rstrip('/').lower() if gh else host
    if key in seen: continue
    seen.add(key); out.append({'name': name, 'url': url.rstrip('/'), 'host': host, 'kind': 'github' if gh else 'web'})
out.sort(key=lambda s: s['name'].lower())
for p in ('src/data/infiniti-sources.json', 'public/canton/data/infiniti-sources.json'):
    json.dump(out, open(p, 'w'), separators=(',', ':'))
q = lambda s: "'" + s.replace("'", "''") + "'"
rows = ",".join(f"({q('inf-' + re.sub(r'[^a-z0-9]+', '-', s['host']))},{q(s['name'])},{q(s['url'])},'P1','infiniti')" for s in out if s['kind'] == 'web')
open('/tmp/inf.sql', 'w').write(f"insert into public.intel_sources (id,name,website,priority,category) values {rows} on conflict (id) do nothing;")
print(len(out), len(df))
