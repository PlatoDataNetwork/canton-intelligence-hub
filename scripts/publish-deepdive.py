"""Digital Asset deep dive: charts + article HTML + deepdives-2026.json catalog. Run: python3 scripts/publish-deepdive.py"""
import json,datetime as dt,re,math
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
import sys; sys.path.insert(0,"scripts"); from deepdive_disclosure import disclosure_html
from reportlab.lib.pagesizes import letter
from reportlab.platypus import *
from reportlab.lib.styles import getSampleStyleSheet,ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.units import inch
LIME="#c8e600"; INK="#111111"; G="#666666"
plt.rcParams.update({"font.family":"DejaVu Sans","axes.spines.top":False,"axes.spines.right":False,"axes.edgecolor":"#999","font.size":9})
R=json.load(open("public/canton/data/registry.json")); P={p["id"]:p for p in R["projects"]}
H=json.load(open("public/canton/data/canton-index-history.json"))["prices"]
def ser(k): return [(dt.datetime.fromtimestamp(t/1000,dt.UTC),v) for t,v in H[k]]
# Funding (public reports; earlier rounds approximate)
F=[("2015 Seed/A","2015",60,"Goldman Sachs, JPMorgan, ABN AMRO, Citi, ASX and others"),
   ("2016 Series B","2016",40,"IBM, Accenture, Samsung and others (reported)"),
   ("2021 Series D","2021",120,"7RIDGE, Samsung, Liberty City Ventures and others"),
   ("2025 Series E","Jun 2025",135,"DRW VC, Tradeweb (leads); Citadel Securities, Goldman Sachs, BNP Paribas, DTCC, Circle, IMC, Optiver, Virtu"),
   ("2025 Series E-II","Dec 2025",50,"BNY, Nasdaq, S&P Global, iCapital"),
   ("2026 Series F","Apr-Jul 2026",355,"a16z crypto (lead); HSBC, ADIA, Apollo, CME Ventures, Coinbase Ventures, SBI, Shinhan, SC Ventures, others")]
fig,ax=plt.subplots(figsize=(7,3));xs=[f[1] for f in F];ys=[f[2] for f in F]
ax.bar(xs,ys,color=LIME,edgecolor=INK);[ax.text(i,y+6,f"${y}M",ha="center") for i,y in enumerate(ys)]
a2=ax.twinx();c=[sum(ys[:i+1]) for i in range(len(ys))];a2.plot(xs,c,color=INK,marker="o");a2.set_ylabel("Cumulative ($M)");ax.set_ylabel("Round size ($M)")
ax.set_title("Digital Asset funding by round (reported)",loc="left",fontweight="bold");fig.tight_layout();fig.savefig("public/canton/research/img/da-c1.png",dpi=110);plt.close()
cc=ser("canton-network")
fig,ax=plt.subplots(figsize=(7,2.8));ax.plot([d for d,_ in cc],[v for _,v in cc],color=INK);ax.fill_between([d for d,_ in cc],[v for _,v in cc],color=LIME,alpha=.5)
ax.set_title("Canton Coin (CC) price, USD",loc="left",fontweight="bold");fig.autofmt_xdate();fig.tight_layout();fig.savefig("public/canton/research/img/da-c2.png",dpi=110);plt.close()
cmp={"canton-network":"Canton Coin","chainlink":"Chainlink","layerzero":"LayerZero","pyth-network":"Pyth","wormhole":"Wormhole"}
fig,ax=plt.subplots(figsize=(7,3))
for k,n in cmp.items():
  s=ser(k);b=s[0][1];ax.plot([d for d,_ in s],[v/b*100 for _,v in s],label=n,lw=2.2 if k=="canton-network" else 1,color=INK if k=="canton-network" else None)
ax.axhline(100,color="#bbb",lw=.8);ax.legend(fontsize=7,ncol=5,frameon=False);ax.set_title("Each series independently normalized to 100 (18 May 2026)",loc="left",fontweight="bold");fig.autofmt_xdate();fig.tight_layout();fig.savefig("public/canton/research/img/da-c3.png",dpi=110);plt.close()
# returns
def ret(s,days):
  end=s[-1];t=end[0]-dt.timedelta(days=days);st=min(s,key=lambda x:abs((x[0]-t).total_seconds()));return end[1]/st[1]-1
def mdd(s):
  pk=0;m=0
  for _,v in s: pk=max(pk,v);m=min(m,v/pk-1)
  return m
