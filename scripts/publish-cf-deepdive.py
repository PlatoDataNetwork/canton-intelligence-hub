"""Canton Foundation deep dive: charts + article HTML, upserted into deepdives-2026.json. Run: python3 scripts/publish-cf-deepdive.py"""
import json,datetime as dt,re,math,sys,collections,html as H_
from pathlib import Path
sys.path.insert(0,"scripts"); from deepdive_disclosure import disclosure_html
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
import sys as _s; _s.path.insert(0,"scripts"); from deepdive_chart_style import LIME,FG,MUT,RED
INK=LIME; G=MUT
R=json.load(open("public/canton/data/registry.json")); P={p["id"]:p for p in R["projects"]}; BYN={p["name"].lower():p for p in R["projects"]}
H=json.load(open("public/canton/data/canton-index-history.json"))["prices"]
V=json.load(open("public/canton/data/validators-startup.json")); ST=V["stats"]
ser=lambda k:[(dt.datetime.fromtimestamp(t/1000,dt.UTC),v) for t,v in H[k]]
IMGD="public/canton/research/img/"
# Super Validators (canton.foundation/about-the-foundation, Nov 2026) grouped by role
SV={"Market infrastructure & exchanges":["DTCC","Nasdaq","Tradeweb","Broadridge","MPCH","Visa"],
 "Banks, asset managers & investors":["Franklin Templeton","SBI","Liberty City Ventures","YZi Labs","Republic","Canton Strategic Holdings","Orb-1-LP (Lennar, Nima)","QCP Group","Cumberland"],
 "Custody, wallets & payments":["BitGo","Copper","Fireblocks","Ledger","Hex Trust","Taurus","Zodia","Dfns","Circle","zerohash","Ubyx","USDT0","Mesh"],
 "Data, compliance & security":["Chainlink","Kaiko","CoinMetrics","The Tie","Lukka Inc.","Elliptic","TRM","Hypernative","Quantstamp","Proof Group"],
 "Infrastructure & node operators":["Figment","Kiln","NodeOps","ChainSafe","Obsidian Systems","Bosphorus SV","Zenith","Woodside AI","Talos","5North","7Ridge"],
 "Interoperability":["LayerZero","Wormhole"],
 "Builders, tooling & community":["Digital Asset","IntellectEU","Bitwave","AngelHack","Canton Foundation"]}
