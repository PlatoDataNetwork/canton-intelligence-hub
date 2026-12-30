var safeHref = function (u) { var s = String(u == null ? '' : u).trim(); if (!s) return ''; if (/^(#|\/(?!\/)|\.\/|\?)/.test(s)) return s; try { var x = new URL(s, location.href); return ['http:', 'https:', 'mailto:'].indexOf(x.protocol) >= 0 ? s : ''; } catch (e) { return ''; } };
/* Canton Signals — static client over data/registry.json + data/github.json.
   Every number on screen is read from those two files. Nothing is generated here
   except sums, sorts and the layouts. A value that was not collected renders as
   "not collected" / "unavailable" with the reason, never as 0. */
(() => {
const $ = (s, el = document) => el.querySelector(s);
const view = $('#view'), nav = $('#nav'), tip = $('#tip');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* Shared page header (the /api standard): window.CantonPageHead comes from
   src/components/site/page-head-html.ts; the fallback keeps a readable header if it is absent. */
const pageHead = (o) => window.CantonPageHead ? window.CantonPageHead(o)
  : `<div class="eyebrow">${o.eyebrow?.raw ?? esc(o.eyebrow)}</div><h1>${o.primary?.raw ?? esc(o.primary)}</h1>${o.lede ? `<p class="lede">${o.lede.raw ?? esc(o.lede)}</p>` : ''}`;
// Old iframe links load these helpers here; the native host already loaded them.
const imagesReady = window.CantonImages ? Promise.resolve() : new Promise(resolve => {
  const loadImageScript = (name, done) => { const s = document.createElement('script'); s.src = '/canton/' + name; s.onload = done; s.onerror = resolve; document.head.appendChild(s); };
  loadImageScript('images-data.js?v=2', () => loadImageScript('images.js?v=3', resolve));
});
const num = n => n == null ? '—' : Number(n).toLocaleString('en-US');
const na = why => `<span class="na" data-tip="${esc(why || 'Not published by any crawled source')}">unavailable</span>`;
const host = u => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return u; } };
const ext = (u, t) => `<a href="${esc(safeHref(u))}" target="_blank" rel="noopener noreferrer">${esc(t || host(u))}</a>`;
let R, G, P = {}, repoBy = {}, state = { period: '90d', regN: 60, regQ: '', regSrc: '', regRole: '', regUtil: '', regStage: '', regSort: 'name', ghSort: 'score', ghScope: 'all' };
let IX = null, IXH = null, DEV = null;
let githubPulled = '';
window.refreshGithubStats = async () => {
  if (!window.CantonGithubStats || !G) throw new Error('GitHub is still loading');
  const [response, snapshot] = await Promise.all([
    fetch(CIH.abs('data/github.json.asset.json'), { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('GitHub snapshot pointer unavailable'); return r.json(); }).then(asset => fetch(asset.url, { signal: AbortSignal.timeout(20000) })),
    window.CantonGithubStats.load(),
  ]);
  if (!response.ok) throw new Error('GitHub snapshot unavailable');
  const next = await response.json();
  window.CantonGithubStats.apply(next.repos, snapshot);
  G = next; repoBy = {};
  G.repos.forEach(r => { r.momentum ||= { score: null }; r.projects ||= []; r.projects.forEach(id => (repoBy[id] ||= []).push(r)); });
  githubPulled = snapshot.latest || '';
  window.__ciKeepScroll = true; route();
};

const STAGE_LABEL = { listed: 'Listed', announced: 'Announced', pilot: 'Pilot claimed', production: 'Production claimed', measurable: 'Measurable volume claimed', recurring: 'Recurring volume claimed' };
const VERIF = { listed_by_both: ['Official + independent', 'good'], official_only: ['Official directory', 'blue'], independent_only: ['Independent directory only', 'warn'] };
const LINK_STATUS = {
  reachable: ['Reachable', 'good', 'The URL answered when checked'],
  blocked: ['Refuses bots', 'warn', 'The site returned 401/403/429 to an automated request. This says nothing about whether the link works in a browser.'],
  broken: ['Broken', 'bad', 'The URL returned 404/410 or the domain did not resolve'],
  error: ['Check failed', 'warn', 'Timeout, TLS error or 5xx during the check'],
  published_by_source_not_checked: ['Not checked', '', 'Published by the source directory. Social platforms answer automated requests with login walls, so the link is not machine-checked.'],
};
const COMP_LABEL = { activity: 'Development activity', contributors: 'Contributor breadth & retention', releases: 'Release consistency', responsiveness: 'Issue & PR responsiveness', process: 'Engineering process', docs_integration: 'Docs & ecosystem integration' };
const MISSING_WHY = { releases: 'Not applicable: the repository has never tagged a release', responsiveness: 'Not collected: PR/issue data needs GitHub API quota (unauthenticated limit reached, or repo outside the active set)', process: 'Not collected: tree snapshot unavailable', docs_integration: 'Not collected: tree snapshot unavailable', activity: 'Not applicable: repository younger than 30 days' };

/* ---------- automatic rollover explainers (every KPI, chart point and column header) ---------- */
const TIP_DICT = [
  [/momentum/i, 'Developer Momentum Score, 0–100: weighted blend of development activity, contributor breadth and retention, release cadence, PR/issue responsiveness, engineering process and docs. Missing parts are re-weighted, never counted as zero.'],
  [/human commits|commits/i, 'Commits written by people in the stated window, summed across attributed public GitHub repositories. Bot and automation commits and merge commits are excluded.'],
  [/contributor/i, 'Distinct human commit authors in public repositories over the stated window, de-duplicated by hashed e-mail.'],
  [/repositor/i, 'Public GitHub repositories attributed to the project via its directory profile or seed organisation.'],
  [/tags|releases/i, 'Git tags (releases) created in the stated window across attributed repositories.'],
  [/stars/i, 'GitHub stars summed across attributed repositories, as reported by the GitHub API.'],
  [/news|announcement/i, 'News items from canton.network news, press and blog that mention the project, matched by name.'],
  [/projects in registry|projects scored|projects/i, 'Canonical projects after merging the official canton.network directory and the independent canton.wiki listing.'],
  [/constituent/i, 'Assets in the CIPX basket: Canton Coin holds 50%, eligible ecosystem tokens split the other 50% equally.'],
  [/observation/i, 'Dated daily price observations stored for index assets; used for index history and backtests.'],
  [/market cap/i, 'Circulating supply × current price, as reported by the market data source. Not verified on-chain.'],
  [/volume/i, 'Trading volume reported by the market data source over the stated window. Exchange-reported, not verified.'],
  [/diluted/i, 'Maximum supply × current price, as reported by the market data source.'],
  [/supply/i, 'Circulating supply as a share of total supply, from the market data source.'],
  [/all-time high/i, 'Percentage change between the current price and the highest recorded price.'],
  [/active users|posts|topics|members|registered/i, 'Public Canton Forum statistics endpoint, counted over the stated window.'],
  [/channels|social|chats/i, 'Count of community links published on the project directory profile. Presence only, no audience figures.'],
  [/merge/i, 'Median hours from PR opened to merged, across PRs merged in the last 90 days.'],
  [/research|papers|spotlight|showcase|whitepaper/i, 'Articles published in the Canton Signals research library.'],
];
const tipFor = l => { for (const [re, d] of TIP_DICT) if (re.test(l)) return d; return ''; };
function autoTip(el) {
  if (!el || !el.closest) return null;
  const svgEl = el.closest('circle,rect,path,g');
  if (svgEl && svgEl.closest('svg')) { const ti = svgEl.querySelector(':scope > title'); if (ti) { svgEl.dataset.tip = esc(ti.textContent).replace(' — ', '<br><span>') + (ti.textContent.includes(' — ') ? '</span>' : ''); ti.remove(); return svgEl; } }
  const k = el.closest('.kpi');
  if (k) { const l = k.querySelector('span')?.textContent || '', v = k.querySelector('b')?.textContent || '', sm = k.querySelector('small')?.textContent || '';
    k.dataset.tip = `<b>${esc(l)}: ${esc(v)}</b><br><span>${esc(tipFor(l) || 'Calculated from the public sources listed on the Sources page.')}${sm ? ' ' + esc(sm) + '.' : ''}</span>`; return k; }
  const th = el.closest('th');
  if (th && th.textContent.trim()) { const l = th.textContent.trim(), d = tipFor(l); if (!d) return null; th.dataset.tip = `<b>${esc(l)}</b><br><span>${esc(d)}</span>`; return th; }
  return null;
}
/* ---------- tooltip ---------- */
/* Reading data-tip undoes one level of escaping, so names and labels in it could become markup again.
   It is parsed in an inert template and only bare b, br, i and span tags are kept. */
function tipHtml(value) {
  const box = document.createElement('template'); box.innerHTML = value;
  const walk = node => [...node.childNodes].map(n => {
    if (n.nodeType === 3) return esc(n.data);
    if (n.nodeType !== 1) return '';
    const tag = n.localName;
    return tag === 'br' ? '<br>' : /^(?:b|i|span)$/.test(tag) ? `<${tag}>${walk(n)}</${tag}>` : walk(n);
  }).join('');
  return walk(box.content);
}
document.addEventListener('mousemove', e => {
  let t = e.target.closest('[data-tip]');
  if (!t) t = autoTip(e.target);
  if (!t) { tip.style.display = 'none'; return; }
  tip.innerHTML = tipHtml(t.dataset.tip); tip.style.display = 'block';
  const w = tip.offsetWidth, hh = tip.offsetHeight;
  tip.style.left = Math.min(window.innerWidth - w - 8, e.clientX + 14) + 'px';
  tip.style.top = (e.clientY + hh + 24 > window.innerHeight ? e.clientY - hh - 10 : e.clientY + 16) + 'px';
});

/* ---------- small components ---------- */
const logo = (p, cls = '') => p.logo
  ? `<img class="logo ${cls}" ${window.CantonImages ? window.CantonImages.attributes(p.logo, cls.includes('lg') || cls.includes('scp') ? 72 : 48, cls.includes('lg') || cls.includes('scp') ? 72 : 48, cls.includes('lg') || cls.includes('scp') ? '72px' : '48px', false) : `src="${esc(safeHref(p.logo))}" loading="lazy" decoding="async"`} alt="" onerror="this.outerHTML='<span class=&quot;logo ph ${cls}&quot;>${(String(p.name || '?').match(/[A-Za-z0-9]/) || ['?'])[0]}</span>'">`
  : `<span class="logo ph ${cls}">${esc(p.name[0])}</span>`;
const pill = (t, cls = '', tipText = '') => `<span class="pill ${cls}"${tipText ? ` data-tip="${esc(tipText)}"` : ''}>${t}</span>`;
const dot = c => `<i class="dot ${c}"></i>`;
const gitTag = g => g.repos.length
  ? `<span class="git-tag on" data-tip="${g.repos.length} public repo${g.repos.length > 1 ? 's' : ''} tracked — see the Git tab on the details page"><i></i>Git connected</span>`
  : `<span class="git-tag" data-tip="No public GitHub repositories are linked to this project yet"><i></i>No Git data</span>`;
const analyseBtn = p => `<button class="pc-analyse" type="button" data-analyse="${esc(p.id)}" aria-label="Ask the Agent about ${esc(p.name)}" title="Ask the Agent about ${esc(p.name)}"><i class="pa-orb"></i>Agent</button>`;
const flipBtn = (p, back) => `<button class="pc-flip" type="button" aria-label="Flip ${esc(p.name)} ${back ? 'back to summary' : 'to details'}" title="${back ? 'Show summary' : 'Show details'}" onclick="event.stopPropagation();this.closest('.pcard').classList.toggle('flipped')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg></button>`;
const scoreHtml = m => m && m.score != null
  ? `<span class="score" data-tip="${esc(`Momentum ${m.score} / 100 · ${m.weight_covered}% of weight measured${m.missing.length ? ' · missing: ' + m.missing.map(k => COMP_LABEL[k]).join(', ') : ''}`)}">${m.score.toFixed(1)}</span>`
  : `<span class="na" data-tip="${esc(m && m.excluded ? 'Not scored: ' + m.excluded : 'Not scored')}">n/a</span>`;
function bars(rows, { max, unit = '' } = {}) {
  const m = max || Math.max(1, ...rows.map(r => r.v));
  return `<div class="bars">${rows.map(r => `<div class="l">${r.href ? `<a href="${esc(safeHref(r.href))}" style="color:inherit">${esc(r.label)}</a>` : esc(r.label)}</div>
    <div class="t" data-tip="<b>${esc(r.label)}</b><br><span>${num(r.v)} ${esc(unit)}</span>${r.note ? '<br><span>' + esc(r.note) + '</span>' : ''}"><div class="b" style="width:${(100 * r.v / m).toFixed(1)}%"></div></div>
    <div class="v">${num(r.v)}</div>`).join('')}</div>`;
}
function columns(points, { h = 150, unit = 'commits' } = {}) {
  const W = 760, pad = 26, m = Math.max(1, ...points.map(p => p.v)), bw = (W - pad) / points.length;
  const ticks = [0, .5, 1].map(f => Math.round(m * f));
  const every = Math.ceil(points.length / 12);
  return `<svg viewBox="0 0 ${W} ${h + 22}" width="100%" role="img" aria-label="${esc(unit)} over time">
    ${ticks.map(t => { const y = h - (t / m) * (h - 8); return `<line x1="${pad}" x2="${W}" y1="${y}" y2="${y}" stroke="#232327"/><text x="${pad - 5}" y="${y + 3}" fill="#7d7d86" font-size="10" text-anchor="end">${t >= 1000 ? (t / 1000).toFixed(1) + 'k' : t}</text>`; }).join('')}
    ${points.map((p, i) => { const bh = (p.v / m) * (h - 8), x = pad + i * bw; return `<g data-tip="<b>${esc(p.label)}</b><br><span>${num(p.v)} ${esc(unit)}${p.extra ? ' · ' + esc(p.extra) : ''}</span>">
      <rect x="${x}" y="0" width="${bw}" height="${h}" fill="transparent"/>
      <rect x="${x + Math.min(2, bw * .15)}" y="${h - bh}" width="${Math.max(1, bw - 2 * Math.min(2, bw * .15))}" height="${bh}" rx="${Math.min(3, bw / 3)}" fill="#e6ff6a"/>
      ${i % every === 0 ? `<text x="${x + bw / 2}" y="${h + 15}" fill="#7d7d86" font-size="10" text-anchor="middle">${esc(p.tick ?? p.label)}</text>` : ''}</g>`; }).join('')}
  </svg>`;
}
function observedDaily(repos) {
  const rows = repos.map(r => ({ day: r.analysis.daily_371, end: Date.parse(new Date(r.analysis.analyzed_at * 1000).toISOString().slice(0,10) + 'T00:00:00Z') }));
  if (!rows.length) return { days: [], end: G.generated_at * 1000 };
  const end = Math.min(...rows.map(r => r.end));
  const start = Math.max(...rows.map(r => r.end - (r.day.length - 1) * 864e5));
  const days = [];
  for (let date = start; date <= end; date += 864e5) days.push(rows.reduce((sum, r) => sum + (r.day[r.day.length - 1 - Math.round((r.end - date) / 864e5)] ?? 0), 0));
  return { days, end };
}
function heat(daily, observedEnd = G.generated_at * 1000) {
  const m = Math.max(1, ...daily), end = new Date(observedEnd);
  const shade = v => v === 0 ? '#17171a' : ['#2a3000', '#566600', '#9db800', '#e6ff6a'][Math.min(3, Math.floor(4 * Math.sqrt(v / m) - 1e-9))];
  const pad = (new Date(end - (daily.length - 1) * 864e5)).getUTCDay();
  return `<div class="scroll"><div class="heat">${'<i style="visibility:hidden"></i>'.repeat(pad)}${daily.map((v, i) => {
    const d = new Date(end - (daily.length - 1 - i) * 864e5).toISOString().slice(0, 10);
    return `<i style="background:${shade(v)}" data-tip="<b>${d}</b><br><span>${v} human commits</span>"></i>`; }).join('')}</div></div>`;
}
function series(repos, period) {
  if (period === 'all' || period === '365d') {
    const n = period === 'all' ? 36 : 12, out = [];
    for (let i = 36 - n; i < 36; i++) {
      let v = 0, label = '';
      repos.forEach(r => { const m = r.analysis.monthly[i]; v += m.commits; label = m.m; });
      out.push({ label, v, tick: label.slice(2) });
    }
    return out;
  }
  const n = { '7d': 7, '30d': 30, '90d': 90 }[period], { days, end } = observedDaily(repos), out = [];
  const currentEnd = Date.parse(G.generated + 'T00:00:00Z');
  for (let i = 0; i < n; i++) {
    const date = currentEnd - (n - 1 - i) * 864e5;
    const index = days.length - 1 - Math.round((end - date) / 864e5);
    const v = date <= end && index >= 0 ? days[index] ?? null : null;
    const d = new Date(date).toISOString().slice(0, 10);
    out.push({ label: d, v, tick: d.slice(5) });
  }
  return out;
}
const analysed = rs => rs.filter(r => r.analysis);
const inScope = r => state.ghScope === 'all' || r.seed || r.canton_reference;
function projGh(id) {
  const repos = repoBy[id] || [], an = analysed(repos), sc = an.filter(r => r.momentum.score != null);
  let w = 0, s = 0; sc.forEach(r => { const k = Math.log1p(r.analysis.windows['365d'].commits) + 1; w += k; s += k * r.momentum.score; });
  const sum = p => an.reduce((a, r) => a + r.analysis.windows[p].commits, 0);
  return { repos, an, score: sc.length ? s / w : null, c90: sum('90d'), prev90: an.reduce((a, r) => a + r.analysis.commits_prev_90d, 0), sum,
    canton: repos.filter(r => r.canton_reference || r.seed).length };
}

/* ---------- navigation ---------- */
const ROUTES = [
  ['Ecosystem', [['', 'Overview'], ['registry', 'Registry'], ['universe', 'Galaxy'], ['mindmap', 'MindMap'], ['network', 'Graph']]],
  ['Markets & Chain', [['index', 'CIPX Index'], ['explorer', 'Explorer']]],
  ['Analytics', [['feed', 'Signals'], ['divergence', 'Divergence'], ['github', 'GitHub']]],
  ['Signals & Events', [['adoption', 'Adoption'], ['calendar', 'Calendar'], ['community', 'Community']]],
  ['Research', [['research', 'Research'], ['whitepapers', 'Whitepapers']]],
  ['Provenance', [['coverage', 'Sources'], ['method', 'Methodology']]],
];
const NAV_ICONS = {
  '': '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  registry: '<path d="M12 2 2 7l10 5 10-5-10-5z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
  explorer: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  index: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  feed: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0V9"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6z"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  research: '<path d="M10 2v6.3a2 2 0 0 1-.17.82L4.7 19.5A1 1 0 0 0 5.62 21h12.76a1 1 0 0 0 .92-1.5l-5.13-10.38a2 2 0 0 1-.17-.82V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>',
  showcase: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
  whitepapers: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  universe: '<circle cx="12" cy="12" r="3.2"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(-24 12 12)"/>',
  network: '<circle cx="12" cy="12" r="3"/><circle cx="5" cy="5" r="2.2"/><circle cx="19" cy="5" r="2.2"/><circle cx="5" cy="19" r="2.2"/><circle cx="19" cy="19" r="2.2"/><path d="m7 7 3.4 3.4M17 7l-3.4 3.4M7 17l3.4-3.4M17 17l-3.4-3.4"/>',
  mindmap: '<path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/><path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4"/><path d="M17.599 6.5a3 3 0 0 0 .399-1.375"/><path d="M6.003 5.125A3 3 0 0 0 6.401 6.5"/><path d="M3.477 10.896a4 4 0 0 1 .585-.396"/><path d="M19.938 10.5a4 4 0 0 1 .585.396"/><path d="M6 18a4 4 0 0 1-1.967-.516"/><path d="M19.967 17.484A4 4 0 0 1 18 18"/>',
  adoption: '<path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="m12 2 9 5H3z"/>',
  divergence: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  community: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  coverage: '<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>',
  method: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>'
};
const navIcon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NAV_ICONS[k] || ''}</svg>`;
function drawNav(cur) {
  if (!nav) return;
  nav.innerHTML = '<div class="nav-scroll">' + ROUTES.map(([, items]) => items.map(([k, l]) => `<a href="#/${k}" class="${cur === k ? 'on' : ''}">${navIcon(k)}<span class="nav-label">${l}</span></a>`).join('')).join('<hr class="nav-sep">') +
    `<div class="stamp">Registry snapshot ${esc(R.generated)}<br>GitHub snapshot ${esc(G.generated)}<br>GitHub dashboards: authenticated API</div></div>` +
    `<div class="nav-account"><span class="nav-avatar">G</span><span class="nav-account-meta"><b>Guest</b><span>Free Forever</span></span></div>`;
}

/* ---------- views ---------- */
function overview() {
  const c = R.coverage.records, util = {}, roles = {}, st = {};
  R.projects.forEach(p => { p.utilities.forEach(u => util[u] = (util[u] || 0) + 1); p.roles.forEach(u => roles[u] = (roles[u] || 0) + 1); st[p.adoption.stage] = (st[p.adoption.stage] || 0) + 1; });
  const an = analysed(G.repos), c90 = an.filter(r => r.seed || r.canton_reference).reduce((a, r) => a + r.analysis.windows['90d'].commits, 0);
  const socialTypes = new Set(['x', 'linkedin', 'discord', 'telegram', 'youtube', 'medium']);
  const socialLinks = R.projects.flatMap(p => p.links).filter(l => socialTypes.has(l.type));
  const ghOwner = u => (u.match(/github\.com\/([^/?#]+)/i) || [])[1]?.toLowerCase();
  const ghSet = new Set(Object.keys(G.orgs).map(o => o.toLowerCase())); R.projects.forEach(p => p.links.forEach(l => { const o = l.type === 'github' && ghOwner(l.url); if (o) ghSet.add(o); }));
  const ghAccounts = ghSet.size;
  const top = an.filter(r => r.momentum.score != null && (r.seed || r.canton_reference)).sort((a, b) => b.momentum.score - a.momentum.score).slice(0, 8);
  const ixIn = IX && Array.isArray(IX.constituents) ? IX.constituents.filter(c => c.target > 0).length : null;
  const ixPrices = IXH && IXH.prices ? IXH.prices : null;
  const ixObs = ixPrices ? Object.values(ixPrices).reduce((a, v) => a + (Array.isArray(v) ? v.length : 0), 0) : null;
  const commitsAll = an.reduce((a, r) => a + (r.analysis.windows['all']?.commits || 0), 0);
  const subSectors = new Set(R.projects.flatMap(p => p.categories || [])).size;
  const f = R.community.forum.stats;
  const caps = [
    ['Project Registry', 'live', `${num(c.canonical_projects)} canonical records merged from ${num(c.official_extracted)} official and ${num(c.wiki_extracted)} independent listings`, 'registry'],
    ['Project pages', 'live', 'Multi-angle research briefings, website captures, engineering, token markets, exports and evidence', 'registry'],
    ['GitHub intelligence', 'live', `${num(an.length)} repositories analysed from commit history; ${num(an.filter(r => r.activity).length)} with PR/issue data (API quota-limited)`, 'github'],
    ['Website & market intelligence', 'live', 'On-demand public metadata, screenshots and verified token markets for every registry project', 'registry'],
    ['Ecosystem MindMap', 'live', `${num(R.relationships.length)} evidence-cited relationships + repository ownership`, 'mindmap'],
    ['Institutional adoption index', 'live', 'Evidence ladder from official directory text and news; each stage quotes its source sentence', 'adoption'],
    ['Divergence monitor', 'live', 'Engineering trend vs official-announcement trend, per project', 'divergence'],
    ['Community intelligence', 'live', `Canton Forum statistics plus ${num(R.projects.filter(p => p.links.some(l => /twitter|x\.com|linkedin|discord|telegram|youtube/i.test(l.type + ' ' + (l.url || '')))).length)} projects' social profiles`, 'community'],
    ['Network data (validators, Canton Coin)', 'live', 'Canton Explorer: live network activity through the cached Lighthouse feed', 'explorer'],
    ['Canton Signal Feed', 'live', 'Official network news plus rotating live discovery across every registry company', 'feed'],
    ['Research library', 'live', `${num(RESEARCH_DOCS.length)} research papers, including the RWA Spotlight series`, 'research'],
    ['Canton Index (CIPX)', 'live', ixIn != null ? `${ixIn} constituents · 50% Canton Coin, 40% screened ecosystem, 10% Registry-only & small caps · daily observed prices` : '50% Canton Coin, 40% screened ecosystem, 10% Registry-only & small caps · daily observed prices', 'index'],
  ];
  if (window.__ciOverviewStats == null) { window.__ciOverviewStats = {}; const apply = st => { Object.assign(window.__ciOverviewStats, st); const S = window.__ciOverviewStats; const set = (k, v) => { if (typeof v === 'number') document.querySelectorAll(k).forEach(el => { el.textContent = num(v); }); }; set('[data-overview-signals]', S.signals); set('[data-overview-news]', S.news); if (typeof S.registryAdditions === 'number') set('[data-overview-projects]', R.projects.length + S.registryAdditions); };
    fetch('/api/public/overview-stats').then(r => r.ok ? r.json() : null).then(j => { if (j && j.stats) apply(j.stats); }).catch(() => {});
    fetch('/api/public/feed-items?count=1&all=1').then(r => r.ok ? r.json() : null).then(j => { if (j && typeof j.count === 'number') apply({ signals: j.count }); }).catch(() => {}); }
  const OS = window.__ciOverviewStats || {};
  const capDot = { live: 'good', partial: 'warn', off: '' }, capWord = { live: 'Live', partial: 'Partial', off: 'Not connected' };
  view.innerHTML = `
  ${pageHead({ eyebrow: 'Ecosystem Overview', primary: { raw: '<span class="notranslate" translate="no">Canton Signals.</span>' }, secondary: 'Open Source Intelligence.', lede: `A sourced registry of the Canton Network ecosystem. Every figure below is extracted from a public source on ${R.generated}; where a source could not be read, the gap is shown instead of a number.` })}
  <div class="card"><div class="kpis kpis-overview">
    <a class="kpi kpi-link" href="#/registry"><b data-overview-projects>${num(R.projects.length + (OS.registryAdditions || 0))}</b><span>Projects in Registry</span></a>
    <a class="kpi kpi-link" href="#/github"><b>${num(G.repos.length)}</b><span>Repositories Tracked</span></a>
    <div class="kpi"><b>${num(c90)}</b><span>Human Commits, 90 Days</span></div>
    <a class="kpi kpi-link" href="#/developers" aria-label="Open Developers"><b data-overview-developers>${DEV ? num(DEV.developers) : '—'}</b><span>Developers Identified</span></a>
    <a class="kpi kpi-link" href="#/developers" aria-label="Open Developers"><b data-overview-dev-commits>${num(commitsAll)}</b><span>Developer Commits</span></a>
    <a class="kpi kpi-link" href="#/signals"><b data-overview-news>${num(OS.news ?? R.news.length)}</b><span>News Items Indexed</span></a>
    <a class="kpi kpi-link" href="#/mindmap"><b>${num(R.relationships.length)}</b><span>Relationships Mapped</span></a>
    <a class="kpi kpi-link" href="#/research"><b>${num(RESEARCH_DOCS.length)}</b><span>Research Papers</span></a>
    <a class="kpi kpi-link" href="#/index"><b data-overview-constituents>${ixIn != null ? num(ixIn) : '—'}</b><span>Index Constituents</span></a>
    <a class="kpi kpi-link" href="#/signals"><b data-overview-signals>${OS.signals != null ? num(OS.signals) : '—'}</b><span>Signals</span></a>
  </div></div>
  <div class="grid g2">
    <div class="card"><h2>Projects by network utility</h2><p class="sub">Tags assigned by the official directory. A project can carry several.</p>${bars(Object.entries(util).sort((a, b) => b[1] - a[1]).map(([label, v]) => ({ label, v, href: '#/registry?util=' + encodeURIComponent(label) })), { unit: 'projects' })}</div>
    <div class="card"><h2>Projects by Canton role</h2><p class="sub">Roles assigned by the official directory.</p>${bars(Object.entries(roles).sort((a, b) => b[1] - a[1]).map(([label, v]) => ({ label, v, href: '#/registry?role=' + encodeURIComponent(label) })), { unit: 'projects' })}
      <h2 style="margin-top:22px">Adoption evidence ladder</h2><p class="sub">Highest stage for which a source sentence exists. Claims, not verification.</p>${bars(R.stages.map(s => ({ label: STAGE_LABEL[s], v: st[s] || 0, href: '#/adoption' })), { unit: 'projects' })}</div>
  </div>
  <div class="grid g2">
    ${(() => { const rs = G.repos, an = rs.filter(r => r.analysis), sum = (xs, f) => xs.reduce((t, r) => t + (+f(r) || 0), 0);
      const langs = new Set(rs.map(r => r.language).filter(Boolean)).size, now = Date.now() / 1000;
      const tiles = [
        [num(ghAccounts), 'GitHub accounts'], [num(rs.length), 'Repositories'], [num(an.length), 'Repositories analysed'],
        [num(sum(rs, r => r.stars)), 'Total stars'], [num(sum(rs, r => r.forks)), 'Total forks'], [num(sum(rs, r => r.open_issues_and_prs)), 'Open issues & PRs'],
        [num(sum(an, r => r.analysis.commits_total - (r.analysis.commits_bot || 0))), 'Human commits, all time'], [num(sum(an, r => r.analysis.contributors_total)), 'Contributors'], [num(sum(an, r => r.analysis.new_contributors_90d)), 'New contributors, 90 days'],
        [num(rs.filter(r => r.canton_reference).length), 'Canton-referencing repos'], [num(rs.filter(r => r.pushed_at && (now - Date.parse(r.pushed_at) / 1000) < 90 * 86400).length), 'Repos pushed, 90 days'], [num(langs), 'Languages']];
      return `<div class="card"><h2>GitHub Stats</h2><p class="sub">Registry-linked GitHub accounts, snapshot ${esc(G.generated || '')}.</p>
      <div class="gh-stats" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px">${tiles.map(([v, l]) => `<a class="kpi kpi-link" href="#/github"><b>${v}</b><span>${l}</span></a>`).join('')}</div>
      <p class="src" style="margin-top:14px"><a href="#/github">Open GitHub Stats</a></p></div>`; })()}
    <div class="card"><h2>Developer momentum — Canton repositories</h2><p class="sub">Top scored repositories.</p>
      <div class="scroll"><table><tr><th>Repository</th><th class="n">Contributors</th><th class="n">Momentum</th></tr>
      ${top.map(r => `<tr class="row" onclick="CIH.hash='#/repo/${esc(r.full_name)}'"><td><a href="https://github.com/${esc(r.full_name)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" style="color:inherit">${esc(r.full_name)}</a></td><td class="n">${num(r.analysis.windows['90d'].contributors)}</td><td class="n">${scoreHtml(r.momentum)}</td></tr>`).join('')}</table></div></div>
  </div>
  <div class="card"><h2>What is live in this build</h2><p class="sub">Status of each module against the build brief.</p>
    <table>${caps.map(([n, s, d, r]) => `<tr class="row" onclick="CIH.hash='#/${r}'"><td style="width:260px">${esc(n)}</td><td style="width:140px">${dot(capDot[s])} ${capWord[s]}</td><td${r === 'index' ? ' data-overview-index-status' : ''} style="color:var(--ink2)">${esc(d)}</td></tr>`).join('')}</table></div>`;
}