dr=[cc[i][1]/cc[i-1][1]-1 for i in range(1,len(cc))];vol=(sum((r-sum(dr)/len(dr))**2 for r in dr)/len(dr))**.5*math.sqrt(365)
rows=[["Asset","7d","30d","90d","Since 18 May","Max drawdown"]]
for k,n in cmp.items():
  s=ser(k);rows.append([n]+[f"{ret(s,d)*100:+.1f}%" for d in (7,30,90)]+[f"{(s[-1][1]/s[0][1]-1)*100:+.1f}%",f"{mdd(s)*100:.1f}%"])
# monthly CC
mon={};[mon.setdefault(d.strftime("%Y-%m"),[]).append(v) for d,v in cc]
mk=sorted(mon);mr=[(m,mon[m][-1]/(mon[mk[i-1]][-1] if i else mon[m][0])-1) for i,m in enumerate(mk)]
fig,ax=plt.subplots(figsize=(7,2.4));ax.bar([m for m,_ in mr],[r*100 for _,r in mr],color=[LIME if r>=0 else "#d9534f" for _,r in mr],edgecolor=INK)
ax.axhline(0,color=INK,lw=.6);ax.set_ylabel("%");ax.set_title("Canton Coin monthly returns",loc="left",fontweight="bold");fig.tight_layout();fig.savefig("public/canton/research/img/da-c4.png",dpi=110);plt.close()
# portfolio
E=[x for x in R["relationships"] if "digital-asset" in (x["a"],x["b"]) and x["kind"]!="canton_network"]
ids=[]; kinds={}
for x in E:
  o=x["b"] if x["a"]=="digital-asset" else x["a"]
  if o not in ids: ids.append(o)
  kinds.setdefault(o,[]).append(x)
import collections
kc=collections.Counter(x["kind"] for x in E)
lab={"co_announced":"Co-announced deal/project","mentioned_in_profile":"Named in profile","shares_domain":"DA product"}
fig,ax=plt.subplots(figsize=(7,2.2));ks=list(kc);ax.barh([lab.get(k,k) for k in ks],[kc[k] for k in ks],color=LIME,edgecolor=INK)
[ax.text(kc[k]+.3,i,str(kc[k]),va="center") for i,k in enumerate(ks)];ax.set_title("Mapped Digital Asset relationships by type",loc="left",fontweight="bold");fig.tight_layout();fig.savefig("public/canton/research/img/da-c5.png",dpi=110);plt.close()
def site(p):
  if p.get("website"): return p["website"]
  for l in p.get("links",[]):
    if l["type"]=="website": return l["url"]
  return f"https://canton.w3ai.io/app/registry"
def summ(p):
  t=(p.get("descriptions") or [{}])[0].get("text") or p.get("tagline") or ""
  if isinstance(t,dict): t=t.get("text") or t.get("value") or ""
  s=re.split(r"(?<=[.!?])\s",t.strip()); out=" ".join(s[:2]);return out[:420]
cat=lambda p:(p.get("categories") or ["Ecosystem"])[0]
port=[]
extra={"hqlax":("HQLAX","Luxembourg-based, CSSF-licensed collateral mobility platform for securities financing. In April 2026 Digital Asset and Broadridge took strategic minority stakes to support its migration to Canton.","https://www.hqla-x.com/","Direct strategic investment (Apr 2026)")}
for i in ids:
  p=P.get(i)
  if not p: continue
  rel="; ".join(sorted(set(lab.get(x["kind"],x["kind"]) for x in kinds[i])))
  port.append((p["name"],summ(p),site(p),rel,cat(p)))
port.sort(key=lambda r:r[0].lower())

import html as H_
from pathlib import Path
total=sum(ys)
D="November 20, 2026"; E=lambda x:H_.escape(str(x))
IMG=lambda n,alt:f'<figure style="margin:20px 0"><img src="/canton/research/img/da-c{n}.png" alt="{E(alt)}" style="width:100%;height:auto;border-radius:8px;background:#fff" loading="lazy"></figure>'
def table(rows):
  h="".join(f"<th>{E(c)}</th>" for c in rows[0]); b="".join("<tr>"+"".join(f"<td>{c}</td>" for c in r)+"</tr>" for r in rows[1:])
  return f'<div style="overflow-x:auto"><table class="rs-table" style="width:100%;border-collapse:collapse;font-size:.92em"><thead><tr>{h}</tr></thead><tbody>{b}</tbody></table></div>'
