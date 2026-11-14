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

// RESEARCH_DOCS lives in public/canton/app.js; extract the literal entries.
const appJs = readFileSync(new URL('../public/canton/app.js', import.meta.url), 'utf8');
const docsBlock = appJs.match(/const RESEARCH_DOCS = \[([\s\S]*?)\n\s*\];/)[1];
const researchDocs = [...docsBlock.matchAll(/\{ id: '([^']+)', href: '([^']+)', kind: '([^']+)', date: '([^']+)', author: '[^']*', title: ("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'), desc: ("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g)]
  .map(m => ({ id: m[1], href: m[2], kind: m[3], title: m[4].slice(1, -1).replace(/\\'/g, "'"), desc: m[5].slice(1, -1).replace(/\\'/g, "'") }));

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
    kind: 'Spotlight',
    categories: p ? (p.categories || []).slice(0, 1) : [],
    stars: 0,
    href: '#/research/' + s.id,
  });
}

console.log(`Built ${records.length} records (${researchDocs.length} research docs, ${spotlights.length} spotlights)`);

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

// Settings as code: applied on every sync.
await api(`/${'1'}/indexes/${INDEX}/settings`, 'PUT', {
  searchableAttributes: ['name', 'desc', 'categories', 'kind'],
  attributesForFaceting: ['type', 'categories', 'git', 'kind'],
  customRanking: ['desc(stars)'],
  hitsPerPage: 1000,
});
console.log('Settings applied');

const BATCH = 1000;
for (let i = 0; i < records.length; i += BATCH) {
  const chunk = records.slice(i, i + BATCH);
  await api(`/${'1'}/indexes/${INDEX}/batch`, 'POST', {
    requests: chunk.map(r => ({ action: 'updateObject', body: r })),
  });
  console.log(`Indexed ${Math.min(i + BATCH, records.length)}/${records.length}`);
}
console.log('Done.');
