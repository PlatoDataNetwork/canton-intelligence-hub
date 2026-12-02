"""Build original explanatory diagrams and an archived-data chart for the report.

Concept diagrams illustrate cited protocol documentation; they are not benchmarks.
"""
import json
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/canton/figures'

def text(x, y, value, size=20, cls='', anchor='start'):
    return f'<text x="{x}" y="{y}" font-size="{size}" class="{cls}" text-anchor="{anchor}">{escape(str(value))}</text>'

def line(x1, y1, x2, y2, cls='link', arrow=False):
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" class="{cls}"'+(' marker-end="url(#arrow)"' if arrow else '')+'/>'

def box(x, y, w, title, sub, color='accent', h=82):
    title_size = min(22, (w-32)/(max(1,len(title))*.61))
    sub_size = min(17, (w-32)/(max(1,len(sub))*.57))
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" class="panel"/>'+line(x,y,x+w,y,color)+text(x+16,y+32,title,title_size,color)+text(x+16,y+61,sub,sub_size,'muted')

def graphic(name, title, subtitle, body, source, description):
    style = ':root{--paper:#111113;--panel:#1d1d20;--ink:#f3f3f5;--muted:#b4b4ba;--accent:#e6ff6a;--cyan:#00d4ff;--amber:#ffb300;--line:#49494f}text{font-family:Inter,Arial,sans-serif;fill:var(--ink)}.muted{fill:var(--muted)}.accent{fill:var(--accent);stroke:var(--accent)}.cyan{fill:var(--cyan);stroke:var(--cyan)}.amber{fill:var(--amber);stroke:var(--amber)}text.accent,text.cyan,text.amber{stroke:none}.panel{fill:var(--panel);stroke:var(--line)}.link{stroke:var(--muted);stroke-width:2;fill:none}'
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="900" height="480" viewBox="0 0 900 480" role="img" aria-labelledby="title desc"><title id="title">{escape(title)}</title><desc id="desc">{escape(description)}</desc><style>{style}</style><defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8" fill="var(--muted)"/></marker></defs><rect width="900" height="480" fill="var(--paper)"/>{text(30,32,"CANTON SIGNALS · TECHNICAL RESEARCH",15,"accent")}{text(30,73,title,28)}{text(30,105,subtitle,18,"muted")}{body}{line(30,422,870,422)}{text(30,447,"Updated Dec 2, 2026 · "+source,15,"muted")}{text(30,470,"Conceptual, not measured performance" if name != 'canton-revenue-timeline' else "Completed UTC days only · Not whole-network revenue or validator income",15,"muted")}</svg>'
    (OUT / f'{name}.svg').write_text(svg+'\n')

# Real, dated observations — never generate a synthetic market series.
obs = json.loads((ROOT / 'public/canton/data/canton-economics-review-2026-12-02.json').read_text())
values = [d['usd'] for d in obs['dailyRevenue']]
body = ''
for value in [0, 4000, 8000, 12000]:
    y=365-value/12000*215
    body += line(100,y,870,y)+text(88,y+6,f'${value/1000:g}k',16,'muted','end')
for i,value in enumerate(values):
    height=value/12000*215
    body += f'<rect x="{108+i*25}" y="{365-height:.2f}" width="17" height="{height:.2f}" fill="var(--cyan)"/>'
body += text(108,393,'Nov 2',17,'muted')+text(852,393,'Dec 1',17,'muted','end')+text(870,141,f"30-day sum: ${obs['revenue30d']:,.2f}",21,'accent','end')
graphic('canton-revenue-timeline','Thirty days of tracked application revenue','Daily USD observations · Nov 2–Dec 1, 2026 · Zero-based axis',body,'DefiLlama · captured 2026-12-02T09:08:00Z','Daily archived tracked-app revenues: '+json.dumps(obs['dailyRevenue']))

body = ''
for i,(title,sub) in enumerate([('Local development','Daml + local network'),('DevNet / TestNet','Sponsor + environment rules'),('MainNet operation','Approval + production controls')]):
    x=30+i*290;body+=box(x,180,260,title,sub,['accent','cyan','amber'][i])
    if i<2:body+=line(x+265,221,x+284,221,arrow=True)
body+=text(30,320,'A working local app is not a MainNet deployment.',24,'accent')+text(30,356,'Hosting, access, traffic budgets and operational readiness remain separate.',19,'muted')
graphic('canton-builder-path','From a local prototype to shared infrastructure','A development path, not a promised approval timeline',body,'guide.canton.foundation','Local development precedes network-specific onboarding. Sponsors, allowlisting and approvals depend on the environment.')

body=text(30,154,'Documented example',18,'muted')+text(492,154,'Alice → Bob',20,'cyan','middle')+text(750,154,'Bob → Charlie',20,'amber','middle')
for j,(person,left,right) in enumerate([('Alice','Entitled','Not entitled'),('Bob','Entitled','Entitled'),('Charlie','Not entitled','Entitled')]):
    y=183+j*57;body+=text(30,y+28,person,24)
    for x,v in [(385,left),(643,right)]:
        body+=f'<rect x="{x}" y="{y}" width="215" height="43" rx="4" class="panel"/>'+text(x+107,y+28,v,19,'accent' if v=='Entitled' else 'muted','middle')
body+=text(30,389,'Synchronizer: encrypted envelopes + delivery metadata, not business plaintext.',19,'muted')
graphic('canton-privacy-matrix','One transaction. Different entitled views.','Illustrates the official Alice–Bob–Charlie payment example',body,'docs.canton.network · Privacy model','Alice sees her payment to Bob; Bob sees both payments; Charlie sees his receipt from Bob. This is a documented example, not a universal visibility policy.')

body=''
steps=[('1 · Submit','Participant encrypts views'),('2 · Order','Sequencer delivers messages'),('3 · Validate','Recipients check entitled views'),('6 · Apply','Participants update local ledgers'),('5 · Return result','Sequencer delivers the result'),('4 · Decide','Mediator collects confirmations')]
for i,(title,sub) in enumerate(steps):
    x=30+(i%3)*290;y=156+(i//3)*142
    body+=box(x,y,260,title,sub,'cyan' if i in [1,4] else 'accent')
body+=line(293,197,317,197,arrow=True)+line(583,197,607,197,arrow=True)+line(740,241,740,292,arrow=True)+line(610,339,588,339,arrow=True)+line(320,339,298,339,arrow=True)
graphic('canton-transaction-lifecycle','How a transaction crosses the network','Six protocol stages · arrows show order, not elapsed time',body,'docs.canton.network · Architecture','Encrypted views are submitted, ordered, validated, confirmed, returned and applied. Participants validate business logic; sequencers and mediators coordinate the outcome.')

body=box(30,191,240,'Active contract A','Immutable instance')+box(370,148,230,'Consuming choice','Archives contract A','amber')+box(370,284,230,'Nonconsuming choice','Contract A stays active','cyan')+box(650,148,220,'New contract B','Only if code creates it','amber')
body+=line(272,220,355,185,arrow=True)+line(272,235,355,321,arrow=True)+line(602,187,637,187,arrow=True)+text(30,391,'Visibility ≠ authority · choice controllers govern the required authorization.',20,'muted')
graphic('canton-daml-lifecycle','Daml: immutable contracts, explicit choices','Two choice types — not every action replaces a contract',body,'docs.canton.network · Daml / Integrity','A consuming choice archives its input contract; a nonconsuming choice leaves it active. Creating a replacement is application logic, not a universal requirement.')

body=''
for i,(title,sub) in enumerate([('Consistency','Only active contracts can be used'),('Conformance','Actions must match contract logic'),('Authorization','Required parties must authorize')]):
    y=143+i*79;body+=text(30,y+36,f'0{i+1}',24,'accent')+box(98,y,762,title,sub,['accent','cyan','amber'][i],h=68)
graphic('canton-integrity-gates','Three checks behind a valid ledger change','Shared ordering does not replace application-level validation',body,'docs.canton.network · Ledger integrity','Consistency, conformance and authorization jointly define valid ledger changes. They do not independently prove legal title, oracle correctness or safe custody.')

body=box(30,155,255,'Base allowance','Consumed before extra traffic')+box(330,155,255,'Purchased traffic','CC burned to add capacity','cyan')+box(630,155,240,'Write budget exhausted','Writes denied until recovery','amber')
body+=line(288,196,318,196,arrow=True)+line(589,196,618,196,arrow=True)+text(30,298,'One participant budget can serve several hosted parties.',24,'accent')+text(30,338,'Payload size + recipient fan-out + responses contribute to sequenced work.',19,'muted')+text(30,376,'Unlimited traffic quota for an exempt role ≠ unlimited computing capacity.',19,'muted')
graphic('canton-traffic-budget','Traffic is a resource budget, not a trade counter','Conceptual quota path · no assumed MainNet price per MB',body,'docs.canton.network · Synchronizer traffic','Participants consume base and extra traffic. Exhausted budgets deny writes until recovery or top-up. Actual traffic depends on message work, not only business transaction count.')

body=box(30,165,255,'External systems','Bank rails · custody · oracles','amber')+box(340,165,225,'Application boundary','Adapters + authorization','cyan')+box(620,165,250,'Canton transaction','Included on-ledger legs')
body+=line(288,206,326,206,arrow=True)+line(568,206,605,206,arrow=True)+line(310,140,310,374)+text(30,302,'Verify external finality,',22,'amber')+text(30,333,'data quality and recovery.',22,'amber')+text(340,302,'Atomicity covers the included',22,'accent')+text(340,333,'approved transaction — not every rail.',22,'accent')
graphic('canton-integration-boundary','Where the protocol guarantee ends','A settlement system is bigger than its on-ledger transaction',body,'docs.canton.network · Cross-synchronizer DvP','External custody, payments and oracle data require their own controls. Atomic Canton execution does not automatically make every external action atomic or legally final.')

body=''
for i,(title,sub) in enumerate([('Your application','Defines what a trade means'),('Your validator','Checks your entitled records'),('Global Synchronizer','Orders and coordinates messages')]):
    x=30+i*290;body+=box(x,167,260,title,sub,['accent','cyan','amber'][i])
    if i<2:body+=line(x+265,208,x+284,208,arrow=True)
body+=text(30,316,'Private views + authorized actions + all-or-nothing included settlement',23,'accent')+text(30,359,'Not universal secrecy, guaranteed profits or protection from every application bug.',19,'muted')
graphic('canton-for-dummies','Canton, without the jargon','Three roles to remember · a simplified learning model',body,'canton.w3ai.io/research/canton-for-dummies','Applications define the deal; validators check entitled records; the synchronizer orders messages and coordinates the result. Simplification does not override protocol and application conditions.')
print('Built nine report figures from documented concepts and archived observations.')