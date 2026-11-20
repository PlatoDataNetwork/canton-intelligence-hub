"""PowerPoint decks for the Digital Asset and Canton Foundation deep dives. Run after both publish scripts."""
import json,sys
sys.path.insert(0,"scripts"); from deepdive_disclosure import disclosure_points
from pptx import Presentation
from pptx.util import Inches,Pt
from pptx.dml.color import RGBColor
BG=RGBColor(0x0a,0x0a,0x0a); LIME=RGBColor(0xe6,0xff,0x6a); FG=RGBColor(0xf2,0xf2,0xf2); MUT=RGBColor(0x9a,0x9a,0x9a)
IMG="public/canton/research/img/"; D="November 20, 2026"
def deck(path,subject,title,sub,slides):
  pr=Presentation(); pr.slide_width=Inches(13.333); pr.slide_height=Inches(7.5)
  def base(kicker=None):
    s=pr.slides.add_slide(pr.slide_layouts[6]); f=s.background.fill; f.solid(); f.fore_color.rgb=BG
    t=s.shapes.add_textbox(Inches(.6),Inches(7.0),Inches(12.1),Inches(.35)).text_frame; p=t.paragraphs[0]
    p.text=f"Canton Research · Independent, AI-assisted research · Not an investment offering or advice · {D}"; p.font.size=Pt(10); p.font.color.rgb=MUT; p.font.name="Inter"
    if kicker:
      k=s.shapes.add_textbox(Inches(.6),Inches(.4),Inches(12),Inches(.4)).text_frame.paragraphs[0]; k.text=kicker.upper(); k.font.size=Pt(12); k.font.bold=True; k.font.color.rgb=LIME; k.font.name="Inter"
    return s
  def text(s,x,y,w,h,lines,size=18,color=FG,bold=False):
    tf=s.shapes.add_textbox(Inches(x),Inches(y),Inches(w),Inches(h)).text_frame; tf.word_wrap=True
    for i,l in enumerate(lines):
      p=tf.paragraphs[0] if i==0 else tf.add_paragraph()
      if isinstance(l,tuple): head,rest=l; r=p.add_run(); r.text=head+" "; r.font.bold=True; r.font.color.rgb=LIME; r.font.size=Pt(size); r.font.name="Inter"; l=rest
      r=p.add_run(); r.text=l; r.font.size=Pt(size); r.font.color.rgb=color; r.font.bold=bold; r.font.name="Inter"; p.space_after=Pt(8)
  s=base(); text(s,.6,2.0,12,1,["CANTON RESEARCH · DEEP DIVE"],14,LIME,True); text(s,.6,2.6,12,1.6,[title],44,FG,True); text(s,.6,4.3,11,1,[sub],20,MUT)
  text(s,.6,5.4,12,1,["Independent research created with the assistance of AI. Not an investment offering, solicitation or advice. See disclosures."],13,MUT)
  for sl in slides:
    s=base(sl["k"]); text(s,.6,.8,12,1,[sl["h"]],30,FG,True)
    if "img" in sl:
      s.shapes.add_picture(IMG+sl["img"],Inches(.6),Inches(1.8),width=Inches(7.6)); text(s,8.5,1.8,4.3,5,sl.get("b",[]),15)
    else: text(s,.6,1.8,12.1,5,sl["b"],sl.get("size",18))
  s=base("Important disclosures"); text(s,.6,.8,12,1,["Independent, AI-assisted research — not an investment offering"],26,FG,True)
  text(s,.6,1.6,12.1,5.4,[(p.split(". ",1)[0]+".",p.split(". ",1)[1]) for p in disclosure_points(subject)],11)
  pr.save(path)
