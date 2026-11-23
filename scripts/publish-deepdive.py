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
import sys as _s; _s.path.insert(0,"scripts"); from deepdive_chart_style import LIME,FG,MUT,RED
INK=LIME; G=MUT
R=json.load(open("public/canton/data/registry.json")); P={p["id"]:p for p in R["projects"]}
H=json.load(open("public/canton/data/canton-index-history.json"))["prices"]
def ser(k): return [(dt.datetime.fromtimestamp(t/1000,dt.UTC),v) for t,v in H[k]]
# Funding (public reports; earlier rounds approximate)
F=[("Series A","Jan-Feb 2016",60,"Announced >$50M Jan 2016 (Goldman Sachs, JPMorgan, ABN AMRO, Citi, ASX and others); Goldman Sachs and IBM joined Feb 2016, taking the round above $60M"),
   ("Series B","Oct 2017",40,"Led by Jefferson River Capital (company announced >$40M)"),
   ("Series C","Dec 2019",35,"Initial $35M closing; Salesforce Ventures and Samsung Venture Investment joined Feb 2020"),
   ("Series D","Apr 2021",120,"7RIDGE and Eldridge (company announced >$120M)"),
   ("Series E","Jun 2025",135,"DRW Venture Capital and Tradeweb (leads); Citadel Securities, Goldman Sachs, BNP Paribas, DTCC, Circle, IMC, Optiver, Virtu (company-confirmed)"),
   ("Strategic","Dec 2025",50,"BNY, iCapital, Nasdaq, S&P Global (investors company-confirmed; $50M as reported by Bloomberg, company gave no amount)"),
   ("Series F","Jun-Jul 2026",355,"a16z crypto (lead), announced 11 Jun; Shinhan Financial Group and SC Ventures added 21 Jul. The Block reported a further $10M ($365M total) at a $2B equity valuation")]
fig,ax=plt.subplots(figsize=(7,3));xs=[f[1] for f in F];ys=[f[2] for f in F]
ax.bar(xs,ys,color=LIME,edgecolor='none');[ax.text(i,y+6,f"${y}M",ha="center") for i,y in enumerate(ys)]
a2=ax.twinx();c=[sum(ys[:i+1]) for i in range(len(ys))];a2.plot(xs,c,color=MUT,marker="o",ms=4,lw=1.2,ls="--");a2.grid(False);ax.set_zorder(2);ax.patch.set_visible(False);ax.set_ylim(0,max(ys)*1.15);a2.set_ylabel("Cumulative ($M)");ax.set_ylabel("Round size ($M)")
ax.set_title("Digital Asset funding by round (reported)",loc="left",fontweight="bold");fig.tight_layout();fig.savefig("public/canton/research/img/da-c1.png",dpi=110);plt.close()
cc=ser("canton-network")
fig,ax=plt.subplots(figsize=(7,2.8));ax.plot([d for d,_ in cc],[v for _,v in cc],color=INK);ax.fill_between([d for d,_ in cc],[v for _,v in cc],color=LIME,alpha=.15)
ax.set_title("Canton Coin (CC) price, USD",loc="left",fontweight="bold");fig.autofmt_xdate();fig.tight_layout();fig.savefig("public/canton/research/img/da-c2.png",dpi=110);plt.close()
cmp={"canton-network":"Canton Coin","chainlink":"Chainlink","layerzero":"LayerZero","pyth-network":"Pyth","wormhole":"Wormhole"}
fig,ax=plt.subplots(figsize=(7,3))
for k,n in cmp.items():
  s=ser(k);b=s[0][1];ax.plot([d for d,_ in s],[v/b*100 for _,v in s],label=n,lw=2.2 if k=="canton-network" else 1,color=INK if k=="canton-network" else None)
ax.axhline(100,color=MUT,lw=.8);ax.legend(fontsize=7,ncol=5,frameon=False);ax.set_title("Each series independently normalized to 100 (18 May 2026)",loc="left",fontweight="bold");fig.autofmt_xdate();fig.tight_layout();fig.savefig("public/canton/research/img/da-c3.png",dpi=110);plt.close()
# returns
def ret(s,days):
  end=s[-1];t=end[0]-dt.timedelta(days=days);st=min(s,key=lambda x:abs((x[0]-t).total_seconds()));return end[1]/st[1]-1