src=[("Digital Asset — Raises $135 Million to Accelerate Adoption of Canton Network (Jun 24, 2025)","https://blog.digitalasset.com/press-release/digital-asset-raises-135-million-to-accelerate-adoption-of-canton-network"),
("Digital Asset — Strategic Investments from BNY, iCapital, Nasdaq and S&P Global (Dec 4, 2025)","https://blog.digitalasset.com/press-release/digital-asset-announces-strategic-investments-from-bny-icapital-nasdaq-and-sp-global"),
("a16z — Investing in Digital Asset (Jun 2026)","https://a16zfrontier.com/posts/article/investing-in-digital-asset/"),
("Digital Asset — Adds Shinhan Financial Group and Standard Chartered to fundraise (Jul 21, 2026)","https://blog.digitalasset.com/press-release/digital-asset-expands-fundraise-with-shinhan-financial-group-and-standard-chartered"),
("SBI Holdings — Additional investment in Digital Asset (Jun 12, 2026)","https://www.sbigroup.co.jp/english/news/pdf/2026/0612_a_en.pdf"),
("HQLAX — Strategic investments from Broadridge and Digital Asset (Apr 21, 2026)","https://blog.digitalasset.com/press-release/hqlax-announces-strategic-investments-from-broadridge-and-digital-asset"),
("CB Insights — Digital Asset funding and valuation","https://www.cbinsights.com/company/digital-asset-holdings/financials"),
("Digital Asset — About and milestones","https://www.digitalasset.com/about")]
def c(*n): return "".join(f'<a href="{src[i-1][1]}">[{i}]</a>' for i in n)
o=[f'<p class="rs-byline"><em>By Canton Research · Published {D}</em></p><p class="rs-note"><em>Independent research created with the assistance of AI. Not an investment offering or advice. See the full disclosures at the end. <a href="/canton/research/decks/digital-asset-deck.pptx" download>Download the presentation deck ↓</a></em></p>']
o.append(f"<h2>Executive summary</h2><p>Digital Asset Holdings LLC, founded in New York in 2014, created the Daml smart-contract language and the Canton Network, and it remains Canton's biggest commercial sponsor and source of strategic capital. Reported funding now totals about <strong>${total}M</strong>, with roughly <strong>$540M</strong> raised since June 2025 from DRW, Tradeweb, Citadel Securities, Goldman Sachs, DTCC, BNY, Nasdaq, S&amp;P Global, HSBC and a16z crypto, which led the 2026 Series F.{c(1,2,3,4)}</p><p>Digital Asset is private, so it has no share price. To show market returns we use Canton Coin (CC), the network asset that most directly reflects Digital Asset's success, next to large Canton-linked tokens. CC has fallen sharply since May 2026 in a broad market sell-off, while institutional activity on Canton (DTCC Treasuries, J.P. Morgan deposit tokens, Euroclear collateral) has kept growing.</p><p>Our Registry maps <strong>{len(port)+1}</strong> companies with a documented Digital Asset link. We treat them as its effective portfolio: one disclosed equity stake (HQLAX) plus the institutions and builders it launches projects with. Each one has a short summary and link at the end of this report.</p>")
o.append("<h2>Company profile</h2>"+table([["Field","Detail"],["Legal name","Digital Asset Holdings LLC"],["Founded / HQ","2014 · New York, NY"],["Founders","Donald R. Wilson Jr., Sunil Hirani, Yuval Rooz (CEO), Eric Saraniecki, Shaul Kfir"],["Team","51–200 employees (public profiles)"],["Core products","Canton Network, Daml, DA Registry tokenization launchpad, Canton Utilities, app advisory and 24/7 enterprise support"],["Network role","Creator of Canton; Super Validator; co-founder of the Canton Foundation"],["Links",'<a href="https://www.digitalasset.com">digitalasset.com</a> · <a href="https://docs.digitalasset.com">Docs</a> · <a href="https://github.com/digital-asset">GitHub (49 repos)</a> · <a href="https://x.com/digitalasset">X</a>']]))
o.append("<h2>Company analysis</h2><p><strong>Positioning.</strong> Digital Asset sells private, legally certain settlement to regulated institutions. On Canton each party sees only its own part of a deal while trades still settle atomically across apps. That is the main reason banks and market utilities pick it over fully transparent public chains.</p><p><strong>Business model.</strong> Revenue comes from enterprise licences and support, DA Registry tokenization, app-building advice and Super Validator rewards paid in Canton Coin. The 2025–2026 rounds turned many of its largest customers into shareholders, so the people who distribute Canton also own part of it.</p><p><strong>Strengths.</strong> Deep ties with DTCC, Euroclear, Goldman Sachs, J.P. Morgan and Broadridge; live volume in repo and collateral; ten years of Daml tooling; and enough capital to fund ecosystem growth.</p><p><strong>Risks.</strong> Much of Canton's activity still traces back to Digital Asset relationships. A lower CC price cuts the dollar value of network rewards. Competition from Ethereum layer-2s, Avalanche and bank-run networks such as Kinexys is strong, and as a private firm it publishes little financial data.</p>")
o.append("<h2>Funding history</h2>"+IMG(1,"Digital Asset funding by round")+table([["Round","Date","Amount","Notable investors"]]+[[E(f[0]),E(f[1]),f"${f[2]}M",E(f[3])] for f in F])+f"<p><em>Sources: company press releases, SBI Holdings and CB Insights.{c(1,2,4,5,7)} Pre-2021 amounts are approximate, as reported at the time; CB Insights counts about $812M over 15 rounds.</em></p>")
o.append("<h2>Market returns: Canton Coin and peers</h2>"+IMG(2,"Canton Coin price")+IMG(3,"Normalized comparison")+table(rows)+f"<p><em>CC annualized daily volatility over the period: {vol*100:.0f}%. Each line is normalized to 100 on its own; the lines do not show any portfolio or CIPX return. Prices: CoinGecko daily closes, 18 May – 13 Nov 2026.</em></p>"+IMG(4,"Canton Coin monthly returns"))
o.append(f"<h2>Portfolio analysis</h2><p>Digital Asset rarely takes equity in other companies; its main disclosed stake is <strong>HQLAX</strong>, bought with Broadridge in April 2026.{c(6)} Its real portfolio is the network of institutions it brings onto Canton. In our data these are mostly jointly announced projects (tokenized Treasuries with DTCC, deposit tokens with J.P. Morgan, collateral mobility with Euroclear and the Industry Working Group) plus builders whose profiles name Digital Asset as partner or technology provider.</p>"+IMG(5,"Relationships by type")+"<p><strong>What it means.</strong> The portfolio leans heavily toward market infrastructure and large banks. That backs Canton's institutional story, but consumer-facing DeFi on Canton mostly grows outside Digital Asset's direct circle. Asia (SBI, JSCC, Progmat, Hanwha, Shinhan, Bithumb, Bitkub) is becoming a second hub.</p>")
pr=[["Company","Link to Digital Asset","Summary"]]
e=extra["hqlax"];pr.append([f'<strong>{e[0]}</strong><br><a href="{e[2]}">hqla-x.com</a>',e[3],E(e[1])])
for n,s_,u,r,_ in port:
  dom=re.sub(r"^https?://(www\.)?","",u).split("/")[0]; pr.append([f'<strong>{E(n)}</strong><br><a href="{E(u)}">{E(dom)}</a>',E(r),E(s_)])
