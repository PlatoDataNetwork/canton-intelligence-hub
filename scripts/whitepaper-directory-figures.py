"""Build dated white-paper graphics from the same Registry rules as Adoption/Social Pulse."""
import json
from collections import Counter
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
registry = json.loads((ROOT / 'public/canton/data/registry.json').read_text())
projects = registry['projects']
stages = registry['stages']
labels = ['Listed', 'Announced', 'Pilot claimed', 'Production claimed', 'Measurable volume', 'Recurring volume']
counts = Counter(p['adoption']['stage'] for p in projects)
categories = sorted(set(c for p in projects for c in p.get('categories', [])))
rows = sorted([{'category': c, 'total': sum(c in p.get('categories', []) for p in projects), 'stages': [sum(c in p.get('categories', []) and p['adoption']['stage'] == s for p in projects) for s in stages]} for c in categories], key=lambda r: -r['total'])
platforms = ['x', 'linkedin', 'github', 'docs']
social = []
for row in rows:
    members = [p for p in projects if row['category'] in p.get('categories', [])]
    if len(members) < 3:
        continue
    linked = {t: sum(any(l['type'] == t for l in p['links']) for p in members) for t in platforms}
    social.append({'category': row['category'], 'total': len(members), 'linked': linked, 'percent': {t: int(100 * linked[t] / len(members) + .5) for t in platforms}})
social = social[:14]
social_types = ['x', 'linkedin', 'discord', 'telegram', 'youtube', 'medium']
present = sum(any(l['type'] in social_types for l in p['links']) for p in projects)
observation = {'reviewed': '2026-12-02', 'registryGenerated': registry['generated'], 'projectCount': len(projects), 'stages': dict(counts), 'adoptionSectors': rows[:10], 'socialSectors': social, 'socialPresent': present, 'platforms': {t: sum(any(l['type'] == t for l in p['links']) for p in projects) for t in platforms}}
(ROOT / 'public/canton/data/whitepaper-directory-observation.json').write_text(json.dumps(observation, indent=2) + '\n')

def txt(x, y, text, size=16, cls='', anchor='start'):
    return f'<text x="{x}" y="{y}" font-size="{size}" class="{cls}" text-anchor="{anchor}">{escape(str(text))}</text>'

def graphic(name, title, subtitle, body, height, description):
    style = ':root{--paper:#111113;--ink:#f3f3f5;--muted:#b4b4ba;--accent:#e6ff6a;--line:#444449}text{font-family:Inter,Arial,sans-serif;fill:var(--ink)}.muted{fill:var(--muted)}.accent{fill:var(--accent)}.rule{stroke:var(--line)}'
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="900" height="{height}" viewBox="0 0 900 {height}" role="img" aria-labelledby="title desc"><title id="title">{escape(title)}</title><desc id="desc">{escape(description)}</desc><style>{style}</style><rect width="900" height="{height}" fill="var(--paper)"/>{txt(32,38,"CANTON SIGNALS · RESEARCH FIGURE",14,"accent")}{txt(32,78,title,26)}{txt(32,108,subtitle,15,"muted")}{body}{txt(32,height-38,"Registry snapshot: 2026-11-10 · Graphics reviewed: 2026-12-02",13,"muted")}{txt(32,height-16,"Source: canton.w3ai.io/canton/data/registry.json · Categories can overlap",13,"muted")}</svg>'
    (ROOT / f'public/canton/figures/{name}.svg').write_text(svg + '\n')

body = ''
for i, (s, label) in enumerate(zip(stages, labels)):
    y = 150 + i * 48
    body += txt(32,y+18,label,16) + f'<rect x="244" y="{y}" width="560" height="25" fill="var(--line)"/><rect x="244" y="{y}" width="{560*counts[s]/max(counts.values()):.2f}" height="25" fill="var(--accent)"/>' + txt(860,y+18,counts[s],18,'accent','end')
graphic('canton-adoption-ladder','Adoption evidence: what sources claim',f'{len(projects)} Registry projects · highest classified stage per project',body,500,'; '.join(f'{l}: {counts[s]}' for s,l in zip(stages,labels)) + '. Source claims, not independently verified deployments or transaction volume.')

body = txt(32,153,'Category',14,'muted')
short = ['Listed','Announced','Pilot','Production','Volume','Recurring']
for i,l in enumerate(short): body += txt(320+i*95,153,l,13,'muted','middle')
for j,r in enumerate(rows[:10]):
    y=180+j*31; body += txt(32,y+19,r['category'],14)
    for i,n in enumerate(r['stages']):
        body += f'<rect x="{278+i*95}" y="{y}" width="84" height="26" fill="var(--accent)" fill-opacity="{.06+.22*n/max(1,r["total"]):.3f}"/>' + txt(320+i*95,y+19,n,15,'','middle')
graphic('canton-adoption-sectors','Adoption evidence across sectors','10 largest categories · counts, not mutually exclusive sectors',body,570,'Category-by-stage counts from Adoption: ' + json.dumps(rows[:10]) + '. Pilot, production and volume are source claims, not independent verification.')

body = txt(32,150,'Category / profiles',14,'muted')
for i,l in enumerate(['X','LinkedIn','GitHub','Docs']): body+=txt(480+i*100,150,l,14,'muted','middle')
for j,r in enumerate(social):
    y=171+j*30;body+=txt(32,y+19,r['category'],14)+txt(370,y+19,r['total'],14,'muted','end')
    for i,t in enumerate(platforms):
        n=r['percent'][t];body+=f'<rect x="{438+i*100}" y="{y}" width="84" height="25" fill="var(--accent)" fill-opacity="{.06+.22*n/100:.3f}"/>'+txt(480+i*100,y+18,f'{n}%',15,'','middle')
graphic('canton-social-footprint','Social footprint by sector','Social Pulse: percentage of category profiles linking each platform',body,665,'Social footprint by sector from Social Pulse. '+json.dumps(social)+'. GitHub and Docs are publishing/developer channels, not social networks. Presence, not followers, engagement or sentiment.')
print(json.dumps({'stages':dict(counts),'socialPresent':present,'platforms':observation['platforms']}))