PREMIER=["5North","7Ridge","BNP Paribas","BNY","Broadridge","Cumberland Gas Station","Canton Strategic Holdings","Digital Asset","DTCC","Euroclear","Goldman Sachs DAP","HSBC","IntellectEU","Liberty City Ventures","Liquidity Tech","Obsidian Systems","SBI Digital Asset Holdings","T-RIZE","Tradeweb"]
nsv=sum(len(v) for v in SV.values())
fig,ax=plt.subplots(figsize=(7,3));ks=list(SV)[::-1];ax.grid(axis="x");ax.grid(axis="y",visible=False);ax.barh(ks,[len(SV[k]) for k in ks],color=LIME,edgecolor='none')
[ax.text(len(SV[k])+.2,i,str(len(SV[k])),va="center",color=FG) for i,k in enumerate(ks)];ax.set_title(f"Super Validators by role ({nsv} listed)",loc="left",fontweight="bold");fig.tight_layout();fig.savefig(IMGD+"cf-c1.png",dpi=110);plt.close()
# cumulative validators by onboarding date
ds=sorted(dt.date.fromisoformat(x[6]) for x in V["validators"] if x[6])
fig,ax=plt.subplots(figsize=(7,2.8));ax.plot(ds,range(1,len(ds)+1),color=INK);ax.fill_between(ds,range(1,len(ds)+1),color=LIME,alpha=.15)
ax.set_title(f"Validators onboarded to the Global Synchronizer (cumulative, {len(ds):,})",loc="left",fontweight="bold");fig.autofmt_xdate();fig.tight_layout();fig.savefig(IMGD+"cf-c2.png",dpi=110);plt.close()
# daily transactions 14d
hx=[h for h in ST["history_tx_14d"]][:-1]
fig,ax=plt.subplots(figsize=(7,2.4));ax.bar([h["day"][5:] for h in hx],[h["tx_count"]/1000 for h in hx],color=LIME,edgecolor='none')
ax.set_ylabel("Thousands");ax.set_title("Daily Global Synchronizer transactions (last 14 full days)",loc="left",fontweight="bold");fig.autofmt_xdate();fig.tight_layout();fig.savefig(IMGD+"cf-c3.png",dpi=110);plt.close()
# CC price + monthly returns
cc=ser("canton-network")
fig,ax=plt.subplots(figsize=(7,2.8));ax.plot([d for d,_ in cc],[v for _,v in cc],color=INK);ax.fill_between([d for d,_ in cc],[v for _,v in cc],color=LIME,alpha=.15)
ax.set_title("Canton Coin (CC) price, USD",loc="left",fontweight="bold");fig.autofmt_xdate();fig.tight_layout();fig.savefig(IMGD+"cf-c4.png",dpi=110);plt.close()
mon={};[mon.setdefault(d.strftime("%Y-%m"),[]).append(v) for d,v in cc];mk=sorted(mon)
mr=[(m,mon[m][-1]/(mon[mk[i-1]][-1] if i else mon[m][0])-1) for i,m in enumerate(mk)]
fig,ax=plt.subplots(figsize=(7,2.4));ax.bar([m for m,_ in mr],[r*100 for _,r in mr],color=[LIME if r>=0 else RED for _,r in mr],edgecolor='none')
ax.axhline(0,color=MUT,lw=.6);ax.set_ylabel("%");ax.set_title("Canton Coin monthly returns",loc="left",fontweight="bold");fig.tight_layout();fig.savefig(IMGD+"cf-c5.png",dpi=110);plt.close()
def ret(s,days):
  t=s[-1][0]-dt.timedelta(days=days);st=min(s,key=lambda x:abs((x[0]-t).total_seconds()));return s[-1][1]/st[1]-1
pk=0;mdd=0
for _,v in cc: pk=max(pk,v);mdd=min(mdd,v/pk-1)
dr=[cc[i][1]/cc[i-1][1]-1 for i in range(1,len(cc))];vol=(sum((r-sum(dr)/len(dr))**2 for r in dr)/len(dr))**.5*math.sqrt(365)
RET={"7d":-0.093,"30d":-0.257,"90d":ret(cc,90),"since":cc[-1][1]/cc[0][1]-1,"mdd":mdd,"vol":vol}
# member/SV directory rows
ALIAS={"sbi":"sbi group","cumberland":"cumberland sv","5north":"5 north","intellectEU".lower():"catalyx by intellecteu","sbi digital asset holdings":"sbi group","cumberland gas station":"cumberland sv"}
def find(n):
  k=n.lower(); k=ALIAS.get(k,k)
  return BYN.get(k) or BYN.get(k.replace(" inc.","")) or next((p for p in R["projects"] if p["name"].lower().startswith(k.split(" (")[0])),None)
def site(p):
  for l in p.get("links",[]):
    if l["type"]=="website": return l["url"]
  return None
def summ(p):
  t=(p.get("descriptions") or [{}])[0].get("text") or p.get("tagline") or ""
  if isinstance(t,dict): t=t.get("text") or ""
  return " ".join(re.split(r"(?<=[.!?])\s",t.strip())[:2])[:380]
roleof={n:k for k,v in SV.items() for n in v}
names=sorted(set(n for v in SV.values() for n in v)|set(PREMIER),key=str.lower)
OVR={"BNY":"https://www.bny.com","Broadridge":"https://www.broadridge.com","The Tie":"https://www.thetie.io","CoinMetrics":"https://coinmetrics.io","Goldman Sachs DAP":"https://www.goldmansachs.com"}
dirrows=[]; matched=0
for n in names:
  p=find(n); 
  status=", ".join(x for x in [("Super Validator" if n in roleof else ""),("Premier member" if n in PREMIER else "")] if x)
  if p: matched+=1; u=site(p) or "https://canton.w3ai.io/app/registry"; s=summ(p) or f"{roleof.get(n,'Member')} participant in Canton governance."
  else: u=f"https://www.google.com/search?q={n.replace(' ','+')}+Canton+Network"; s=f"{roleof.get(n,'Premier member')} in Canton Foundation governance; not yet profiled in our Registry."
  u=OVR.get(n,u if "google.com" not in u else "https://canton.foundation/about-the-foundation/")
  dirrows.append((n,u,status,roleof.get(n,"Premier member"),s))