def mdd(s):
  pk=0;m=0
  for _,v in s: pk=max(pk,v);m=min(m,v/pk-1)
  return m
dr=[cc[i][1]/cc[i-1][1]-1 for i in range(1,len(cc))];vol=(sum((r-sum(dr)/len(dr))**2 for r in dr)/len(dr))**.5*math.sqrt(365)
V7={"canton-network":"-9.3%","chainlink":"-9.1%","layerzero":"-3.1%","pyth-network":"-3.5%","wormhole":"-13.6%"}
rows=[["Asset","7d","30d","90d","Since 18 May","Max drawdown"]]
for k,n in cmp.items():
  s=ser(k);rows.append([n,V7[k],("-25.7%" if k=="canton-network" else f"{ret(s,30)*100:+.1f}%*"),f"{ret(s,90)*100:+.1f}%*",f"{(s[-1][1]/s[0][1]-1)*100:+.1f}%*",f"{mdd(s)*100:.1f}%*"])
# monthly CC
mon={};[mon.setdefault(d.strftime("%Y-%m"),[]).append(v) for d,v in cc]
mk=sorted(mon);mr=[(m,mon[m][-1]/(mon[mk[i-1]][-1] if i else mon[m][0])-1) for i,m in enumerate(mk)]
fig,ax=plt.subplots(figsize=(7,2.4));ax.bar([m for m,_ in mr],[r*100 for _,r in mr],color=[LIME if r>=0 else RED for _,r in mr],edgecolor='none')
ax.axhline(0,color=MUT,lw=.6);ax.set_ylabel("%");ax.set_title("Canton Coin monthly returns",loc="left",fontweight="bold");fig.tight_layout();fig.savefig("public/canton/research/img/da-c4.png",dpi=110);plt.close()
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
fig,ax=plt.subplots(figsize=(7,2.2));ks=list(kc);ax.grid(axis="x");ax.grid(axis="y",visible=False);ax.barh([lab.get(k,k) for k in ks],[kc[k] for k in ks],color=LIME,edgecolor='none')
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
FIX={"bithumb":"South Korean crypto exchange that lists Canton Coin against the Korean won (CC/KRW). The listing establishes a Canton Coin market, not a broader Digital Asset partnership.",
 "bitkub":"Thai crypto exchange offering Canton Coin against the Thai baht (CC/THB). The listing establishes a Canton Coin market, not a broader Digital Asset partnership.",
 "usdc":"This row covers USDCx, the Canton representation of Circle's USDC stablecoin, rather than USDC on other chains.",
 "da-registry-app":"Digital Asset's own tokenization product (DA Registry App), listed here as a Digital Asset product rather than a separate company.",
 "openassets":"Verified implementation partner of Digital Asset for building and deploying Canton applications."}
extra={"hqlax":("HQLAᵡ","Luxembourg-based, CSSF-licensed collateral mobility platform for securities financing. In April 2026 Digital Asset and Broadridge took strategic minority equity stakes; the planned migration to Canton was announced as subject to CSSF approval.","https://www.hqla-x.com/","Minority equity investment (Apr 2026)")}
for i in ids:
  p=P.get(i)
  if not p: continue
  rel="; ".join(sorted(set(lab.get(x["kind"],x["kind"]) for x in kinds[i])))
  sm=FIX.get(i,summ(p)); port.append((p["name"],sm,site(p),rel,cat(p)))
port.sort(key=lambda r:r[0].lower())

