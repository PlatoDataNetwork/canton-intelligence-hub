import json,os,requests,re,concurrent.futures as cf
from urllib.parse import urlparse
R=json.load(open('/dev-server/public/canton/data/registry.json'))['projects']
out={}
if os.path.exists('/tmp/wp/raw.json'): out=json.load(open('/tmp/wp/raw.json'))
def go(p):
    q=f'"{p["name"]}" whitepaper OR "white paper" OR litepaper'
    try:
        r=requests.post(os.environ['AGW_URL']+'/f/websearch/search',headers={'Authorization':'Bearer '+os.environ['AGW_TOKEN']},json={'query':q,'numResults':6,'contents':{'text':{'maxCharacters':600}}},timeout=40)
        return p['id'],[{k:x.get(k) for k in('title','url','text','publishedDate')} for x in r.json().get('results',[])]
    except Exception as e: return p['id'],None
todo=[p for p in R if p['id'] not in out]
with cf.ThreadPoolExecutor(24) as ex:
    for pid,res in ex.map(go,todo[:200]):
        if res is not None: out[pid]=res
json.dump(out,open('/tmp/wp/raw.json','w'))
print(len(out),len(R))