# Digital Asset
deck("public/canton/research/decks/digital-asset-deck.pptx","Digital Asset","Digital Asset","The company and capital behind Canton",[
 {"k":"Executive summary","h":"Canton's creator and biggest sponsor","b":[("Who.","Digital Asset Holdings LLC, New York, founded 2014; developed Daml and the Canton Network."),("Capital.","$795M across seven reported rounds (CB Insights: $812M over 15); $540M since June 2025, $550M incl. the reported July 2026 extension."),("Backers.","DRW, Tradeweb, Citadel Securities, Goldman Sachs, DTCC, BNY, Nasdaq, S&P Global, HSBC and others."),("Relationships.","One verified equity stake (HQLAᵡ); the rest are customers, partners, investors, exchanges and DA products.")]},
 {"k":"Profile","h":"Company at a glance","b":[("Founders.","Donald R. Wilson Jr., Sunil Hirani, Yuval Rooz (CEO), Eric Saraniecki, Shaul Kfir"),("Products.","Canton Network, Daml, DA Registry tokenization, Canton Utilities, advisory and enterprise support"),("Network role.","Creator of Canton; Super Validator; co-founder and Premier member of the Canton Foundation"),("Business model.","Enterprise software and support, tokenization, advisory; earns Canton Coin as a Super Validator. Revenue mix undisclosed.")]},
 {"k":"Funding","h":"Funding by round (reported)","img":"da-c1.png","b":["Seven rounds, 2016–2026, incl. the Dec 2019 Series C.","Dec 2025 $50M is Bloomberg-reported; company gave no amount.","Strategic investors are often also Canton users, aligning capital with adoption."]},
 {"k":"Market returns","h":"Canton Coin price","img":"da-c2.png","b":["Digital Asset is private and has no share price.","Canton Coin is a network market indicator, not its equity return.","CoinGecko daily closes, 18 May – 13 Nov 2026."]},
 {"k":"Market returns","h":"Canton Coin vs. Canton-linked tokens","img":"da-c3.png","b":["Each line is normalized to 100 on its own.","Lines do not show any portfolio or CIPX return."]},
 {"k":"Market returns","h":"Canton Coin monthly returns","img":"da-c4.png","b":["CC: 7-day -9.3%, 30-day -25.7% (to 13 Nov).","Longer-window figures are provisional."]},
 {"k":"Relationships","h":"Mapped relationships by type","img":"da-c5.png","b":["HQLAᵡ: minority equity stake with Broadridge (Apr 2026).","DTCC service live 28 Oct; JPM Coin on Canton phased; Euroclear pilot.","Full list with summaries and links in the report."]},
 {"k":"Analysis","h":"Strengths, risks, what to watch","b":[("Strengths.","Privacy with atomic settlement; production deployments with DTCC and Broadridge; well funded."),("Risks.","Concentration of Canton development in one firm; Canton Coin volatility; competition from public chains and bank consortia."),("Watch.","Treasury activity on Canton after DTCC's Oct 28 launch, new Super Validators, outside contributions to Canton code.")]},
 {"k":"Read more","h":"Full report","b":["canton.w3ai.io/app/research/digital-asset-deep-dive","Includes sources, the full returns table and summaries with links for all 33 mapped relationships."]}])
F=json.load(open("/tmp/cf-facts.json")); S=F["stats"]; R=F["ret"]; pc=lambda x:f"{float(x)*100:+.1f}%"
deck("public/canton/research/decks/canton-foundation-deck.pptx","the Canton Foundation","Canton Foundation","Who governs the Canton Network",[
 {"k":"Executive summary","h":"Neutral governance for the Global Synchronizer","b":[("What.","Independent nonprofit that facilitates governance of the Global Synchronizer; protocol changes need two-thirds of voting Super Validator operators."),("Origin.","Announced July 2024 as the Global Synchronizer Foundation with the Linux Foundation; renamed Sept 2025. Splice code now at canton-network/splice."),("Leadership.","DTCC announced it would join Euroclear as co-chair (Dec 2025); DTCC's Johnna Powell is board chair."),("Coalition.",f"{F['nsv']} Super Validator entries (incl. the Foundation) and {F['premier']} Premier members listed.")]},
 {"k":"Governance","h":"How decisions are made","b":[("Super Validators.","13 voting node operators approve code, fee, reward and featured-app changes by a two-thirds vote."),("Members.","Premier, General and Associate tiers (Associate is free); funded by dues and Canton Coin earned as a Super Validator."),("Neutrality.","Linux Foundation hosting and open-source code separate the network's rules from Digital Asset.")]},
 {"k":"Coalition","h":"Super Validators by role","img":"cf-c1.png","b":["Market utilities, banks, custodians, data and compliance firms, staking providers and bridges.","56 directory entries vs 13 voting operators; many Super Validators are hosted by others."]},
 {"k":"Network activity","h":"Validators onboarded","img":"cf-c2.png","b":[f"{S['total_validator']:,} registered validators (740 live per CCView)",f"{S['total_parties']:,} parties",f"{S['total_transaction']/1e6:,.0f}M cumulative transactions",f"{S['featured_app_count']} featured apps","Snapshot: 18 Nov 2026"]},
 {"k":"Network activity","h":"Daily transactions","img":"cf-c3.png","b":["Roughly 0.65–0.9 million transactions a day over the last two weeks."]},
 {"k":"Market returns","h":"Canton Coin","img":"cf-c4.png","b":[f"7-day {pc(R['7d'])}",f"30-day {pc(R['30d'])}",f"90-day {pc(R['90d'])} (provisional)",f"Since 18 May {pc(R['since'])} (provisional)",f"Max drawdown {float(R['mdd'])*100:.1f}% (provisional)","The Foundation has no equity; CC is not a return on it."]},
 {"k":"Market returns","h":"Canton Coin monthly returns","img":"cf-c5.png","b":["CoinGecko daily closes, 18 May – 13 Nov 2026."]},
 {"k":"Analysis","h":"Strengths, risks, what to watch","b":[("Strengths.","DTCC, Euroclear, Nasdaq, Visa and global banks in governance; lower single-vendor risk."),("Risks.","Slow coalition decisions; Canton Coin issuance concentrated among operators; reliance on Digital Asset for code."),("Watch.","Reward-rate votes, new Super Validators, Treasury activity on Canton after DTCC's Oct 28 launch, outside Splice contributors.")]},
 {"k":"Read more","h":"Full report","b":["canton.w3ai.io/app/research/canton-foundation-deep-dive",f"Includes sources and summaries with links for all {F['rows']} Super Validators and Premier members."]}])
print("decks ok")