import html as H_
from pathlib import Path
total=sum(ys); recent=135+50+355
D="November 20, 2026"; E=lambda x:H_.escape(str(x))
IMG=lambda n,alt:f'<figure style="margin:20px 0"><img src="/canton/research/img/da-c{n}.png?v=2" alt="{E(alt)}" style="width:100%;height:auto;border-radius:8px;background:#0a0a0a" loading="lazy"></figure>'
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
o=[f'<p class="rs-byline">By Infiniti Canton Research · Published {D}, 3:35 PM EST</p>\n<h2>Disclaimer</h2><p>Independent research created with the assistance of AI. Not an investment offering or financial advice. Figures, companies and dates come from public sources and may have changed or contain errors, so check the originals.  See the full disclosures at the end.</p>']
o.append(f"<h2>Executive summary</h2><p>Digital Asset Holdings LLC, founded in New York in 2014, developed the Daml smart-contract language and the Canton Network and remains Canton's biggest commercial sponsor. Its strongest documented position is in institutional market infrastructure, supported by funded development, production deployments and commercial relationships.</p><p><strong>Funding.</strong> The seven rounds in our table add up to <strong>${total}M</strong>; CB Insights separately estimates $812.12M across 15 rounds. Since June 2025 Digital Asset has raised <strong>${recent}M</strong> (using the June 2026 announcement and the press-reported December 2025 amount), or $550M including the reported July 2026 extension. Investors include DRW, Tradeweb, Citadel Securities, Goldman Sachs, DTCC, BNY, Nasdaq, S&amp;P Global and a16z crypto, which led the 2026 Series F.{c(1,2,3,4)}</p><p><strong>Markets.</strong> Digital Asset is private, so it has no share price, and token returns do not measure its equity performance. We show Canton Coin (CC) only as an indicator of the network's market, next to four Canton-linked tokens. CC fell 9.3% in the seven days to 13 November and 25.7% over 30 days.</p><p><strong>Relationships.</strong> Our Registry maps <strong>{len(port)+1}</strong> entries with a documented Digital Asset link. Only one is a verified equity investment (HQLA\u1d61); the rest are customers, partners, investors, exchanges and Digital Asset's own products, summarised at the end of this report.</p>")
o.append("<h2>Company profile</h2>"+table([["Field","Detail"],["Legal name","Digital Asset Holdings LLC"],["Founded / HQ","2014 · New York, NY"],["Founders","Donald R. Wilson Jr., Sunil Hirani, Yuval Rooz (CEO), Eric Saraniecki, Shaul Kfir"],["Team","201–500 employees (LinkedIn profile range; exact headcount undisclosed)"],["Core products","Canton Network, Daml, DA Registry tokenization, Canton Utilities, app advisory and enterprise support"],["Technology history","Digital Asset developed Daml and Canton; its 2016 acquisition of Elevence brought in an existing modelling language and engineering team"],["Network role","Creator of Canton; Super Validator; co-founder of the Canton Foundation"],["Links",'<a href="https://www.digitalasset.com">digitalasset.com</a> · <a href="https://docs.digitalasset.com">Docs</a> · <a href="https://github.com/digital-asset">GitHub (49 repos)</a> · <a href="https://x.com/digitalasset">X</a>']]))
o.append("<h2>Company analysis</h2><p><strong>Positioning.</strong> On Canton each party sees only its own part of a deal while trades settle atomically across apps, which is the main reason banks and market utilities choose it over fully transparent public chains. Technical atomic settlement does not by itself guarantee legal finality across jurisdictions; that depends on the legal agreements and rules around each deployment.</p><p><strong>Business model.</strong> Digital Asset offers enterprise software and support, DA Registry tokenization and app-building advice, and as a Super Validator it earns Canton Coin rewards. Public sources do not disclose how revenue splits across these lines. The 2025–2026 rounds also made many of its largest customers shareholders.</p><p><strong>Institutional activity.</strong> Stages differ by partner:</p><ul><li><strong>DTCC</strong> announced limited production trades in July 2026 and launched its Tokenization Service on 28 October 2026, integrated with Canton and DTCC's private Besu network.</li><li><strong>Broadridge</strong> reported $7.6 trillion of October repo volume on its DLR platform. That is Broadridge platform volume, not Digital Asset revenue or public Global Synchronizer activity.</li><li><strong>J.P. Morgan / Kinexys</strong> announced a phased rollout of native JPM Coin on Canton; we found no primary-source confirmation of a Canton production launch by 20 November (J.P. Morgan confirms availability on Base and Ethereum).</li><li><strong>Euroclear</strong> confirmed a gold, gilt and Eurobond collateral pilot, and Digital Asset later reported completed working-group repo transactions involving Euroclear. These are specific pilots and transactions, not evidence of recurring volume.</li></ul><p><strong>Risks.</strong> Much of Canton's activity still traces back to Digital Asset relationships. A lower CC price cuts the dollar value of network rewards. Competition from Ethereum layer-2s, Avalanche and bank-run networks such as Kinexys is strong, and as a private firm it publishes little financial data.</p>")
o.append("<h2>Funding history</h2>"+IMG(1,"Digital Asset funding by round")+table([["Round","Date","Amount","Notable investors"]]+[[E(f[0]),E(f[1]),f"${f[2]}M",E(f[3])] for f in F])+f"<p><em>Sources: company press releases, SBI Holdings, The Block, Bloomberg and CB Insights.{c(1,2,4,5,7)} Table total: ${total}M across the seven rounds shown (excluding the reported $10M July 2026 extension). CB Insights' separate lifetime estimate: $812.12M across 15 rounds.</em></p>")
o.append("<h2>Market returns: Canton Coin and peers</h2>"+IMG(2,"Canton Coin price")+IMG(3,"Normalized comparison")+table(rows)+f"<p><em>Token prices are a network market indicator, not a measure of Digital Asset's equity value. 7-day returns use CoinGecko closes on 6 and 13 November 2026; Canton Coin's 30-day return uses 14 October to 13 November. Figures marked * are provisional and have not been independently reproduced, nor has CC volatility ({vol*100:.0f}% annualised). Each chart line is normalized to 100 on its own and does not show any portfolio or CIPX return.</em></p>"+IMG(4,"Canton Coin monthly returns"))
o.append(f"<h2>Relationship analysis</h2><p>Digital Asset rarely takes equity in other companies; its one verified stake is a minority investment in <strong>HQLA\u1d61</strong>, made with Broadridge in April 2026.{c(6)} Most other entries are jointly announced projects (DTCC, J.P. Morgan/Kinexys, Euroclear and the Industry Working Group), implementation partners such as OpenAssets, exchanges that list Canton Coin, and Digital Asset's own products. Customers, investors and ecosystem projects are different relationships and should not be read as ownership.</p>"+IMG(5,"Relationships by type")+"<p><strong>What it means.</strong> The relationships lean heavily toward market infrastructure and large banks, which backs Canton's institutional story; consumer-facing DeFi on Canton mostly grows outside Digital Asset's direct circle. Asia (SBI, JSCC, Progmat, Hanwha, Shinhan, and exchanges Bithumb and Bitkub) is becoming a second hub.</p>")
pr=[["Company","Link to Digital Asset","Summary"]]
e=extra["hqlax"];pr.append([f'<strong>{e[0]}</strong><br><a href="{e[2]}">hqla-x.com</a>',e[3],E(e[1])])
for n,s_,u,r,_ in port:
  dom=re.sub(r"^https?://(www\.)?","",u).split("/")[0]; pr.append([f'<strong>{E(n)}</strong><br><a href="{E(u)}">{E(dom)}</a>',E(r),E(s_)])