// Optional market requests only update their own fields: never block the page,
// reset its scroll, or overwrite another view the visitor has opened meanwhile.
function updateOverviewIndex() {
  const count = IX?.constituents?.filter(c => c.target > 0).length;
  const prices = IXH?.prices;
  const set = (selector, value) => { const el = view.querySelector(selector); if (el) el.textContent = value; };
  if (count != null) {
    set('[data-overview-constituents]', num(count));
    set('[data-overview-index-status]', `${count} constituents · 50% Canton Coin, 40% screened ecosystem, 10% Registry-only & small caps · daily observed prices`);
  }
  if (prices) {
    set('[data-overview-observations]', num(Object.values(prices).reduce((a, v) => a + (Array.isArray(v) ? v.length : 0), 0)));
  }
}

// Same rule as updateOverviewIndex: the developer summary is optional and only
// fills its own cards when it arrives.
function updateOverviewDevelopers() {
  if (!DEV) return;
  const set = (selector, value) => { const el = view.querySelector(selector); if (el) el.textContent = value; };
  set('[data-overview-developers]', num(DEV.developers));
}

function registry(q) {
  ['util', 'role', 'stage', 'src'].forEach(k => { if (q.get(k) != null) state[{ util: 'regUtil', role: 'regRole', stage: 'regStage', src: 'regSrc' }[k]] = q.get(k); });
  const utils = [...new Set(R.projects.flatMap(p => p.utilities))].sort(), roles = [...new Set(R.projects.flatMap(p => p.roles))].sort();
  const opt = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`;
  view.innerHTML = `<div class="eyebrow">Master ecosystem database</div><h1>Project Registry</h1>
  <p class="lede">One canonical record per project, merged from the official directory, the independent Canton Wiki and CCTools. Records merge only on identical names, or same website domain plus a name prefix; everything else stays separate and is linked in the graph.</p>
  <div class="tools reg-tools">
    <div class="reg-search">
      <input type="search" id="q" placeholder="Search name, description, legal entity…" value="${esc(state.regQ)}">
      <div class="vswitch" role="group" aria-label="Layout"><button type="button" data-v="list" aria-label="List view" title="List view"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg></button><button type="button" data-v="grid" aria-label="Grid view" title="Grid view"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg></button></div>
    </div>
    <div class="reg-filters">
      <select id="fsrc" aria-label="Filter by source">${opt('', 'All sources', state.regSrc)}${Object.entries(VERIF).map(([k, v]) => opt(k, v[0], state.regSrc)).join('')}</select>
      <select id="frole" aria-label="Filter by role">${opt('', 'All roles', state.regRole)}${roles.map(r => opt(r, r, state.regRole)).join('')}</select>
      <select id="futil" aria-label="Filter by utility">${opt('', 'All utilities', state.regUtil)}${utils.map(r => opt(r, r, state.regUtil)).join('')}</select>
      <select id="fstage" aria-label="Filter by adoption stage">${opt('', 'Any adoption stage', state.regStage)}${R.stages.map(s => opt(s, STAGE_LABEL[s], state.regStage)).join('')}</select>
      <select id="fsort" aria-label="Sort projects">${[['name', 'Sort: name'], ['complete', 'Sort: record completeness'], ['stage', 'Sort: adoption stage'], ['gh', 'Sort: momentum'], ['rel', 'Sort: relationships']].map(([v, l]) => opt(v, l, state.regSort)).join('')}</select>
    </div>
  </div><div id="regTable"></div>`;
  if (!state.regView) state.regView = localStorage.getItem('ci-regview') || 'grid';
  const draw = () => {
    const ql = state.regQ.toLowerCase();
    let rows = R.projects.filter(p => (!state.regSrc || p.verification === state.regSrc) && (!state.regRole || p.roles.includes(state.regRole)) &&
      (!state.regUtil || p.utilities.includes(state.regUtil)) && (!state.regStage || p.adoption.stage === state.regStage) &&
      (!ql || (p.name + ' ' + (p.tagline?.text || '') + ' ' + p.descriptions.map(d => d.text).join(' ') + ' ' + (p.facts['Legal Name']?.value || '') + ' ' + (p.aliases || []).map(a => a.name).join(' ')).toLowerCase().includes(ql)));
    const gh = Object.fromEntries(rows.map(p => [p.id, projGh(p.id)]));
    const sorts = { name: (a, b) => a.name.localeCompare(b.name), complete: (a, b) => b.completeness - a.completeness, stage: (a, b) => b.adoption.stage_index - a.adoption.stage_index || b.adoption.news_mentions - a.adoption.news_mentions,
      gh: (a, b) => (gh[b.id].score ?? -1) - (gh[a.id].score ?? -1), rel: (a, b) => b.relationship_count - a.relationship_count };
    rows.sort(sorts[state.regSort]);
    const box = $('#regTable'), lv = state.regView === 'list';
    box.className = lv ? 'card reg-list' : 'reg-grid';
    document.querySelectorAll('.vswitch button').forEach(b => b.classList.toggle('on', b.dataset.v === state.regView));
    const moreBtn = rows.length > state.regN ? `<div class="reg-more"><button class="more" id="more">Show ${Math.min(60, rows.length - state.regN)} more</button></div>` : '';
    if (!lv) {
      box.innerHTML = `<div class="reg-count">${num(rows.length)} of ${num(R.projects.length)} projects</div><div class="pgrid">${rows.slice(0, state.regN).map((p, i) => { const g = gh[p.id], v = VERIF[p.verification];
        const tags = [...p.roles.filter(r => !r.startsWith('Apps (')), ...p.utilities].slice(0, 3);
        const site = p.website || (p.links.find(l => l.type === 'website') || {}).url;
        const ghUrl = (p.links.find(l => l.type === 'github') || {}).url;
        const host = u => u.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        return `<div class="pcard" tabindex="0" role="button" aria-label="${esc(p.name)} — show details" style="--i:${Math.min(i, 24)}"><div class="pc-inner">
        <div class="pc-face pc-front">
          ${flipBtn(p, false)}
          <div class="pc-top">${logo(p)}<div class="pc-id"><b>${esc(p.name)}</b><span>${dot(v[1])} ${v[0]}</span></div></div>
          <p class="pc-desc">${esc(p.tagline?.text || p.descriptions[0]?.text || 'No description in the source directories.')}</p>
          <div class="pc-tags">${tags.map(t => pill(esc(t))).join(' ') || (p.categories[0] ? pill(esc(p.categories[0])) : '<span class="na">none tagged</span>')}</div>
          <div class="pc-foot">${gitTag(g)}${analyseBtn(p)}</div>
        </div>
        <div class="pc-face pc-back">
          ${flipBtn(p, true)}
          <div class="pc-top">${logo(p)}<div class="pc-id"><b>${esc(p.name)}</b><span>${STAGE_LABEL[p.adoption.stage]}</span></div></div>
          <div class="pc-more">
            <div><span>Adoption</span><b>${STAGE_LABEL[p.adoption.stage]}${p.adoption.news_mentions ? ` · ${p.adoption.news_mentions} news` : ''}</b></div>
            <div><span>Public code</span><b>${g.repos.length ? `${g.score != null ? g.score.toFixed(1) : '—'} · ${g.repos.length} repos` : 'none linked'}</b></div>
            <div><span>Company URL</span><b>${site ? `<a class="pc-url" href="${esc(safeHref(site))}" target="_blank" rel="noopener noreferrer">${esc(host(site))}</a>` : 'none'}</b></div>
            <div><span>GitHub URL</span><b>${ghUrl ? `<a class="pc-url" href="${esc(safeHref(ghUrl))}" target="_blank" rel="noopener noreferrer">${esc(ghUrl.replace(/^https?:\/\/(www\.)?github\.com\//, ''))}</a>` : 'none'}</b></div>
          </div>
          <div class="pc-actions"><a class="pc-open" href="#/project/${p.id}">Open project →</a>${analyseBtn(p)}</div>
        </div>
      </div></div>`; }).join('')}</div>${moreBtn}`;
      box.querySelectorAll('.pcard').forEach(c => {
        const flip = () => c.classList.toggle('flipped');
        c.onclick = e => { const a0 = e.target.closest('a'); if (a0 && /^https?:/.test(a0.getAttribute('href') || '')) { e.stopPropagation(); return; } if (e.target.closest('a,button')) { e.stopPropagation(); const a = e.target.closest('a'); if (a) { e.preventDefault(); CIH.hash = a.getAttribute('href'); } return; } flip(); };
        c.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === c) { e.preventDefault(); flip(); } };
        c.querySelectorAll('.pc-analyse').forEach(b => { b.onclick = e => { e.stopPropagation(); e.preventDefault();
          const id = b.dataset.analyse, pr = R.projects.find(x => x.id === id);
          window.dispatchEvent(new CustomEvent('ci:analyse', { detail: { id, name: pr ? pr.name : id } }));
          if (typeof window.CIAnalyse === 'function') window.CIAnalyse(id, pr);
        }; });
      });
      const m = $('#more'); if (m) m.onclick = () => { state.regN += 60; draw(); };
      return;
    }
    box.innerHTML = `<div class="scroll"><table><tr><th>Project <span style="text-transform:none;letter-spacing:0">· ${num(rows.length)} of ${num(R.projects.length)}</span></th><th>Roles & utilities</th><th>Listed by</th><th>Adoption evidence</th><th class="n">Public code</th><th class="n">Record</th></tr>
    ${rows.slice(0, state.regN).map(p => { const g = gh[p.id], v = VERIF[p.verification]; return `<tr class="row" onclick="CIH.hash='#/project/${p.id}'">
      <td><div class="namecell">${logo(p)}<div><b style="font-weight:600">${esc(p.name)}</b><small>${esc(p.tagline?.text || p.descriptions[0]?.text || '')}</small></div></div></td>
      <td>${[...p.roles.filter(r => !r.startsWith('Apps (')), ...p.utilities].slice(0, 3).map(t => pill(esc(t))).join(' ') || (p.categories[0] ? pill(esc(p.categories[0]), '', 'Category per canton.wiki') : '<span class="na">none tagged</span>')}</td>
      <td>${dot(v[1])} ${v[0]}</td>
      <td>${STAGE_LABEL[p.adoption.stage]}${p.adoption.news_mentions ? ` <span class="src">· ${p.adoption.news_mentions} news</span>` : ''}</td>
      <td class="n">${g.repos.length ? `${g.score != null ? g.score.toFixed(1) : '—'} <span class="src">· ${g.repos.length} repos</span>` : '<span class="na" data-tip="No code repository is linked from either directory profile. This is common for institutions and is not a negative signal.">none linked</span>'}</td>
      <td class="n" data-tip="${p.completeness}% of ${R.schema_fields.length} tracked schema fields have a sourced value">${p.completeness}%</td></tr>`; }).join('')}</table></div>${moreBtn}`;
    const m = $('#more'); if (m) m.onclick = () => { state.regN += 60; draw(); };
  };
  document.querySelectorAll('.vswitch button').forEach(b => b.onclick = () => {
    if (state.regView === b.dataset.v) return; state.regView = b.dataset.v; localStorage.setItem('ci-regview', b.dataset.v);
    const box = $('#regTable'); box.classList.add('vs-out');
    setTimeout(() => { draw(); box.classList.remove('vs-out'); box.classList.add('vs-in'); setTimeout(() => box.classList.remove('vs-in'), 450); }, 180);
  });
  $('#q').oninput = e => { state.regQ = e.target.value; state.regN = 60; draw(); };
  [['fsrc', 'regSrc'], ['frole', 'regRole'], ['futil', 'regUtil'], ['fstage', 'regStage'], ['fsort', 'regSort']].forEach(([id, k]) => $('#' + id).onchange = e => { state[k] = e.target.value; state.regN = 60; draw(); });
  draw();
}

function repoTable(repos, period) {
  return `<div class="scroll"><table><tr><th>Repository</th><th>State</th><th class="n">Commits ${period}</th><th class="n">Contributors</th><th class="n">Stars</th><th>Last human commit</th><th>Latest tag</th><th class="n">Momentum</th></tr>
  ${repos.map(r => { const a = r.analysis; return `<tr class="row" onclick="CIH.hash='#/repo/${esc(r.full_name)}'"><td><b style="font-weight:500">${esc(r.full_name)}</b>${r.canton_reference ? ' ' + pill('Canton ref', 'blue', 'Name, description or topics mention Canton / Daml / Splice') : ''}<div class="src" style="max-width:420px">${esc(r.description || '')}</div></td>
    <td>${a ? `${dot({ active: 'good', slowing: 'warn', dormant: 'bad', archived: '' }[r.state])} ${r.state}` : `<span class="na" data-tip="${esc(r.unavailable_reason)}">${r.state.replace(/_/g, ' ')}</span>`}</td>
    <td class="n">${a ? num(a.windows[period].commits) : '—'}</td><td class="n">${a ? num(a.windows[period].contributors) : '—'}</td><td class="n">${num(r.stars)}</td>
    <td class="mono">${a ? esc(a.last_human_commit || '—') : esc((r.pushed_at || '').slice(0, 10))}</td><td class="mono">${a?.tags.latest ? esc(a.tags.latest.date) : '<span class="na">no tags</span>'}</td><td class="n">${scoreHtml(r.momentum)}</td></tr>`; }).join('')}</table></div>`;
}
const seg = (cur, opts, id) => `<div class="seg" id="${id}">${opts.map(([v, l]) => `<button data-v="${v}" class="${v === cur ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const PERIODS = [['7d', '7D'], ['30d', '30D'], ['90d', '90D'], ['365d', '1Y'], ['all', 'All']];

function legacyProject(id) {
  const p = P[id]; if (!p) { view.innerHTML = `<h1>Unknown project</h1><p class="lede"><a href="#/registry">Back to the registry</a></p>`; return; }
  const g = projGh(id), v = VERIF[p.verification], rel = R.relationships.filter(e => e.a === id || e.b === id), f = p.facts;
  const fact = (k, label) => `<dt>${label || k}</dt><dd>${f[k] ? `${esc(f[k].value)} <span class="src">· ${ext(f[k].url, f[k].source)}</span>` : na()}</dd>`;
  const KIND = { same_legal_entity: 'Same legal entity', shares_domain: 'Shares website domain', mentioned_in_profile: 'Mentioned in profile', co_announced: 'Named together in news', canton_network: 'Canton Network' };
  const typeOrder = ['website', 'docs', 'github', 'gitlab', 'x', 'linkedin', 'discord', 'telegram', 'youtube', 'medium'];
  const links = [...p.links].sort((a, b) => typeOrder.indexOf(a.type) - typeOrder.indexOf(b.type));
  const missingLinks = ['website', 'docs', 'github', 'x', 'linkedin', 'discord', 'telegram', 'youtube'].filter(t => !p.links.some(l => l.type === t));
  const an = g.an.slice().sort((a, b) => b.analysis.windows['365d'].commits - a.analysis.windows['365d'].commits);
  view.innerHTML = `<div class="crumb"><a href="#/registry">Project Registry</a> / ${esc(p.name)}</div>
  <div style="display:flex;gap:18px;align-items:flex-start;margin-bottom:20px">${logo(p, 'lg')}<div>
    <h1 style="margin:0">${esc(p.name)}</h1>
    <p class="lede" style="margin:4px 0 10px">${esc(p.tagline?.text || '')}${p.tagline ? ` <span class="src">· ${esc(p.tagline.source)}</span>` : ''}</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap">${pill(dot(v[1]) + ' ' + v[0], '', 'Which directory lists this project')}${p.roles.map(r => pill(esc(r), 'blue', 'Role per canton.network')).join('')}${p.utilities.map(r => pill(esc(r), '', 'Utility tag per canton.network')).join('')}${p.categories.map(r => pill(esc(r), '', 'Category per canton.wiki')).join('')}
    ${pill('Last verified ' + esc(p.last_verified))} <a class="pill" href="#/mindmap?focus=${id}">Open in graph →</a></div>
    ${(p.aliases || []).map(a => `<p class="src" style="margin:8px 0 0">Also listed as “${esc(a.name)}” on ${esc(a.source)} — merged on ${esc(a.merge_basis)}.</p>`).join('')}
  </div></div>
  <div class="grid g2">
    <div>
      <div class="card"><h2>Description</h2>${p.descriptions.length ? p.descriptions.map(d => `<p style="margin:10px 0 2px">${esc(d.text)}</p><p class="src" style="margin:0">Source: ${ext(d.url, d.source)} — the source's own wording</p>`).join('') : `<p>${na('Neither directory publishes a description for this project')}</p>`}</div>
      <div class="card"><h2>Institutional adoption evidence</h2><p class="sub">Highest stage with a supporting sentence: <b style="color:var(--ink)">${STAGE_LABEL[p.adoption.stage]}</b>. These are claims made by the source, classified by rule; none is independently verified.</p>
        <div class="stage">${R.stages.map((s, i) => `<i class="${i <= p.adoption.stage_index && p.adoption.evidence[s] ? 'on' : ''}" data-tip="${STAGE_LABEL[s]}${p.adoption.evidence[s] ? '' : ' — no evidence found'}"></i>`).join('')}</div>
        ${R.stages.slice(1).reverse().filter(s => p.adoption.evidence[s]).map(s => `<h3 style="margin-top:14px">${STAGE_LABEL[s]}</h3>${p.adoption.evidence[s].slice(0, 4).map(e => `<div class="quote">“${esc(e.quote)}”<div class="src">${e.date ? esc(e.date) + ' · ' : ''}${ext(e.url, e.source)}</div></div>`).join('')}`).join('') || '<p class="src">No announcement, pilot or production statement found in the official directory text or canton.network news.</p>'}</div>
      ${p.wiki_sections ? `<div class="card"><h2>Product notes</h2><p class="sub">As written by canton.wiki — ${ext(p.sources.find(s => s.name === 'canton.wiki').url, 'profile')}. Not independently checked.</p>${Object.entries(p.wiki_sections).map(([k, t]) => `<h3 style="margin-top:12px">${esc(k)}</h3><p style="color:var(--ink2);margin:0;font-size:13px">${esc(t)}</p>`).join('')}</div>` : ''}
    </div>
    <div>
      <div class="card"><h2>Identity</h2><p class="sub">Each value cites the directory that published it.</p><dl class="kv">
        ${fact('Legal Name', 'Legal entity')}${fact('Headquarters')}${fact('Founded')}${fact('Founders')}${fact('Team Size', 'Team size')}${fact('Status')}${f.Chains ? fact('Chains') : ''}
        <dt>Canton roles</dt><dd>${p.roles.length ? esc(p.roles.join(', ')) + ' <span class="src">· canton.network</span>' : na('Not in the official directory, which is the only source of role tags')}</dd>
        <dt>Alternatives listed</dt><dd>${p.alternatives_listed ? esc(p.alternatives_listed.value.join(', ')) + ' <span class="src">· canton.wiki</span>' : na()}</dd>
        <dt>Record completeness</dt><dd>${p.completeness}% of ${R.schema_fields.length} tracked fields</dd>
      </dl><p class="src" style="margin:14px 0 0">No sourced value for: ${p.unavailable.map(u => u.replace(/_/g, ' ')).join(', ') || '—'}.</p></div>
      <div class="card"><h2>Links</h2><p class="sub">Published by the cited directory; website, docs and code links are machine-checked.</p><div class="links">
        ${links.map(l => { const s = LINK_STATUS[l.status]; return `<div><span class="ty">${esc(l.type)}</span>${ext(l.url, l.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 46))}<span class="pill" data-tip="${esc(s[2])}${l.checked_at ? '<br>Checked ' + esc(l.checked_at) : ''}${l.http ? ' · HTTP ' + l.http : ''}">${dot(s[1])} ${s[0]}</span><span class="src">via ${esc(l.source)}</span></div>`; }).join('')}
        ${missingLinks.length ? `<div class="src">Not published by either directory: ${missingLinks.join(', ')}.</div>` : ''}</div></div>
      <div class="card"><h2>Relationships</h2><p class="sub">${rel.length} evidence-cited link${rel.length === 1 ? '' : 's'}. <a href="#/mindmap?focus=${id}">View as graph</a></p>
        ${rel.slice(0, 14).map(e => { const o = P[e.a === id ? e.b : e.a]; return `<div style="margin:10px 0"><a href="#/project/${o.id}"><b style="font-weight:600">${esc(o.name)}</b></a> ${pill(KIND[e.kind])}<div class="src">${esc(e.evidence)}${e.url ? ' · ' + ext(e.url, 'source') : ''}</div></div>`; }).join('') || '<p class="src">No relationship found in the crawled sources.</p>'}
        ${rel.length > 14 ? `<p class="src">+ ${rel.length - 14} more in the graph.</p>` : ''}</div>
    </div>
  </div>
  <div class="card"><h2>Public code</h2>
    ${g.repos.length ? `<p class="sub">${g.repos.length} repositories attributed through ${[...new Set(g.repos.flatMap(r => r.evidence.filter(e => e.project === id).map(e => e.evidence)))].map(esc).join('; ')}. ${g.canton} reference Canton or Daml by name, description or topic${g.repos.length > g.canton ? '; the rest are the organisation\'s general repositories' : ''}.</p>
      <div class="kpis"><div class="kpi"><b>${g.score != null ? g.score.toFixed(1) : '—'}</b><span>Momentum (commit-weighted)</span></div><div class="kpi"><b>${num(g.c90)}</b><span>Human commits, 90d</span><small>${num(g.prev90)} in the prior 90d</small></div><div class="kpi"><b>${num(g.sum('365d'))}</b><span>Human commits, 1y</span></div><div class="kpi"><b>${g.an.length}</b><span>Repositories analysed</span><small>${g.repos.length - g.an.length} listed with metadata only</small></div></div>
      ${g.an.length ? `<h3 style="margin-top:16px">Monthly human commits, 36 months</h3>${columns(series(g.an, 'all'))}` : ''}
      ${repoTable([...an, ...g.repos.filter(r => !r.analysis)].slice(0, 25), '90d')}${g.repos.length > 25 ? `<p class="src">Showing 25 of ${g.repos.length}. <a href="#/github">All repositories</a></p>` : ''}`
    : `<p class="sub">No code repository is linked from this project's directory profiles, so none is attributed. Repositories are never matched by name similarity. For banks and market infrastructure this is expected and is not a negative signal.</p>`}</div>
  <div class="card"><h2>News & announcements</h2><p class="sub">canton.network items that name this project in the title, or at least twice in the body. Automatic match.</p>
    ${p.news.length ? `<table>${p.news.slice(0, 15).map(i => R.news[i]).map(a => `<tr><td class="mono" style="width:100px">${esc(a.published || '—')}</td><td>${ext(a.url, a.title)}</td><td style="width:120px" class="src">${a.kind.replace('_', ' ')}</td></tr>`).join('')}</table>` : '<p class="src">No matching item in the 280 indexed.</p>'}</div>
  <div class="card"><h2>Record provenance</h2><table><tr><th>Source</th><th>Kind</th><th>Fetched</th><th>Source last modified</th></tr>${p.sources.map(s => `<tr><td>${ext(s.url, s.url.replace(/^https?:\/\//, ''))}</td><td>${esc(s.kind)}</td><td class="mono">${esc(s.fetched_at)}</td><td class="mono">${s.source_modified ? esc(s.source_modified.slice(0, 10)) : '—'}</td></tr>`).join('')}</table></div>`;
}

function project(id, q) {
  const p = P[id];
  if (!p) { view.innerHTML = `<h1>Unknown project</h1><p class="lede"><a href="#/registry">Back to the registry</a></p>`; return; }
  if (q) {
    const t = q.get('tab'); if (t) state.companyTab = t;
    const r = q.get('r'); if (r && state.analystRun !== r) { state.analystRun = r; state.analystMode = 'run'; }
    if (q.get('new')) state.analystMode = 'library';
  }
  if (!window.CompanyDashboard) { legacyProject(id); return; }
  window.CompanyDashboard.render({
    id, p, g: projGh(id), R, G, P, view, state, repoBy,
    h: { esc, num, na, host, ext, logo, pill, dot, scoreHtml, bars, columns, series, repoTable, seg, PERIODS, STAGE_LABEL, VERIF, LINK_STATUS, COMP_LABEL },
  });
}

/* Card "Analyse" button → open the project on the Analyst tab with the prompt library. */
/* Inside the site frame, the Analyse button opens the Canton Agent focused on this project instead. */
window.CIAnalyse = (id, p) => {
  const agentTarget = parent !== window ? parent : (CIH.host ? window : null);
  if (agentTarget && p) {
    const site = p.website || (p.links.find(l => l.type === 'website') || {}).url || '';
    const g = projGh(p.id);
    agentTarget.postMessage({ type: 'ci:analyse', project: { id: p.id, name: p.name, website: site,
      category: [...(p.categories || []), ...(p.roles || [])].slice(0, 3).join(', '),
      summary: (p.tagline?.text || p.descriptions[0]?.text || '').slice(0, 600), git: g.repos.length } }, location.origin);
    return;
  }
  CIH.hash = `#/project/${encodeURIComponent(id)}?tab=analyst&new=1`;
};

/* Research articles expose a "Watch Video" action that opens the report's video in a
   full-screen overlay; one shared helper keeps the markup and close behavior in one place. */
window.CIWatchVideo = (src, title) => {
  const old = document.getElementById('ci-video-overlay');
  if (old) old.remove();
  const box = document.createElement('div');
  box.id = 'ci-video-overlay';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', title || 'Video');
  box.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(5,5,7,.93);display:flex;align-items:center;justify-content:center;padding:56px 24px 24px;box-sizing:border-box';
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:relative;max-width:1080px;width:100%';
  const v = document.createElement('video');
  v.src = src;
  v.controls = true;
  v.autoplay = true;
  v.playsInline = true;
  v.preload = 'auto';
  v.style.cssText = 'display:block;width:100%;max-height:80vh;border-radius:12px;border:1px solid rgba(230,255,106,.35);background:#0B0B0C';
  const close = document.createElement('button');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close video');
  close.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  close.style.cssText = 'position:absolute;top:-46px;right:0;width:36px;height:36px;border-radius:999px;border:1px solid rgba(230,255,106,.45);background:#141417;color:#e6ff6a;cursor:pointer;display:flex;align-items:center;justify-content:center';
  const kill = () => { box.remove(); document.removeEventListener('keydown', esc); document.documentElement.style.overflow = ''; document.body.style.overflow = ''; };
  const esc = (e) => { if (e.key === 'Escape') kill(); };
  close.addEventListener('click', kill);
  box.addEventListener('click', (e) => { if (e.target === box) kill(); });
  document.addEventListener('keydown', esc);
  wrap.appendChild(v);
  wrap.appendChild(close);
  box.appendChild(wrap);
  document.body.appendChild(box);
  document.documentElement.style.overflow = 'hidden';
  document.body.style.overflow = 'hidden';
  v.play().catch(() => {});
};

function github() {
  const scopeRepos = G.repos.filter(inScope), an = analysed(scopeRepos), per = state.period;
  const tot = an.reduce((a, r) => a + r.analysis.windows[per].commits, 0), act = an.filter(r => r.analysis.windows[per].commits > 0);
  const sortF = { score: (a, b) => (b.momentum.score ?? -1) - (a.momentum.score ?? -1), commits: (a, b) => (b.analysis?.windows[per].commits ?? -1) - (a.analysis?.windows[per].commits ?? -1), stars: (a, b) => (b.stars || 0) - (a.stars || 0), recent: (a, b) => (b.analysis?.last_human_commit || '').localeCompare(a.analysis?.last_human_commit || '') };
  const byProj = {}; an.forEach(r => (r.projects.length ? r.projects : ['~' + r.org]).forEach(k => { (byProj[k] ||= []).push(r); }));
  const board = Object.entries(byProj).map(([k, rs]) => ({ k, name: k[0] === '~' ? k.slice(1) + ' (organisation)' : P[k]?.name || k, href: k[0] === '~' ? null : '#/project/' + k, v: rs.reduce((a, r) => a + r.analysis.windows[per].commits, 0), note: rs.length + ' repositories' })).filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 15);
  const langs = {}; an.forEach(r => Object.entries(r.analysis.tree?.languages_by_file_count || {}).forEach(([l, n]) => langs[l] = (langs[l] || 0) + n));
  const tags = an.flatMap(r => r.analysis.tags.recent.map(t => ({ ...t, repo: r.full_name }))).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14);
  const dormant = an.filter(r => (r.state === 'dormant' || r.state === 'slowing') && r.analysis.commits_total - r.analysis.commits_bot >= 20).sort((a, b) => b.idle_days - a.idle_days).slice(0, 12);
  const alerts = an.filter(r => !r.archived).map(r => { const c = r.analysis.windows['90d'].commits, p = r.analysis.commits_prev_90d; return { r, c, p, d: p ? (c - p) / p : null }; })
    .filter(x => (x.p >= 15 && x.d <= -0.6) || (x.c >= 30 && (x.p === 0 || x.d >= 1))).sort((a, b) => Math.abs(b.c - b.p) - Math.abs(a.c - a.p)).slice(0, 12);
  const daily = observedDaily(an);
  const shared = {}; const idx = {};
  an.forEach(r => r.analysis.contributors.filter(c => c.commits_365d > 0).forEach(c => (idx[c.id] ||= []).push(r.full_name)));
  Object.values(idx).forEach(rs => { for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const k = [rs[i], rs[j]].sort().join(' ↔ '); shared[k] = (shared[k] || 0) + 1; } });
  const pairs = Object.entries(shared).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const pend = Object.entries(G.orgs).filter(([, o]) => o.status !== 'ok');
  const prAn = an.filter(r => r.activity && r.activity.prs_opened_90d != null).sort((a, b) => b.activity.prs_opened_90d - a.activity.prs_opened_90d).slice(0, 20);
  view.innerHTML = `${pageHead({ eyebrow: 'Developer intelligence', primary: 'GitHub intelligence.', secondary: 'Canton code, in the open.' })}
  <p class="src">History snapshot ${esc(G.generated || '')}${githubPulled ? ' · GitHub stats last pull ' + esc(githubPulled) : ''}</p>
  <p class="lede">Commit, contributor and release metrics computed from each repository's public git history; stars and descriptions from the GitHub API. A repository belongs to a project only when that project's directory profile links to it or its organisation.</p>
  <div class="tools">${seg(per, PERIODS, 'per')}${seg(state.ghScope, [['all', 'All tracked repositories'], ['canton', 'Canton-referencing + seed orgs']], 'scope')}</div>
  <div class="card"><div class="kpis">
    <div class="kpi"><b>${num(tot)}</b><span>Human commits · ${per}</span></div><div class="kpi"><b>${num(act.length)}</b><span>Active repositories</span><small>of ${num(an.length)} analysed</small></div>
    <div class="kpi"><b>${num(scopeRepos.length)}</b><span>Repositories in view</span><small>${num(scopeRepos.length - an.length)} metadata only</small></div>
    <div class="kpi"><b>${num(an.reduce((a, r) => a + r.analysis.tags.last_365d, 0))}</b><span>Tags in 12 months</span></div>
    <div class="kpi"><b>${num(an.filter(r => r.momentum.score != null).length)}</b><span>Repositories scored</span><small>method ${esc(G.method)}</small></div></div>
    <h3 style="margin-top:18px">Human commits · ${per === 'all' ? '36-month chart window' : per}</h3>${columns(series(an, per))}
    <h3 style="margin-top:14px">Daily commit heatmap · observed through ${esc(new Date(daily.end).toISOString().slice(0,10))}</h3>${heat(daily.days, daily.end)}</div>
  <div class="grid g2">
    <div class="card"><h2>Developer activity leaderboard</h2><p class="sub">Human commits by attributed project · ${per}. Seed organisations with no directory profile are shown as organisations.</p>${board.length ? bars(board.map(b => ({ label: b.name, v: b.v, href: b.href, note: b.note })), { unit: 'commits' }) : '<p class="src">No commits in this window.</p>'}</div>
    <div class="card"><h2>Language distribution</h2><p class="sub">Source files at HEAD by extension, summed over analysed repositories. File counts, not bytes.</p>${bars(Object.entries(langs).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([label, v]) => ({ label, v })), { unit: 'files' })}</div>
  </div>
  <div class="card"><h2>Repositories</h2><div class="tools" style="margin-top:8px">${seg(state.ghSort, [['score', 'Momentum'], ['commits', 'Commits'], ['recent', 'Most recent'], ['stars', 'Stars']], 'ghs')}</div>
    <div id="ghTable"></div></div>
  <div class="grid g2">
    <div class="card"><h2>Momentum alerts</h2><p class="sub">90 days vs the prior 90: down ≥60% from at least 15 commits, or up ≥100% to at least 30.</p>
      ${alerts.length ? `<table><tr><th>Repository</th><th class="n">Prior 90d</th><th class="n">Last 90d</th><th class="n">Change</th></tr>${alerts.map(x => `<tr class="row" onclick="CIH.hash='#/repo/${esc(x.r.full_name)}'"><td>${esc(x.r.full_name)}</td><td class="n">${num(x.p)}</td><td class="n">${num(x.c)}</td><td class="n">${x.d == null ? 'new' : (x.d > 0 ? '▲ +' : '▼ ') + Math.round(100 * x.d) + '%'}</td></tr>`).join('')}</table>` : '<p class="src">No repository crosses either threshold.</p>'}</div>
    <div class="card"><h2>Dormant & slowing</h2><p class="sub">No human commit in 90+ days (slowing) or 365+ (dormant); at least 20 lifetime commits. Archived repositories excluded.</p>
      ${dormant.length ? `<table><tr><th>Repository</th><th>State</th><th class="n">Idle days</th><th>Last human commit</th></tr>${dormant.map(r => `<tr class="row" onclick="CIH.hash='#/repo/${esc(r.full_name)}'"><td>${esc(r.full_name)}</td><td>${dot(r.state === 'dormant' ? 'bad' : 'warn')} ${r.state}</td><td class="n">${num(r.idle_days)}</td><td class="mono">${esc(r.analysis.last_human_commit)}</td></tr>`).join('')}</table>` : '<p class="src">None.</p>'}</div>
  </div>
  <div class="grid g2">
    <div class="card"><h2>Release timeline</h2><p class="sub">Most recent git tags across analysed repositories.</p><table>${tags.map(t => `<tr><td class="mono" style="width:100px">${esc(t.date)}</td><td>${esc(t.repo)}</td><td class="mono">${esc(t.name)}</td></tr>`).join('') || '<tr><td class="src">No tags.</td></tr>'}</table></div>
    <div class="card"><h2>Contributor collaboration</h2><p class="sub">Repository pairs sharing contributors active in the last year (matched on commit e-mail, stored only as a hash; top 40 contributors per repository).</p><table><tr><th>Pair</th><th class="n">Shared</th></tr>${pairs.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${v}</td></tr>`).join('') || '<tr><td class="src">No shared contributors found.</td></tr>'}</table></div>
  </div>
  <div class="card"><h2>Pull requests & issues · 90 days</h2><p class="sub">From the GitHub search API. Collected for the most active repositories only while the API is unauthenticated; the rest read “not collected”.</p>
    ${prAn.length ? `<div class="scroll"><table><tr><th>Repository</th><th class="n">PRs opened</th><th class="n">PRs merged</th><th class="n">Median merge time</th><th class="n">Issues opened</th><th class="n">Issues closed</th><th class="n">Open issues</th></tr>${prAn.map(r => { const a = r.activity; return `<tr class="row" onclick="CIH.hash='#/repo/${esc(r.full_name)}'"><td>${esc(r.full_name)}</td><td class="n">${num(a.prs_opened_90d)}</td><td class="n">${num(a.prs_merged_90d)}</td><td class="n">${a.pr_merge_hours_median != null ? (a.pr_merge_hours_median < 48 ? a.pr_merge_hours_median + ' h' : (a.pr_merge_hours_median / 24).toFixed(1) + ' d') : '—'}</td><td class="n">${num(a.issues_opened_90d)}</td><td class="n">${num(a.issues_closed_90d)}</td><td class="n">${num(a.issues_open_now)}</td></tr>`; }).join('')}</table></div>` : `<p>${na('GitHub search API quota not yet spent on this pass')} — not collected yet.</p>`}</div>
  ${pend.length ? `<div class="banner"><b>${pend.length} linked organisation${pend.length === 1 ? '' : 's'} not listed.</b> ${pend.map(([o, v]) => `${esc(o)} (${esc(v.status.replace(/_/g, ' '))})`).join(', ')}.</div>` : ''}`;
  const drawT = () => { const rows = scopeRepos.slice().sort((a, b) => (!!b.analysis - !!a.analysis) || sortF[state.ghSort](a, b)); $('#ghTable').innerHTML = repoTable(rows.slice(0, 60), per) + (rows.length > 60 ? `<p class="src">Showing 60 of ${rows.length}.</p>` : ''); };
  drawT();
  const bind = (id, k, full) => $('#' + id).onclick = e => { const b = e.target.closest('button'); if (!b) return; state[k] = b.dataset.v; full ? github() : (document.querySelectorAll('#' + id + ' button').forEach(x => x.classList.toggle('on', x === b)), drawT()); };
  bind('per', 'period', true); bind('scope', 'ghScope', true); bind('ghs', 'ghSort', false);
}

function repo(full) {
  const r = G.repos.find(x => x.full_name === full); if (!r) { view.innerHTML = '<h1>Unknown repository</h1>'; return; }
  const a = r.analysis, m = r.momentum, t = a?.tree, yes = b => b ? `${dot('good')} yes` : `${dot('')} not found`;
  view.innerHTML = `<div class="crumb"><a href="#/github">GitHub intelligence</a> / ${esc(r.full_name)}</div>
  <h1>${esc(r.full_name)}</h1><p class="lede">${esc(r.description || 'No description on GitHub.')} ${ext('https://github.com/' + r.full_name, 'Open on GitHub')}</p>
  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:18px">${r.projects.map(id => `<a class="pill blue" href="#/project/${id}">${esc(P[id]?.name || id)}</a>`).join('')}${pill(esc(r.language || 'language n/a'))}${pill(esc(r.license || 'no licence detected'))}${pill('★ ' + num(r.stars))}${pill(num(r.forks) + ' forks')}${r.archived ? pill('archived') : ''}${r.fork ? pill('fork') : ''}${a ? pill('type: ' + a.type, '', 'Inferred from name and file mix; sets the activity scale used in the score') : ''}</div>
  <div class="card"><h2>Attribution</h2>${r.evidence.map(e => `<p class="src" style="margin:4px 0">${e.project ? `<a href="#/project/${e.project}">${esc(P[e.project]?.name || e.project)}</a> — ` : ''}${esc(e.evidence)} · ${ext(e.url, 'source')}</p>`).join('')}</div>
  ${!a ? `<div class="banner"><b>History not analysed.</b> ${esc(r.unavailable_reason)}. Listed with GitHub metadata only; last push ${esc((r.pushed_at || '').slice(0, 10))}.</div>` : `
  <div class="grid g2"><div class="card"><h2>Developer momentum ${m.score != null ? `<span style="float:right;font-size:22px">${m.score.toFixed(1)}<small style="color:var(--ink3);font-size:12px"> / 100</small></span>` : ''}</h2>
    <p class="sub">${m.score != null ? `${m.weight_covered}% of the score weight is measured; missing components are left out and the rest re-weighted, never counted as zero. Method ${esc(m.method)}, calculated ${esc(m.calculated)}.` : 'Not scored: ' + esc(m.excluded)}</p>
    ${m.components ? `<div class="comp">${Object.entries(m.components).map(([k, v]) => `<div>${COMP_LABEL[k]} <span class="src">${G.weights[k]}%</span></div><div class="t">${v != null ? `<i style="width:${100 * v}%"></i>` : ''}</div><div class="mono" style="text-align:right">${v != null ? Math.round(100 * v) : `<span class="na" data-tip="${esc(MISSING_WHY[k])}">n/a</span>`}</div>`).join('')}</div>` : ''}</div>
  <div class="card"><h2>Activity</h2><table><tr><th>Window</th><th class="n">Human commits</th><th class="n">Contributors</th></tr>${PERIODS.map(([k, l]) => `<tr><td>${l}</td><td class="n">${num(a.windows[k].commits)}</td><td class="n">${num(a.windows[k].contributors)}</td></tr>`).join('')}</table>
    <dl class="kv" style="margin-top:14px"><dt>First / last commit</dt><dd class="mono">${esc(a.first_commit)} → ${esc(a.last_commit)}</dd><dt>Bot commits excluded</dt><dd>${num(a.commits_bot)} of ${num(a.commits_total)}</dd>
    <dt>Contributor retention</dt><dd>${a.retention_90d != null ? Math.round(100 * a.retention_90d) + '% of the prior quarter\'s contributors committed again' : na('No contributors in the prior 90 days')}</dd>
    <dt>Concentration (1y)</dt><dd>${a.concentration ? `top contributor ${Math.round(100 * a.concentration.top1_share)}%, top three ${Math.round(100 * a.concentration.top3_share)}%; ${a.concentration.contributors_for_half} account for half` : na('No commits in the last year')}</dd>
    <dt>Tags</dt><dd>${a.tags.total ? `${num(a.tags.total)} total, ${a.tags.last_365d} in 12 months; latest ${esc(a.tags.latest.name)} (${a.tags.latest.days_ago} days ago)` : 'none'}</dd></dl></div></div>
  <div class="card"><h3>Monthly human commits · 36 months</h3>${columns(series([r], 'all'))}<h3 style="margin-top:14px">Daily heatmap · 53 weeks</h3>${heat(a.daily_371, a.analyzed_at * 1000)}</div>
  <div class="grid g2"><div class="card"><h2>Engineering signals</h2><p class="sub">Presence of files at HEAD. A signal found is not proof of quality; a signal missing is not proof of absence. No repository is described as secure.</p>
    ${t ? `<dl class="kv">${[['ci', 'CI configuration'], ['tests', 'Test files'], ['codeowners', 'CODEOWNERS'], ['dependency_bot', 'Dependency update bot'], ['lockfile', 'Dependency lockfile'], ['security_policy', 'Security policy'], ['license_file', 'Licence file'], ['readme', 'README'], ['docs_dir', 'docs/ directory'], ['contributing', 'CONTRIBUTING'], ['daml_project', 'Daml sources / daml.yaml'], ['container', 'Container / Helm']].map(([k, l]) => `<dt>${l}</dt><dd>${yes(t[k])}</dd>`).join('')}<dt>Files at HEAD</dt><dd>${num(t.files)}</dd></dl>` : na('Tree snapshot could not be fetched')}
    <p class="src" style="margin-top:12px">Not collected: test coverage, static analysis, dependency vulnerabilities, published audits, security advisories.</p></div>
  <div class="card"><h2>Contributors</h2><p class="sub">${num(a.contributors_total)} human commit authors. Names are as written in public commits; no identity or employer is inferred.</p>
    <table><tr><th>Author</th><th class="n">Commits</th><th class="n">1y</th><th class="n">Active months</th><th>First → last</th></tr>${a.contributors.slice(0, 15).map(c => `<tr><td>${esc(c.name)}</td><td class="n">${num(c.commits)}</td><td class="n">${num(c.commits_365d)}</td><td class="n">${c.active_months}</td><td class="mono">${esc(c.first)} → ${esc(c.last)}</td></tr>`).join('')}</table></div></div>
  <div class="card"><h2>Pull requests & issues · 90 days</h2>${r.activity && r.activity.prs_opened_90d != null ? `<div class="kpis">${[['prs_opened_90d', 'PRs opened'], ['prs_merged_90d', 'PRs merged'], ['issues_opened_90d', 'Issues opened'], ['issues_closed_90d', 'Issues closed'], ['prs_open_now', 'Open PRs now'], ['issues_open_now', 'Open issues now']].map(([k, l]) => `<div class="kpi"><b>${num(r.activity[k])}</b><span>${l}</span></div>`).join('')}<div class="kpi"><b>${r.activity.pr_merge_hours_median != null ? r.activity.pr_merge_hours_median + ' h' : '—'}</b><span>Median time to merge</span><small>${r.activity.pr_merge_sample || 0} merged PRs sampled</small></div></div>` : `<p>${na(MISSING_WHY.responsiveness)} — not collected for this repository.</p>`}</div>`}`;
}

/* Category peers are contextual membership, never inferred business relationships. */
function mindmapValues(q, key) {
  const raw = q.get(key); if (!raw) return [];
  try { const values = JSON.parse(raw); if (Array.isArray(values)) return [...new Set(values.filter(x => typeof x === 'string'))]; } catch {}
  return [raw];
}
function mindmapSelection(registry, q) {
  const text = (q.get('q') || '').trim().toLowerCase(), focus = registry.projects.find(x => x.id === q.get('focus'));
  const matches = x => [['cat','categories'],['role','roles'],['util','utilities']].every(([key,field]) => { const values = mindmapValues(q,key); return !values.length || values.some(v => (x[field] || []).includes(v)); });
  const section = registry.projects.filter(matches);
  const members = section.filter(x => !text || (x.name + ' ' + (x.tagline?.text || '')).toLowerCase().includes(text));
  // Search locates the focus; it must not erase that company's contextual peers.
  const peers = focus ? section.filter(x => x.id !== focus.id && (x.categories || []).some(c => (focus.categories || []).includes(c))) : members;
  const ids = new Set((focus ? [focus] : members).map(x => x.id)), sectionIds = new Set((focus ? [focus,...peers] : members).map(x => x.id));
  const kinds = mindmapValues(q,'kind'), scope = ['peers','external'].includes(q.get('scope')) ? q.get('scope') : 'both';
  const edges = registry.relationships.filter(e => (ids.has(e.a) || ids.has(e.b)) && (!kinds.length || kinds.includes(e.kind)) && (q.get('membership') !== 'hide' || e.kind !== 'canton_network') && (scope === 'both' || (scope === 'peers' ? sectionIds.has(e.a) && sectionIds.has(e.b) : !sectionIds.has(e.a) || !sectionIds.has(e.b))));
  const linked = new Set(edges.flatMap(e => [e.a,e.b]).filter(id => !sectionIds.has(id)));
  return { members, peers, edges, external: registry.projects.filter(x => linked.has(x.id)), focus, scope };
}
function graph(q) {
  const KIND = { same_legal_entity: 'Same legal entity', shares_domain: 'Shares website domain', mentioned_in_profile: 'Mentioned in profile', co_announced: 'Named together in news', canton_network: 'Canton Network' };
  const M = state.mm || (state.mm = { open: {} });
  const selected = mindmapSelection(R, q), p = selected.focus, id = p?.id || '';
  const go = x => { const next = new URLSearchParams(q); next.delete('focus'); if (x) next.set('focus', x); return '#/mindmap' + (next.size ? '?' + next : ''); };
  const byName = arr => [...arr].sort((a,b) => a.name.localeCompare(b.name));
  const item = x => ({ label: x.name, href: go(x.id), tip: x.tagline?.text || (x.categories || []).join(', ') });
  let center, branches;
  if (!p && !['cat','role','util','q','kind','scope','membership'].some(k => q.get(k))) {
    const g = {}; selected.members.forEach(x => (x.categories?.length ? x.categories : ['Uncategorized']).forEach(c => (g[c] ||= []).push(x)));
    center = { title: 'Canton Network', sub: `${selected.members.length} companies · all sections` };
    branches = Object.keys(g).sort((a,b) => g[b].length-g[a].length).map(c => ({ key:c, label:c, count:g[c].length, items:byName(g[c]).map(item) }));
  } else {
    center = { title: p?.name || q.get('cat') || q.get('role') || q.get('util') || 'Filtered companies', sub: p ? p.tagline?.text : `${selected.members.length} companies · ${selected.edges.length} sourced links` };
    branches = [
      ...(selected.scope !== 'external' ? [{ key:'members', label:p ? 'Category peers' : 'Section companies', count:selected.peers.length, items:byName(selected.peers).map(item) }] : []),
      ...Object.entries(KIND).filter(([kind]) => (!mindmapValues(q,'kind').length || mindmapValues(q,'kind').includes(kind)) && (q.get('membership') !== 'hide' || kind !== 'canton_network')).map(([kind,label]) => {
        const edges = selected.edges.filter(e => e.kind === kind), ids = new Set(edges.flatMap(e => [e.a,e.b]).filter(x => x !== id));
        const companies = R.projects.filter(x => ids.has(x.id));
        return { key:kind, label, count:companies.length, items:byName(companies).map(x => ({ ...item(x), tip:edges.filter(e => e.a === x.id || e.b === x.id).map(e => e.evidence).join(' · ') })) };
      }),
    ];
  }
  const cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
  const W = 1180, CX = W / 2, BX = 255, KX = 475, ROW = 30;
  const sides = [branches.filter((_, i) => i % 2 === 0), branches.filter((_, i) => i % 2 === 1)];
  const isOpen = b => b.items.length && (M.open[(p ? 'p:' : 'o:') + b.key] ?? (b.key !== 'canton_network' && (!!p || ['cat','role','util','q','kind','scope','membership'].some(k => q.get(k)))));
  const hOf = b => Math.max(1, isOpen(b) ? b.items.length : 1) * ROW + 26;
  const H = Math.max(420, ...sides.map(s => s.reduce((t, b) => t + hOf(b), 0))) + 40, CY = H / 2;
  let out = '';
  sides.forEach((s, si) => { const dir = si ? 1 : -1, bx = CX + dir * BX, kx = CX + dir * KX; let y = CY - s.reduce((t, b) => t + hOf(b), 0) / 2;
    s.forEach((b, bi) => { const h = hOf(b), by = y + h / 2, c = branches.indexOf(b) % 2 ? "var(--ink2)" : "var(--brand-y,#e6ff6a)";
      out += `<path d="M${CX + dir * 110},${CY} C${CX + dir * 200},${CY} ${bx - dir * 120},${by} ${bx - dir * 85},${by}" stroke="${c}" stroke-width="3" fill="none" opacity=".8"/>`;
      out += `<g class="mm2-b" data-k="${esc(b.key)}" tabindex="0" role="button" aria-label="${esc(b.label)}"><rect x="${bx - 85}" y="${by - 17}" width="170" height="34" rx="17" fill="var(--panel,#16161a)" stroke="${c}" stroke-width="2"/>
        <text x="${bx}" y="${by + 5}" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--ink)">${esc(cut(b.label, 18))} <tspan fill="${c}">${b.count}</tspan></text></g>`;
      if (isOpen(b)) b.items.forEach((it, j) => { const iy = y + 13 + ROW * (j + .5) + (h - 26 - b.items.length * ROW) / 2;
        out += `<path d="M${bx + dir * 85},${by} C${bx + dir * 140},${by} ${kx - dir * 120},${iy} ${kx - dir * 100},${iy}" stroke="${c}" stroke-width="1.3" fill="none" opacity=".45"/>`;
        out += `<a href="${esc(safeHref(it.href))}"${it.ext ? ' target="_blank" rel="noopener"' : ''}><g class="mm2-i"${it.tip ? ` data-tip="${esc(`<b>${esc(it.label)}</b><br><span>${esc(it.tip)}</span>`)}"` : ''}><rect x="${kx - 100}" y="${iy - 12}" width="200" height="24" rx="12" fill="var(--panel)" stroke="${c}"/>
          <text x="${kx}" y="${iy + 4}" text-anchor="middle" font-size="12" fill="var(--ink)">${esc(cut(it.label, 28))}</text></g></a>`; });
      else if (!b.items.length) out += `<text x="${kx}" y="${by + 4}" text-anchor="middle" font-size="11.5" fill="var(--ink2)">None recorded</text>`;
      y += h; }); });
  const opts = [...R.projects].sort((a, b) => a.name.localeCompare(b.name)).map(x => `<option value="${x.id}"${x.id === id ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
  const filter = (key,label,choices) => {
    const chosen = mindmapValues(q,key), base = new URLSearchParams(q); base.delete(key);
    const context = mindmapSelection(R,base), count = value => key === 'kind' ? context.edges.filter(e => e.kind === value).length : (p ? context.peers : context.members).filter(x => (x[{cat:'categories',role:'roles',util:'utilities'}[key]] || []).includes(value)).length;
    return `<details class="mm-multi" data-multi="${key}"><summary aria-label="Filter by ${label}">${label}<span>${chosen.length ? chosen.length + ' selected' : 'All'} ▾</span></summary><div class="mm-options"><input type="search" aria-label="Search ${label.toLowerCase()} choices" placeholder="Search choices…"><div class="mm-choice-list">${choices.map(([value,name]) => `<label class="mm-choice" data-choice="${esc(name.toLowerCase())}"><input type="checkbox" value="${esc(value)}" aria-label="${esc(name)}"${chosen.includes(value) ? ' checked' : ''}><span>${esc(name)}</span><small>${count(value)}</small></label>`).join('')}</div><p class="sub mm-no-options" hidden>No choices match your search.</p><div class="tools"><button type="button" data-apply="${key}">Apply ${label.toLowerCase()}</button><button type="button" data-clear="${key}">Clear ${label.toLowerCase()}</button></div></div></details>`;
  };
  const values = key => [...new Set(R.projects.flatMap(x => x[key] || []))].sort().map(v => [v,v]);
  const active = [['cat','Category'],['role','Role'],['util','Utility'],['kind','Relationship']].flatMap(([key,label]) => mindmapValues(q,key).map(value => `<button class="pill" type="button" data-remove-key="${key}" data-remove-value="${esc(value)}" aria-label="Remove ${esc(label.toLowerCase())} ${esc(KIND[value] || value)}">${label}: ${esc(KIND[value] || value)} ×</button>`)).join('');
  view.innerHTML = `${pageHead({ eyebrow: 'Ecosystem MindMap', primary: p ? p.name : 'The Canton ecosystem.', secondary: 'Explore every connection.', lede: 'Filter a section to see all its companies and sourced connections across the Registry. Category peers share a category — not necessarily a business relationship.' })}
  <div class="tools mm-filters">
    ${filter('cat','Category',values('categories'))}${filter('role','Role',values('roles'))}${filter('util','Utility',values('utilities'))}
    ${filter('kind','Relationship',Object.entries(KIND))}
    <label class="mm-filter">Relationship scope<select id="mm-scope" aria-label="Relationship scope"><option value="both"${selected.scope === 'both' ? ' selected' : ''}>Peers and external connections</option><option value="peers"${selected.scope === 'peers' ? ' selected' : ''}>Section peers only</option><option value="external"${selected.scope === 'external' ? ' selected' : ''}>External connections only</option></select></label>
    <label class="mm-membership"><input id="mm-membership" type="checkbox"${q.get('membership') !== 'hide' ? ' checked' : ''}>Include broad Canton membership</label>
    <label class="mm-filter">Company search<input id="mmq" aria-label="Company search" placeholder="Company name or description" value="${esc(q.get('q') || '')}"></label>
    <label class="mm-filter">Choose a project<select id="mmp" aria-label="Choose a project"><option value="">Whole section</option>${opts}</select></label>
    <a class="pill" href="#/mindmap">Clear filters</a>${p ? `<a class="pill" href="#/project/${p.id}">Open profile →</a><a class="pill" href="${esc(go(''))}">← Whole section</a>` : ''}
  </div>
  <div class="tools mm-active" aria-label="Active filters">${active}${q.get('scope') ? `<button class="pill" data-remove-key="scope" type="button" aria-label="Remove relationship scope">Scope: ${selected.scope === 'peers' ? 'Section peers' : 'External connections'} ×</button>` : ''}${q.get('membership') === 'hide' ? '<button class="pill" data-remove-key="membership" type="button" aria-label="Remove membership filter">Broad membership hidden ×</button>' : ''}${q.get('q') ? `<button class="pill" data-remove-key="q" type="button" aria-label="Remove company search">Search: ${esc(q.get('q'))} ×</button>` : ''}</div>
  <p class="sub">Choose any matching value within each filter; different filters combine. Choice counts reflect the other filters. ${p ? 'Company search locates your focus; category peers remain visible.' : ''}</p>
  <p class="sub" role="status">${selected.members.length} matching companies · ${selected.peers.length} ${p ? 'category peers' : 'section companies'} · ${selected.external.length} connected entities · ${selected.edges.length} evidenced relationships. All matches included; fold branches to simplify the map.</p>
  ${!selected.members.length && !p ? '<div class="banner">No companies match these filters. Clear filters or choose another section.</div>' : ''}
  <div class="card mm2"><div class="tools"><button id="mm-in" aria-label="Zoom in">+</button><button id="mm-out" aria-label="Zoom out">−</button><button id="mm-fit">Fit map</button><span class="sub">Scroll or pinch to zoom · drag to pan · select a company to focus</span></div><div class="mm2-scroll" aria-label="Company relationship map"><svg role="img" aria-label="Filtered Canton company mindmap" viewBox="0 0 ${W} ${H}" width="100%" style="display:block"><g id="mm-world">${out}
    <g><rect x="${CX - 110}" y="${CY - 38}" width="220" height="76" rx="38" fill="#e6ff6a"/><text x="${CX}" y="${CY - 2}" text-anchor="middle" font-size="17" font-weight="700" fill="#0b0b0c">${esc(cut(center.title, 22))}</text>
    <text x="${CX}" y="${CY + 18}" text-anchor="middle" font-size="11" fill="#0b0b0c">${esc(cut(center.sub || '', 34))}</text></g></g></svg></div></div>
  <div class="card"><h2>Relationship evidence</h2><p class="sub">Sourced links touching the selected companies. Category membership is shown separately above.</p><div style="overflow-x:auto"><table><thead><tr><th>Company</th><th>Related entity</th><th>Relationship</th><th>Evidence</th></tr></thead><tbody>${selected.edges.map(e => `<tr><td><a href="${esc(go(e.a))}">${esc(P[e.a]?.name || e.a)}</a></td><td><a href="${esc(go(e.b))}">${esc(P[e.b]?.name || e.b)}</a></td><td>${esc(KIND[e.kind] || e.kind)}</td><td>${esc(e.evidence)} ${e.url ? ext(e.url,'Source ↗') : ''}</td></tr>`).join('') || '<tr><td colspan="4">No sourced relationships recorded for this selection.</td></tr>'}</tbody></table></div></div>`;
  const update = (key,value) => { const next = new URLSearchParams(q); value ? next.set(key,value) : next.delete(key);  CIH.hash = '#/mindmap' + (next.size ? '?' + next : ''); };
  $('#mmp').onchange = e => update('focus',e.target.value);
  view.querySelectorAll('[data-multi]').forEach(panel => {
    panel.querySelector('input[type=search]').oninput = e => { const term=e.target.value.trim().toLowerCase(); panel.querySelectorAll('[data-choice]').forEach(row => row.hidden=!row.dataset.choice.includes(term)); panel.querySelector('.mm-no-options').hidden=!!panel.querySelector('[data-choice]:not([hidden])'); };
    panel.querySelector('[data-apply]').onclick = () => { const chosen=[...panel.querySelectorAll('input[type=checkbox]:checked')].map(el => el.value); update(panel.dataset.multi,chosen.length ? JSON.stringify(chosen) : ''); };
    panel.querySelector('[data-clear]').onclick = () => update(panel.dataset.multi,'');
    panel.onkeydown = e => { if(e.key === 'Escape') { panel.open=false; panel.querySelector('summary').focus(); } };
    panel.ontoggle = () => { if(panel.open) view.querySelectorAll('[data-multi]').forEach(other => { if(other !== panel) other.open=false; }); };
  });
  view.querySelectorAll('[data-remove-key]').forEach(btn => btn.onclick = () => { const key=btn.dataset.removeKey, remaining=mindmapValues(q,key).filter(v => v !== btn.dataset.removeValue); update(key,['q','scope','membership'].includes(key) ? '' : remaining.length ? JSON.stringify(remaining) : ''); });
  $('#mm-scope').onchange = e => update('scope',e.target.value === 'both' ? '' : e.target.value);
  $('#mm-membership').onchange = e => update('membership',e.target.checked ? '' : 'hide');
  $('#mmq').onchange = e => update('q',e.target.value);
  bindMindmapZoom(view, W, H);
  view.querySelectorAll('.mm2-b').forEach(g => { const t = () => { const k = (p ? 'p:' : 'o:') + g.dataset.k; M.open[k] = !isOpen(branches.find(b => b.key === g.dataset.k)); graph(q); }; g.onclick = t; g.onkeydown = e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), t()); });
}

function bindMindmapZoom(root, W, H) {
  const surface = root.querySelector('.mm2-scroll'), svg = surface.querySelector('svg'), world = svg.querySelector('#mm-world');
  // Use SVG coordinates, not CSS pixels, to keep the cursor anchored at every aspect ratio.
  svg.setAttribute('viewBox', `0 0 ${W} 700`); svg.style.height = 'min(70vh, 700px)';
  let z = 1.2, x = W * (1-z)/2, y = (700-H*z)/2;
  const paint = () => world.setAttribute('transform', `translate(${x} ${y}) scale(${z})`);
  const point = (cx,cy) => { const p = new DOMPoint(cx,cy).matrixTransform(svg.getScreenCTM().inverse()); return p; };
  const zoom = (next,p) => { next=Math.max(.015,Math.min(8,next)); const k=next/z; x=p.x-(p.x-x)*k; y=p.y-(p.y-y)*k; z=next; paint(); };
  surface.addEventListener('wheel',e => { e.preventDefault(); const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?100:1); zoom(z*Math.exp(-dy*.0015),point(e.clientX,e.clientY)); },{passive:false});
  root.querySelector('#mm-in').onclick = () => zoom(z*1.25,{x:W/2,y:350});
  root.querySelector('#mm-out').onclick = () => zoom(z/1.25,{x:W/2,y:350});
  root.querySelector('#mm-fit').onclick = () => { z=Math.min(1,660/H); x=W*(1-z)/2; y=(700-H*z)/2; paint(); };
  const pointers = new Map(); let distance=0, moved=false;
  surface.onpointerdown = e => { if (e.button !== 0) return; pointers.set(e.pointerId,point(e.clientX,e.clientY)); moved=false; distance=0; };
  surface.onpointermove = e => { if (!pointers.has(e.pointerId)) return; const old=pointers.get(e.pointerId), next=point(e.clientX,e.clientY); pointers.set(e.pointerId,next); const list=[...pointers.values()];
    if (list.length===2) { const d=Math.hypot(list[0].x-list[1].x,list[0].y-list[1].y); if(distance) zoom(z*d/distance,{x:(list[0].x+list[1].x)/2,y:(list[0].y+list[1].y)/2}); distance=d; moved=true; }
    else { x+=next.x-old.x; y+=next.y-old.y; if(Math.hypot(next.x-old.x,next.y-old.y)>2) moved=true; paint(); }
    if(moved && !surface.hasPointerCapture(e.pointerId)) surface.setPointerCapture(e.pointerId);
  };
  surface.onpointerup = surface.onpointercancel = e => { pointers.delete(e.pointerId); distance=0; };
  surface.addEventListener('click',e => { if(moved){e.preventDefault();e.stopPropagation();moved=false;} },true);
  paint();
}

function network(q) {
  const id = P[q.get('focus')] ? q.get('focus') : 'digital-asset', p = P[id] || R.projects[0];
  const KIND = { same_legal_entity: 'Same legal entity', shares_domain: 'Shares website domain', mentioned_in_profile: 'Mentioned in profile', co_announced: 'Named together in news', canton_network: 'Canton Network' };
  const rel = R.relationships.filter(e => e.a === p.id || e.b === p.id);
  const neigh = {}; rel.forEach(e => { const o = e.a === p.id ? e.b : e.a; (neigh[o] ||= []).push(e); });
  const projs = Object.keys(neigh).sort((a, b) => neigh[b].length - neigh[a].length).slice(0, 26);
  const repos = analysed(repoBy[p.id] || []).sort((a, b) => b.analysis.windows['365d'].commits - a.analysis.windows['365d'].commits).slice(0, 10);
  const attrs = [...p.roles.filter(r => !r.startsWith('Apps (')).map(r => ['role', r]), ...p.utilities.map(u => ['util', u])].slice(0, 8);
  const nodes = [...projs.map(o => ({ t: 'p', id: o, label: P[o].name, n: neigh[o].length })), ...repos.map(r => ({ t: 'r', id: r.full_name, label: r.name })), ...attrs.map(([k, v]) => ({ t: 'a', k, label: v }))];
  const W = 900, H = 600, cx = W / 2, cy = H / 2, RX = 330, RY = 235;
  const svg = nodes.map((n, i) => { const ang = -Math.PI / 2 + 2 * Math.PI * i / Math.max(1, nodes.length), x = cx + RX * Math.cos(ang), y = cy + RY * Math.sin(ang), right = Math.cos(ang) > 0.25, left = Math.cos(ang) < -0.25;
    const col = { p: '#e6ff6a', r: '#8a8a94', a: 'none' }[n.t], href = n.t === 'p' ? `#/network?focus=${n.id}` : n.t === 'r' ? `#/repo/${n.id}` : `#/registry?${n.k}=${encodeURIComponent(n.label)}`;
    const tipT = n.t === 'p' ? `<b>${esc(n.label)}</b><br><span>${neigh[n.id].map(e => KIND[e.kind]).join(' · ')}</span>` : n.t === 'r' ? `<b>${esc(n.id)}</b><br><span>Repository linked from the project's directory profile</span>` : `<b>${esc(n.label)}</b><br><span>${n.k === 'role' ? 'Canton role' : 'Network utility'} per canton.network</span>`;
    return `<a href="${href}"><g data-tip="${esc(tipT)}"><line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="var(--ink2)" stroke-opacity=".55" stroke-width="${n.t === 'p' ? Math.min(3, n.n) : 1}" ${n.t === 'a' ? 'stroke-dasharray="3 4"' : ''}/>
      ${n.t === 'r' ? `<rect x="${x - 6}" y="${y - 6}" width="12" height="12" rx="2" fill="${col}" stroke="#0b0b0c" stroke-width="2"/>` : `<circle cx="${x}" cy="${y}" r="${n.t === 'p' ? 7 : 5}" fill="${col}" stroke="${n.t === 'a' ? '#8a8a94' : '#0b0b0c'}" stroke-width="2"/>`}
      <text x="${x + (right ? 12 : left ? -12 : 0)}" y="${y + (right || left ? 4 : Math.sin(ang) > 0 ? 22 : -14)}" fill="var(--ink2)" font-size="11.5" text-anchor="${right ? 'start' : left ? 'end' : 'middle'}">${esc(n.label.length > 26 ? n.label.slice(0, 25) + '…' : n.label)}</text></g></a>`; }).join('');
  view.innerHTML = `${pageHead({ eyebrow: 'Ecosystem relationship graph', primary: p.name, secondary: 'Every edge sourced.', lede: 'Related projects, attributed repositories and Canton roles around one entity. Every edge is backed by a quoted source below — nothing is inferred from name similarity. Click a project to re-centre.' })}
  <div class="tools"><input type="search" id="gq" list="gl" placeholder="Centre on a project…"><datalist id="gl">${R.projects.map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>
    <a class="pill" href="#/project/${p.id}">Open ${esc(p.name)} profile →</a>
    <span class="src"><i class="dot blue"></i> project &nbsp; <i class="dot" style="border-radius:2px;background:#8a8a94"></i> repository &nbsp; <i class="dot" style="background:none;border:1.5px solid #8a8a94"></i> role / utility</span></div>
  <div class="card"><div class="scroll">${nodes.length ? `<svg viewBox="0 0 ${W} ${H}" width="100%" style="min-width:560px;display:block">${svg}<circle cx="${cx}" cy="${cy}" r="13" fill="#e6ff6a" stroke="#0b0b0c" stroke-width="3"/><text x="${cx}" y="${cy + 32}" fill="var(--ink)" font-size="13" font-weight="600" text-anchor="middle">${esc(p.name)}</text></svg>` : '<p class="src">No relationships, repositories or roles found for this project in the crawled sources.</p>'}</div></div>
  <div class="card"><h2>Evidence</h2><div class="scroll"><p class="sub">${rel.length} relationship${rel.length === 1 ? '' : 's'}${Object.keys(neigh).length > 26 ? ` · map shows the 26 most-connected of ${Object.keys(neigh).length} projects` : ''}.</p>
    <table><tr><th>Related project</th><th>Relationship</th><th>Evidence</th></tr>${rel.map(e => { const o = P[e.a === p.id ? e.b : e.a]; return `<tr><td style="white-space:nowrap"><a href="#/network?focus=${o.id}">${esc(o.name)}</a></td><td style="white-space:nowrap">${KIND[e.kind]}</td><td style="color:var(--ink2)">${esc(e.evidence)}${e.url ? ' · ' + ext(e.url, 'source') : ''}</td></tr>`; }).join('') || '<tr><td class="src" colspan="3">None.</td></tr>'}</table></div></div>`;
  $('#gq').onchange = e => { const hit = R.projects.find(x => x.name.toLowerCase() === e.target.value.toLowerCase()); if (hit) CIH.hash = '#/network?focus=' + hit.id; };
}

