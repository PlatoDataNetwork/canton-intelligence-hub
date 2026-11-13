import json,re,subprocess,hashlib,os,urllib.parse,concurrent.futures as cf
from bs4 import BeautifulSoup
lib=json.load(open('/dev-server/public/canton/data/whitepaper-library.json'))['items']
dl={x['url']:x for x in json.load(open('dl.json'))}; found=json.load(open('found.json'))
CAN=[("Canton Network White Paper","https://www.canton.network/hubfs/Canton/Canton%20Network%20-%20White%20Paper.pdf"),
("Canton: A Daml-based Ledger Interoperability Protocol","https://www.canton.network/hubfs/Canton/canton-whitepaper.pdf"),
("Canton Coin: A Canton-Network-native Payment Application","https://www.canton.network/hubfs/Canton%20Network%20Files/Documents%20(whitepapers%2C%20etc...)/Canton%20Coin_%20A%20Canton-Network-native%20payment%20application.pdf"),
("Canton Coin: A Responsible Approach to Digital Tokens","https://www.canton.network/hubfs/Canton%20Coin%20A%20Responsible%20Approach%20to%20Digital%20Tokens.pdf"),
("Canton Coin MiCA White Paper","https://www.canton.network/hubfs/Canton%20Network%20Files/whitepapers/Canton%20Coin%20%20-%20MiCA%20Whitepaper.pdf"),
("Polyglot Canton White Paper","https://www.canton.network/hubfs/Canton%20Network%20Files/whitepapers/Polyglot_Canton_Whitepaper_11_02_25.pdf"),
("The Case for Canton","https://www.canton.network/hubfs/Canton%20Network%20Files/whitepapers/The%20Case%20for%20Canton.pdf")]
def fetch(u):
  h=hashlib.md5(u.encode()).hexdigest()[:10]; p='raw/'+h
  if not os.path.exists(p) or os.path.getsize(p)==0:
    subprocess.run(['curl','-sSL','--max-time','60','-A','Mozilla/5.0','-o',p,u])
  return p
ispdf=lambda p: os.path.exists(p) and open(p,'rb').read(5)==b'%PDF-'
def paras(t):
  t=t.replace('\f','\n\n'); out=[]
  for b in re.split(r'\n\s*\n',t):
    s=re.sub(r'-\n(?=[a-z])','',b); s=re.sub(r'\s*\n\s*',' ',s).strip()
    if len(s)<3 or re.fullmatch(r'[\d\s\.|/ivxIVX-]+',s): continue
    out.append(s)
  return out
def pdftext(p):
  r=subprocess.run(['pdftotext','-enc','UTF-8',p,'-'],capture_output=True,text=True,errors='ignore'); return paras(r.stdout)
def htmltext(p):
  s=BeautifulSoup(open(p,errors='ignore').read(),'lxml')
  for t in s(['script','style','nav','header','footer','aside','form','noscript','svg']): t.decompose()
  m=s.find('article') or s.find('main') or s.body or s
  out=[]
  for e in m.find_all(['h1','h2','h3','h4','p','li']):
    x=re.sub(r'\s+',' ',e.get_text(' ')).strip()
    if len(x)>2 and (e.name[0]=='h' or len(x)>30): out.append(('## ' if e.name[0]=='h' else '')+x)
  return list(dict.fromkeys(out))
def dom(u): return '.'.join(urllib.parse.urlparse(u).netloc.split('.')[-2:])
def proc(x):
  u=x['url']; p=fetch(u); pdf=None
  if ispdf(p): pdf=(u,p)
  else:
    h=hashlib.md5(u.encode()).hexdigest()[:10]
    for c in found.get(h,[]):
      if re.search(r'white.?paper|litepaper',urllib.parse.unquote(c),re.I) and (dom(c)==dom(u) or 'github.com' in c):
        c2=re.sub(r'github\.com/([^/]+/[^/]+)/blob/','raw.githubusercontent.com/\\1/',c); q=fetch(c2)
        if ispdf(q): pdf=(c,q); break
  if pdf: body=pdftext(pdf[1]); src='pdf'
  elif os.path.exists(p) and os.path.getsize(p)>0 and dl.get(u,{}).get('res','200').startswith('200'): body=htmltext(p); src='web'
  else: body=[]; src='none'
  chars=sum(map(len,body))
  if chars<1200: body=[]; src='none' if not pdf else src
  return dict(x,pdf_src=pdf[0] if pdf else None,pdf_path=pdf[1] if pdf else None,body=body,src=src,chars=chars)
items=[dict(pid='canton',company='Canton Network',title=t,url=u,host='canton.network',kind='Whitepaper',category='Canton',date='',desc='') for t,u in CAN]+[x for x in lib if x['kind']!='Library']
with cf.ThreadPoolExecutor(16) as ex: res=list(ex.map(proc,items))
json.dump(res,open('res.json','w'))
import collections; print(collections.Counter(r['src']+('+pdf' if r['pdf_path'] else '')+('+text' if r['body'] else '') for r in res))
print(sum(os.path.getsize(r['pdf_path']) for r in res if r['pdf_path'])/1e6,'MB')
