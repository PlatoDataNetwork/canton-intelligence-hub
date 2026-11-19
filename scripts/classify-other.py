#!/usr/bin/env python3
"""Give every Registry project with no category (or 'Other') the existing category that best fits,
using its tagline, roles and Showcase summary. Writes categories in place; re-run after imports."""
import json, re, sys, importlib.util, concurrent.futures as cf
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
F = ROOT / 'public/canton/data/registry.json'
spec = importlib.util.spec_from_file_location('ss', ROOT / 'scripts/showcase-summary.py'); ss = importlib.util.module_from_spec(spec); spec.loader.exec_module(ss)
raw = F.read_text(); R = json.loads(raw)
spots = {x['pid']: x for x in json.loads((ROOT / 'public/canton/research/spotlights.json').read_text())}
CATS = sorted({c for p in R['projects'] for c in (p.get('categories') or [])} - {'Other'})
todo = [p for p in R['projects'] if not p.get('categories') or p['categories'][0] == 'Other']
def desc(p):
    t = (p.get('tagline') or {}).get('text') or ''
    s = spots.get(p['id'], {}); return f"{p['name']} | roles: {', '.join(p.get('roles') or [])} | {t} | {s.get('desc','')}"[:500]
def run(batch):
    prompt = ("Classify each Canton Network company into exactly ONE category from this list, choosing the best fit:\n" + "\n".join(CATS) +
      "\n\nOutput one line per number as 'N. <category>' using the exact category text, nothing else.\n\n" + "\n".join(f"{i+1}. {desc(p)}" for i, p in enumerate(batch)))
    out = {}
    for line in ss.call_ai(prompt).splitlines():
        m = re.match(r'\s*(\d+)\.\s*(.+?)\s*$', line)
        if m and m.group(2) in CATS: out[batch[int(m.group(1)) - 1]['id']] = m.group(2)
    return out
res = {}
batches = [todo[i:i+25] for i in range(0, len(todo), 25)]
with cf.ThreadPoolExecutor(5) as ex:
    for r in ex.map(run, batches): res.update(r)
for p in todo:
    if p['id'] in res: p['categories'] = [res[p['id']]] + [c for c in (p.get('categories') or []) if c != 'Other']
compact = '\n' not in raw.strip()
F.write_text(json.dumps(R, ensure_ascii=False, separators=(',', ':')) if compact else json.dumps(R, ensure_ascii=False, indent=1))
print(len(todo), 'to classify,', len(res), 'classified')
