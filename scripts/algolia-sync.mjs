/* Pushes the dashboard's static search data (registry projects, GitHub repos,
   news, research articles and spotlights) into the Algolia "canton" index.
   Runs through the Lovable connector gateway; needs LOVABLE_API_KEY and
   ALGOLIA_API_KEY in the environment. Re-run after the data snapshot refreshes.
   Usage: bun scripts/algolia-sync.mjs */
import { readFileSync } from 'node:fs';

const GATEWAY = 'https://connector-gateway.lovable.dev/algolia';
const INDEX = 'canton';
const LOVABLE_KEY = process.env.LOVABLE_API_KEY;
const ALGOLIA_KEY = process.env.ALGOLIA_API_KEY;
if (!LOVABLE_KEY || !ALGOLIA_KEY) throw new Error('Missing LOVABLE_API_KEY or ALGOLIA_API_KEY');

const read = p => JSON.parse(readFileSync(new URL('../public/canton/data/' + p, import.meta.url), 'utf8'));
const registry = read('registry.json');
const github = read('github.json');
const ghProjects = read('github-projects.json');
const spotlights = JSON.parse(readFileSync(new URL('../public/canton/research/spotlights.json', import.meta.url), 'utf8'));

// Research articles live in the shared catalogs under public/canton/research/.
import { readdirSync } from 'node:fs';
const researchDir = new URL('../public/canton/research/', import.meta.url);
const researchDocs = readdirSync(researchDir)
  .filter(f => f.endsWith('.json') && f !== 'spotlights.json')
  .flatMap(f => JSON.parse(readFileSync(new URL(f, researchDir), 'utf8')))
  .map(d => ({ id: d.id, href: '#/research/' + d.id, kind: d.kind || 'Research article', title: d.title, desc: d.desc || '' }));

