"""Company deep dives from research files scripts/deepdives/<id>.json (+ Canton people from _people.json, LinkedIn links only).
Run: python3 scripts/publish-company-deepdive.py <id> [<id> ...]   (or --all). Writes article HTML, charts, share card and upserts deepdives-2026.json."""
import json,re,sys,textwrap,html as H_
from pathlib import Path
sys.path.insert(0,"scripts"); from deepdive_disclosure import disclosure_html
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
from deepdive_chart_style import LIME,FG
from PIL import Image,ImageDraw,ImageFont
E=lambda x:H_.escape(str(x)); IMGD="public/canton/research/img/"; DD=Path("scripts/deepdives")
PEOPLE=json.load(open(DD/"_people.json"))
ROLE=lambda a:("Foundation board" if "board" in a.lower() else "Tech & Ops Committee" if "tech & ops" in a.lower() else "Tokenomics Committee" if "tokenomics" in a.lower() else "Working groups (SIGs)" if "sig" in a.lower() else "Other")
def table(rows):
  h="".join(f"<th>{E(c)}</th>" for c in rows[0]); b="".join("<tr>"+"".join(f"<td>{c}</td>" for c in r)+"</tr>" for r in rows[1:])
  return f'<div style="overflow-x:auto"><table class="rs-table" style="width:100%;border-collapse:collapse;font-size:.92em"><thead><tr>{h}</tr></thead><tbody>{b}</tbody></table></div>'