function adoption() {
  const A = state.adopt || (state.adopt = { cat: '', stage: '', q: '', news: '', verif: '', util: '' });
  if (typeof A.news === 'boolean') A.news = A.news ? 'with' : '';
  const cats = [...new Set(R.projects.flatMap(p => p.categories || []))].sort();
  const utils = [...new Set(R.projects.flatMap(p => p.utilities || []))].sort();
  const opt = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`;
  const match = p => (!A.cat || (p.categories || []).includes(A.cat)) && (!A.stage || p.adoption.stage === A.stage) && (!A.util || (p.utilities || []).includes(A.util)) && (!A.verif || p.verification === A.verif) && (A.news !== 'with' || p.adoption.news_mentions > 0) && (A.news !== 'none' || !p.adoption.news_mentions) && (!A.q || p.name.toLowerCase().includes(A.q.toLowerCase()));
  const fs = 'flex:1 1 150px;min-width:140px;width:auto;margin:0';
  view.innerHTML = `${pageHead({ eyebrow: 'Institutional adoption index', primary: 'Adoption evidence', secondary: 'ladder.', lede: 'Each project is placed at the highest stage for which a sentence exists in the official directory or canton.network news. Stages are assigned by published keyword rules and quote the sentence that triggered them.' })}
  <div class="note"><b>Read this as “what has been claimed”, not “what is true”.</b><p>No transaction volume, deployment or commercial activity is independently verified in this build, and no on-chain data is connected. A “production” or “volume” stage means a source used that language about the project.</p></div>
  <div class="card adopt-filters" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
    <input id="aq" type="search" placeholder="Search projects" aria-label="Search projects" value="${esc(A.q)}" style="${fs};flex-basis:200px">
    <select id="acat" aria-label="Filter by category" style="${fs}">${opt('', 'All categories', A.cat)}${cats.map(c => opt(c, c, A.cat)).join('')}</select>
    <select id="astage" aria-label="Filter by stage" style="${fs}">${opt('', 'All stages', A.stage)}${R.stages.map(s => opt(s, STAGE_LABEL[s], A.stage)).join('')}</select>
    <select id="autil" aria-label="Filter by utility" style="${fs}">${opt('', 'All utilities', A.util)}${utils.map(u => opt(u, u, A.util)).join('')}</select>
    <select id="averif" aria-label="Filter by directory listing" style="${fs}">${opt('', 'Any directory', A.verif)}${Object.entries(VERIF).map(([k, [l]]) => opt(k, l, A.verif)).join('')}</select>
    <select id="anews" aria-label="Filter by news coverage" style="${fs}">${opt('', 'Any news', A.news)}${opt('with', 'With news', A.news)}${opt('none', 'No news', A.news)}</select>
    <button id="areset" class="btn" style="flex:none">Reset</button><span id="acount" class="src" style="flex:none;white-space:nowrap"></span>
  </div>
  <div id="aout"></div>`;
  const out = document.getElementById('aout');
  const draw = () => {
    const P = R.projects.filter(match);
    document.getElementById('acount').textContent = `${P.length} of ${R.projects.length} projects`;
    const st = {}; P.forEach(p => st[p.adoption.stage] = (st[p.adoption.stage] || 0) + 1);
    // Visual 1: category × stage heatmap
    const catRows = (A.cat ? [A.cat] : cats).map(c => { const ps = P.filter(p => (p.categories || []).includes(c)); return { c, n: ps.length, by: R.stages.map(s => ps.filter(p => p.adoption.stage === s).length) }; }).filter(r => r.n).sort((x, y) => y.n - x.n);
    const hmax = Math.max(1, ...catRows.flatMap(r => r.by));
    const heat = `<div class="scroll"><table style="font-size:12.5px"><tr><th>Category</th>${R.stages.map(s => `<th class="n" style="white-space:nowrap">${esc(STAGE_LABEL[s])}</th>`).join('')}<th class="n">Total</th></tr>
      ${catRows.map(r => `<tr><td style="white-space:nowrap">${esc(r.c)}</td>${r.by.map((v, i) => `<td class="n" data-hc="${esc(r.c)}" data-hs="${R.stages[i]}" style="cursor:${v ? 'pointer' : 'default'};background:${v ? `color-mix(in srgb, var(--blue) ${Math.round(12 + 78 * v / hmax)}%, transparent)` : 'transparent'};color:${v / hmax > .5 ? '#111' : 'var(--ink)'}" title="${esc(r.c)} · ${esc(STAGE_LABEL[R.stages[i]])}: ${v}">${v || '·'}</td>`).join('')}<td class="n"><b>${r.n}</b></td></tr>`).join('') || `<tr><td colspan="${R.stages.length + 2}" class="src">No projects match.</td></tr>`}</table></div>`;
    // Visual 2: stage vs news-mentions scatter
    const W = 720, H = 300, L = 40, B = 34, nmax = Math.max(1, ...P.map(p => p.adoption.news_mentions));
    const ys = v => H - B - (Math.log1p(v) / Math.log1p(nmax)) * (H - B - 14);
    const xs = i => L + (i + .5) * (W - L - 10) / R.stages.length;
    const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return (Math.abs(h) % 1000) / 1000 - .5; };
    const ticks = [0, 1, 3, 10, 30, 100, 300].filter(t => t <= nmax);
    const scatter = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Projects by adoption stage and news mentions">
      ${ticks.map(t => `<line x1="${L}" x2="${W - 10}" y1="${ys(t)}" y2="${ys(t)}" stroke="var(--line)"/><text x="${L - 6}" y="${ys(t) + 4}" text-anchor="end" font-size="10" fill="var(--ink2)">${t}</text>`).join('')}
      ${R.stages.map((s, i) => `<text x="${xs(i)}" y="${H - 12}" text-anchor="middle" font-size="10.5" fill="var(--ink2)">${esc(STAGE_LABEL[s].replace(' claimed', ''))}</text>`).join('')}
      ${P.map(p => { const i = p.adoption.stage_index, w = (W - L - 10) / R.stages.length; return `<circle cx="${(xs(i) + hash(p.id) * w * .8).toFixed(1)}" cy="${(ys(p.adoption.news_mentions) + hash(p.name + 'y') * 6).toFixed(1)}" r="${3 + Math.min(5, p.adoption.news_mentions / 2)}" fill="var(--blue)" fill-opacity=".6" stroke="var(--ink)" stroke-opacity=".35" style="cursor:pointer" data-pid="${esc(p.id)}"><title>${esc(p.name)} — ${esc(STAGE_LABEL[p.adoption.stage])}, ${p.adoption.news_mentions} news</title></circle>`; }).join('')}
    </svg><p class="src">Vertical axis: news mentions (log scale). Each dot is a project; click to open it.</p>`;
    const rows = P.filter(p => p.adoption.stage_index >= 1).sort((a, b) => b.adoption.stage_index - a.adoption.stage_index || b.adoption.news_mentions - a.adoption.news_mentions);
    out.innerHTML = `<div class="card"><h2>Projects by highest evidenced stage</h2><p class="sub">“Listed” means the project appears in the official or independent Canton directory, but no source sentence yet claims an announcement, pilot, production use or volume.</p>${bars(R.stages.map(s => ({ label: STAGE_LABEL[s], v: st[s] || 0 })), { unit: 'projects' })}</div>
    <div class="card"><h2>Sector heatmap</h2><p class="sub">Projects per category at each stage. Click a cell to filter. A project can sit in several categories.</p>${heat}</div>
    <div class="card"><h2>Evidence vs. news coverage</h2><p class="sub">Where each project sits on the ladder against how often it appears in news.</p>${scatter}</div>
    <div class="card" style="padding:6px 8px"><div class="scroll"><table><tr><th>Project</th><th>Stage</th><th>Strongest supporting sentence</th><th class="n">News</th></tr>
    ${rows.map(p => { const e = p.adoption.evidence[p.adoption.stage][0]; return `<tr class="row" onclick="CIH.hash='#/project/${p.id}'"><td><div class="namecell">${logo(p)}<b style="font-weight:600">${esc(p.name)}</b></div></td><td style="white-space:nowrap"><div class="stage" style="width:110px;margin:4px 0">${R.stages.map((s, i) => `<i class="${i <= p.adoption.stage_index && p.adoption.evidence[s] ? 'on' : ''}"></i>`).join('')}</div>${STAGE_LABEL[p.adoption.stage]}</td><td style="color:var(--ink2);max-width:520px">“${esc(e.quote.slice(0, 260))}${e.quote.length > 260 ? '…' : ''}” <span class="src">· ${esc(e.source)}${e.date ? ' · ' + esc(e.date) : ''}</span></td><td class="n">${p.adoption.news_mentions}</td></tr>`; }).join('') || '<tr><td colspan="4" class="src">No projects beyond “Listed” match these filters.</td></tr>'}</table></div></div>`;
    out.querySelectorAll('[data-hc]').forEach(td => td.onclick = () => { if (td.textContent === '·') return; A.cat = td.dataset.hc; A.stage = td.dataset.hs; adoption(); });
    out.querySelectorAll('[data-pid]').forEach(c => c.onclick = () => CIH.hash = '#/project/' + c.dataset.pid);
  };
  document.getElementById('aq').oninput = e => { A.q = e.target.value; draw(); };
  document.getElementById('acat').onchange = e => { A.cat = e.target.value; draw(); };
  document.getElementById('astage').onchange = e => { A.stage = e.target.value; draw(); };
  document.getElementById('anews').onchange = e => { A.news = e.target.value; draw(); };
  document.getElementById('autil').onchange = e => { A.util = e.target.value; draw(); };
  document.getElementById('averif').onchange = e => { A.verif = e.target.value; draw(); };
  document.getElementById('areset').onclick = () => { state.adopt = null; adoption(); };
  draw();
}