const ghOwners = new Set(Object.keys(github.orgs || {}).map(o => o.toLowerCase()));
const ghByProject = ghProjects.projects || ghProjects;
const hasGit = p => (ghByProject[p.id] || []).length > 0 || p.links.some(l => l.type === 'github' && ghOwners.has((l.url.match(/github\.com\/([^/?#]+)/i) || [])[1]?.toLowerCase()));

const records = [];
for (const p of registry.projects) {
  records.push({
    objectID: 'project:' + p.id,
    type: 'project',
    name: p.name,
    desc: String(p.descriptions[0]?.text || p.tagline || '').slice(0, 300),
    categories: [...(p.categories || []), ...(p.roles || [])],
    git: hasGit(p),
    stars: 0,
    href: '#/project/' + p.id,
  });
}
for (const r of github.repos) {
  if (r.out_of_scope) continue;
  records.push({
    objectID: 'repo:' + r.full_name,
    type: 'repo',
    name: r.full_name,
    desc: String(r.description || '').slice(0, 300),
    categories: r.topics || [],
    stars: r.stars || 0,
    href: '#/repo/' + r.full_name,
  });
}
let newsHash = 0;
for (const n of registry.news) {
  records.push({
    objectID: 'news:' + (newsHash++),
    type: 'news',
    name: n.title,
    desc: '',
    kind: n.kind || '',
    published: n.published || '',
    stars: 0,
    href: n.url,
    external: true,
  });
}
for (const d of researchDocs) {
  records.push({ objectID: 'research:' + d.id, type: 'research', name: d.title, desc: d.desc, kind: d.kind, stars: 0, href: d.href });
}
for (const s of spotlights) {
  const p = registry.projects.find(x => x.id === s.pid);
  records.push({
    objectID: 'spotlight:' + s.id,
    type: 'research',
    name: s.title,
    desc: s.desc || '',
    kind: 'Showcase',
    categories: p ? (p.categories || []).slice(0, 1) : [],
    stars: 0,
    href: '#/research/' + s.id,
  });
}

// Intelligence stories from the signal feed snapshot (src/data/intel-snapshot.json).
const intel = JSON.parse(readFileSync(new URL('../src/data/intel-snapshot.json', import.meta.url), 'utf8'));
const publishedIntel = new Set(JSON.parse(readFileSync(new URL('../src/data/intel-published-urls.json', import.meta.url), 'utf8')));
const unfinishedIntel = intel.filter(s => s.source_type !== 'github' && !publishedIntel.has(s.url));
const slugOf = t => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90).replace(/-+$/, '') || 'story'; // same as src/lib/feed-slug.ts
for (const s of intel) {
  if (s.source_type !== 'github' && !publishedIntel.has(s.url)) continue;
  records.push({
    objectID: 'story:' + s.id,
    type: 'story',
    name: s.title,
    desc: String(s.description || '').slice(0, 300),
    stars: 0,
    href: '/feed/' + slugOf(s.title),
  });
}

// Infiniti feed sources (src/data/infiniti-sources.json, built by scripts/infiniti-sources.py).
const infSources = JSON.parse(readFileSync(new URL('../src/data/infiniti-sources.json', import.meta.url), 'utf8'));
for (const s of infSources) {
  records.push({ objectID: 'source:' + s.url, type: 'source', name: s.name, desc: s.url.replace(/^https?:\/\//, ''), kind: s.kind === 'github' ? 'GitHub organisation' : 'Website', stars: 0, href: '/signals-v2?tab=sources&sq=' + encodeURIComponent(s.name) });
}

// Site pages, so the header search can jump to sections directly.
const PAGES = [
  ['/', 'Home', 'Canton Signals overview'],
  ['/about', 'About', 'About Canton Signals'],
  ['/research', 'Research', 'Research articles and deep dives'],
  ['/feed', 'Intelligence', 'Signal feed stories and briefings'],
  ['/projects', 'Projects', 'Project Registry'],
  ['/api', 'API', 'API documentation'],
  ['/disclaimer', 'Disclaimer', 'Disclosure and DMCA'],
  ['/cip-index', 'CIPX Index', 'Canton Index overview'],
  ['/index', 'CIPX Index dashboard', 'Live index pricing and charts'],
  ['/registry', 'Registry dashboard', 'Projects, sectors and momentum'],
  ['/validators', 'Validators', 'Validator and super validator rankings'],
  ['/developers', 'Developers', 'Developer directory and activity'],
  ['/signals', 'Signal Feed', 'Live Canton signal stream'],
  ['/calendar', 'Calendar', 'Canton ecosystem events'],
  ['/social', 'Community', 'Community links and channels'],
  ['/analyst', 'Ask the Analyst', 'AI analyst chat'],
  ['/mindmap', 'MindMap', 'Ecosystem graph'],
  ['/showcase', 'Showcase', 'Company profiles'],
  ['/whitepapers', 'White papers', 'White paper library'],
  ['/backtest', 'Backtest', 'Index backtesting'],
  ['/explorer', 'Explorer', 'Canton network explorer'],
  ['/network-status', 'Live Status', 'Canton MainNet status and record lookup'],
  ['/governance', 'Governance', 'Super validator votes and Canton Improvement Proposals'],
  ['/alerts', 'Alerts', 'Keyword, price and network alerts in your browser'],
  ['/learn', 'Learn DeFi', 'Step-by-step Canton guides'],
  ['/oracle', 'Oracle', 'Search companies, code, developers, research and signals'],
  ['/agent-sdk', 'Agent SDK', 'API clients, MCP setup and AI tool schemas'],
  ['/search', 'Search', 'Full search page'],
  ['/signals-v2', 'Signals V2', 'Infiniti Canton intelligence feed'],
  ['/signals-v2?tab=sources', 'Infiniti feed sources', 'Every company and publisher the Infiniti feed watches'],
];
for (const [href, name, desc] of PAGES) {
  records.push({ objectID: 'page:' + href, type: 'page', name, desc, stars: 0, href });
}

console.log(`Built ${records.length} records (${researchDocs.length} research docs, ${spotlights.length} spotlights, ${intel.length} stories, ${PAGES.length} pages)`);

async function api(path, method, body) {
  const res = await fetch(GATEWAY + path, {
    method,
    headers: {
      Authorization: `Bearer ${LOVABLE_KEY}`,
      'X-Connection-Api-Key': ALGOLIA_KEY,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Algolia ${method} ${path} failed [${res.status}]: ${text}`);
  return JSON.parse(text);
}

// Remove only unfinished article results; original source records are retained.
if (unfinishedIntel.length) {
  await api('/1/indexes/' + INDEX + '/batch', 'POST', { requests: unfinishedIntel.map(s => ({ action: 'deleteObject', body: { objectID: 'story:' + s.id } })) });
  console.log(`Removed ${unfinishedIntel.length} unfinished article search results`);
}

// Settings as code: applied on every sync.
await api(`/${'1'}/indexes/${INDEX}/settings`, 'PUT', {
  searchableAttributes: ['name', 'desc', 'categories', 'kind'],
  attributesForFaceting: ['type', 'categories', 'git', 'kind'],
  customRanking: ['desc(stars)'],
  hitsPerPage: 1000,
});
console.log('Settings applied');

const BATCH = 500;
for (let i = 0; i < records.length; i += BATCH) {
  const chunk = records.slice(i, i + BATCH);
  for (let t = 0; ; t++) {
    try { await api(`/${'1'}/indexes/${INDEX}/batch`, 'POST', { requests: chunk.map(r => ({ action: 'updateObject', body: r })) }); break; }
    catch (e) { if (t >= 3) throw e; await new Promise(r => setTimeout(r, 2000 * (t + 1))); }
  }
  console.log(`Indexed ${Math.min(i + BATCH, records.length)}/${records.length}`);
}
console.log('Done.');