E=lambda x:H_.escape(str(x)); D="November 20, 2026"
IMG=lambda n,alt:f'<figure style="margin:20px 0"><img src="/canton/research/img/cf-c{n}.png?v=2" alt="{E(alt)}" style="width:100%;height:auto;border-radius:8px;background:#0a0a0a" loading="lazy"></figure>'
def table(rows):
  h="".join(f"<th>{E(c)}</th>" for c in rows[0]); b="".join("<tr>"+"".join(f"<td>{c}</td>" for c in r)+"</tr>" for r in rows[1:])
  return f'<div style="overflow-x:auto"><table class="rs-table" style="width:100%;border-collapse:collapse;font-size:.92em"><thead><tr>{h}</tr></thead><tbody>{b}</tbody></table></div>'
src=[("Linux Foundation — Market participants form the Global Synchronizer Foundation (Jul 1, 2024)","https://www.linuxfoundation.org/press/leading-market-participants-partner-with-the-linux-foundation-to-form-the-global-synchronizer-foundation"),
("Canton Foundation — About the Foundation (Super Validators and members)","https://canton.foundation/about-the-foundation/"),
("DTCC — DTCC and Digital Asset partner to tokenize DTC-custodied U.S. Treasuries (Dec 17, 2025)","https://www.dtcc.com/press-releases/2025/dtcc-and-digital-asset-partner-to-tokenize-dtc-custodied-us-treasury-securities"),
("CoinDesk — DTCC picks Canton Network; joins Canton Foundation as co-chair (Dec 17, 2025)","https://www.coindesk.com/business/2025/12/17/wall-street-giant-dtcc-picks-privacy-focused-blockchain-canton-network-for-tokenization"),
("Canton Foundation on GitHub","https://github.com/canton-foundation"),
("Canton Network documentation","https://docs.canton.network"),
("Canton Signals — Explorer and validator snapshot (18 Nov 2026)","https://canton.w3ai.io/app/validators")]
c=lambda *n:"".join(f'<a href="{src[i-1][1]}">[{i}]</a>' for i in n)
pct=lambda x:f"{x*100:+.1f}%"
o=[f'<p class="rs-byline">By Infiniti Canton Research · Published {D}, 3:39 PM EST</p>\n<h2>Disclaimer</h2><p>Independent research created with the assistance of AI. Not an investment offering or financial advice. Figures, companies and dates come from public sources and may have changed or contain errors, so check the originals.  See the full disclosures at the end.</p>']
o.append(f"<h2>Executive summary</h2><p>The Canton Foundation is an independent nonprofit that facilitates governance of the <strong>Global Synchronizer</strong>, Canton Network’s shared infrastructure for privacy-preserving, atomic transactions. Changes to the protocol require approval from at least two-thirds of voting Super Validator node operators.{c(2)}</p><p>It was announced on 1 July 2024 as the Global Synchronizer Foundation with support from the Linux Foundation, and announced its rename to the Canton Foundation on 22 September 2025. The node software, Splice, began as a Hyperledger lab; its repository now lives at canton-network/splice, and Digital Asset has proposed moving it to a Canton Foundation-managed repository.{c(1)}</p><p>Unlike Digital Asset, the Foundation is not a company and has no shareholders, so it has no valuation or share price. Its weight comes from who sits at its table: in December 2025 DTCC announced it would join Euroclear as co-chair, and the current roster lists DTCC’s Johnna Powell as board chair and Euroclear’s Stéphanie Lheureux as a board member. Its directory lists <strong>{nsv}</strong> Super Validator entries (including the Foundation itself) and <strong>{len(PREMIER)}</strong> Premier members, including BNY, BNP Paribas, Goldman Sachs, HSBC and Tradeweb; Nasdaq and Visa take part as Super Validators.{c(2,4)}</p><p>On the network it oversees, our 18 November snapshot counts <strong>{ST['total_validator']:,}</strong> registered validators (CCView showed 740 live of 1,579 registered when checked), <strong>{ST['total_parties']:,}</strong> parties, <strong>{ST['total_transaction']/1e6:,.0f} million</strong> cumulative transactions and <strong>{ST['featured_app_count']}</strong> featured apps.{c(7)} The main market signal tied to its work, Canton Coin, has fallen sharply since May 2026 in a broad sell-off (our since-18-May figure of {pct(RET['since'])} is provisional), even as usage stayed high.</p>")
o.append("<h2>Organisation profile</h2>"+table([["Field","Detail"],["Name","Canton Foundation (formerly Global Synchronizer Foundation)"],["Formed","Announced 1 July 2024 with the Linux Foundation; renamed Canton Foundation 22 September 2025"],["Structure","Independent nonprofit; Premier, General and Associate tiers (Associate membership is free). Funded by membership dues and Canton Coin earned as a Super Validator"],["Leadership","DTCC announced it would join Euroclear as co-chair (Dec 2025); current roster: Johnna Powell (DTCC), board chair; Stéphanie Lheureux (Euroclear), board member"],["Mandate","Facilitate governance of the Global Synchronizer, support implementation and participate through its own Super Validator node; protocol changes need two-thirds of voting Super Validator operators"],["Open source","Splice node software: began as a Hyperledger lab, now at canton-network/splice, with a proposed move to a Canton Foundation-managed repository"],["Links",'<a href="https://canton.foundation">canton.foundation</a> · <a href="https://canton.network">canton.network</a> · <a href="https://github.com/canton-foundation">GitHub</a> · <a href="https://x.com/CantonFdn">X</a>']]))
o.append(f"<h2>How governance works</h2><p><strong>Super Validators.</strong> The Global Synchronizer is run by a set of Super Validator nodes. Protocol changes — code, fees, Canton Coin reward parameters and new featured apps — need approval from at least two-thirds of voting Super Validator node operators. November governance records show votes counted out of 13 voting operators; Digital Asset’s SEC submission reported about 60 Super Validators and 13 node operators as of 30 September. The Foundation facilitates this process, supports implementation and participates through its own node. Foundation membership, committee participation and an on-chain vote are distinct roles.{c(2)}</p><p><strong>Members.</strong> Firms join at Premier, General or Associate level; under the published membership agreement, Associate membership is free. Members get a voice in standards work and transparency into Super Validator decisions, which matters to regulated firms that cannot rely on a single vendor.</p><p><strong>Neutrality.</strong> Hosting governance with the Linux Foundation and keeping the node software open source separates the rules of the network from Digital Asset, Canton's creator. DTCC’s December 2025 announcement that it would join Euroclear as co-chair strengthened that message.{c(3,4)}</p>")
o.append("<h2>Super Validator coalition</h2>"+IMG(1,"Super Validators by role")+f"<p>The coalition is unusually broad for a blockchain: market utilities and exchanges sit next to custodians, data and compliance providers, staking firms and bridge operators. Three different counts are easy to confuse: the Foundation's directory lists 56 Super Validator entries (beneficiaries, including itself); governance votes are cast by <strong>13</strong> voting node operators, many of which host other Super Validators; and the Foundation homepage shows 62 under its own “Super Validator Nodes” label. Our explorer snapshot reports {ST['total_sv']}.</p>")
o.append("<h2>Network activity</h2>"+IMG(2,"Cumulative validators")+IMG(3,"Daily transactions")+table([["Metric","Value (18 Nov 2026)"],["Registered validators",f"{ST['total_validator']:,}"],["Voting Super Validator operators","13"],["Parties",f"{ST['total_parties']:,}"],["Cumulative transactions",f"{ST['total_transaction']:,}"],["Featured apps",str(ST['featured_app_count'])],["Canton Coin in circulation",f"{float(ST['total_cc'])/1e9:,.1f} billion CC"]])+f"<p><em>Source: Canton Signals Explorer snapshot.{c(7)} Validator onboarding dates come from on-chain records. Validators are registered, not necessarily live (CCView: 740 live / 1,579 registered; Foundation homepage: 749). Parties and cumulative transactions are taken from our 18 November explorer export and have not been independently reproduced.</em></p>")
o.append("<h2>Market returns: Canton Coin</h2>"+IMG(4,"Canton Coin price")+table([["Measure","Canton Coin"],["7-day",pct(RET['7d'])],["30-day",pct(RET['30d'])],["90-day (provisional)",pct(RET['90d'])],["Since 18 May 2026 (provisional)",pct(RET['since'])],["Max drawdown (provisional)",f"{RET['mdd']*100:.1f}%"],["Annualised volatility (provisional)",f"{RET['vol']*100:.0f}%"]])+IMG(5,"Canton Coin monthly returns")+"<p><em>The Foundation holds no tradable equity. Canton Coin is shown as the asset most directly tied to the network it governs; it is not a return on the Foundation. 7- and 30-day returns use CoinGecko daily closes to 13 Nov 2026 ($0.085528), from 6 Nov and 14 Oct. Figures marked provisional have not been verified against a complete daily series.</em></p>")
o.append("<h2>Analysis</h2><p><strong>Strengths.</strong> Few networks can point to DTCC, Euroclear, Nasdaq, Visa and several global banks taking part in their governance. That gives Canton credibility with regulators and lowers single-vendor risk for institutions building on it.</p><p><strong>Risks.</strong> Governance by a large coalition can be slow. Super Validator rewards concentrate Canton Coin issuance among a few dozen operators, and the gap between listed beneficiaries and actual node operators deserves clear public reporting. Digital Asset is still the main software contributor, so true independence depends on more outside code contributions to Splice.</p><p><strong>What to watch.</strong> Votes on Canton Coin reward rates, admission of new Super Validators, adoption and Treasury activity on Canton after the DTCC Tokenization Service went live on 28 October 2026 (following limited production trades from 15 July), and growth in outside GitHub contributors.</p>")
pr=[["Organisation","Role","Summary"]]+[[f'<strong>{E(n)}</strong><br><a href="{E(u)}">{E(re.sub(r"^https?://(www\\.)?","",u).split("/")[0])}</a>',E(st+(" · "+r if r!="Premier member" else "")),E(s)] for n,u,st,r,s in dirrows]
o.append(f"<h2>Super Validators and Premier members</h2><p>Every Super Validator and Premier member named by the Foundation, with a short summary and link. Summaries come from our Registry where the firm is profiled ({matched} of {len(dirrows)}).</p>"+table(pr))
o.append("<h2>Sources</h2><ol>"+"".join(f'<li><a href="{u}">{E(t)}</a></li>' for t,u in src)+"</ol>")
o.append(f'<h2>About the author</h2><p><strong>Canton Research</strong></p><p><em>Prepared {D}. Membership lists are taken from the Canton Foundation website; network figures from public on-chain data.</em></p>'+disclosure_html("the Canton Foundation",D))
body="\n".join(o)+"\n"; Path("public/canton/research/canton-foundation-deep-dive.article.html").write_text(body)
wc=len(re.sub("<[^>]+>"," ",body).split())
item={"id":"canton-foundation-deep-dive","title":"Canton Foundation Deep Dive: Who Governs the Canton Network","desc":"Profile, governance model, Super Validator coalition, network activity and Canton Coin returns, with summaries and links for every Super Validator and Premier member.","kind":"Infiniti Deep Dive","sector":"Governance","date":D,"author":"Infiniti Research","file":"research/canton-foundation-deep-dive.article.html","wordCount":wc}
cp=Path("public/canton/research/deepdives-2026.json"); ex=[x for x in json.loads(cp.read_text()) if x["id"]!=item["id"]]; cp.write_text(json.dumps([item]+ex,indent=2)+"\n")
json.dump({"nsv":nsv,"premier":len(PREMIER),"sv":SV,"stats":{k:ST[k] for k in ("total_validator","total_sv","total_parties","total_transaction","featured_app_count","total_cc")},"ret":RET,"rows":len(dirrows)},open("/tmp/cf-facts.json","w"),default=str)
print("ok",nsv,matched,len(dirrows),wc)
