import json,re
from urllib.parse import urlparse
R={p['id']:p for p in json.load(open('/dev-server/public/canton/data/registry.json'))['projects']}
raw=json.load(open('/tmp/wp/raw.json'))
KW=re.compile(r'white[\s_-]?paper|litepaper|lightpaper|yellow[\s_-]?paper',re.I)
BAD=re.compile(r'linkedin|twitter|x\.com|youtube|reddit|facebook|medium\.com/tag|coinmarketcap|coingecko|scribd|slideshare',re.I)
def root(h): h=h.lower().removeprefix('www.'); return '.'.join(h.split('.')[-2:])
lib=[]
for pid,res in raw.items():
    p=R[pid]; dom=root(p.get('domain') or urlparse(p.get('website') or '').netloc or 'zzz')
    toks=[t for t in re.findall(r'[a-z0-9]+',p['name'].lower()) if len(t)>2 and t not in('the','network','labs','protocol','capital','group','finance','digital','foundation')]
    seen=set()
    for x in res:
        u=x['url'] or '';t=x['title'] or ''
        if BAD.search(u) or not KW.search(u+' '+t): continue
        h=root(urlparse(u).netloc)
        own = h==dom
        named = toks and any(k in (u+t).lower() for k in toks)
        if not(own or (named and 'github' in h)): continue
        key=u.split('#')[0].rstrip('/')
        if key in seen: continue
        seen.add(key)
        txt=re.sub(r'\s+',' ',x.get('text') or '').strip()
        lib.append({'pid':pid,'company':p['name'],'title':t.strip()[:140] or 'Whitepaper','url':u,'host':urlparse(u).netloc.removeprefix('www.'),'official':own,'pdf':u.lower().split('?')[0].endswith('.pdf'),'date':(x.get('publishedDate') or '')[:10],'snippet':txt[:260],'category':(p.get('categories') or [''])[0] if isinstance((p.get('categories') or [''])[0],str) else ''})
        if len([l for l in lib if l['pid']==pid])>=3: break
# merge existing curated
old=json.load(open('/dev-server/public/canton/data/whitepapers.json'))['projects']
have={l['url'].rstrip('/') for l in lib}
for pid,v in old.items():
    if pid not in R: continue
    for x in v:
        if x['url'].rstrip('/') in have: continue
        lib.append({'pid':pid,'company':R[pid]['name'],'title':x['label'][:140] if x['label'] not in('docs',) else R[pid]['name']+' whitepaper','url':x['url'],'host':urlparse(x['url']).netloc.removeprefix('www.'),'official':True,'pdf':x['url'].lower().endswith('.pdf'),'date':'','snippet':'','category':(R[pid].get('categories') or [''])[0],'kind':x['kind']})
print(len(lib),len({l['pid'] for l in lib}))
json.dump(lib,open('/tmp/wp/lib.json','w'),indent=1)
import random
for l in random.sample(lib,15): print(l['company'],'|',l['title'][:60],'|',l['url'][:80])
print(json.dumps(R['7ridge'].get('categories'))[:100])