o.append("<h2>Portfolio companies</h2>"+table(pr))
o.append("<h2>Sources</h2><ol>"+"".join(f'<li><a href="{u}">{E(t)}</a></li>' for t,u in src)+"</ol>")
o.append(f'<h2>About the author</h2><p><strong>Canton Research</strong></p><p><em>Prepared {D}. Relationship data comes from public directory profiles and announcements in the Canton Open Intelligence Registry.</em></p>'+disclosure_html("Digital Asset",D))
body="\n".join(o)+"\n"; Path("public/canton/research/digital-asset-deep-dive.article.html").write_text(body)
wc=len(re.sub("<[^>]+>"," ",body).split())
cat=[{"id":"digital-asset-deep-dive","title":"Digital Asset Deep Dive: The Company and Capital Behind Canton","desc":"Profile, funding history, Canton Coin returns and an analysis of Digital Asset's portfolio, with summaries and links for every linked company.","kind":"Deep Dive","sector":"Company","date":D,"author":"Canton Research","file":"research/digital-asset-deep-dive.article.html","wordCount":wc}]
cp=Path("public/canton/research/deepdives-2026.json"); ex=[x for x in (json.loads(cp.read_text()) if cp.exists() else []) if x["id"]!=cat[0]["id"]]; cp.write_text(json.dumps(cat+ex,indent=2)+"\n"); print("ok",len(port),wc)