def build(i):
  d=json.load(open(DD/f"{i}.json")); src=d["sources"]; pp=PEOPLE.get(i,{"people":[]})["people"]
  def fmt(t):  # escape, then turn [n] into source links and **x** into bold
    t=E(t); t=re.sub(r"\*\*(.+?)\*\*",r"<strong>\1</strong>",t)
    return re.sub(r"\[(\d+)\]",lambda m:f'<a href="{E(src[int(m.group(1))-1][1])}">[{m.group(1)}]</a>' if 0<int(m.group(1))<=len(src) else "",t)
  P=lambda ps:"".join(f"<p>{fmt(p)}</p>" for p in ps)
  n=0; imgs=[]
  def chart(title,bars,unit=""):
    nonlocal n; n+=1; fig,ax=plt.subplots(figsize=(7,2.8)); L=[b[0] for b in bars]; V=[float(b[1]) for b in bars]
    if len(bars)>5 or max(len(x) for x in L)>14:
      ax.grid(axis="x");ax.grid(axis="y",visible=False);ax.barh(L[::-1],V[::-1],color=LIME,edgecolor="none");[ax.text(v,k,f" {v:g}{unit}",va="center",color=FG) for k,v in enumerate(V[::-1])]
    else:
      ax.bar(L,V,color=LIME,edgecolor="none");[ax.text(k,v,f"{v:g}{unit}",ha="center",va="bottom",color=FG) for k,v in enumerate(V)]
    ax.set_title(title,loc="left",fontweight="bold");fig.tight_layout();fig.savefig(IMGD+f"{i}-c{n}.png",dpi=110);plt.close()
    return f'<figure style="margin:20px 0"><img src="/canton/research/img/{i}-c{n}.png?v=1" alt="{E(title)}" style="width:100%;height:auto;border-radius:8px;background:#0a0a0a" loading="lazy"></figure>'
  D=d.get("date","November 26, 2026"); T=d.get("time","4:30 AM")
  o=[f'<p class="rs-byline">By Infiniti Canton Research · Published {D}, {T} EST</p>\n<h2>Disclaimer</h2><p>Independent research created with the assistance of AI. Not an investment offering or financial advice. Figures, companies and dates come from public sources and may have changed or contain errors, so check the originals. See the full disclosures at the end.</p>']
  o.append("<h2>Executive summary</h2>"+P(d["summary"]))
  o.append("<h2>Company profile</h2>"+table([["Field","Detail"]]+[[E(a),fmt(b)] for a,b in d["profile"]]))
  cp=""
  if pp:
    cnt={}
    for x in pp: cnt[ROLE(x["affiliation"])]=cnt.get(ROLE(x["affiliation"]),0)+1
    cp=(chart(f"{d['name']} people in Canton governance and working groups ({len(pp)})",sorted(cnt.items(),key=lambda x:-x[1])) if len(cnt)>1 or len(pp)>1 else "")
    cp+=table([["Person","Canton role"]]+[[(f'<a href="{E(x["linkedin"])}">{E(x["name"])}</a>' if x["linkedin"].startswith("https://www.linkedin.com/") or x["linkedin"].startswith("https://linkedin.com/") else E(x["name"])),E(x["affiliation"]+(" · "+x["sigs"] if x["sigs"] else ""))] for x in pp])
  o.append("<h2>The relationship with Canton</h2>"+P(d["canton"])+cp)
  b=P(d["business"]); 
  if d.get("chart"): b=chart(d["chart"]["title"],d["chart"]["bars"],d["chart"].get("unit",""))+b
  o.append("<h2>The business</h2>"+b)
  o.append("<h2>The technology</h2>"+P(d["technology"])+(table([["Product","What it does"]]+[[E(a),fmt(c)] for a,c in d["products"]]) if d.get("products") else ""))
  if d.get("partners"): o.append("<h2>Partners</h2>"+P(d["partners"].get("intro",[]))+(table([["Partner","Relationship"]]+[[f"<strong>{E(a)}</strong>",fmt(c)] for a,c in d["partners"]["rows"]]) if d["partners"].get("rows") else ""))
  o.append("<h2>The people</h2>"+P(d.get("people_intro",[]))+(table([["Name","Role"]]+[[E(a),E(c)] for a,c in d["leaders"]]) if d.get("leaders") else ""))
  a=d["analysis"]; o.append(f"<h2>Analysis</h2><p><strong>Strengths.</strong> {fmt(a['strengths'])}</p><p><strong>Risks.</strong> {fmt(a['risks'])}</p><p><strong>What to watch.</strong> {fmt(a['watch'])}</p>")
  o.append("<h2>Sources</h2><ol>"+"".join(f'<li><a href="{E(u)}">{E(t)}</a></li>' for t,u in src)+"</ol>")
  o.append(f'<h2>About the author</h2><p><strong>Canton Research</strong></p><p><em>Prepared {D} from {E(d["name"])}’s public materials, Canton governance records and public announcements.</em></p>'+disclosure_html(d["name"],D))
  body="\n".join(o)+"\n"; aid=f"{i}-deep-dive"; Path(f"public/canton/research/{aid}.article.html").write_text(body)
  wc=len(re.sub("<[^>]+>"," ",body).split())
  f=lambda w,s:ImageFont.truetype(f"scripts/fonts/Inter-{w}.ttf",s)
  im=Image.new("RGB",(1200,630),"#0a0a0a");g=ImageDraw.Draw(im);g.rectangle([0,0,1200,8],fill="#e6ff6a")
  g.text((72,70),"INFINITI CANTON RESEARCH · DEEP DIVE",font=f("SemiBold",26),fill="#e6ff6a"); y=140
  for ln in textwrap.wrap(d["name"],22)[:2]: g.text((72,y),ln,font=f("SemiBold",76),fill="#ffffff"); y+=88
  for ln in textwrap.wrap(d["tagline"],40)[:3]: g.text((72,y+10),ln,font=f("Regular",40),fill="#bdbdbd"); y+=52
  g.text((72,540),d.get("og_sub","Canton relationship, business, technology, people"),font=f("Regular",26),fill="#8a8a8a"); g.text((72,578),"canton.w3ai.io",font=f("SemiBold",26),fill="#e6ff6a")
  im.save(f"public/canton/research/og/{aid}.png",optimize=True)
  item={"id":aid,"title":f"{d['name']}: {d['tagline']}","desc":d["desc"],"kind":"Infiniti Deep Dive","sector":d.get("sector","Ecosystem"),"date":D,"author":"Infiniti Research","file":f"research/{aid}.article.html","wordCount":wc,"time":T}
  cp_=Path("public/canton/research/deepdives-2026.json"); ex=[x for x in json.loads(cp_.read_text()) if x["id"]!=aid]; cp_.write_text(json.dumps([item]+ex,indent=2)+"\n")
  print("ok",aid,wc)
ids=[p.stem for p in sorted(DD.glob("*.json")) if not p.stem.startswith("_")] if "--all" in sys.argv else sys.argv[1:]
for i in ids: build(i)
