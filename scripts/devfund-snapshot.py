"""Refresh the public SIG evidence catalog; retain prior snapshot on source failure."""
import json, time, re
from pathlib import Path
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
from urllib.request import urlopen, Request
from html import unescape
ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://forum.canton.network'
def read(path):
    for attempt in range(3):
        try:
            with urlopen(Request(BASE + path, headers={'User-Agent': 'CantonSignals research snapshot'}), timeout=20) as r:
                return json.load(r)
        except Exception:
            if attempt == 2: raise
            time.sleep(2 + attempt)
categories = {c['id']: c for c in read('/site.json')['categories'] if c.get('parent_category_id') == 62 or c['id'] == 62}
topics = {}
page = 0
while page < 20:
    data = read('/c/sigs/62.json?page=' + str(page))['topic_list']
    rows = data.get('topics', [])
    if not rows: break
    for t in rows:
        if t.get('category_id') in categories and not t['title'].startswith('About the '): topics[t['id']] = t
    if not data.get('more_topics_url'): break
    page += 1

def build(t):
    detail = read('/t/' + str(t['id']) + '.json')
    posts = detail.get('post_stream', {}).get('posts', [])
    html = '\n'.join(p.get('cooked', '') for p in posts)
    links = sorted(set(unescape(u) for u in re.findall(r'href=[\"\'](https?://[^\"\']+)', html)))
    links = [u for u in links if u.startswith('https://') and len(u) < 1000]
    text = unescape(re.sub('<[^>]+>', ' ', posts[0].get('cooked', '') if posts else ''))
    text = re.sub(r'\s+', ' ', text).strip()
    return dict(id=t['id'], title=t['title'], sig=categories[t['category_id']]['name'].replace('#sig-', '').replace('-', ' ').title(), url=BASE+'/t/'+t['slug']+'/'+str(t['id']), summary=text[:650].rsplit(' ',1)[0], replies=t.get('reply_count',0), views=t.get('views',0), likes=t.get('like_count',0), updatedAt=t.get('last_posted_at'), createdAt=t['created_at'], closed=t.get('closed',False), github=[u for u in links if u.startswith('https://github.com/')], canton=[u for u in links if re.match(r'https://(?:[^/]+\.)?(?:canton\.network|canton\.foundation)/',u)], links=links)
with ThreadPoolExecutor(max_workers=2) as pool:
    rows = list(pool.map(build, topics.values()))
out=dict(capturedAt=datetime.now(timezone.utc).isoformat(), source=BASE+'/c/sigs/62', groups=[dict(id=c['id'],name=c['name'].replace('#sig-','').replace('-',' ').title(),url=BASE+'/c/'+c['slug']+'/'+str(c['id'])) for c in categories.values() if c['id'] != 62], topics=rows)
(ROOT/'public/canton/data/devfund-forum.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print('Saved',len(rows),'SIG discussions across',len(out['groups']),'groups')