o.append("<h2>Digital Asset relationships</h2>"+table(pr))
o.append("<h2>Sources</h2><ol>"+"".join(f'<li><a href="{u}">{E(t)}</a></li>' for t,u in src)+"</ol>")
o.append(f'<h2>About the author</h2><p><strong>Canton Research</strong></p><p><em>Prepared {D}. Relationship data comes from public directory profiles and announcements in the Canton Signals Registry.</em></p>'+disclosure_html("Digital Asset",D))
body="\n".join(o)+"\n"; Path("public/canton/research/digital-asset-deep-dive.article.html").write_text(body)
wc=len(re.sub("<[^>]+>"," ",body).split())
cat=[{"id":"digital-asset-deep-dive","title":"Digital Asset Deep Dive: The Company and Capital Behind Canton","desc":"Profile, funding history, institutional activity, Canton Coin as a network indicator, and summaries with links for every mapped Digital Asset relationship.","kind":"Infiniti Deep Dive","sector":"Company","date":D,"author":"Infiniti Research","file":"research/digital-asset-deep-dive.article.html","wordCount":wc}]
cp=Path("public/canton/research/deepdives-2026.json"); ex=[x for x in (json.loads(cp.read_text()) if cp.exists() else []) if x["id"]!=cat[0]["id"]]; cp.write_text(json.dumps(cat+ex,indent=2)+"\n"); print("ok",len(port),wc)
