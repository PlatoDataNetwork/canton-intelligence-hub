import json,re,os
import hashlib
res=json.load(open('res.json')); A=json.load(open('assets.json'))
for r in res:
  if r['pdf_path']: r['sha']=hashlib.sha1(open(r['pdf_path'],'rb').read()).hexdigest()
def slug(s): return re.sub(r'-+','-',re.sub(r'[^a-z0-9]+','-',s.lower())).strip('-')[:80]
seen=set(); items=[]; D='/dev-server/public/canton/data/wp/'
for f in os.listdir(D): os.remove(D+f)
for r in res:
  key=r.get('sha') or r['url']
  if key in seen: continue
  seen.add(key)
  s=slug(r['company']+' '+r['title']); b=s;i=2
  while s in {x['slug'] for x in items}: s=f'{b}-{i}';i+=1
  body=[]; n=0
  for p in r['body']:
    if n>120000: break
    body.append(p); n+=len(p)
  desc=r['desc']
  good=[p for p in body if len(p)>140 and not p.startswith('## ') and not re.search(r'[{}<>]|function|var ',p)]
  if (not desc or re.search(r'[{}<>]',desc)) and good: desc=good[0][:230].rsplit(' ',1)[0]
  # summaries always end with a single full stop, never an ellipsis
  desc=re.sub(r'[\s.,;:…]+$','',(desc or '').strip())
  if desc: desc=desc+'.'
  it=dict(slug=s,pid=r['pid'],company=r['company'],title=r['title'],url=r['url'],host=r['host'],kind=r['kind'],category=r['category'],desc=desc,
    pdf=A[r['sha']]['url'] if r.get('sha') else None,text=bool(body),truncated=n<sum(map(len,r['body'])))
  if body: json.dump({'paras':body},open(D+s+'.json','w'),ensure_ascii=False)
  items.append(it)
items.sort(key=lambda x:(x['pid']!='canton',not x['text'],x['company'].lower()))
json.dump({'generated':'2026-11-13','items':items},open('/dev-server/public/canton/data/whitepaper-library.json','w'),ensure_ascii=False,indent=0)
json.dump(A,open('/dev-server/scripts/whitepaper-assets.json','w'),indent=1)
os.system('python3 /dev-server/scripts/whitepaper-files.py')  # keep the same-origin download route's allow-list in sync
import collections;print(len(items),collections.Counter((x['text'],bool(x['pdf'])) for x in items),len(set(x['pid'] for x in items)))