function divergence() {
  const D = state.dv2 || (state.dv2 = { x: 'vis', y: 'build', side: 'all', qside: 'all', q: '', sel: '' });
  const now = R.generated_at * 1000, day = 864e5;
  const base = R.projects.map(p => { const g = projGh(p.id), an = g.an;
    const dates = p.news.map(i => Date.parse(R.news[i].published || '')).filter(Boolean);
    const lastNews = dates.length ? Math.round((now - Math.max(...dates)) / day) : null;
    const lastCommit = an.length ? Math.min(...an.map(r => Math.round((now - Date.parse(r.analysis.last_commit || 0)) / day)).filter(v => v >= 0)) : null;
    return { p, g, has: an.length > 0,
      ind: { news: dates.filter(t => now - t <= 180 * day).length, fresh: lastNews, stage: p.adoption.stage_index,
        mom: g.score, contrib: an.reduce((a, r) => a + (r.analysis.windows['90d'].contributors || 0), 0), c90: g.c90,
        tags: an.reduce((a, r) => a + (r.analysis.tags?.last_365d || 0), 0), idle: isFinite(lastCommit) ? lastCommit : null } }; })
    .filter(x => x.ind.news || x.ind.stage > 0 || x.has);
  // percentile rank 0..100 per indicator (lower is better for recency indicators)
  const IND = { news: ['News items 180d', 1], fresh: ['Days since last news', -1], stage: ['Adoption stage', 1], mom: ['Developer momentum', 1], contrib: ['Contributors 90d', 1], c90: ['Commits 90d', 1], tags: ['Releases 12m', 1], idle: ['Days since last commit', -1] };
  const rank = {}; Object.entries(IND).forEach(([k, [, dir]]) => { const v = base.map(x => x.ind[k]).filter(v => v != null).sort((a, b) => a - b);
    rank[k] = val => val == null ? null : 100 * (dir > 0 ? v.filter(u => u < val).length + .5 * v.filter(u => u === val).length : v.filter(u => u > val).length + .5 * v.filter(u => u === val).length) / v.length; });
  const avg = a => { const f = a.filter(v => v != null); return f.length ? f.reduce((s, v) => s + v, 0) / f.length : null; };
  base.forEach(x => { x.r = {}; Object.keys(IND).forEach(k => x.r[k] = rank[k](x.ind[k]));
    x.vis = avg([x.r.news, x.r.fresh, x.r.stage]); x.build = x.has ? avg([x.r.mom, x.r.contrib, x.r.c90, x.r.tags, x.r.idle]) : null;
    x.gap = x.build == null ? null : x.vis - x.build; });
  const AX = { vis: 'Visibility index', build: 'Build index', ...Object.fromEntries(Object.entries(IND).map(([k, [l]]) => [k, l])) };
  const val = (x, k) => k === 'vis' ? x.vis : k === 'build' ? x.build : x.r[k];
  const scored = base.filter(x => x.gap != null);
  const louder = scored.filter(x => x.gap >= 25).sort((a, b) => b.gap - a.gap), builders = scored.filter(x => x.gap <= -25).sort((a, b) => a.gap - b.gap), aligned = scored.filter(x => Math.abs(x.gap) < 25);
  const r0 = v => v == null ? '—' : Math.round(v);
  const gapTag = g => g == null ? ['No public code', ''] : g >= 25 ? ['Visibility ahead of build', 'warn'] : g <= -25 ? ['Build ahead of visibility', 'blue'] : ['Aligned', 'good'];
  const tip = (h, b) => esc(`<b>${h}</b><br><span>${b}</span>`);
  const ins = (t, v, s, tp) => `<div class="kpi"${tp ? ` data-tip="${tip(t, tp)}"` : ''}><b>${v}</b><span>${t}</span>${s ? `<small>${s}</small>` : ''}</div>`;
  view.innerHTML = `${pageHead({ eyebrow: 'Analysis', primary: 'Divergence Monitor.', secondary: 'Visibility against build.', lede: { raw: `Two composite indices, each a percentile against every active Canton project: <b>Visibility</b> (news volume, news freshness, adoption stage) and <b>Build</b> (developer momentum, contributors, commits, releases, commit freshness). The gap between them shows who is louder than they build — and who builds more than they say.` } })}
  <div class="note"><b>Percentiles, not verdicts.</b><p>Indices rank projects against each other using public sources only (canton.network news, the official directory and linked GitHub repositories). Private repositories, social media and on-chain activity are not measured, so a gap is a research prompt, not evidence of performance or misconduct.</p></div>
  <div class="kpis">${ins('Projects scored', scored.length, `${base.length - scored.length} more have visibility only`, 'Projects with at least one linked public GitHub repository, so both a Visibility and a Build index can be computed. The rest have news or an adoption stage but no public code.')}${ins('Visibility ahead', louder.length, 'gap of 25+ points', 'Count of projects whose Visibility index exceeds their Build index by 25 percentile points or more (Gap = Visibility − Build ≥ 25).')}${ins('Build ahead', builders.length, 'gap of 25+ points', 'Count of projects whose Build index exceeds their Visibility index by 25 points or more (Gap ≤ −25).')}${ins('Aligned', aligned.length, 'within 25 points', 'Projects whose two indices are within 25 percentile points of each other.')}${louder[0] ? ins('Largest visibility lead', esc(louder[0].p.name), `+${r0(louder[0].gap)} pts`, 'The scored project with the highest positive Gap: its news and adoption percentiles sit furthest above its engineering percentiles.') : ''}${builders[0] ? ins('Largest build lead', esc(builders[0].p.name), `${r0(builders[0].gap)} pts`, 'The scored project with the most negative Gap: its engineering percentiles sit furthest above its public visibility.') : ''}</div>
  <div class="grid g2">
    <div class="card" style="display:flex;flex-direction:column"><h2>Quadrant map</h2><p class="sub">Pick a signal to filter. Each project sits by its two indices, split at 50.</p>
      <div style="display:flex;gap:8px;margin-bottom:8px"><select id="dvqside" aria-label="Filter quadrant map" style="flex:1;min-width:0">${[['all', 'All signals', scored.length], ['vis', 'Visibility ahead', louder.length], ['build', 'Build ahead', builders.length], ['aligned', 'Aligned', aligned.length]].map(([k, l, n]) => `<option value="${k}"${D.qside === k ? ' selected' : ''}>${l} (${n})</option>`).join('')}</select></div><div id="dvfly" style="flex:1;display:flex"></div></div>
    <div class="card"><h2>Indicator explorer</h2><p class="sub">Pick any two indicators. Values are percentiles (0–100).</p>
      <div style="display:flex;gap:8px;margin-bottom:8px">${['x', 'y'].map(a => `<select id="dv${a}" aria-label="${a} axis" style="flex:1;min-width:0;width:50%">${Object.entries(AX).map(([k, l]) => `<option value="${k}"${D[a] === k ? ' selected' : ''}>${a.toUpperCase()}: ${l}</option>`).join('')}</select>`).join('')}</div><div id="dvplot"></div></div>
  </div>
  <div class="card" id="dvdetail"></div>
  <div class="card" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
    <select id="dvside" aria-label="Filter projects" style="flex:1;min-width:180px">${[['all', 'All', base.length], ['vis', 'Visibility ahead', louder.length], ['build', 'Build ahead', builders.length], ['aligned', 'Aligned', aligned.length], ['nocode', 'No public code', base.length - scored.length]].map(([k, l, n]) => `<option value="${k}"${D.side === k ? ' selected' : ''}>${l} (${n})</option>`).join('')}</select>
    <input id="dvq" type="search" placeholder="Search projects" aria-label="Search projects" value="${esc(D.q)}" style="flex:1;min-width:150px"></div>
  <div id="dvtable"></div>
  <div class="card"><h2>How the indices work</h2><div class="rule-list">${[['warn', 'Visibility index', 'Average percentile of news items in 180 days, days since the latest news item (fewer is better) and highest evidenced adoption stage.'], ['blue', 'Build index', 'Average percentile of weighted developer momentum, contributors and human commits in 90 days, tagged releases in 12 months and days since the last commit (fewer is better).'], ['good', 'Gap', 'Visibility minus Build. 25 points or more in either direction is flagged; missing indicators are skipped, never counted as zero.']].map(([k, n, d]) => `<div class="rule">${dot(k)}<div><b>${n}</b><p>${d}</p></div></div>`).join('')}</div></div>`;
  const sel = () => base.find(x => x.p.id === D.sel) || louder[0] || builders[0] || base[0];
  const fly = () => { const qf = { all: () => true, vis: x => x.gap >= 25, build: x => x.gap <= -25, aligned: x => Math.abs(x.gap) < 25 }[D.qside || 'all'];
    const qscored = scored.filter(qf); const Q = [
      ['Leaders', 'good', x => x.vis >= 50 && x.build >= 50, 'Visibility ≥ 50 and Build ≥ 50: well covered in news and adoption evidence, and above-median public engineering.'],
      ['Louder than built', 'warn', x => x.vis >= 50 && x.build < 50, 'Visibility ≥ 50 but Build < 50: public profile is above median while measurable engineering is below. Development may be private or partner-led.'],
      ['Quiet builders', 'blue', x => x.vis < 50 && x.build >= 50, 'Visibility < 50 but Build ≥ 50: above-median commits, contributors and releases with little news — a possible early signal.'],
      ['Early / low signal', '', x => x.vis < 50 && x.build < 50, 'Both indices below 50: limited public news and limited public engineering in the measured windows.']];
    const cell = ([t, c, f, d]) => { const ps = qscored.filter(f).sort((a, b) => (b.vis + b.build) - (a.vis + a.build)), n = ps.length;
      return `<div data-tip="${tip(t, d + ` ${n} of ${qscored.length} shown projects (${qscored.length ? Math.round(100 * n / qscored.length) : 0}%).`)}" style="border:1px solid var(--line);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:6px;background:color-mix(in srgb, ${c === 'warn' ? 'var(--warn, #f5a524)' : c === 'blue' ? 'var(--blue)' : c === 'good' ? 'var(--good, #3ecf8e)' : 'var(--ink3)'} 8%, transparent);min-width:0">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:6px"><span style="font-size:12.5px;color:var(--ink2)">${dot(c)} ${t}</span><b style="font-size:22px">${n}</b></div>
        <div style="display:flex;flex-direction:column;gap:3px">${ps.slice(0, 5).map(x => `<span data-sel="${esc(x.p.id)}" data-tip="${tip(x.p.name, `Visibility ${r0(x.vis)} · Build ${r0(x.build)} · Gap ${(x.gap > 0 ? '+' : '') + r0(x.gap)}`)}" style="cursor:pointer;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${D.sel === x.p.id ? 'font-weight:700;color:var(--ink)' : 'color:var(--ink2)'}">${esc(x.p.name)}</span>`).join('') || '<span class="src">None</span>'}${n > 5 ? `<span class="src">+${n - 5} more</span>` : ''}</div></div>`; };
    document.getElementById('dvfly').innerHTML = `<div style="flex:1;display:grid;grid-template-columns:auto 1fr 1fr;grid-template-rows:1fr 1fr auto;gap:8px;width:100%">
      <span class="src" style="grid-row:1/3;writing-mode:vertical-rl;transform:rotate(180deg);text-align:center">Visibility index →</span>
      ${cell(Q[1])}${cell(Q[0])}${cell(Q[3])}${cell(Q[2])}<span></span><span class="src" style="grid-column:2/4;text-align:center">Build index →</span></div>`; };
  const plot = () => { const W = 420, H = 320, M = 30, xs = v => M + v / 100 * (W - M - 8), ys = v => H - M - v / 100 * (H - M - 8);
    const pts = base.filter(x => val(x, D.x) != null && val(x, D.y) != null);
    document.getElementById('dvplot').innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Indicator scatter">
      ${[0, 50, 100].map(t => `<line x1="${xs(t)}" x2="${xs(t)}" y1="8" y2="${H - M}" stroke="var(--line)"/><line x1="${M}" x2="${W - 8}" y1="${ys(t)}" y2="${ys(t)}" stroke="var(--line)"/><text x="${xs(t)}" y="${H - M + 14}" font-size="10" text-anchor="middle" fill="var(--ink2)">${t}</text><text x="${M - 5}" y="${ys(t) + 3}" font-size="10" text-anchor="end" fill="var(--ink2)">${t}</text>`).join('')}
      <line x1="${xs(0)}" y1="${ys(0)}" x2="${xs(100)}" y2="${ys(100)}" stroke="var(--ink3)" stroke-dasharray="3 4"/>
      <text x="${W / 2}" y="${H - 2}" font-size="10.5" text-anchor="middle" fill="var(--ink2)">${esc(AX[D.x])} →</text>
      ${pts.map(x => { const [, c] = gapTag(x.gap), on = D.sel === x.p.id; return `<circle data-sel="${esc(x.p.id)}" cx="${xs(val(x, D.x)).toFixed(1)}" cy="${ys(val(x, D.y)).toFixed(1)}" r="${on ? 6 : 3.8}" fill="${c === 'warn' ? 'var(--warn, #f5a524)' : c === 'blue' ? 'var(--blue)' : c === 'good' ? 'var(--ink2)' : 'var(--ink3)'}" fill-opacity="${on ? 1 : .6}" stroke="var(--ink)" stroke-width="${on ? 2 : .5}" stroke-opacity="${on ? 1 : .3}" style="cursor:pointer"><title>${esc(x.p.name)} — ${esc(AX[D.x])} ${r0(val(x, D.x))}, ${esc(AX[D.y])} ${r0(val(x, D.y))}</title></circle>`; }).join('')}</svg>
      <p class="src">Vertical: ${esc(AX[D.y])} · ${pts.length} projects · dashed line = equal percentile</p>`; };
  const MT = { 'News items 180d': 'Canton.network news items mentioning the project in the last 180 days.', 'News freshness': 'Days since the latest news item; fewer days ranks higher.', 'Adoption stage': 'Highest evidenced stage on the adoption ladder (Listed → Recurring volume).', 'Developer momentum': 'Weighted 0–100 GitHub score (activity, contributors, releases, process, docs), averaged across linked repos.', 'Contributors 90d': 'Distinct human commit authors in the last 90 days, summed across linked repos.', 'Commits 90d': 'Human (non-bot) commits in the last 90 days.', 'Releases 12m': 'Git tags created in the last 12 months.', 'Commit freshness': 'Days since the most recent commit in any linked repo; fewer days ranks higher.' };
  const meter = (l, v, raw) => `<div data-tip="${tip(l, (MT[l] || '') + ' Bar = percentile rank 0–100 against all active Canton projects (ties share the midpoint); grey figure = raw value.')}" style="display:grid;grid-template-columns:150px 1fr 70px;gap:8px;align-items:center;font-size:12.5px;margin:5px 0"><span style="color:var(--ink2)">${l}</span><span class="dv-bar" style="height:6px"><i style="left:0;width:${v ?? 0}%;height:6px;background:var(--blue)"></i></span><span style="text-align:right">${v == null ? '<span class="na">n/a</span>' : r0(v)} <span class="src">${raw}</span></span></div>`;
  const detail = () => { const x = sel(); if (!x) return; const [t, c] = gapTag(x.gap), i = x.ind;
    const read = x.gap == null ? 'No public repositories are linked, so only visibility can be measured.' : x.gap >= 25 ? 'Public visibility runs well ahead of measurable engineering — check whether development happens in private repositories or through partners.' : x.gap <= -25 ? 'Engineering activity is stronger than its public profile suggests — a possible early signal before announcements.' : 'Visibility and engineering are broadly in line with each other.';
    document.getElementById('dvdetail').innerHTML = `<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:center"><div class="namecell">${logo(x.p)}<b style="font-size:16px">${esc(x.p.name)}</b> <span style="margin-left:8px">${dot(c)} ${t}</span></div><a class="pill blue" href="#/project/${x.p.id}">Open profile →</a></div>
      <div class="kpis" style="margin:12px 0">${ins('Visibility index', r0(x.vis), '', 'Average of three percentiles: news items in 180 days, news freshness and adoption stage. 0 = lowest of all active projects, 100 = highest.')}${ins('Build index', r0(x.build), '', 'Average of five percentiles: developer momentum, contributors 90d, commits 90d, releases 12m and commit freshness. Missing indicators are skipped, not zeroed.')}${ins('Gap', x.gap == null ? '—' : (x.gap > 0 ? '+' : '') + r0(x.gap), 'visibility − build', 'Visibility index minus Build index. ≥ +25 flags visibility ahead; ≤ −25 flags build ahead.')}</div>
      <div class="grid g2"><div><h3>Visibility indicators</h3>${meter('News items 180d', x.r.news, i.news)}${meter('News freshness', x.r.fresh, i.fresh == null ? '' : i.fresh + 'd')}${meter('Adoption stage', x.r.stage, STAGE_LABEL[R.stages[i.stage]] ? '' : '')}</div>
      <div><h3>Build indicators</h3>${meter('Developer momentum', x.r.mom, i.mom == null ? '' : i.mom.toFixed(0))}${meter('Contributors 90d', x.has ? x.r.contrib : null, x.has ? i.contrib : '')}${meter('Commits 90d', x.has ? x.r.c90 : null, x.has ? num(i.c90) : '')}${meter('Releases 12m', x.has ? x.r.tags : null, x.has ? i.tags : '')}${meter('Commit freshness', x.r.idle, i.idle == null ? '' : i.idle + 'd')}</div></div>
      <p style="color:var(--ink2);font-size:13px;margin:10px 0 0">${read}</p>`; };
  const table = () => { const q = D.q.toLowerCase(), f = { all: () => true, vis: x => x.gap >= 25, build: x => x.gap != null && x.gap <= -25, aligned: x => x.gap != null && Math.abs(x.gap) < 25, nocode: x => x.gap == null }[D.side];
    const rows = base.filter(x => f(x) && (!q || x.p.name.toLowerCase().includes(q))).sort((a, b) => Math.abs(b.gap ?? -1) - Math.abs(a.gap ?? -1) || (b.vis ?? 0) - (a.vis ?? 0)).slice(0, 80);
    document.getElementById('dvtable').innerHTML = `<div class="card" style="padding:6px 8px"><div class="scroll"><table class="dv-table"><tr><th>Project</th><th>Reading</th><th class="n" data-tip="${tip('Visibility', 'Visibility index (0–100): mean percentile of news volume, news freshness and adoption stage.')}">Visibility</th><th class="n" data-tip="${tip('Build', 'Build index (0–100): mean percentile of momentum, contributors, commits, releases and commit freshness.')}">Build</th><th class="n" data-tip="${tip('Gap', 'Visibility − Build in percentile points. ±25 or more is flagged.')}">Gap</th><th class="n" data-tip="${tip('Contributors 90d', 'Raw count of distinct human commit authors in 90 days across linked repos.')}">Contributors 90d</th><th class="n" data-tip="${tip('Releases 12m', 'Raw count of git tags in the last 12 months.')}">Releases 12m</th><th class="n" data-tip="${tip('Last news', 'Days since the most recent canton.network news item.')}">Last news</th></tr>
    ${rows.map(x => { const [t, c] = gapTag(x.gap); return `<tr class="row${D.sel === x.p.id ? ' on' : ''}" data-sel="${esc(x.p.id)}"><td><div class="namecell">${logo(x.p)}<b style="font-weight:600">${esc(x.p.name)}</b></div></td><td class="dv-sig">${dot(c)} ${t}</td><td class="n">${r0(x.vis)}</td><td class="n">${r0(x.build)}</td><td class="n"><b>${x.gap == null ? '—' : (x.gap > 0 ? '+' : '') + r0(x.gap)}</b></td><td class="n">${x.has ? x.ind.contrib : '—'}</td><td class="n">${x.has ? x.ind.tags : '—'}</td><td class="n">${x.ind.fresh == null ? '—' : x.ind.fresh + 'd'}</td></tr>`; }).join('') || '<tr><td colspan="8" class="src">No project matches.</td></tr>'}</table></div>${rows.length === 80 ? '<p class="src" style="margin:6px">Showing the 80 largest gaps — search to find others.</p>' : ''}</div>`; };
  const bind = () => view.querySelectorAll('[data-sel]').forEach(e => e.onclick = () => { D.sel = e.dataset.sel; redraw(); document.getElementById('dvdetail').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
  const redraw = () => { fly(); plot(); detail(); table(); bind(); };
  document.getElementById('dvside').onchange = e => { D.side = e.target.value; divergence(); };
  document.getElementById('dvqside').onchange = e => { D.qside = e.target.value; fly(); bind(); };
  ['x', 'y'].forEach(a => document.getElementById('dv' + a).onchange = e => { D[a] = e.target.value; plot(); bind(); });
  document.getElementById('dvq').oninput = e => { D.q = e.target.value; table(); bind(); };
  redraw();
}

function socialXHandle(url) {
  try { const u = new URL(url); if (!/^(www\.)?(x|twitter)\.com$/i.test(u.hostname)) return null;
    const parts = u.pathname.split('/').filter(Boolean), h = (parts[0] || '').replace(/^@/, '');
    return parts.length === 1 && /^[A-Za-z0-9_]{1,15}$/.test(h) && !/^(intent|share|home|i|search|explore|settings)$/i.test(h) ? h.toLowerCase() : null;
  } catch { return null; }
}
function socialXAccounts(projects) {
  const accounts = new Map();
  projects.forEach(p => (p.links || []).forEach(l => { const h = socialXHandle(l.url); if (!h) return;
    if (!accounts.has(h)) accounts.set(h, { handle: h, companies: [] });
    const a = accounts.get(h); if (!a.companies.some(c => c.id === p.id)) a.companies.push({ id: p.id, name: p.name });
  }));
  return [...accounts.values()].sort((a,b) => a.companies[0].name.localeCompare(b.companies[0].name));
}
let socialWidgetsPromise;
function socialXDeadline(promise) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('X unavailable')), 10000); })]).finally(() => clearTimeout(timer));
}
function socialWidgets() {
  if (window.twttr?.widgets) return Promise.resolve(window.twttr.widgets);
  if (!socialWidgetsPromise) socialWidgetsPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script'); script.src = 'https://platform.x.com/widgets.js'; script.async = true;
    script.onload = () => window.twttr?.widgets ? resolve(window.twttr.widgets) : reject(new Error('X unavailable'));
    script.onerror = () => reject(new Error('X unavailable')); document.head.appendChild(script);
  }).catch(e => { socialWidgetsPromise = null; throw e; });
  return socialWidgetsPromise;
}

function community() {
  const C = state.comm || (state.comm = { q: '', cat: '', plat: '', seg: '', sort: 'reach', xpage: 0 });
  const PL = [['x', 'X'], ['linkedin', 'LinkedIn'], ['github', 'GitHub'], ['docs', 'Docs'], ['discord', 'Discord'], ['telegram', 'Telegram'], ['youtube', 'YouTube'], ['medium', 'Medium']];
  const SOC = ['x', 'linkedin', 'discord', 'telegram', 'youtube', 'medium'], LBL = Object.fromEntries(PL), D = 864e5, now = Date.now();
  const cats = [...new Set(R.projects.flatMap(p => p.categories || []))].sort();
  const opt = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`;
  const handle = socialXHandle;
  const pct = (arr, v) => arr.length ? Math.round(100 * (arr.filter(x => x < v).length + .5 * arr.filter(x => x === v).length) / arr.length) : 0;
  const SEG = { amplified: ['Amplified', 'Social channels and public code — talking and building in the open.'], broadcast: ['Broadcasters', 'Social channels but no public code linked — narrative ahead of visible engineering.'], quiet: ['Quiet builders', 'Public code but no social channel — building without a megaphone.'], dark: ['Dark', 'Neither social channels nor public code linked from any directory.'] };
  view.innerHTML = `${pageHead({ eyebrow: 'Community intelligence', primary: 'Canton Social Pulse.', secondary: 'Every channel, cross-read.', lede: `The whole ecosystem seen through its social footprint: every channel each of the ${R.projects.length} registry companies publishes, cross-read against Canton Signal Feed activity, public code and the Canton Forum.` })}
  <style>
  .social-filterbar{display:grid;grid-template-columns:minmax(170px,1.4fr) repeat(3,minmax(140px,1fr)) auto;gap:12px;align-items:end}
  .social-filterbar label{display:flex;flex-direction:column;gap:7px;min-width:0;font-size:12px;color:var(--ink2)}
  .social-filterbar input,.social-filterbar select{width:100%;min-width:0!important;box-sizing:border-box;height:40px}
  .social-filterbar #ccount{grid-column:1/-1}.social-stream-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
  .social-stream-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:16px 0}
  .social-account{border:1px solid var(--line);border-radius:12px;padding:16px;min-width:0;background:var(--panel)}
  .social-account h3{margin:0 0 6px;overflow-wrap:anywhere}.social-timeline{margin-top:12px;min-height:80px}.social-account iframe{max-width:100%!important}
  .social-stream-pager{display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap}.social-stream-pager button:disabled{opacity:.4;cursor:not-allowed}
  @media(max-width:1100px){.social-filterbar{grid-template-columns:repeat(2,minmax(0,1fr))}.social-filterbar #creset{justify-self:start}}
  @media(max-width:600px){.social-filterbar{grid-template-columns:minmax(0,1fr)}.social-stream-grid{grid-template-columns:minmax(0,1fr)}}
  </style>
  <div class="card social-filterbar" role="region" aria-label="Social filters">
    <label>Company or X account<input id="cq" type="search" placeholder="Search companies" aria-label="Search companies" value="${esc(C.q)}"></label>
    <label>Category<select id="ccat" aria-label="Filter by category">${opt('', 'All categories', C.cat)}${cats.map(c => opt(c, c, C.cat)).join('')}</select></label>
    <label>Platform<select id="cplat" aria-label="Filter by platform">${opt('', 'Any platform', C.plat)}${PL.map(([k, l]) => opt(k, 'Has ' + l, C.plat)).join('')}${opt('none', 'No social channel', C.plat)}</select></label>
    <label>Social posture<select id="cseg" aria-label="Filter by segment">${opt('', 'All segments', C.seg)}${Object.entries(SEG).map(([k, v]) => opt(k, v[0], C.seg)).join('')}</select></label>
    <button id="creset" class="btn">Reset</button><span id="ccount" class="src"></span></div>
  <div id="cout"><div class="card"><p class="sub">Loading signal activity…</p></div></div>`;
  const out = document.getElementById('cout');
  let items = [];
  const draw = () => {
    const by = {}; items.forEach(i => (i.project_ids || []).forEach(id => (by[id] ||= []).push(i)));
    const base = R.projects.map(p => {
      const types = new Set(p.links.map(l => l.type)), soc = SOC.filter(t => types.has(t)), sig = by[p.id] || [];
      const age = i => (now - Date.parse(i.published_at)) / D, s30 = sig.filter(i => age(i) < 30).length, p30 = sig.filter(i => age(i) >= 30 && age(i) < 60).length, s90 = sig.filter(i => age(i) < 90).length;
      const seg = soc.length && types.has('github') ? 'amplified' : soc.length ? 'broadcast' : types.has('github') ? 'quiet' : 'dark';
      return { p, types, soc, s30, p30, s90, seg, h: handle((p.links.find(l => l.type === 'x') || {}).url), news: p.adoption?.news_mentions || 0 };
    });
    const chA = base.map(b => b.types.size), s9 = base.map(b => b.s90), nw = base.map(b => b.news);
    base.forEach(b => b.reach = Math.round((pct(chA, b.types.size) + pct(s9, b.s90) + pct(nw, b.news)) / 3));
    const F = base.filter(b => (!C.q || (b.p.name + ' ' + (b.h || '')).toLowerCase().includes(C.q.toLowerCase().replace(/^@/, ''))) && (!C.cat || (b.p.categories || []).includes(C.cat)) && (!C.plat || (C.plat === 'none' ? !b.soc.length : b.types.has(C.plat))) && (!C.seg || b.seg === C.seg));
    const n = F.length || 1, has = t => F.filter(b => b.types.has(t)).length;
    document.getElementById('ccount').textContent = `${F.length} of ${R.projects.length} companies`;
    const sigs = F.reduce((a, b) => a + b.s90, 0), avg = (F.reduce((a, b) => a + b.soc.length, 0) / n).toFixed(1);
    const kpi = (v, l, s, t) => `<div class="kpi" data-tip="${esc(t)}"><b>${v}</b><span>${l}</span><small>${s}</small></div>`;
    // combos
    const combo = {}; F.forEach(b => { const k = ['x', 'linkedin', 'github'].filter(t => b.types.has(t)).map(t => LBL[t]).join(' + ') || 'None of X / LinkedIn / GitHub'; combo[k] = (combo[k] || 0) + 1; });
    const cmax = Math.max(1, ...Object.values(combo));
    // overlap matrix
    const MP = ['website', 'x', 'linkedin', 'github', 'docs'], ML = { website: 'Website', ...LBL };
    const matrix = `<table style="font-size:12.5px"><tr><th></th>${MP.map(t => `<th class="n">${ML[t]}</th>`).join('')}</tr>${MP.map(a => `<tr><td>${ML[a]}</td>${MP.map(b => { const both = F.filter(x => x.types.has(a) && x.types.has(b)).length, base2 = has(a) || 1, v = Math.round(100 * both / base2); return `<td class="n" data-tip="${both} of ${has(a)} companies with ${ML[a]} also publish ${ML[b]} (${v}%)." style="background:color-mix(in srgb, var(--blue) ${a === b ? 6 : Math.round(8 + v * .8)}%, transparent)">${a === b ? '—' : v + '%'}</td>`; }).join('')}</tr>`).join('')}</table>`;
    // category x platform
    const catRows = cats.map(c => { const ps = F.filter(b => (b.p.categories || []).includes(c)); return { c, n: ps.length, v: ['x', 'linkedin', 'github', 'docs'].map(t => ps.length ? Math.round(100 * ps.filter(b => b.types.has(t)).length / ps.length) : 0), s: ps.reduce((a, b) => a + b.s90, 0) }; }).filter(r => r.n >= 3).sort((a, b) => b.n - a.n).slice(0, 14);
    const catHeat = `<div class="scroll"><table style="font-size:12.5px"><tr><th>Category</th><th class="n">Cos.</th>${['X', 'LinkedIn', 'GitHub', 'Docs'].map(l => `<th class="n">${l}</th>`).join('')}<th class="n" data-tip="Signal Feed items tagged to companies in this category, last 90 days.">Signals 90d</th></tr>${catRows.map(r => `<tr class="row" data-cat="${esc(r.c)}"><td style="white-space:nowrap">${esc(r.c)}</td><td class="n">${r.n}</td>${r.v.map((v, i) => `<td class="n" data-tip="${v}% of ${esc(r.c)} companies publish ${['X', 'LinkedIn', 'GitHub', 'Docs'][i]}." style="background:color-mix(in srgb, var(--blue) ${Math.round(6 + v * .8)}%, transparent)">${v}%</td>`).join('')}<td class="n">${num(r.s)}</td></tr>`).join('')}</table></div><p class="src">Categories with 3+ companies. Click a row to filter.</p>`;
    // segments
    const segs = Object.keys(SEG).map(k => ({ k, l: F.filter(b => b.seg === k).sort((a, b) => b.reach - a.reach) }));
    const segBox = `<div class="grid g2" style="gap:10px">${segs.map(s => `<div style="border:1px solid var(--line);border-radius:10px;padding:12px;cursor:pointer" data-seg="${s.k}" data-tip="${esc(SEG[s.k][1])}"><div style="display:flex;justify-content:space-between;align-items:baseline"><b>${SEG[s.k][0]}</b><b style="font-size:22px">${s.l.length}</b></div><small class="src">${Math.round(100 * s.l.length / n)}% · ${esc(SEG[s.k][1])}</small><div style="margin-top:8px;font-size:12.5px">${s.l.slice(0, 5).map(b => `<a href="#/project/${b.p.id}">${esc(b.p.name)}</a>`).join(' · ') || '<span class="na">none</span>'}</div></div>`).join('')}</div>`;
    // weekly pulse
    const SRC = { news: ['News', '#7aa2ff'], web: ['Website', '#e6ff6a'], github: ['GitHub', 'var(--ink2)'], muse: ['Briefing', 'var(--green,#e6ff6a)'] };
    const ids = new Set(F.map(b => b.p.id)), wk = Array.from({ length: 12 }, () => ({}));
    items.forEach(i => { if (!(i.project_ids || []).some(id => ids.has(id))) return; const w = Math.floor((now - Date.parse(i.published_at)) / (7 * D)); if (w >= 0 && w < 12) { const o = wk[11 - w]; o[i.source_type] = (o[i.source_type] || 0) + 1; } });
    const wmax = Math.max(1, ...wk.map(o => Object.values(o).reduce((a, b) => a + b, 0)));
    const pulse = `<div style="display:flex;align-items:flex-end;gap:5px;height:150px">${wk.map((o, i) => { const tot = Object.values(o).reduce((a, b) => a + b, 0); return `<div data-tip="${11 - i ? 11 - i + ' weeks ago' : 'This week'}: ${tot} signals — ${Object.entries(o).map(([k, v]) => (SRC[k]?.[0] || k) + ' ' + v).join(', ') || 'none'}" style="flex:1;display:flex;flex-direction:column-reverse;height:${Math.max(2, tot / wmax * 100)}%;border-radius:3px;overflow:hidden">${Object.keys(SRC).map(k => o[k] ? `<i style="display:block;flex:${o[k]};background:${SRC[k][1]}"></i>` : '').join('')}</div>`; }).join('')}</div>
      <div class="src" style="display:flex;gap:14px;margin-top:8px">${Object.values(SRC).map(([l, c]) => `<span><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${c};margin-right:5px"></i>${l}</span>`).join('')}</div>`;
    const mom = F.filter(b => b.s30 + b.p30 >= 2).map(b => ({ ...b, d: b.s30 - b.p30 })).sort((a, b) => b.d - a.d);
    const momRow = b => `<div style="display:grid;grid-template-columns:1fr 50px 60px;gap:8px;padding:5px 0;border-bottom:1px solid var(--line);font-size:13px" data-tip="${b.s30} signals in the last 30 days vs ${b.p30} in the 30 days before."><a href="#/project/${b.p.id}">${esc(b.p.name)}</a><span class="n">${b.s30}</span><b style="text-align:right;color:${b.d > 0 ? 'var(--green,#e6ff6a)' : b.d < 0 ? 'var(--red,#f85149)' : 'var(--ink2)'}">${b.d > 0 ? '+' : ''}${b.d}</b></div>`;
    // handle hygiene
    const hm = {}; F.forEach(b => b.h && (hm[b.h] ||= []).push(b.p)); const shared = Object.entries(hm).filter(([, v]) => v.length > 1);
    const xNoH = F.filter(b => b.types.has('x') && !b.h).length, socNoWeb = F.filter(b => b.soc.length && !b.types.has('website')).length;
    const rows = F.slice().sort((a, b) => C.sort === 'name' ? a.p.name.localeCompare(b.p.name) : C.sort === 's90' ? b.s90 - a.s90 : C.sort === 'ch' ? b.types.size - a.types.size : b.reach - a.reach).slice(0, 60);
    const f = R.community?.forum, s = f?.stats;
    const accounts = socialXAccounts(F.map(b => b.p)), allAccounts = socialXAccounts(R.projects);
    const pages = Math.max(1, Math.ceil(accounts.length / 6)); C.xpage = Math.max(0, Math.min(C.xpage || 0, pages - 1));
    const visibleAccounts = accounts.slice(C.xpage * 6, C.xpage * 6 + 6);
    const previousStream = out.querySelector('[aria-label="Directory X stream"]');
    const streamKey = visibleAccounts.map(a => a.handle).join(',');
    out.innerHTML = `<section class="card" aria-label="Directory X stream" data-stream-key="${esc(streamKey)}">
      <div class="social-stream-head"><div><h2>X account stream</h2><p class="sub">${accounts.length} matching accounts · ${allAccounts.length} unique directory accounts. Shared company handles appear once.</p></div><button id="cxload" class="btn" ${accounts.length ? '' : 'disabled'}>Load X timelines</button></div>
      <p class="src">Latest public posts from X, grouped by account — not a merged or complete archive. Loading connects to X; X controls which posts appear and may require sign-in. No paid X API collection is run.</p>
      <div class="social-stream-grid">${visibleAccounts.map(a => `<article class="social-account"><h3>${ext('https://x.com/' + a.handle, '@' + a.handle)}</h3><p class="src">${a.companies.map(p => `<a href="#/project/${esc(p.id)}?tab=social">${esc(p.name)}</a>`).join(' · ')}</p><div class="social-timeline" data-x-handle="${esc(a.handle)}"><p class="sub">Load this page’s timelines to read posts here, or ${ext('https://x.com/' + a.handle, 'open account on X')}.</p></div></article>`).join('') || '<p class="sub">No directory X accounts match these filters.</p>'}</div>
      <nav class="social-stream-pager" aria-label="X account pages"><button id="cxprev" class="btn" ${C.xpage ? '' : 'disabled'}>Previous accounts</button><span class="src">Page ${C.xpage + 1} of ${pages}</span><button id="cxnext" class="btn" ${C.xpage + 1 < pages ? '' : 'disabled'}>Next accounts</button></nav>
    </section><div class="kpis">${kpi(Math.round(100 * F.filter(b => b.soc.length).length / n) + '%', 'Socially present', `${F.filter(b => b.soc.length).length} companies`, 'Share of companies linking at least one social channel (X, LinkedIn, Discord, Telegram, YouTube, Medium) from the official or wiki directory.')}
      ${kpi(Math.round(100 * has('x') / n) + '%', 'On X', num(has('x')) + ' handles', 'Share of companies whose directory profile links an X/Twitter account.')}
      ${kpi(Math.round(100 * has('linkedin') / n) + '%', 'On LinkedIn', num(has('linkedin')) + ' pages', 'Share of companies whose directory profile links a LinkedIn page.')}
      ${kpi(avg, 'Social channels / co.', 'of 6 tracked', 'Average number of distinct social platforms each company publishes.')}
      ${kpi(num(sigs), 'Signals · 90 days', `${F.filter(b => b.s90).length} companies active`, 'Canton Signal Feed items (news, website posts, GitHub events, briefings) tagged to these companies in the last 90 days.')}</div>
    <div class="grid g2"><div class="card"><h2>Social posture</h2><p class="sub">Talking vs building: social channels against public code. Click a box to filter.</p>${segBox}</div>
      <div class="card"><h2>Channel fingerprints</h2><p class="sub">How companies combine the three dominant channels.</p>${Object.entries(combo).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div style="display:grid;grid-template-columns:170px 1fr 44px;gap:8px;align-items:center;padding:5px 0;font-size:13px" data-tip="${v} companies (${Math.round(100 * v / n)}%) publish exactly: ${esc(k)}."><span>${esc(k)}</span><div style="height:10px;background:var(--line);border-radius:5px;overflow:hidden"><i style="display:block;height:100%;width:${v / cmax * 100}%;background:var(--blue)"></i></div><b style="text-align:right">${v}</b></div>`).join('')}
      <p class="src">X + LinkedIn is the ecosystem's default stack; GitHub is the differentiator.</p></div></div>
    <div class="card"><h2>Signal pulse · 12 weeks</h2><p class="sub">Weekly Canton Signal Feed volume for the selected companies, stacked by source.</p>${pulse}</div>
    <div class="grid g2"><div class="card"><h2>Rising voices</h2><p class="sub">Biggest increase in signals, last 30 days vs previous 30.</p><div class="src" style="display:grid;grid-template-columns:1fr 50px 60px;gap:8px"><span>Company</span><span>30d</span><span style="text-align:right">Δ</span></div>${mom.slice(0, 8).map(momRow).join('') || '<p class="na">Not enough activity.</p>'}</div>
      <div class="card"><h2>Fading voices</h2><p class="sub">Biggest drop in signals over the same windows.</p><div class="src" style="display:grid;grid-template-columns:1fr 50px 60px;gap:8px"><span>Company</span><span>30d</span><span style="text-align:right">Δ</span></div>${mom.filter(b => b.d < 0).reverse().slice(0, 8).map(momRow).join('') || '<p class="na">No company is losing momentum.</p>'}</div></div>
    <div class="grid g2"><div class="card"><h2>Channel overlap</h2><p class="sub">Of companies on the row platform, the share also on the column platform.</p><div class="scroll">${matrix}</div></div>
      <div class="card"><h2>Profile hygiene</h2><p class="sub">Gaps that make a company harder to follow or verify.</p><dl class="kv">
        <dt data-tip="Same X handle linked from more than one registry profile — usually a parent brand covering several listings.">Shared X handles</dt><dd>${shared.length ? shared.slice(0, 6).map(([h2, v]) => `@${esc(h2)} (${v.map(p => esc(p.name)).join(', ')})`).join('<br>') : 'None'}</dd>
        <dt data-tip="An X link that doesn't point to a recognisable account handle.">Unparseable X links</dt><dd>${xNoH}</dd>
        <dt data-tip="Companies with a social channel but no website linked.">Social but no website</dt><dd>${socNoWeb}</dd>
        <dt data-tip="Community-first channels are rare in the registry.">Discord / Telegram</dt><dd>${has('discord')} / ${has('telegram')} companies</dd></dl></div></div>
    <div class="card"><h2>Social footprint by sector</h2><p class="sub">Platform adoption within each category.</p>${catHeat}</div>
    ${s ? `<div class="card"><h2>Canton Forum</h2><p class="sub">${ext(f.url)} · fetched ${esc(f.fetched_at || '')}</p><div class="kpis">${[['Active users · 30d', s.active_users_30_days], ['New topics · 30d', s.topics_30_days], ['Posts · 30d', s.posts_30_days], ['Likes · 30d', s.likes_30_days], ['Total posts', s.posts_count]].map(([l, v]) => kpi(num(v), l, 'forum.canton.network', 'From the public Discourse statistics endpoint.')).join('')}</div></div>` : ''}
    <div class="card" style="padding:6px 8px"><div style="display:flex;justify-content:space-between;align-items:center;padding:8px"><h2 style="margin:0">Company social ledger</h2><select id="csort" aria-label="Sort">${[['reach', 'Sort: Reach'], ['s90', 'Sort: Signals 90d'], ['ch', 'Sort: Channels'], ['name', 'Sort: Name']].map(([v, l]) => opt(v, l, C.sort)).join('')}</select></div><div class="scroll"><table><tr><th>Company</th><th>Channels</th><th data-tip="Talking-vs-building segment.">Posture</th><th class="n" data-tip="Signal Feed items in the last 90 days.">Signals 90d</th><th class="n" data-tip="Average percentile of channel count, 90-day signals and news mentions vs all registry companies (0–100).">Reach</th></tr>
      ${rows.map(b => `<tr class="row" onclick="CIH.hash='#/project/${b.p.id}?tab=social'"><td><div class="namecell">${logo(b.p)}<b style="font-weight:600">${esc(b.p.name)}</b></div></td><td>${PL.filter(([k]) => b.types.has(k)).map(([k, l]) => pill(l)).join(' ') || '<span class="na">none</span>'}</td><td>${SEG[b.seg][0]}</td><td class="n">${b.s90}</td><td class="n"><b>${b.reach}</b></td></tr>`).join('')}</table></div>${F.length > 60 ? `<p class="src" style="padding:8px">Showing top 60 of ${F.length}. Narrow with the filters above.</p>` : ''}</div>
    <p class="src">Channel data comes from links published on canton.network and canton.wiki profiles. Follower, engagement and sentiment figures are not shown — platforms don't expose them publicly. Signals come from the Canton Signal Feed.</p>`;
    // Supplemental Signal activity must not discard already loading/loaded X embeds.
    if (previousStream?.dataset.streamKey === streamKey) out.querySelector('[aria-label="Directory X stream"]').replaceWith(previousStream);
    document.getElementById('cxprev').onclick = () => { C.xpage--; draw(); };
    document.getElementById('cxnext').onclick = () => { C.xpage++; draw(); };
    document.getElementById('cxload').onclick = async e => {
      const button = e.currentTarget, slots = [...out.querySelectorAll('[data-x-handle]')];
      button.disabled = true; button.textContent = 'Loading X timelines…';
      try { const widgets = await socialXDeadline(socialWidgets());
        await Promise.all(slots.map(async slot => { if (!slot.isConnected) return; slot.innerHTML = '';
          try { const frame = await socialXDeadline(widgets.createTimeline({ sourceType: 'profile', screenName: slot.dataset.xHandle }, slot, { height: 520, theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark', dnt: true, showReplies: true }));
            if (!frame && slot.isConnected) slot.innerHTML = '<p class="sub">X did not return an embedded timeline. Use the account link above.</p>';
          } catch { if (slot.isConnected) slot.innerHTML = '<p class="sub">X timeline unavailable. Use the account link above.</p>'; }
        }));
        if (button.isConnected) button.textContent = 'Reload X timelines';
      } catch { slots.forEach(slot => { if (slot.isConnected) slot.innerHTML = '<p class="sub">X timelines could not load. Use the account links above.</p>'; }); if (button.isConnected) button.textContent = 'Retry X timelines'; }
      finally { if (button.isConnected) button.disabled = false; }
    };
    out.querySelectorAll('[data-seg]').forEach(e => e.onclick = () => { C.seg = C.seg === e.dataset.seg ? '' : e.dataset.seg; community(); });
    out.querySelectorAll('[data-cat]').forEach(e => e.onclick = () => { C.cat = e.dataset.cat; community(); });
    document.getElementById('csort').onchange = e => { C.sort = e.target.value; draw(); };
  };
  document.getElementById('cq').oninput = e => { C.q = e.target.value; C.xpage = 0; draw(); };
  document.getElementById('ccat').onchange = e => { C.cat = e.target.value; C.xpage = 0; draw(); };
  document.getElementById('cplat').onchange = e => { C.plat = e.target.value; C.xpage = 0; draw(); };
  document.getElementById('cseg').onchange = e => { C.seg = e.target.value; C.xpage = 0; draw(); };
  document.getElementById('creset').onclick = () => { state.comm = null; community(); };
  const cached = window.__ciFeedItems;
  if (cached) { items = cached; draw(); }
  else { draw(); fetch('/api/public/feed-items?all=1').then(r => r.json()).then(d => { items = window.__ciFeedItems = (d.items || []).filter(i => i.published_at); if (out.isConnected) draw(); }).catch(() => {}); }
}

let INF_SRC = null;
function coverage() {
  if (!INF_SRC) fetch('/canton/data/infiniti-sources.json').then(r => r.json()).then(d => { INF_SRC = d; if (document.getElementById('sq')) coverage(); }).catch(() => {});
  const c = R.coverage, lc = {}; R.projects.forEach(p => p.links.forEach(l => lc[l.status] = (lc[l.status] || 0) + 1));
  const SRC = { official: 'canton.network/ecosystem (all pages)', wiki: 'canton.wiki/projects + profiles', official_news: 'canton.network news, press, blog', forum: 'forum.canton.network statistics' };
  view.innerHTML = `${pageHead({ eyebrow: 'Provenance', primary: 'Sources & crawl coverage.', secondary: 'What was fetched, and why.', lede: 'What was fetched, what was not, and why. robots.txt is honoured, each host is hit at most once a second, and no access control is bypassed.' })}
  <div class="card" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
    <input id="sq" type="search" placeholder="Search sources, organisations, projects, URLs" aria-label="Search sources" style="flex:1;min-width:200px">
    <select id="ssec" aria-label="Filter by section"><option value="">All sections</option><option value="crawl">Crawl coverage</option><option value="records">Records</option><option value="links">Link checks</option><option value="pending">Not yet providing data</option><option value="github">GitHub organisations</option><option value="infiniti">Infiniti feed sources</option><option value="failures">Crawl failures</option></select>
    <select id="sst" aria-label="Filter by status"><option value="">Any status</option><option value="ok">OK / healthy</option><option value="warn">Needs attention</option></select>
    <button id="sreset" class="btn">Reset</button><span id="scount" class="src"></span></div>
  <div class="card" data-sec="crawl"><h2>Crawl coverage</h2><div class="scroll"><table><tr><th>Source</th><th class="n">Pages discovered</th><th class="n">Processed</th><th class="n">Skipped (robots)</th><th class="n">Inaccessible</th><th class="n">Failed</th><th>Last success</th></tr>
    ${c.sources.map(s => `<tr><td>${esc(SRC[s.source] || s.source)}</td><td class="n">${num(s.discovered)}</td><td class="n">${num(s.processed)}</td><td class="n">${num(s.skipped)}</td><td class="n">${num(s.inaccessible)}</td><td class="n">${num(s.failed)}</td><td class="mono">${esc(s.last_success || '—')}</td></tr>`).join('')}</table></div></div>
  <div class="grid g2"><div class="card" data-sec="records"><h2>Records</h2><dl class="kv">${[['official_extracted', 'Official listings extracted'], ['wiki_extracted', 'Independent listings extracted'], ['news_extracted', 'News items extracted'], ['canonical_projects', 'Canonical projects after merge'], ['listed_by_both', 'Corroborated by both directories'], ['official_only', 'Official directory only'], ['independent_only', 'Independent directory only'], ['requiring_review', 'Flagged for analyst review']].map(([k, l]) => `<dt style="grid-column:1">${l}</dt><dd>${num(c.records[k])}</dd>`).join('')}</dl>
    <p class="src" style="margin-top:12px">Flagged for review = listed only by the independent directory, or no description from any source.</p></div>
  <div class="card" data-sec="links"><h2>Link checks</h2><p class="sub">${num(Object.values(lc).reduce((a, b) => a + b, 0))} links across all projects.</p>${bars(Object.entries(lc).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: LINK_STATUS[k][0], v, note: LINK_STATUS[k][2] })), { unit: 'links' })}</div></div>
  <div class="card" data-sec="pending"><h2>Sources in the brief not yet providing data</h2><table><tr><th>Source</th><th>Status</th><th>Reason</th></tr>${c.not_crawled.map(s => `<tr><td>${s.source.startsWith('http') ? ext(s.source) : esc(s.source)}</td><td>${dot(s.status === 'pending' ? 'warn' : '')} ${esc(s.status)}</td><td style="color:var(--ink2)">${esc(s.reason)}</td></tr>`).join('')}</table></div>
  <div class="card" data-sec="github"><h2>GitHub organisations</h2><p class="sub">Seed organisations from the brief, plus every organisation or repository linked from a project profile.</p><div class="scroll"><table><tr><th>Organisation</th><th>Status</th><th class="n">Repos tracked</th><th>Scope</th><th>Attributed to</th></tr>
    ${Object.entries(G.orgs).sort((a, b) => b[1].repo_count - a[1].repo_count).map(([o, v]) => `<tr><td>${ext('https://github.com/' + o, o)}</td><td>${dot(v.status === 'ok' ? 'good' : 'warn')} ${esc(v.status.replace(/_/g, ' '))}</td><td class="n">${num(v.repo_count)}</td><td class="src">${esc(v.scope || 'seed organisation: all public repositories')}</td><td>${[...new Set(v.evidence.map(e => e.project).filter(Boolean))].map(id => `<a href="#/project/${id}">${esc(P[id]?.name || id)}</a>`).join(', ') || '<span class="src">network-level</span>'}</td></tr>`).join('')}
    ${Object.entries(G.unlisted || {}).map(([o, v]) => `<tr><td>${esc(o)}</td><td>${dot('warn')} ${esc(v.status.replace(/_/g, ' '))}</td><td class="n">—</td><td class="src">single repository link</td><td>${[...new Set(v.evidence.map(e => e.project).filter(Boolean))].map(id => `<a href="#/project/${id}">${esc(P[id]?.name || id)}</a>`).join(', ')}</td></tr>`).join('')}</table></div></div>
  <div class="card" data-sec="infiniti"><h2>Infiniti feed sources</h2><p class="sub">Companies and publishers the Infiniti feed watches. <a href="/signals-v2?tab=sources">Open in Signals V2</a></p>${INF_SRC ? `<div class="scroll" style="max-height:560px"><table><tr><th>Source</th><th>Website</th><th>Type</th></tr>${INF_SRC.map(s => `<tr><td>${esc(s.name)}</td><td>${ext(s.url, s.kind === 'github' ? s.url.replace('https://', '') : s.host)}</td><td>${s.kind === 'github' ? 'GitHub' : 'Website'}</td></tr>`).join('')}</table></div>` : '<p class="src">Loading sources…</p>'}</div>
  ${c.failures.length ? `<div class="card" data-sec="failures"><h2>Crawl failures</h2><table>${c.failures.map(f => `<tr><td class="mono">${esc(f.url)}</td><td>${esc(f.outcome)}</td><td class="n">${f.status}</td><td class="mono">${esc(f.at)}</td></tr>`).join('')}</table></div>` : ''}`;

  const S = state.src || (state.src = { q: '', sec: '', st: '' });
  const q = document.getElementById('sq'), sec = document.getElementById('ssec'), st = document.getElementById('sst');
  q.value = S.q; sec.value = S.sec; st.value = S.st;
  const apply = () => {
    const t = S.q.trim().toLowerCase(); let shown = 0, total = 0;
    view.querySelectorAll('[data-sec]').forEach(card => {
      let vis = 0; const rows = [...card.querySelectorAll('tr')].filter(r => !r.querySelector('th'));
      rows.forEach(r => { total++; const txt = r.textContent.toLowerCase(), warn = !!r.querySelector('.dot.warn,.warn') || /fail|restricted|pending|inaccessible|not found|error/.test(txt);
        const ok = (!t || txt.includes(t)) && (!S.st || (S.st === 'warn' ? warn : !warn)); r.style.display = ok ? '' : 'none'; if (ok) vis++; });
      const other = card.querySelectorAll('dt,.bar,.bars > div'); if (!rows.length) { const txt = card.textContent.toLowerCase(); vis = !t || txt.includes(t) ? 1 : 0; }
      card.style.display = (!S.sec || S.sec === card.dataset.sec) && (vis || (!t && !S.st)) ? '' : 'none'; shown += card.style.display ? 0 : vis;
    });
    document.getElementById('scount').textContent = t || S.st || S.sec ? `${shown} matching rows` : `${total} rows across ${view.querySelectorAll('[data-sec]').length} sections`;
  };
  q.oninput = e => { S.q = e.target.value; apply(); };
  sec.onchange = e => { S.sec = e.target.value; apply(); };
  st.onchange = e => { S.st = e.target.value; apply(); };
  document.getElementById('sreset').onclick = () => { state.src = null; coverage(); };
  apply();
}

function method() {
  view.innerHTML = `${pageHead({ eyebrow: 'Provenance', primary: 'Methodology.', secondary: 'How the records are built.', lede: `How records are merged, attributed, scored and staged. Version ${G.method}.` })}
  <div class="card"><h2>Developer Momentum Score (0–100)</h2><div class="comp" style="margin:12px 0">${Object.entries(G.weights).map(([k, w]) => `<div>${COMP_LABEL[k]}</div><div class="t"><i style="width:${w * 4}%"></i></div><div class="mono" style="text-align:right">${w}%</div>`).join('')}</div>
    <dl class="kv"><dt>Activity</dt><dd>Human commits in 90 days on a log scale (ceiling 300 for software, 80 for docs, 60 for examples), blended 75/25 with the change against the prior 90 days.</dd>
    <dt>Contributors</dt><dd>Mean of: distinct authors in 90 days (log scale, ceiling 20), share of last quarter's authors who returned, and one minus the top author's share of the year's commits.</dd>
    <dt>Releases</dt><dd>Git tags in 12 months (12 = full marks) and recency of the latest tag. Not applicable to repositories that have never tagged.</dd>
    <dt>Responsiveness</dt><dd>PRs merged ÷ opened, issues closed ÷ opened, and median time-to-merge, all over 90 days. Requires API data.</dd>
    <dt>Process</dt><dd>Share of six signals present at HEAD: CI, tests, CODEOWNERS, dependency bot, lockfile, security policy.</dd>
    <dt>Docs & integration</dt><dd>README, docs directory, CONTRIBUTING, Daml sources, and a link from an ecosystem directory.</dd>
    <dt>Missing data</dt><dd>A component that is not collected or not applicable is dropped and the remaining weights are rescaled. The share of weight actually measured is shown beside every score; below 50% no score is given.</dd>
    <dt>Exclusions</dt><dd>Forks, archived repositories, meta repositories and repositories with fewer than five human commits are not scored. Commits by identifiable bots and automation accounts are excluded throughout; merge commits are not counted.</dd>
    <dt>Limits</dt><dd>Public history only. Organisations that publish periodic bulk syncs of private work will read as less active than they are. A score describes public engineering cadence, not product quality, security or commercial traction.</dd></dl></div>
  <div class="card"><h2>Repository attribution</h2><p style="color:var(--ink2);margin:0">A repository is attached to a project only when that project's directory profile links to the repository or to its organisation, or when the organisation is one of the three seed organisations named in the brief. For organisations with more than 100 public repositories, only repositories whose name, description or topics mention Canton or Daml are tracked. For smaller organisations all repositories are listed, and commit history is analysed for those referencing Canton plus the twelve most recently pushed.</p></div>
  <div class="card"><h2>Registry merge</h2><p style="color:var(--ink2);margin:0">Listings merge when their normalised names or directory slugs are identical, or when they share a website domain and one name is a prefix of the other. A shared domain alone becomes a relationship, not a merge. Where sources disagree both values are kept with their source.</p></div>
  <div class="card"><h2>Adoption stages</h2><p style="color:var(--ink2);margin:0">Announced: named in a canton.network news item. Pilot: a source sentence about the project uses pilot, proof-of-concept, testnet or trial language. Production: live, mainnet, launched, processes or settles. Measurable volume: production language with a figure. Recurring volume: a figure with daily or monthly cadence. Sentences are quoted; none is verified against on-chain or third-party data.</p></div>
  <div class="card"><h2>Privacy</h2><p style="color:var(--ink2);margin:0">Contributor metrics use the author name written in public commits. E-mail addresses are used only to de-duplicate authors and are stored as salted hashes. No real-world identity or employer is inferred from a handle or from commit volume.</p></div>`;
}

/* ---------- router ---------- */
function feed() {
  if (window.CantonFeed) window.CantonFeed.render({ view, R, P, esc });
  else view.innerHTML = '<h1>Canton Signal Feed</h1><p class="lede">The feed module could not be loaded. Refresh the page to try again.</p>';
}
const RESEARCH_DOCS = [];
let SPOTLIGHTS = null;
const spotCat = x => { const p = R.projects.find(p => p.id === x.pid); return (p && (p.categories || [])[0]) || 'Other'; };
const spotCard = x => `<a class="rs-card" href="${esc(safeHref(x.href))}" data-cat="${esc(spotCat(x))}" data-q="${esc((x.name + ' ' + x.title + ' ' + x.desc).toLowerCase())}"><span class="rs-kind">${esc(spotCat(x))} · ${esc(x.name)}</span><h2>${esc(x.title)}</h2><p>${esc(x.desc)}</p><span class="rs-read">Read →</span></a>`;
const docCard = x => `<a class="rs-card" href="${esc(safeHref(x.href))}" data-cat="${esc(x.kind)}" data-q="${esc((x.title + ' ' + x.desc + ' ' + x.kind).toLowerCase())}"><span class="rs-kind">${esc(x.kind)} · ${esc(x.date)}</span><h2>${esc(x.title)}</h2><p>${esc(x.desc)}</p><span class="rs-read">Read →</span></a>`;
const filterBar = (cats, label) => `<div class="rs-filter" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:6px 0 18px">
  <input id="rsQ" type="search" placeholder="Search ${label}" aria-label="Search ${label}" style="flex:1 1 320px;padding:11px 14px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:var(--ink);font:inherit">
  <select id="rsCat" aria-label="Filter by category" style="padding:11px 12px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:var(--ink);font:inherit"><option value="">All categories</option>${cats.map(c => `<option>${esc(c)}</option>`).join('')}</select>
  <span id="rsCount" class="pill"></span></div>`;
const spotFilter = () => { const q = document.getElementById('rsQ'), c = document.getElementById('rsCat'), n = document.getElementById('rsCount'); if (!q) return;
  const run = () => { const t = q.value.trim().toLowerCase(), k = c.value; let shown = 0; document.querySelectorAll('#rsSpots .rs-card, #rsSpots .pcard').forEach(el => { const ok = (!t || el.dataset.q.includes(t)) && (!k || el.dataset.cat === k); el.style.display = ok ? '' : 'none'; shown += ok; }); n.textContent = num(shown) + ' results'; let e = document.getElementById('rsEmpty'); if (!shown && !e) document.getElementById('rsSpots').insertAdjacentHTML('afterend', '<p id="rsEmpty" class="lede">Nothing matched. Try a shorter word or another category.</p>'); else if (shown && e) e.remove(); };
  q.addEventListener('input', run); c.addEventListener('change', run); run(); };
function loadSpotlights() {
  if (SPOTLIGHTS) return true;
  fetch(CIH.abs('research/spotlights.json?v=2')).then(r => r.json()).then(j => {
    SPOTLIGHTS = j.map(x => ({ ...x, href: '#/research/' + x.id, kind: 'Showcase', date: 'November 12, 2026', author: 'Canton Signals' }));
    const h = CIH.hash || '';
    if (h.startsWith('#/research')) research(h.split('/')[2]);
    else if (h.startsWith('#/showcase')) showcase();
  }).catch(() => { SPOTLIGHTS = []; });
  return false;
}
function showcase() {
  if (!loadSpotlights()) { view.innerHTML = '<p class="src">Loading companies…</p>'; return; }
  const spots = SPOTLIGHTS || [];
  view.innerHTML = `<div class="eyebrow">Signals</div><h1>Canton Showcase</h1><p class="lede">Every ecosystem company, profiled.</p>
  ${filterBar([...new Set(spots.map(spotCat))].sort(), 'companies or topics')}
  <div class="rs-grid" id="rsSpots">${spots.map(spotCard).join('')}</div>`;
  spotFilter();
}
/* Social/official links for a company, in display order. Mirrors
   scripts/spotlight-links.py so the header matches the article block it replaces. */
const LINK_ORDER = ["website", "github", "x", "linkedin", "docs", "discord", "telegram"];
const LINK_LABELS = { website: "Website", github: "GitHub", x: "X", linkedin: "LinkedIn", docs: "Docs", discord: "Discord", telegram: "Telegram" };
const LINK_ICONS = {
  website: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.6 2.4 4 5.6 4 9s-1.4 6.6-4 9c-2.6-2.4-4-5.6-4-9s1.4-6.6 4-9z"/></svg>',
  github: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.3-1.8-1.3-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.2 2.2h3.3l-7.2 8.3 8.5 11.2h-6.7l-5.2-6.8-5.9 6.8H1.7l7.7-8.8L1.3 2.2h6.9l4.7 6.2 5.3-6.2zm-1.2 17.5h1.8L7.1 4.1H5.2l11.8 15.6z"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.4 20.5h-3.5v-5.6c0-1.3 0-3-1.9-3s-2.1 1.4-2.1 2.9v5.7H9.4V9h3.4v1.6h.1c.5-.9 1.6-1.9 3.4-1.9 3.6 0 4.3 2.4 4.3 5.5v6.3zM5.3 7.4a2.1 2.1 0 1 1 0-4.1 2.1 2.1 0 0 1 0 4.1zM7.1 20.5H3.6V9h3.5v11.5zM22.2 0H1.8C.8 0 0 .8 0 1.7v20.6c0 1 .8 1.7 1.8 1.7h20.4c1 0 1.8-.8 1.8-1.7V1.7c0-1-.8-1.7-1.8-1.7z"/></svg>',
  docs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 2h9l5 5v15H6z" stroke-linejoin="round"/><path d="M15 2v5h5"/><path d="M9 12h7M9 16h7"/></svg>',
  discord: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.3 4.4a19.8 19.8 0 0 0-4.9-1.5.07.07 0 0 0-.08.04c-.21.37-.44.86-.6 1.25a18.3 18.3 0 0 0-5.5 0c-.16-.4-.4-.87-.62-1.25a.08.08 0 0 0-.08-.03A19.7 19.7 0 0 0 3.7 4.4a.07.07 0 0 0-.04.02C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.05 19.9 19.9 0 0 0 6 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-1.99a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.89.08.08 0 0 1-.01-.13c.12-.1.25-.2.37-.3a.07.07 0 0 1 .08 0c3.93 1.8 8.18 1.8 12.06 0a.07.07 0 0 1 .08.01c.12.1.25.2.37.29a.08.08 0 0 1-.006.13 12.3 12.3 0 0 1-1.87.89.08.08 0 0 0-.04.11c.36.7.77 1.36 1.22 1.99a.08.08 0 0 0 .08.03 19.8 19.8 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.17-.83-9.67-3.54-13.65a.06.06 0 0 0-.03-.03zM8.02 15.33c-1.18 0-2.16-1.09-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.17 1.1 2.15 2.42 0 1.33-.95 2.42-2.15 2.42zm7.97 0c-1.18 0-2.15-1.09-2.15-2.42 0-1.33.95-2.42 2.15-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.33-.94 2.42-2.16 2.42z"/></svg>',
  telegram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M22 3 2 10.5l6 2.5 2.5 7L22 3z" stroke-linejoin="round"/><path d="M8 13 20 5" stroke-linejoin="round"/></svg>',
};
const linkSlug = u => { try { const p = new URL(u); const seg = p.pathname.split('/').filter(Boolean).pop(); return seg || p.hostname.replace(/^www\./, ''); } catch { return ''; } };
function socialLinks(p) {
  const byType = {};
  for (const l of (p.links || [])) {
    const t = String(l.type || '').toLowerCase(), u = String(l.url || '');
    if (!LINK_ORDER.includes(t) || !u.startsWith('http')) continue;
    byType[t] = byType[t] || [];
    if (!byType[t].includes(u)) byType[t].push(u);
  }
  const out = [];
  for (const t of LINK_ORDER) {
    const bucket = byType[t] || [];
    for (const u of bucket.slice().sort((a, b) => a.toLowerCase() < b.toLowerCase() ? -1 : 1)) {
      let label = LINK_LABELS[t];
      if (bucket.length > 1) { const s = linkSlug(u); label = s ? `${label} · ${s}` : label; }
      out.push({ t, u, label });
    }
  }
  return out;
}
function showcaseProfile(d, p) {
  const headline = String(d.title || '').replace(/^Showcase:\s*[^—]*—\s*/, '');
  const cat = (p.categories || [])[0] || 'Ecosystem';
  const facts = p.facts || {}, repos = repoBy[p.id] || [];
  const rels = (R.relationships || []).filter(e => e.a === p.id || e.b === p.id);
  const stage = (p.adoption && p.adoption.stage) || 'listed';
  const kpi = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  const fact = (k, v) => v ? `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>` : '';
  const legal = facts['Legal Name'] && facts['Legal Name'].value;
  /* Action row order: Registry (lime), GitHub, X, Download, then any other channel.
     GitHub always shows; without a repo link it renders as a disabled button. LinkedIn is left out. */
  const social = socialLinks(p).filter(x => x.t !== 'linkedin' && x.t !== 'website');
  const btn = x => {
    const icon = LINK_ICONS[x.t] || '';
    /* X shows the logo only, no text label. */
    if (x.t === 'x') return `<a class="action-btn scp-link scp-icon" href="${esc(safeHref(x.u))}" target="_blank" rel="noopener noreferrer" aria-label="X" title="X">${icon}</a>`;
    return `<a class="action-btn scp-link" href="${esc(safeHref(x.u))}" target="_blank" rel="noopener noreferrer">${icon}${esc(x.label)}</a>`;
  };
  const byType = {};
  for (const x of social) (byType[x.t] = byType[x.t] || []).push(x);
  const pick = ts => ts.flatMap(t => (byType[t] || []).map(btn)).join('');
  const gh = (byType['github'] || [])[0];
  const ghBtn = gh ? btn(gh) : `<span class="action-btn disabled" aria-disabled="true" title="No public GitHub repository listed">${LINK_ICONS['github'] || ''}GitHub</span>`;
  const xBtn = pick(['x']);
  const restBtns = pick(LINK_ORDER.filter(t => t !== 'github' && t !== 'x' && t !== 'linkedin' && t !== 'website'));
  const snapT = R.generated_at ? new Date(R.generated_at * 1000) : null;
  const snapTime = snapT ? String(snapT.getUTCHours()).padStart(2, '0') + ':' + String(snapT.getUTCMinutes()).padStart(2, '0') + ' UTC' : '';
  const verified = p.last_verified ? p.last_verified + (snapTime ? ' · ' + snapTime : '') : '';
  const siteRow = p.website ? `<div><dt>Website</dt><dd><a class="scp-site" href="${esc(safeHref(p.website))}" target="_blank" rel="noopener noreferrer">${esc(p.domain || p.website)}</a></dd></div>` : '';
  /* Long names step the title down so the header block stays balanced at the larger size. */
  const nlen = String(p.name || '').length;
  const h1c = nlen <= 18 ? '' : nlen <= 26 ? 'h1-md' : nlen <= 34 ? 'h1-sm' : 'h1-xs';
  const glance = `<aside class="scp-glance"><h3>At a glance</h3><dl>${fact('Company', p.name)}${fact('Legal name', legal)}${fact('Sector', (p.categories || []).join(', '))}${siteRow}${fact('Last verified', verified)}</dl></aside>`;
  view.innerHTML = `<div class="scp">
  <div class="eyebrow"><a href="#/registry">Registry</a> / ${esc(cat)}</div>
  <header class="scp-hero"><div class="scp-top"><div class="scp-main">
    <div class="scp-id">${logo(p, 'scp-logo')}<div><div class="scp-kicker">${esc(cat)} · Company profile</div><h1 class="${h1c}">${esc(p.name)}</h1></div></div>
    <p class="scp-head">${esc(headline)}</p>
    <p class="scp-lede">${esc(d.desc || '')}</p>
    </div>${glance}</div>
    <div class="scp-actions"><a class="action-btn primary" href="#/project/${esc(p.id)}">Registry profile →</a>${ghBtn}${xBtn}${restBtns}</div>
    <div class="scp-kpis">${kpi(esc(cat), 'Sector')}${kpi(esc(stage[0].toUpperCase() + stage.slice(1)), 'Adoption stage')}${kpi(num(rels.length), 'Mapped relationships')}${kpi(num(repos.length), 'GitHub repositories')}</div>
  </header>
  <div class="scp-body">
    <article class="rs-article scp-article"><p class="src">Loading profile…</p></article>
    <aside class="scp-side">
      <section class="scp-toc" hidden><h3>In this profile</h3><ol></ol></section>
      ${rels.length ? `<section><h3>Network connections</h3><ul class="scp-links">${rels.slice(0, 8).map(e => { const o = P[e.a === p.id ? e.b : e.a]; return o ? `<li><a href="#/project/${esc(o.id)}"><span>${esc(o.name)}</span><em>${esc(String(e.kind).replace(/_/g, ' '))}</em></a></li>` : ''; }).join('')}</ul></section>` : ''}
    </aside>
  </div></div>`;
  const art = view.querySelector('.scp-article');
  /* Pull the two sections out of the article once it arrives; the header already
     carries them, and the PDF still gets the complete document. */
  const stripSection = title => {
    const h2 = [...art.querySelectorAll('h2')].find(x => x.textContent.trim().toLowerCase() === title);
    if (!h2) return '';
    const head = h2.outerHTML;
    let out = '', n = h2.nextElementSibling;
    while (n && n.tagName !== 'H2') { const nx = n.nextElementSibling; out += n.outerHTML; n.remove(); n = nx; }
    h2.remove();
    return head + out;
  };
  fetch(CIH.abs(d.file) + '?v=3').then(r => { if (!r.ok) throw 0; return r.text(); }).then(h => {
    art.innerHTML = window.CantonImages?.html(h) || h; art.querySelector('.rs-byline')?.remove();
    /* The Showcase headline repeats above the opening paragraph, styled like the section headers below it. */
    if (headline) art.insertAdjacentHTML('afterbegin', `<h2 class="scp-title">${esc(headline)}</h2>`);
    const moved = stripSection('key facts') + stripSection('company links');
    art.querySelectorAll('a[href^="http"]').forEach(a => { a.target = '_blank'; a.rel = 'noopener noreferrer'; });
    const hs = [...art.querySelectorAll('h2:not(.scp-title)')], toc = view.querySelector('.scp-toc');
    if (hs.length > 1) { toc.hidden = false; toc.querySelector('ol').innerHTML = hs.map((x, i) => { x.id = 'sec-' + i; return `<li><a href="#" data-sec="${i}">${esc(x.textContent)}</a></li>`; }).join(''); toc.onclick = e => { const a = e.target.closest('[data-sec]'); if (!a) return; e.preventDefault(); document.getElementById('sec-' + a.dataset.sec)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; }
    researchAttribution(art, d);
  }).catch(() => { art.innerHTML = '<p class="src">The profile could not be loaded. Refresh to try again.</p>'; });
}
/* Research posts end with a Signals-style "Sources & attribution" footer built from the
   article's own Sources list; in-text reference numbers link straight to each source. */
function researchAttribution(art, d) {
  const h2 = [...art.querySelectorAll('h2')].find(x => /^(sources|references)$/i.test(x.textContent.trim()));
  const list = h2 && h2.nextElementSibling && /^(OL|UL)$/.test(h2.nextElementSibling.tagName) ? h2.nextElementSibling : null;
  const refs = list ? [...list.querySelectorAll('li')].map((li, i) => { const a = li.querySelector('a[href]'); return { n: i + 1, url: a ? a.href : '', title: (a || li).textContent.trim() }; }) : [];
  if (h2) { h2.remove(); list?.remove(); }
  art.querySelectorAll('a').forEach(a => { const m = a.textContent.trim().match(/^\[(\d+)\]$/); if (!m) return; const r = refs[+m[1] - 1]; if (r && r.url) a.href = r.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = r ? r.title : ''; a.classList.add('rs-ref'); });
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const pubs = [...new Set(refs.map(r => host(r.url)).filter(Boolean))];
  const items = refs.map(r => `<li id="ref-${r.n}">${r.url ? `<a href="${esc(safeHref(r.url))}" target="_blank" rel="noopener noreferrer">${esc(r.title)}</a> <span style="color:var(--ink3)">· ${esc(host(r.url))}</span>` : esc(r.title)}</li>`).join('');
  const discP = [...art.querySelectorAll('p')].find((p) => /^Figures such as node counts/.test(p.textContent.trim()));
  const discHtml = discP ? `<p class="feed-dmca-note"><strong>Disclaimer:</strong> ${esc(discP.textContent.trim())}</p>` : '';
  if (discP) discP.remove();
  art.insertAdjacentHTML('beforeend', `<section class="feed-attribution" style="margin-top:2.5em"><h3>Sources, Attribution &amp; Disclaimer</h3><dl><div><dt>Author</dt><dd class="fa-name">${esc(d.author || 'Canton Signals')}</dd></div><div><dt>Published</dt><dd class="fa-strong">${esc(d.date || '')}</dd></div><div><dt>Publisher</dt><dd>Canton Signals · Infiniti Markets LLC</dd></div><div><dt>Sources cited</dt><dd>${pubs.length ? esc(pubs.join(', ')) : 'None listed'}</dd></div></dl>${items ? `<ol style="margin:0 0 18px;padding-left:20px;list-style:decimal;color:var(--ink3);font-size:12px;line-height:1.7">${items}</ol>` : ''}<p class="feed-dmca-note">Full attribution under the Digital Millennium Copyright Act (DMCA), 17 U.S.C. § 512: this research is published by Canton Signals, owned and published by Infiniti Markets LLC. It cites the publishers named above, links to their original work by reference number, and reproduces no protected expression beyond brief factual reference and in-line attribution. All rights in the underlying sources remain with their publishers; nothing here implies endorsement by or affiliation with them. Rights holders may request correction, update or removal at <a href="mailto:Infiniiti@w3ai.io">Infiniiti@w3ai.io</a>.</p>${discHtml || '<p class="feed-dmca-note"><strong>Disclaimer:</strong> For information only; not investment, legal or tax advice. Canton Signals and Infiniti Markets LLC are independent and not affiliated with the Global Synchronizer Foundation or Digital Asset. Check the original sources before relying on any figure.</p>'}</section>`);
}
function research(sub) {
  if (!loadSpotlights() && sub && sub.startsWith('spotlight-')) { view.innerHTML = '<p class="src">Loading article…</p>'; return; }
  const spots = SPOTLIGHTS || [];
  const docs = RESEARCH_DOCS;
  const d = docs.concat(spots).find(x => x.id === sub && x.file);
  if (d && d.pid && P[d.pid]) { showcaseProfile(d, P[d.pid]); return; }
  if (d) {
    const eyebrow = `<a href="#/research">Research</a> / ${esc(d.kind)}`;
    view.innerHTML = `<div class="research-reader research-reader-with-heading"><header class="site-page-head page-head-inset research-page-head"><div class="site-eyebrow">${eyebrow}</div><h1 class="site-h1 text-left"><span class="page-heading-primary">${esc(d.title)}</span></h1></header><article class="rs-article"><p class="src">Loading article…</p></article><aside class="research-web-slot" data-no-print data-research-web="${esc(d.title)}" aria-label="Related web results"></aside></div>`;
    const art = view.querySelector('.rs-article');
    fetch(CIH.abs(d.file) + '?v=5').then(r => { if (!r.ok) throw 0; return r.text(); }).then(h => { art.innerHTML = window.CantonImages?.html(h) || h; const by = art.querySelector('.rs-byline'); if (by) { by.remove(); view.querySelectorAll('.research-page-head > .rs-byline').forEach(p => p.remove()); view.querySelector('h1').insertAdjacentElement('afterend', by); } researchAttribution(art, d); art.querySelectorAll('a[href^="http"]').forEach(a => { a.target = '_blank'; a.rel = 'noopener noreferrer'; }); }).catch(() => { art.innerHTML = '<p class="src">The article could not be loaded. Refresh to try again.</p>'; });
    return;
  }
  view.innerHTML = `<div class="eyebrow">Research signals</div><h1>Research</h1><p class="lede">Published long-form research on the Canton Network and institutional tokenization.</p>
  ${filterBar([...new Set(docs.map(x => x.kind))], 'research')}
  <div class="rs-grid" id="rsSpots">${docs.map(docCard).join('')}</div>`;
  spotFilter();
}
/* Algolia-powered search (free plan). The public key below is search-only and
   restricted to the "canton" index; indexing runs through scripts/algolia-sync.mjs.
   If Algolia is unreachable, the page falls back to local matching. */
const ALGOLIA = { app: 'QJ6HNLBSO1', key: 'c82c4791f07a59b9990a22bf5ba31ed6', index: 'canton' };
function algoliaSearch(raw, F) {
  const filters = [];
  if (F.cat) filters.push(`categories:"${F.cat.replace(/"/g, '')}"`);
  if (F.git) filters.push(`git:${F.git === 'yes'}`);
  if (F.kind) filters.push(`kind:"${F.kind.replace(/"/g, '')}"`);
  const body = {
    query: F.exact ? `"${raw.replace(/"/g, '')}"` : raw,
    hitsPerPage: 1000,
    facets: ['type'],
    attributesToRetrieve: ['type', 'name', 'desc', 'kind', 'published', 'stars', 'href', 'external', 'git'],
  };
  if (filters.length) body.filters = filters.join(' AND ');
  if (F.field === 'name') body.restrictSearchableAttributes = ['name'];
  return fetch(`https://${ALGOLIA.app.toLowerCase()}-dsn.algolia.net/1/indexes/${ALGOLIA.index}/query`, {
    method: 'POST',
    headers: { 'X-Algolia-Application-Id': ALGOLIA.app, 'X-Algolia-API-Key': ALGOLIA.key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => {
    const out = { projects: [], research: [], repos: [], news: [], counts: {} };
    const facet = j.facets && j.facets.type || {};
    out.counts = { projects: facet.project || 0, research: facet.research || 0, repos: facet.repo || 0, news: facet.news || 0 };
    j.hits.forEach(h => {
      const item = { name: h.name, desc: h.desc || '', href: h.href, kind: h.kind || '', published: h.published || '', stars: h.stars || 0, git: !!h.git, external: !!h.external };
      if (h.type === 'project') out.projects.push(item);
      else if (h.type === 'research') out.research.push(item);
      else if (h.type === 'repo') out.repos.push(item);
      else if (h.type === 'news') out.news.push(item);
    });
    return out;
  });
}
function localSearch(raw, F) {
  const t = raw.toLowerCase();
  const words = F.exact ? [t] : t.split(/\s+/).filter(Boolean);
  const hit = s => { const v = String(s || '').toLowerCase(); return words.every(w => v.includes(w)); };
  const any = (...xs) => hit(xs.flat().join(' '));
  const nameOnly = F.field === 'name';
  let projects = R.projects.filter(p => nameOnly ? any(p.name, p.id) : any(p.name, p.id, p.descriptions.map(d => d.text), p.utilities, p.roles, p.categories || []));
  if (F.cat) projects = projects.filter(p => (p.categories || []).includes(F.cat) || p.roles.includes(F.cat));
  if (F.git) projects = projects.filter(p => !!projGh(p.id).repos.length === (F.git === 'yes'));
  const docs = RESEARCH_DOCS.filter(d => nameOnly ? hit(d.title) : any(d.title, d.desc));
  let repos = G.repos.filter(r => nameOnly ? hit(r.full_name) : any(r.full_name, r.description));
  let news = R.news.filter(n => hit(n.title));
  if (F.kind) news = news.filter(n => n.kind === F.kind);
  return {
    projects: projects.map(p => ({ name: p.name, desc: (p.descriptions[0]?.text || '').slice(0, 160), href: '#/project/' + p.id, git: !!projGh(p.id).repos.length, stars: 0 })),
    research: docs.map(d => ({ name: d.title, desc: d.desc, href: d.href, kind: d.kind, stars: 0 })),
    repos: repos.map(r => ({ name: r.full_name, desc: (r.description || '').slice(0, 160), href: '#/repo/' + r.full_name, stars: r.stars || 0 })),
    news: news.map(n => ({ name: n.title, desc: '', href: n.url, kind: n.kind || '', published: n.published || '', external: true, stars: 0 })),
    counts: { projects: projects.length, research: docs.length, repos: repos.length, news: news.length },
  };
}
function search(q) {
  const raw = (q.get('q') || '').trim(), t = raw.toLowerCase();
  const F = { type: q.get('type') || 'all', cat: q.get('cat') || '', git: q.get('git') || '', field: q.get('field') || 'any', sort: q.get('sort') || 'rel', kind: q.get('kind') || '', exact: q.get('exact') === '1' };
  const words = F.exact ? [t] : t.split(/\s+/).filter(Boolean);
  const hit = s => { const v = String(s || '').toLowerCase(); return words.every(w => v.includes(w)); };
  const any = (...xs) => hit(xs.flat().join(' '));
  const pages = t ? ROUTES.flatMap(([g, items]) => items.map(([k, l]) => ({ k, l, g }))).filter(x => any(x.l, x.g)) : [];
  const cats = [...new Set(R.projects.flatMap(p => [...(p.categories || []), ...p.roles]))].filter(Boolean).sort();
  const kinds = [...new Set(R.news.map(n => n.kind).filter(Boolean))].sort();
  const url = ch => { const o = { q: raw, type: F.type, cat: F.cat, git: F.git, field: F.field, sort: F.sort, kind: F.kind, exact: F.exact ? '1' : '', ...ch }; const u = new URLSearchParams(); Object.entries(o).forEach(([k, v]) => { if (v && !(k === 'type' && v === 'all') && !(k === 'field' && v === 'any') && !(k === 'sort' && v === 'rel')) u.set(k, v); }); return '#/search?' + u; };
  const opt = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`;
  const active = [F.cat && ['cat', F.cat], F.git && ['git', F.git === 'yes' ? 'Git connected' : 'No Git data'], F.kind && ['kind', String(F.kind).replace('_', ' ')], F.field === 'name' && ['field', 'Titles only'], F.exact && ['exact', 'Exact phrase']].filter(Boolean);
  view.innerHTML = `${pageHead({ eyebrow: 'Search', primary: raw ? `Results for “${raw}”` : 'Search Canton Signals.', secondary: raw ? null : 'Projects, code, research, news.' })}
  <form class="search-page" role="search" id="srchForm"><input name="q" type="search" value="${esc(raw)}" placeholder="Search projects, repositories, research, news and pages" autofocus><button class="action-btn primary">Search</button></form>
  <div class="srch-tabs" role="tablist" id="srchTabs"></div>
  <div class="srch-layout">
    <aside class="card srch-filters" id="srchFilters"><div class="srch-fh"><b>Advanced filters</b>${active.length ? `<a href="${url({ cat: '', git: '', kind: '', field: 'any', exact: '' })}">Reset</a>` : ''}</div>
      <label>Match in<select data-f="field">${opt('any', 'All fields', F.field)}${opt('name', 'Titles & names only', F.field)}</select></label>
      <label class="srch-check"><input type="checkbox" data-f="exact"${F.exact ? ' checked' : ''}> Exact phrase</label>
      <label>Sort by<select data-f="sort">${opt('rel', 'Relevance', F.sort)}${opt('name', 'Name A–Z', F.sort)}${opt('stars', 'Most GitHub activity', F.sort)}</select></label>
      <div class="srch-grp">Projects</div>
      <label>Category<select data-f="cat">${opt('', 'Any category', F.cat)}${cats.map(c => opt(c, c, F.cat)).join('')}</select></label>
      <label>GitHub<select data-f="git">${opt('', 'Any', F.git)}${opt('yes', 'Git connected', F.git)}${opt('no', 'No Git data', F.git)}</select></label>
      <div class="srch-grp">News</div>
      <label>Source type<select data-f="kind">${opt('', 'Any source', F.kind)}${kinds.map(k => opt(k, String(k).replace('_', ' '), F.kind)).join('')}</select></label>
    </aside>
    <div class="srch-results" id="srchResults">${t ? '<p class="lede">Searching…</p>' : '<p class="lede">Type a company, repository, topic or page name. Use the filters to narrow results.</p>'}</div>
  </div>`;
  $('#srchForm').onsubmit = e => { e.preventDefault(); CIH.hash = url({ q: e.target.q.value.trim() }).slice(1); };
  $('#srchFilters').onchange = e => { const f = e.target.dataset.f; if (f) CIH.hash = url({ [f]: e.target.type === 'checkbox' ? (e.target.checked ? '1' : '') : e.target.value }).slice(1); };
  if (!t) { $('#srchTabs').innerHTML = [['all', 'All', 0], ['projects', 'Projects', 0], ['research', 'Research', 0], ['repos', 'Repositories', 0], ['news', 'News', 0], ['pages', 'Pages', 0]].map(([k, l]) => `<a role="tab" class="${F.type === k ? 'on' : ''}" href="${url({ type: k })}">${l}<span>0</span></a>`).join(''); return; }

  const render = data => {
    const sortList = (list, nameKey) => {
      if (F.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
      else if (F.sort === 'stars') list.sort((a, b) => b.stars - a.stars);
      return list;
    };
    sortList(data.projects); sortList(data.research); sortList(data.repos);
    if (F.sort === 'name') data.news.sort((a, b) => a.name.localeCompare(b.name));
    else data.news.sort((a, b) => String(b.published || '').localeCompare(String(a.published || '')));
    const counts = { ...data.counts, pages: pages.length };
    const total = Object.values(counts).reduce((x, y) => x + y, 0);
    const show = k => F.type === 'all' || F.type === k;
    const lim = F.type === 'all' ? 8 : 100;
    const more = (k, n) => n > lim ? `<a class="srch-more" href="${url({ type: k })}">Show all ${num(n)} →</a>` : '';
    const sec = (k, title, n, body) => show(k) && n ? `<section class="card srch-sec"><div class="section-heading"><h2>${title}</h2><span class="pill">${num(n)}</span></div>${body}${more(k, n)}</section>` : '';
    const tabs = [['all', 'All', total], ['projects', 'Projects', counts.projects], ['research', 'Research', counts.research], ['repos', 'Repositories', counts.repos], ['news', 'News', counts.news], ['pages', 'Pages', counts.pages]];
    $('#srchTabs').innerHTML = tabs.map(([k, l, n]) => `<a role="tab" class="${F.type === k ? 'on' : ''}" href="${url({ type: k })}">${l}<span>${num(n)}</span></a>`).join('');
    const gitMeta = g => g.git
      ? `<span class="git-tag on" data-tip="Public repositories tracked — see the Git tab on the details page"><i></i>Git connected</span>`
      : `<span class="git-tag" data-tip="No public GitHub repositories are linked to this project yet"><i></i>No Git data</span>`;
    $('#srchResults').innerHTML = `
      ${active.length ? `<div class="srch-chips">${active.map(([k, l]) => `<a href="${url({ [k]: k === 'field' ? 'any' : '' })}">${esc(l)} ×</a>`).join('')}</div>` : ''}
      ${!total ? `<div class="card srch-empty"><b>Nothing matched “${esc(raw)}”.</b><p>Try a shorter word, turn off “Exact phrase”, or reset the filters.</p></div>` : `<p class="srch-total">${num(total)} results${F.type !== 'all' ? ` · showing ${tabs.find(x => x[0] === F.type)[1]}` : ''}</p>`}
      ${sec('projects', 'Projects', counts.projects, `<div class="relation-list">${data.projects.slice(0, lim).map(p => `<a href="${esc(safeHref(p.href))}"><span><b>${esc(p.name)}</b><small>${esc(p.desc)}</small></span><span class="srch-meta">${gitMeta(p)}</span></a>`).join('')}</div>`)}
      ${sec('research', 'Research', counts.research, `<div class="relation-list">${data.research.slice(0, lim).map(d => `<a href="${esc(safeHref(d.href))}"><span><b>${esc(d.name)}</b><small>${esc(d.desc)}</small></span><span>→</span></a>`).join('')}</div>`)}
      ${sec('repos', 'Repositories', counts.repos, `<div class="relation-list">${data.repos.slice(0, lim).map(r => `<a href="${esc(safeHref(r.href))}"><span><b>${esc(r.name)}</b><small>${esc(r.desc)}</small></span><span>${num(r.stars)} ★</span></a>`).join('')}</div>`)}
      ${sec('news', 'News', counts.news, `<div class="news-list">${data.news.slice(0, lim).map(a => `<a href="${esc(safeHref(a.href))}" target="_blank" rel="noopener noreferrer"><time>${esc(a.published || 'Undated')}</time><span>${esc(a.name)}</span><small>${esc(String(a.kind || '').replace('_', ' '))} ↗</small></a>`).join('')}</div>`)}
      ${sec('pages', 'Pages', pages.length, `<div class="relation-list">${pages.slice(0, lim).map(x => `<a href="#/${x.k}"><span><b>${esc(x.l)}</b><small>${esc(x.g)}</small></span><span>→</span></a>`).join('')}</div>`)}`;
  };
  algoliaSearch(raw, F).then(render).catch(() => render(localSearch(raw, F)));
}
const WP_SLUG = 'canton-network-ecosystem-deep-dive';
const WHITEPAPERS = [{ slug: 'canton-index-protocol', kind: 'Protocol', date: 'Nov 19, 2026', title: 'Canton Index Protocol (CIPX)', desc: 'Design, mathematics and economics of CIPX: a daily-rebalanced basket holding Canton Coin at 50% and screened Canton ecosystem tokens at the other 50%.' }, { slug: WP_SLUG, kind: 'Infiniti Deep dive', date: 'Nov 11, 2026', title: 'The Canton Network Ecosystem', desc: 'A deep dive white paper on the Canton Network, its participants and institutional tokenization — with full text and dark/light PDF editions.' }, { slug: 'canton-issued-carbon-credits', kind: 'Infiniti Deep dive', date: 'Nov 16, 2026', title: 'Canton Issued Carbon Credits', desc: 'The carbon credit market opportunity and Canton\'s approach to the evolving infrastructure for high-value markets like carbon credits.' }];
let WP_LIB = null;
const wpHas = x => x.text || x.pdf;
const wpPdf = x => '/api/public/whitepaper-pdf?slug=' + encodeURIComponent(x.slug);
const wpCard = (x, i) => `<div class="pcard" tabindex="0" role="button" aria-label="${esc(x.title)} — show details" style="--i:${Math.min(i, 24)}" data-cat="${esc(x.category)}" data-q="${esc((x.company + ' ' + x.title + ' ' + x.desc + ' ' + x.host).toLowerCase())}"><div class="pc-inner">
  <div class="pc-face pc-front">
    <div class="pc-top"><div class="pc-id"><b>${esc(x.title)}</b><span>${esc(x.company)}</span></div></div>
    <p class="pc-desc">${esc(x.desc)}</p>
    <div class="pc-tags">${pill(esc(x.category || 'White paper'))} ${pill(x.pdf ? 'PDF' : 'External')}</div>
    <div class="pc-foot"><span class="na">${esc(x.host)}</span><span class="pc-hint">Tap for details ↻</span></div>
  </div>
  <div class="pc-face pc-back">
    <div class="pc-top"><div class="pc-id"><b>${esc(x.title)}</b><span>${esc(x.company)}</span></div></div>
    <div class="pc-more">
      <div><span>Company</span><b>${esc(x.company)}</b></div>
      <div><span>Category</span><b>${esc(x.category || '—')}</b></div>
      <div><span>Source</span><b><a class="pc-url" href="${esc(safeHref(x.url))}" target="_blank" rel="noopener noreferrer">${esc(x.host)}</a></b></div>
    </div>
    ${x.pdf ? `<a class="pc-open" href="${esc(safeHref(wpPdf(x)))}" target="_blank" rel="noopener" download>Download PDF ↓</a>` : `<a class="pc-open" href="${esc(safeHref(x.url))}" target="_blank" rel="noopener noreferrer">View original ↗</a>`}
  </div>
</div></div>`;
function wpFormat(paras, x) {
  // Normalize auto-extracted text into research-article structure: headings, merged page breaks, lists, footnotes.
  const norm = t => String(t).replace(/\s+/g, ' ').replace(/([a-z])- ([a-z])/g, '$1$2').trim();
  const inl = t => esc(t).replace(/([A-Za-z\)\.,;:”"’])(\d{1,2})(?=[\s,.;:]|$)/g, '$1<sup>$2</sup>').replace(/(https?:\/\/[^\s<]+[^\s<.,;:)])/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
  const title = norm(x.title).toLowerCase(), out = [], notes = []; let by = '', list = null;
  const flush = () => { if (list) { out.push('<ul>' + list.map(l => `<li>${inl(l)}</li>`).join('') + '</ul>'); list = null; } };
  const list0 = [];
  paras.map(norm).forEach(p => {
    const bm = p.match(/^(By [A-Z][^.]{2,120}\.(?:\s*(?:Paper )?(?:updated|published)[^.]*\d{4}\.)?)\s*(.*)$/);
    if (bm && !by) { by = bm[1]; p = bm[2]; }
    p.split(/\s(?=(?:II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)\.\s[A-Z])/).forEach(q => list0.push(q));
  });
  list0.filter(Boolean).forEach((p, i) => {
    if (p.startsWith('## ')) { flush(); out.push(`<h2>${esc(p.slice(3))}</h2>`); return; }
    if (/^(\*{3}|-{3,}|_{3,})$/.test(p)) { flush(); out.push('<hr>'); return; }
    if (/^\d{1,3}$/.test(p) || /^page \d+/i.test(p)) return;
    if (i < 4 && p.replace(/\d+$/, '').toLowerCase() === title) return;
    if (!by && /^by [A-Z]/.test(p) && p.length < 220) { by = p; return; }
    if (/^\d{1,3} \S/.test(p) && (/https?:\/\//.test(p) || p.length < 260) && !/^\d{1,3} (percent|%|million|billion|years?)/i.test(p)) { flush(); notes.push(p); return; }
    const m = p.match(/^[•▪●◦·\-–]\s*(.+)/); if (m) { (list ||= []).push(m[1]); return; }
    flush();
    const last = out[out.length - 1] || '';
    if (last.startsWith("<p>") && !/^[IVX]+\.\s/.test(p) && (/^[a-z(“"]/.test(p) || !/[.!?:”"’)]<\/p>$/.test(last.replace(/<sup>\d+<\/sup>/g, '')))) { out[out.length - 1] = out[out.length - 1].slice(0, -4) + ' ' + inl(p) + '</p>'; return; }
    const rn = p.match(/^((?:[IVX]+|\d{1,2})\.)\s+(.{4,140}?)(?:\s+(?=(?:We|The|In|This|Our|A|As|At|To|For|On|Over|Since|Today|When|While|Unlike|With|It|If|Although|Digital|Canton)\s[a-z])|$)/);
    if (rn && rn[0].length < p.length) { out.push(`<h2>${esc(rn[1] + ' ' + rn[2])}</h2>`, `<p>${inl(p.slice(rn[0].length).trim())}</p>`); return; }
    if (p.length < 170 && !/[.,;:]$/.test(p) && !/^\d/.test(p.replace(/^[IVX]+\./, ''))) { out.push(rn || /^[IVX]+\.\s/.test(p) ? `<h2>${esc(p)}</h2>` : `<h3>${esc(p)}</h3>`); return; }
    out.push(`<p>${inl(p)}</p>`);
  });
  flush();
  const head = `<p class="src" style="margin-bottom:1.6em">${esc(by || 'Published by ' + x.company)}</p>`;
  return head + out.join('') + (notes.length ? `<h2>Notes</h2><ol style="font-size:13.5px">${notes.map(n => `<li value="${parseInt(n)}">${inl(n.replace(/^\d{1,3}\s+/, ''))}</li>`).join('')}</ol>` : '');
}
function wpReader(x) {
  view.innerHTML = `<p class="src"><a href="#/whitepapers">← Whitepapers</a></p><div class="eyebrow">${esc(x.company)} · White paper</div><h1>${esc(x.title)}</h1>
  <p style="display:flex;gap:10px;flex-wrap:wrap;margin:14px 0 22px">${x.pdf ? `<a class="action-btn primary" href="${esc(safeHref(wpPdf(x)))}" target="_blank" rel="noopener" download>Download PDF</a>` : ''}<a class="action-btn" href="${esc(safeHref(x.url))}" target="_blank" rel="noopener noreferrer">Original on ${esc(x.host)} ↗</a></p>
  <p class="src">Published by ${esc(x.company)}. Reproduced for reference with attribution; all rights remain with the publisher. Text was extracted automatically, so tables and figures may not appear — use the PDF or original for the authoritative version.</p>
  <article class="rs-article" id="wpBody"><p class="src">${x.text ? 'Loading full text…' : 'Full text is not available for this paper — open the PDF above.'}</p></article><section class="feed-attribution" style="max-width:780px;margin-top:2.5em"><h3>Sources, Attribution &amp; Disclaimer</h3><dl><div><dt>Publisher</dt><dd class="fa-name">${esc(x.company)}</dd></div><div><dt>Website</dt><dd><a href="https://${esc(x.host)}" target="_blank" rel="noopener noreferrer">${esc(x.host)}</a></dd></div><div><dt>Source URL</dt><dd><a href="${esc(safeHref(x.url))}" target="_blank" rel="noopener noreferrer">${esc(x.url)}</a></dd></div>${x.pdf ? `<div><dt>PDF copy</dt><dd><a href="${esc(safeHref(wpPdf(x)))}" target="_blank" rel="noopener">Download PDF</a></dd></div>` : ''}</dl><p class="feed-dmca-note">Full attribution under the Digital Millennium Copyright Act (DMCA), 17 U.S.C. § 512: this white paper was written and published by ${esc(x.company)}. It is reproduced here for reference and research, with its source linked above; all rights remain with ${esc(x.company)}, and nothing here implies endorsement by or affiliation with them. Rights holders may request correction, update or removal at <a href="mailto:Infiniiti@w3ai.io">Infiniiti@w3ai.io</a>.</p><p class="feed-dmca-note"><strong>Disclaimer:</strong> For information only; not investment, legal or tax advice. Canton Signals and Infiniti Markets LLC are independent and not affiliated with the Global Synchronizer Foundation or Digital Asset. Check the original sources before relying on any figure.</p></section>`;
  if (!x.text) return;
  fetch(CIH.abs('data/wp/') + x.slug + '.json?v=1').then(r => r.json()).then(j => {
    const b = document.getElementById('wpBody'); if (!b) return;
    b.innerHTML = wpFormat(j.paras, x) + (x.truncated ? '<p class="src">The rest of this paper is in the PDF or original.</p>' : '');
  }).catch(() => { const b = document.getElementById('wpBody'); if (b) b.innerHTML = '<p class="src">Could not load the text. Refresh to try again.</p>'; });
}
function whitepapers(sub) {
  if (sub) { const w = WHITEPAPERS.find(x => x.slug === sub); if (w) return whitepaper(w.slug); }
  if (sub && WP_LIB) { CIH.replace('#/whitepapers'); return; }
  if (!WP_LIB) { view.innerHTML = '<p class="src">Loading whitepapers…</p>'; fetch(CIH.abs('data/whitepaper-library.json?v=2')).then(r => r.json()).then(j => { WP_LIB = j.items || []; if ((CIH.hash || '').startsWith('#/whitepapers')) whitepapers(sub); }).catch(() => { WP_LIB = []; whitepapers(); }); return; }
  const cos = new Set(WP_LIB.map(x => x.pid)).size;
  view.innerHTML = `<div class="eyebrow">Signals</div><h1>Whitepapers</h1><p class="lede">Canton research plus ${num(WP_LIB.length)} white papers from Canton and ${num(cos - 1)} registry companies — ${num(WP_LIB.filter(wpHas).length)} readable here.</p>
  <div class="rs-grid" style="margin-bottom:28px">${WHITEPAPERS.map(x => `<a class="rs-card" href="#/whitepapers/${x.slug}"><span class="rs-kind">${esc(x.kind)} · ${esc(x.date)}</span><h2>${esc(x.title)}</h2><p>${esc(x.desc)}</p><span class="rs-read">Read →</span>${window.CantonDeck?.has(x.slug) ? `<span class="rs-read" data-deck="${x.slug}">View 16-slide deck →</span>` : ''}</a>`).join('')}</div>
  <h2 style="margin:0 0 10px">Canton and registry company whitepapers</h2>
  ${filterBar([...new Set(WP_LIB.map(x => x.category))].sort(), 'companies or papers')}
  <div class="pgrid" id="rsSpots">${WP_LIB.map(wpCard).join('')}</div>`;
  spotFilter();
  view.querySelectorAll('#rsSpots .pcard').forEach(c => { const flip = () => c.classList.toggle('flipped');
    c.onclick = e => { if (e.target.closest('a')) { e.stopPropagation(); return; } flip(); };
    c.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === c) { e.preventDefault(); flip(); } }; });
}
function whitepaper(slug) {
  if (window.CantonWhitePaper) window.CantonWhitePaper.render({ view, esc, slug });
  else view.innerHTML = '<h1>Infiniti Deep Dive</h1><p class="lede">The document reader could not be loaded. Refresh the page to try again.</p>';
}

function route() {
  const [path, qs] = CIH.hash.replace(/^#\/?/, '').split('?'), q = new URLSearchParams(qs || ''), seg0 = path.split('/')[0];
  if (window.CantonFeed) window.CantonFeed.destroy();
  if (window.CantonWhitePaper) window.CantonWhitePaper.destroy();
  if (window.CantonUniverse) window.CantonUniverse.destroy();
  if (window.CantonExplorer) window.CantonExplorer.destroy();
  if (window.CantonCalendar) window.CantonCalendar.destroy();
  if (window.CantonDeck) window.CantonDeck.destroy();
  if (seg0 === 'whitepaper') { CIH.replace('#/whitepapers/' + WP_SLUG); return; }
  if (seg0 === 'spotlight') { CIH.replace('#/showcase'); return; }
  drawNav({ project: 'registry', repo: 'github' }[seg0] || seg0);
  tip.style.display = 'none';
  ({ '': overview, registry: () => registry(q), project: () => project(decodeURIComponent(path.slice(8)), q), github, repo: () => repo(decodeURIComponent(path.slice(5))),
     search: () => search(q), feed, calendar: () => window.CantonCalendar?.render({ view, esc }), research: () => research(path.split('/')[1]), showcase, mindmap: () => graph(q), graph: () => graph(q), network: () => network(q), adoption, divergence, community, coverage, whitepapers: () => (path.split('/')[2] === 'deck' && window.CantonDeck) ? window.CantonDeck.render({ view, esc, slug: path.split('/')[1], n: path.split('/')[3] }) : whitepapers(path.split('/')[1]), method, 'old-index': () => window.CantonIndex ? window.CantonIndex.render({ view, esc }) : (view.innerHTML = '<h1>Canton Index</h1><p class="lede">Refresh to load.</p>'), index: () => window.CantonIndex ? window.CantonIndex.render({ view, esc }) : (view.innerHTML = '<h1>Canton Index</h1><p class="lede">Refresh to load.</p>'), explorer: () => window.CantonExplorer ? window.CantonExplorer.render({ view, esc }) : (view.innerHTML = '<h1>Canton Explorer</h1><p class="lede">Refresh to load.</p>'), galaxy: () => window.CantonUniverse?.render({ view, esc, registry: R }), universe: () => window.CantonUniverse ? window.CantonUniverse.render({ view, esc, registry: R }) : (view.innerHTML = '<h1>Canton Universe</h1><p class="lede">Refresh to load.</p>') }[seg0] || overview)();
  if (window.__ciKeepScroll) window.__ciKeepScroll = false; else if (CIH.scroller) CIH.scroller.scrollTo(0, 0); else window.scrollTo(0, 0);
  try { if (parent !== window) parent.postMessage({ type: 'ci:route', path: CIH.hash.replace(/^#\/?/, '') }, location.origin); } catch (e) {}
}
const softJson = u => fetch(u, { cache: 'no-store', signal: AbortSignal.timeout(20_000) }).then(r => (r.ok ? r.json() : null)).catch(() => null);
// Seed from the feed cache so overview index figures paint instantly on revisit.
try { const c = JSON.parse(localStorage.getItem('cip-index-feed-v1') || 'null'); if (c?.payload?.constituents && !c.payload.liveError) IX = c.payload; } catch (e) {}
(window.CantonIndex ? window.CantonIndex.load() : softJson('/api/public/canton-index')).then(ix => { if (ix) { IX = ix; updateOverviewIndex(); } }).catch(() => {});
softJson(CIH.abs('data/canton-index-history.json')).then(ixh => { IXH = ixh; updateOverviewIndex(); });
softJson(CIH.abs('data/developers-summary.json')).then(d => { DEV = d; updateOverviewDevelopers(); });
const regFull = softJson('/api/public/registry-additions');
const mergeExtra = (r, ex) => { let n = 0; const have = new Set(r.projects.map(p => p.id)); (ex?.projects || []).forEach(p => { if (p?.id && !have.has(p.id)) { p.descriptions ||= []; p.links ||= []; p.sources ||= []; p.roles ||= []; p.utilities ||= []; p.facts ||= {}; r.projects.push(p); have.add(p.id); n++; } }); return n; };
/* Don't hold the first paint on daily additions: wait briefly, then merge late arrivals and repaint. */
const regExtra = Promise.race([regFull, new Promise(ok => setTimeout(() => ok(undefined), 600))]);
Promise.all(['data/registry.json', 'data/github.json', 'research/core-2026.json', 'research/library-2026.json', 'research/rwa-2026.json', 'research/validators-2026.json', 'research/deepdives-2026.json'].map(u => fetch(CIH.abs(u === 'data/github.json' ? 'data/github.json.asset.json' : u), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(u + ' → HTTP ' + r.status); return r.json(); }).then(data => u === 'data/github.json' ? fetch(data.url).then(r => { if (!r.ok) throw new Error('GitHub snapshot unavailable'); return r.json(); }) : data)))
  .then(([r, g, core, articles, rwa, vals, deep]) => regExtra.then(ex => { if (ex === undefined) regFull.then(late => { if (mergeExtra(r, late)) { r.projects.forEach(p => P[p.id] = p); window.__ciKeepScroll = true; route(); } }); else mergeExtra(r, ex); return [r, g, core, articles, rwa, vals, deep]; }))
  .then(([r, g, core, articles, rwa, vals, deep]) => { R = r; G = g; RESEARCH_DOCS.push(...deep.concat(vals, rwa, core, articles).map(a => ({ ...a, href: '#/research/' + a.id }))); R.projects.forEach(p => P[p.id] = p); G.repos.forEach(x => { x.momentum ||= { score: null }; x.projects ||= []; }); G.repos.forEach(x => x.projects.forEach(id => (repoBy[id] ||= []).push(x)));
    return imagesReady.then(() => { CIH.listen(route); route(); }); })
  .catch(e => { view.innerHTML = `<h1>Data not loaded</h1><p class="lede">${esc(e.message)}. Run the pipeline (see README) and serve the project folder over HTTP.</p>`; });
})();
