/* Canton Intelligence — company research workspace.
   Uses the registry/git snapshots plus on-demand public website and market APIs.
   Live services are optional: failures leave the sourced local research intact. */
(() => {
  const MARKET_ASSETS = {
    'chainlink': { id: 'chainlink', note: 'LINK — Chainlink' },
    'frax': { id: 'frax-share', note: 'Frax governance asset (prev. FXS)' },
    'goat-network': { id: 'goat-network', note: 'GOATED — GOAT Network' },
    'layerzero': { id: 'layerzero', note: 'ZRO — LayerZero' },
    'pyth': { id: 'pyth-network', note: 'PYTH — Pyth Network' },
    'redstone': { id: 'redstone-oracles', note: 'RED — RedStone' },
    'solv-protocol': { id: 'solv-protocol', note: 'SOLV — Solv Protocol' },
    'thetanuts': { id: 'thetanuts-finance', note: 'NUTS — Thetanuts Finance' },
    'trakx': { id: 'trakx', note: 'TRKX — Trakx' },
    'walletconnect': { id: 'connect-token-wct', note: 'WCT — WalletConnect Token' },
    'wormhole': { id: 'wormhole', note: 'W — Wormhole' },
    'usdc': { id: 'xreserve-bridged-usdc-canton', note: 'USDCx — xReserve Bridged USDC (Canton)' },
    'circle-usdc': { id: 'xreserve-bridged-usdc-canton', note: 'USDCx — xReserve Bridged USDC (Canton)' },
    'usd1': { id: 'usd1-wlfi', note: 'USD1 — World Liberty Financial' },
    'cbtc': { id: 'bitsafe-bridged-wrapped-bitcoin-canton', note: 'CBTC — BitSafe Bridged Wrapped Bitcoin (Canton)' },
    'hashnote-usyc': { id: 'hashnote-usyc', note: 'USYC — Circle USYC' },
    'nodeops': { id: 'node-2', note: 'NODE — NodeOps' },
    'houdini-swap': { id: 'houdini-swap', note: 'LOCK — Houdini Swap' },
    'monerium': { id: 'monerium-eur-money-2', note: 'EURe — Monerium EUR emoney' },
  };
  const TABS = [['brief', 'Intelligence'], ['github', 'GitHub'], ['market', 'Market'], ['web', 'Web'], ['social', 'Social'], ['evidence', 'Evidence & sources'], ['analyst', 'Analyst']];
  const cache = { web: new Map(), market: new Map(), chart: new Map() };
  const selectedAssets = {};
  let assetCatalog;
  let C, renderVersion = 0;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  const money = (v, compact = false) => {
    if (v == null || !Number.isFinite(Number(v))) return '—';
    const n = Number(v);
    if (compact) return '$' + Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(n);
    const digits = n >= 1 ? 2 : n >= .01 ? 4 : 8;
    return '$' + n.toLocaleString('en-US', { maximumFractionDigits: digits });
  };
  const pct = (v, signed = true) => v == null || !Number.isFinite(Number(v)) ? '—' : `${signed && v > 0 ? '+' : ''}${Number(v).toFixed(Math.abs(v) >= 100 ? 0 : 1)}%`;
  const change = v => `<span class="metric-change ${v > 0 ? 'up' : v < 0 ? 'down' : ''}">${pct(v)}</span>`;
  const safeUrl = u => { try { const x = new URL(u); return ['http:', 'https:'].includes(x.protocol) ? x.href : ''; } catch { return ''; } };
  async function fetchJson(url, timeout = 25000) {
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: { 'Accept': 'application/json' } });
      if (!res.ok) throw new Error(res.status === 429 ? 'The public data provider is rate-limiting requests. Wait a moment and retry.' : `Public data request failed (HTTP ${res.status}).`);
      return await res.json();
    } finally { clearTimeout(timer); }
  }
  function loading(title, text) {
    return `<div class="research-loading"><span class="loader"></span><div><b>${esc(title)}</b><p>${esc(text)}</p></div></div>`;
  }
  function errorState(title, text, retry) {
    return `<div class="empty-research"><h3>${esc(title)}</h3><p>${esc(text)}</p>${retry ? `<button class="more" id="${retry}">Retry live request</button>` : ''}</div>`;
  }
  function companyTabs() {
    return `<div class="company-tabs" role="tablist" aria-label="Company research views">${TABS.map(([k, l]) => `<button role="tab" aria-selected="${k === C.state.companyTab}" class="${k === C.state.companyTab ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>`;
  }
  function projectHeader() {
    const { p, g, h, id } = C, v = h.VERIF[p.verification], website = p.links.find(l => l.type === 'website');
    const gh = g.repos[0]?.url;
    return `<div class="crumb"><a href="#/registry">Project registry</a> / ${esc(p.name)}</div>
      <header class="company-head">
        <div class="company-identity">${h.logo(p, 'lg')}<div>
          <div class="eyebrow">Company intelligence file · ${esc(id)}</div>
          <h1>${esc(p.name)}</h1>
          <p>${esc(p.tagline?.text || p.descriptions[0]?.text || 'No public summary has been collected.')}</p>
          <div class="company-tags">${h.pill(h.dot(v[1]) + ' ' + v[0])}${p.roles.slice(0, 2).map(r => h.pill(esc(r), 'blue')).join('')}${p.utilities.slice(0, 2).map(r => h.pill(esc(r))).join('')}${p.categories.slice(0, 2).map(r => h.pill(esc(r))).join('')}</div>
        </div></div>
        <div class="company-actions">${website ? `<a class="action-btn primary" href="${esc(website.url)}" target="_blank" rel="noopener noreferrer">Visit website ↗</a>` : ''}${gh ? `<a class="action-btn" href="${esc(gh)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>` : ''}<button class="action-btn" id="exportResearch">Export research</button></div>
      </header>
      <div class="company-kpis">
        <div><span>Adoption evidence</span><b>${esc(h.STAGE_LABEL[p.adoption.stage])}</b><small>${p.adoption.news_mentions} indexed news mentions</small></div>
        <div><span>Public engineering</span><b>${g.repos.length ? h.num(g.c90) : 'Not linked'}</b><small>${g.repos.length ? `human commits · 90 days · ${g.repos.length} repos` : 'No repository asserted by a source'}</small></div>
        <div><span>Momentum</span><b>${g.score != null ? g.score.toFixed(1) : '—'}</b><small>${g.score != null ? 'commit-weighted / 100' : 'insufficient public data'}</small></div>
        <div><span>Ecosystem graph</span><b>${h.num(p.relationship_count)}</b><small>evidence-cited relationships</small></div>
        <div><span>Research coverage</span><b>${p.completeness}%</b><small>of tracked registry fields</small></div>
      </div>
      ${companyTabs()}`;
  }
  function researchNarrative() {
    const { p, g } = C, parts = [];
    parts.push(p.descriptions[0]?.text || `${p.name} is present in the Canton ecosystem registry, but no narrative description was published by the crawled directories.`);
    if (g.an.length) {
      const delta = g.prev90 ? (g.c90 - g.prev90) / g.prev90 : null;
      parts.push(`Across ${g.an.length} analysed public ${g.an.length === 1 ? 'repository' : 'repositories'}, researchers can inspect ${g.sum('365d').toLocaleString()} human commits over the last year. Activity ${delta == null ? (g.c90 ? 'appeared in the latest quarter after no commits in the prior quarter' : 'is flat at zero in both recent quarters') : delta >= .2 ? `accelerated ${Math.round(delta * 100)}% versus the prior quarter` : delta <= -.2 ? `slowed ${Math.round(Math.abs(delta) * 100)}% versus the prior quarter` : 'remained broadly stable quarter over quarter'}. Public commit cadence is not a measure of private development or commercial traction.`);
    } else parts.push('No analysed public code history is attributed to this record. This is a coverage gap, not evidence that the organisation does not build software.');
    if (p.adoption.stage_index > 0) parts.push(`The strongest sourced adoption language reaches “${C.h.STAGE_LABEL[p.adoption.stage]}”. That label classifies a published claim; it is not independent verification of deployment, revenue, or transaction volume.`);
    return parts;
  }
  function researchMatrix() {
    const { p, g, h, id } = C, website = p.links.find(l => l.type === 'website'), market = selectedAssets[id] || MARKET_ASSETS[id];
    const trend = g.prev90 ? (g.c90 - g.prev90) / g.prev90 : null;
    const rows = [
      ['Network position', p.roles.length || p.utilities.length ? [...p.roles, ...p.utilities].slice(0, 4).join(' · ') : 'No official role or utility tag', p.roles.length ? 'Official directory classification' : 'Independent registry record'],
      ['Adoption signal', h.STAGE_LABEL[p.adoption.stage], `${p.adoption.news_mentions} indexed announcements · source claims only`],
      ['Engineering', g.repos.length ? `${h.num(g.c90)} commits in 90d · ${g.repos.length} public repos` : 'No public repository linked', trend == null ? 'Inspect repository evidence before interpreting' : `${pct(trend * 100)} versus prior 90 days`],
      ['Market instrument', market ? market.note || market.id : 'No verified automatic asset match', market ? 'Live public market view available' : 'Use manual asset research; absence is not proof no token exists'],
      ['Web presence', website ? h.host(website.url) : 'No website published', website ? `${h.LINK_STATUS[website.status][0]} when last checked` : 'Coverage gap'],
      ['Evidence coverage', `${p.completeness}% registry completeness`, `${p.relationship_count} graph links · ${p.sources.length} primary profile sources`],
    ];
    return `<div class="research-matrix">${rows.map(([a, b, c]) => `<div><span>${esc(a)}</span><b>${esc(b)}</b><small>${esc(c)}</small></div>`).join('')}</div>`;
  }
  function newsBlock(limit = 6) {
    const { p, R, h } = C;
    return p.news.length ? `<div class="news-list">${p.news.slice(0, limit).map(i => R.news[i]).map(a => `<a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer"><time>${esc(a.published || 'Undated')}</time><span>${esc(a.title)}</span><small>${esc(a.kind.replace('_', ' '))} ↗</small></a>`).join('')}</div>` : '<p class="src">No matching announcement in the indexed Canton news corpus.</p>';
  }
  function relationshipsBlock(limit = 6) {
    const { p, R, P, h } = C, rel = R.relationships.filter(e => e.a === p.id || e.b === p.id);
    const KIND = { same_legal_entity: 'Same legal entity', shares_domain: 'Shares website domain', mentioned_in_profile: 'Mentioned in profile', co_announced: 'Named together in news' };
    return rel.length ? `<div class="relation-list">${rel.slice(0, limit).map(e => { const o = P[e.a === p.id ? e.b : e.a]; return `<a href="#/project/${o.id}"><span><b>${h.esc(o.name)}</b><small>${h.esc(KIND[e.kind])}</small></span><span>→</span></a>`; }).join('')}</div>${rel.length ? `<p class="src" style="margin-top:12px"><a href="#/graph?focus=${p.id}">Explore all ${rel.length} relationships in the graph →</a></p>` : ''}` : '<p class="src">No evidence-cited relationships in the current graph.</p>';
  }
  function drawBrief() {
    const { p, h } = C;
    return `<div class="intel-grid brief-grid">
      <section class="card briefing-card"><div class="section-label">Research briefing</div><h2>What the public record says</h2>${researchNarrative().map(t => `<p>${h.esc(t)}</p>`).join('')}<div class="research-caveat"><b>Analyst lens</b><span>Separate three questions: what the organisation claims, what public engineering shows, and what an independently traded market prices. This dashboard does not merge them into a single score.</span></div></section>
      <section class="card web-mini" id="webMount">${loading('Website intelligence queued', 'Preparing public metadata and a fresh visual capture…')}</section>
    </div>
    <section class="card"><div class="section-heading"><div><div class="section-label">Multi-angle view</div><h2>Research matrix</h2></div><span class="src">Live and snapshot evidence, clearly separated</span></div>${researchMatrix()}</section>
    ${p.wiki_sections?.['Key Features'] ? `<section class="card"><div class="section-label">Product research</div><h2>Published capabilities</h2><p class="research-copy">${h.esc(p.wiki_sections['Key Features'])}</p><p class="src">Source wording from canton.wiki; not independently validated.</p></section>` : ''}
    <div class="grid g2"><section class="card"><div class="section-heading"><h2>Latest announcements</h2><span class="pill">${p.news.length} indexed</span></div>${newsBlock()}</section><section class="card"><div class="section-heading"><h2>Relationship radar</h2><span class="pill">${p.relationship_count} links</span></div>${relationshipsBlock()}</section></div>`;
  }
  let GHP = null, ghpLoading = null;
  function loadGHP() { return ghpLoading ||= fetch('data/github-projects.json?v=1').then(r => r.ok ? r.json() : null).catch(() => null).then(d => { GHP = d || { owners: {}, projects: {} }; if (C && C.state.companyTab === 'github') drawBody(); }); }
  function ghDashboard() {
    const { id, h } = C;
    if (!GHP) { loadGHP(); return `<section class="card">${loading('Loading GitHub dashboard', 'Reading the repository data snapshot…')}</section>`; }
    const owners = (GHP.projects[id] || []).map(o => GHP.owners[o]).filter(Boolean);
    if (!owners.length) return '';
    const repos = owners.flatMap(o => o.repos), own = repos.filter(r => !r.fork), det = repos.filter(r => r.detailed);
    const sum = k => own.reduce((a, r) => a + (r[k] || 0), 0), ago = d => d ? (Date.now() - Date.parse(d)) / 864e5 : 1e9;
    const active30 = own.filter(r => ago(r.pushed) <= 30).length, active365 = own.filter(r => ago(r.pushed) <= 365).length;
    const langB = {}; det.forEach(r => Object.entries(r.languages || {}).forEach(([l, b]) => langB[l] = (langB[l] || 0) + b));
    const langR = {}; own.forEach(r => { if (r.lang) langR[r.lang] = (langR[r.lang] || 0) + 1; });
    const lic = {}; own.forEach(r => { const l = r.license && r.license !== 'NOASSERTION' ? r.license : 'None / other'; lic[l] = (lic[l] || 0) + 1; });
    const topics = {}; own.forEach(r => r.topics.forEach(t => topics[t] = (topics[t] || 0) + 1));
    const weeks = Array(52).fill(0); let hasW = false; det.forEach(r => { if (r.weekly) { hasW = true; r.weekly.forEach((v, i) => weeks[i] += v); } });
    const now = Date.now(), wk = weeks.map((v, i) => ({ label: new Date(now - (51 - i) * 7 * 864e5).toISOString().slice(5, 10), v }));
    const months = {}; for (let i = 23; i >= 0; i--) { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i); months[d.toISOString().slice(0, 7)] = 0; }
    own.forEach(r => { const m = (r.created || '').slice(0, 7); if (m in months) months[m]++; });
    const people = {}; det.forEach(r => (r.contributors || []).forEach(c => { const x = people[c.login] ||= { login: c.login, avatar: c.avatar, n: 0, repos: 0 }; x.n += c.n; x.repos++; }));
    const topPeople = Object.values(people).sort((a, b) => b.n - a.n).slice(0, 10);
    const rel = det.flatMap(r => (r.releases || []).map(x => ({ ...x, repo: r.name }))).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
    const pct = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
    const totalB = Object.values(langB).reduce((a, b) => a + b, 0) || 1;
    const fmtB = b => b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : (b / 1e3).toFixed(0) + ' KB';
    const ownerCards = owners.map(o => `<a class="ghd-owner" href="${h.esc(o.url)}" target="_blank" rel="noopener noreferrer"><img src="${h.esc(o.avatar)}&s=80" alt="" loading="lazy"><span><b>${h.esc(o.name || o.login)}</b><small>@${h.esc(o.login)} · ${h.esc(o.type)} · since ${h.esc(o.created.slice(0, 4))}${o.location ? ' · ' + h.esc(o.location) : ''}</small>${o.bio ? `<em>${h.esc(o.bio)}</em>` : ''}</span><i>↗</i></a>`).join('');
    const sorted = [...own].sort((a, b) => b.stars - a.stars || b.pushed.localeCompare(a.pushed));
    return `<section class="card ghd"><div class="section-heading"><div><div class="section-label">GitHub dashboard</div><h2>Repository data sets</h2><p class="sub">Every public repository on the company's GitHub account${owners.length > 1 ? 's' : ''}, pulled from the GitHub API on ${h.esc(GHP.generated)}. Deep figures (languages, contributors, weekly commits, releases) cover the ${det.length} most-starred repositories.</p></div></div>
      <div class="ghd-owners">${ownerCards}</div>
      <div class="kpis ghd-kpis"><div class="kpi"><b>${h.num(own.length)}</b><span>Original repositories</span><small>${h.num(repos.length - own.length)} forks · ${h.num(own.filter(r => r.archived).length)} archived</small></div><div class="kpi"><b>${h.num(sum('stars'))}</b><span>Stars</span><small>${h.num(sum('forks'))} forks</small></div><div class="kpi"><b>${h.num(owners.reduce((a, o) => a + (o.followers || 0), 0))}</b><span>Followers</span><small>on the account${owners.length > 1 ? 's' : ''}</small></div><div class="kpi"><b>${active30}</b><span>Updated in 30 days</span><small>${active365} in the past year</small></div><div class="kpi"><b>${h.num(sum('issues'))}</b><span>Open issues & PRs</span><small>${h.num(Math.round(sum('size') / 1024))} MB of code</small></div></div>
      ${hasW ? `<div class="chart-heading"><h3>Weekly commits · past 52 weeks</h3><span class="src">Top ${det.length} repositories · hover for values</span></div>${h.columns(wk)}` : ''}</section>
      <div class="grid g2"><section class="card"><div class="section-label">Technology</div><h2>Languages by code size</h2><p class="sub">Bytes of code reported by GitHub for the deep-dive repositories.</p>${Object.keys(langB).length ? `<div class="ghd-langbar">${pct(langB, 8).map(([l, b], i) => `<span style="flex:${b};opacity:${1 - i * .1}" data-tip="<b>${h.esc(l)}</b><br><span>${(100 * b / totalB).toFixed(1)}% · ${fmtB(b)}</span>"></span>`).join('')}</div>` + h.bars(pct(langB, 8).map(([label, v]) => ({ label, v: Math.round(100 * v / totalB) })).filter(r => r.v > 0), { unit: '% of code' }) : '<p class="src">No language data returned.</p>'}</section>
      <section class="card"><div class="section-label">Portfolio</div><h2>Main language per repository</h2><p class="sub">How many repositories use each language as their primary one.</p>${Object.keys(langR).length ? h.bars(pct(langR, 8).map(([label, v]) => ({ label, v })), { unit: 'repositories' }) : '<p class="src">No primary languages reported.</p>'}</section></div>
      <div class="grid g2"><section class="card"><div class="section-label">People</div><h2>Top contributors</h2><p class="sub">Public GitHub accounts by commits across the deep-dive repositories.</p>${topPeople.length ? `<div class="ghd-people">${topPeople.map(p => `<a href="https://github.com/${h.esc(p.login)}" target="_blank" rel="noopener noreferrer"><img src="${h.esc(p.avatar)}&s=64" alt="" loading="lazy"><span>${h.esc(p.login)}<small>${p.repos} repo${p.repos > 1 ? 's' : ''}</small></span><b>${h.num(p.n)}</b></a>`).join('')}</div>` : '<p class="src">No contributor data returned.</p>'}</section>
      <section class="card"><div class="section-label">Shipping</div><h2>Latest releases</h2><p class="sub">Most recent tagged releases.</p>${rel.length ? `<div class="news-list">${rel.map(r => `<a href="${h.esc(r.url)}" target="_blank" rel="noopener noreferrer"><time>${h.esc(r.date || 'Undated')}</time><span>${h.esc(r.repo)} · ${h.esc(r.tag)}</span><small>release ↗</small></a>`).join('')}</div>` : '<p class="src">No tagged releases in the deep-dive repositories.</p>'}</section></div>
      <div class="grid g2"><section class="card"><div class="section-label">Growth</div><h2>New repositories · 24 months</h2>${h.columns(Object.entries(months).map(([label, v]) => ({ label, v })), { unit: 'repositories' })}</section>
      <section class="card"><div class="section-label">Licensing & topics</div><h2>Licences</h2>${h.bars(pct(lic, 6).map(([label, v]) => ({ label, v })), { unit: 'repositories' })}${Object.keys(topics).length ? `<h3 style="margin-top:16px">Topics</h3><div class="ghd-topics">${pct(topics, 20).map(([t, n]) => `<span>${h.esc(t)} <b>${n}</b></span>`).join('')}</div>` : ''}</section></div>
      <section class="card"><div class="section-heading"><div><div class="section-label">Full data set</div><h2>All repositories</h2></div><span class="src">${own.length} original · sorted by stars</span></div><div class="scroll"><table><tr><th>Repository</th><th>Language</th><th class="n">Stars</th><th class="n">Forks</th><th class="n">Open issues</th><th>Licence</th><th>Created</th><th>Last push</th></tr>${sorted.slice(0, 60).map(r => `<tr><td><a href="https://github.com/${h.esc(r.full)}" target="_blank" rel="noopener noreferrer"><b>${h.esc(r.name)}</b></a>${r.archived ? ' <span class="pill">archived</span>' : ''}${r.desc ? `<br><small class="src">${h.esc(r.desc.slice(0, 120))}</small>` : ''}</td><td>${h.esc(r.lang || '—')}</td><td class="n">${h.num(r.stars)}</td><td class="n">${h.num(r.forks)}</td><td class="n">${h.num(r.issues)}</td><td>${h.esc(r.license || '—')}</td><td>${h.esc(r.created)}</td><td>${h.esc(r.pushed)}</td></tr>`).join('')}</table></div>${own.length > 60 ? `<p class="src">Showing 60 of ${own.length} repositories.</p>` : ''}</section>`;
  }
  function drawEngineering() {
    const dash = ghDashboard(); return dash + (C.g.repos.length || !dash ? drawEngineeringCore() : '');
  }
  function drawEngineeringCore() {
    const { p, g, h, state } = C, per = state.companyPeriod || '90d';
    if (!g.repos.length) return `<section class="card">${errorState('No public engineering footprint is asserted', 'Neither directory profile links a repository or GitHub organisation. No name-similarity guesses are made. Private engineering may still exist.', '')}<div style="margin-top:16px"><a class="action-btn" href="#/github">Explore ecosystem GitHub intelligence →</a></div></section>`;
    const an = g.an, commits = an.reduce((a, r) => a + r.analysis.windows[per].commits, 0), active = an.filter(r => r.analysis.windows[per].commits > 0).length;
    const contributors = an.reduce((a, r) => a + r.analysis.windows[per].contributors, 0), stars = g.repos.reduce((a, r) => a + (r.stars || 0), 0), forks = g.repos.reduce((a, r) => a + (r.forks || 0), 0);
    const langs = {}; an.forEach(r => Object.entries(r.analysis.tree?.languages_by_file_count || {}).forEach(([l, n]) => langs[l] = (langs[l] || 0) + n));
    const authors = {}; an.forEach(r => r.analysis.contributors.forEach(c => { const x = authors[c.name] ||= { name: c.name, commits: 0, year: 0, repos: 0 }; x.commits += c.commits; x.year += c.commits_365d; x.repos++; }));
    const topAuthors = Object.values(authors).sort((a, b) => b.year - a.year).slice(0, 10);
    const repos = [...an].sort((a, b) => b.analysis.windows[per].commits - a.analysis.windows[per].commits);
    const responsive = an.filter(r => r.activity?.prs_opened_90d != null).sort((a, b) => b.activity.prs_opened_90d - a.activity.prs_opened_90d).slice(0, 10);
    const devChange = g.prev90 ? (g.c90 - g.prev90) / g.prev90 * 100 : null;
    return `<div class="tools" style="justify-content:space-between"><div><div class="section-label">GitHub intelligence</div><h2 style="font-size:20px;margin:0">Public code, cadence and collaboration</h2>${ghOrgs()}</div>${h.seg(per, h.PERIODS, 'companyPeriod')}</div>
      <section class="card"><div class="kpis engineering-kpis"><div class="kpi"><b>${h.num(commits)}</b><span>Human commits · ${per}</span><small>${per === '90d' && devChange != null ? `${pct(devChange)} vs prior quarter` : 'merge commits and identified bots excluded'}</small></div><div class="kpi"><b>${active}</b><span>Active repositories</span><small>of ${an.length} analysed · ${g.repos.length - an.length} metadata only</small></div><div class="kpi"><b>${h.num(contributors)}</b><span>Repo-contributor pairs</span><small>authors can contribute to multiple repos</small></div><div class="kpi"><b>${h.num(stars)}</b><span>GitHub stars</span><small>${h.num(forks)} forks across attributed repos</small></div><div class="kpi"><b>${g.score != null ? g.score.toFixed(1) : '—'}</b><span>Momentum</span><small>commit-weighted public activity</small></div></div>
      ${an.length ? `<div class="chart-heading"><h3>Human commits · ${per === 'all' ? '36 months' : per}</h3><span class="src">Hover any bar for exact values</span></div>${h.columns(an.length ? h.series(an, per) : [])}` : ''}</section>
      ${!an.length ? '<div class="banner"><b>Metadata only.</b> Repository histories were not analysed in this snapshot; unavailable values are not treated as zero.</div>' : ''}
      <div class="grid g2"><section class="card"><div class="section-label">Technology</div><h2>Language footprint</h2><p class="sub">Files at HEAD by extension, summed across analysed repositories. File count is not code quality or engineering effort.</p>${Object.keys(langs).length ? h.bars(Object.entries(langs).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([label, v]) => ({ label, v })), { unit: 'files' }) : '<p class="src">Tree snapshots unavailable.</p>'}</section>
      <section class="card"><div class="section-label">People</div><h2>Contributor leaders</h2><p class="sub">Public commit author names; no employer or real-world identity is inferred.</p>${topAuthors.length ? `<table><tr><th>Author</th><th class="n">1y commits</th><th class="n">Repos</th></tr>${topAuthors.map(a => `<tr><td>${h.esc(a.name)}</td><td class="n">${h.num(a.year)}</td><td class="n">${a.repos}</td></tr>`).join('')}</table>` : '<p class="src">No contributor analysis available.</p>'}</section></div>
      <section class="card"><div class="section-heading"><div><div class="section-label">Repository drill-down</div><h2>Codebase comparison</h2></div><span class="src">Sorted by ${per} activity</span></div>${h.repoTable([...repos, ...g.repos.filter(r => !r.analysis)].slice(0, 30), per)}${g.repos.length > 30 ? `<p class="src">Showing 30 of ${g.repos.length} attributed repositories.</p>` : ''}</section>
      <section class="card"><div class="section-label">Responsiveness</div><h2>Pull requests & issues · 90 days</h2><p class="sub">Available only where the public GitHub search API was collected. Missing values are not zero.</p>${responsive.length ? `<div class="scroll"><table><tr><th>Repository</th><th class="n">PRs opened</th><th class="n">Merged</th><th class="n">Median merge</th><th class="n">Issues opened</th><th class="n">Closed</th></tr>${responsive.map(r => `<tr class="row" onclick="location.hash='#/repo/${h.esc(r.full_name)}'"><td>${h.esc(r.full_name)}</td><td class="n">${h.num(r.activity.prs_opened_90d)}</td><td class="n">${h.num(r.activity.prs_merged_90d)}</td><td class="n">${r.activity.pr_merge_hours_median != null ? r.activity.pr_merge_hours_median + ' h' : '—'}</td><td class="n">${h.num(r.activity.issues_opened_90d)}</td><td class="n">${h.num(r.activity.issues_closed_90d)}</td></tr>`).join('')}</table></div>` : '<p class="src">PR and issue activity was not collected for these repositories in this snapshot.</p>'}</section>`;
  }
  function marketSearch() {
    const { p, h } = C;
    return `<section class="card"><div class="section-label">Asset research</div><h2>Find a public market instrument</h2><p class="sub">Search CoinGecko and explicitly choose an asset. Automatic attachment is avoided when identity is ambiguous.</p><form class="asset-search" id="assetSearch"><input type="search" id="assetQuery" value="${h.esc(p.name)}" placeholder="Token name or symbol" required><button class="action-btn primary" type="submit">Search markets</button></form><div id="assetResults" style="margin-top:14px"></div></section>`;
  }
  function drawMarket() {
    const { id, h } = C, asset = selectedAssets[id] || MARKET_ASSETS[id];
    if (!asset) return `${errorState('No verified token is automatically linked', 'This may be a private company, a public company without a native token, or an asset whose identity needs analyst confirmation. No price is inferred from the company name alone.', '')}${marketSearch()}`;
    return `<section class="card" id="marketMount">${loading('Loading public market intelligence', `Fetching ${asset.note || asset.id} from CoinGecko…`)}</section>${marketSearch()}<div class="banner"><b>Market data is not company fundamentals.</b> Token price, volume and supply describe a specific asset, not revenue, equity value, adoption, or the financial position of ${h.esc(C.p.name)}. Information only; not investment advice.</div>`;
  }
  function lineChart(points, label) {
    const { h } = C;
    if (!points?.length) return '<p class="src">No historical points returned.</p>';
    const W = 900, H = 250, padX = 18, padY = 22, vals = points.map(x => x[1]), min = Math.min(...vals), max = Math.max(...vals), range = max - min || 1;
    const coords = points.map((x, i) => [padX + i * (W - 2 * padX) / Math.max(1, points.length - 1), H - padY - (x[1] - min) / range * (H - 2 * padY)]);
    const line = coords.map((x, i) => `${i ? 'L' : 'M'}${x[0].toFixed(1)},${x[1].toFixed(1)}`).join(' '), area = `${line}L${coords.at(-1)[0]},${H}L${coords[0][0]},${H}Z`;
    const every = Math.max(1, Math.floor(points.length / 35));
    return `<svg class="market-chart" viewBox="0 0 ${W} ${H + 34}" role="img" aria-label="${h.esc(label)} price history"><defs><linearGradient id="marketArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6ff6a" stop-opacity=".32"/><stop offset="1" stop-color="#e6ff6a" stop-opacity="0"/></linearGradient></defs><path d="${area}" fill="url(#marketArea)"/><path d="${line}" fill="none" stroke="#e6ff6a" stroke-width="2.5" vector-effect="non-scaling-stroke"/><text x="${padX}" y="14" fill="#b4b4ba" font-size="11">${money(max)}</text><text x="${padX}" y="${H}" fill="#7d7d86" font-size="11">${money(min)}</text>${coords.map((c, i) => i % every === 0 || i === coords.length - 1 ? `<g data-tip="<b>${h.esc(new Date(points[i][0]).toISOString().slice(0, 10))}</b><br><span>${money(points[i][1])}</span>"><circle cx="${c[0]}" cy="${c[1]}" r="8" fill="transparent"/><circle cx="${c[0]}" cy="${c[1]}" r="2.5" fill="#e6ff6a"/></g>` : '').join('')}<text x="${padX}" y="${H + 24}" fill="#7d7d86" font-size="11">${h.esc(new Date(points[0][0]).toISOString().slice(0, 10))}</text><text x="${W - padX}" y="${H + 24}" fill="#7d7d86" font-size="11" text-anchor="end">${h.esc(new Date(points.at(-1)[0]).toISOString().slice(0, 10))}</text></svg>`;
  }
  function marketHtml(m, chart, asset, days) {
    const { h } = C, supply = m.circulating_supply && m.max_supply ? m.circulating_supply / m.max_supply * 100 : m.circulating_supply && m.total_supply ? m.circulating_supply / m.total_supply * 100 : null;
    const liquidity = m.market_cap ? m.total_volume / m.market_cap * 100 : null;
    return `<div class="market-head"><div><div class="section-label">Verified asset mapping</div><h2>${h.esc(m.name)} <span class="asset-symbol">${h.esc((m.symbol || '').toUpperCase())}</span></h2><p class="sub">${h.esc(asset.note || asset.id)} · CoinGecko · updated ${h.esc((m.last_updated || '').replace('T', ' ').slice(0, 16))} UTC</p></div><div class="market-price"><b>${money(m.current_price)}</b>${change(m.price_change_percentage_24h_in_currency ?? m.price_change_percentage_24h)}</div></div>
      <div class="kpis market-kpis"><div class="kpi"><b>${money(m.market_cap, true)}</b><span>Market capitalisation</span><small>rank ${m.market_cap_rank ? '#' + m.market_cap_rank : 'unranked'}</small></div><div class="kpi"><b>${money(m.total_volume, true)}</b><span>24h reported volume</span><small>${liquidity == null ? 'turnover unavailable' : pct(liquidity, false) + ' volume / market cap'}</small></div><div class="kpi"><b>${money(m.fully_diluted_valuation, true)}</b><span>Fully diluted valuation</span><small>supply-based, not equity valuation</small></div><div class="kpi"><b>${supply == null ? '—' : pct(supply, false)}</b><span>Supply circulating</span><small>${h.num(Math.round(m.circulating_supply || 0))} ${h.esc((m.symbol || '').toUpperCase())}</small></div><div class="kpi"><b>${pct(m.ath_change_percentage)}</b><span>From all-time high</span><small>ATH ${money(m.ath)} · ${h.esc((m.ath_date || '').slice(0, 10))}</small></div></div>
      <div class="market-return-row"><span>24h ${change(m.price_change_percentage_24h_in_currency ?? m.price_change_percentage_24h)}</span><span>7d ${change(m.price_change_percentage_7d_in_currency)}</span><span>30d ${change(m.price_change_percentage_30d_in_currency)}</span><span>1y ${change(m.price_change_percentage_1y_in_currency)}</span></div>
      <div class="chart-heading"><h3>Price history · ${days === 365 ? '1 year' : days + ' days'}</h3>${h.seg(String(days), [['7', '7D'], ['30', '30D'], ['90', '90D'], ['365', '1Y']], 'marketPeriod')}</div>${chart ? lineChart(chart.prices, m.name) : loading('Historical chart loading', 'Current market metrics are already available.')}<div class="market-foot"><span>24h range ${money(m.low_24h)} – ${money(m.high_24h)}</span><span>Total supply ${m.total_supply == null ? '—' : h.num(Math.round(m.total_supply))}</span><span>Max supply ${m.max_supply == null ? 'Unbounded / not reported' : h.num(Math.round(m.max_supply))}</span><a href="https://www.coingecko.com/en/coins/${h.esc(asset.id)}" target="_blank" rel="noopener noreferrer">Open asset profile ↗</a></div>`;
  }
  async function loadMarket(asset, mount, version) {
    const { id, state, h } = C, days = Number(state.marketDays || 30), key = asset.id;
    const valid = () => version === renderVersion && mount.isConnected && C.id === id && Number(C.state.marketDays || 30) === days && (selectedAssets[C.id] || MARKET_ASSETS[C.id])?.id === key;
    try {
      let m = cache.market.get(key);
      if (!m || Date.now() - m.fetched > 5 * 60e3) {
        const rows = await fetchJson(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(key)}&price_change_percentage=24h,7d,30d,1y`);
        if (!rows.length) throw new Error('The selected asset is no longer returned by the public market endpoint.');
        m = { data: rows[0], fetched: Date.now() }; cache.market.set(key, m);
      }
      const chartKey = `${key}:${days}`;
      if (!valid()) return;
      mount.innerHTML = marketHtml(m.data, cache.chart.get(chartKey)?.data, asset, days);
      bindMarketPeriod();
      if (!cache.chart.has(chartKey) || Date.now() - cache.chart.get(chartKey).fetched > 15 * 60e3) {
        try {
          const chart = await fetchJson(`https://api.coingecko.com/api/v3/coins/${encodeURIComponent(key)}/market_chart?vs_currency=usd&days=${days}&interval=daily`);
          cache.chart.set(chartKey, { data: chart, fetched: Date.now() });
          if (valid()) { mount.innerHTML = marketHtml(m.data, chart, asset, days); bindMarketPeriod(); }
        } catch (chartError) {
          if (!valid()) return;
          const el = mount.querySelector('.research-loading'); if (el) el.outerHTML = `<p class="src">Historical chart unavailable: ${h.esc(chartError.message)} Current metrics above remain available.</p>`;
        }
      }
    } catch (e) {
      if (!valid()) return;
      mount.innerHTML = errorState('Live market data is temporarily unavailable', e.message, 'retryMarket');
      const b = document.getElementById('retryMarket'); if (b) b.onclick = () => { cache.market.delete(key); drawBody(); };
    }
  }
  function bindMarketPeriod() {
    const seg = document.getElementById('marketPeriod'); if (!seg) return;
    seg.onclick = e => { const b = e.target.closest('button'); if (!b) return; C.state.marketDays = b.dataset.v; const mount = document.getElementById('marketMount'), asset = selectedAssets[C.id] || MARKET_ASSETS[C.id]; if (mount && asset) { mount.innerHTML = loading('Loading selected price window', 'Fetching historical prices…'); loadMarket(asset, mount, renderVersion); } };
  }
  const normUrl = u => String(u || '').trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
  /** Live view only for sites the audit confirmed load inside an iframe. */
  function canEmbed(url) { const E = window.CI_EMBED; if (!E) return false; return E.ids.includes(C.id) || E.urls.includes(normUrl(url)); }
  function liveHtml(url, title) { const { h } = C; return canEmbed(url) ? `<div class="lv-layer" id="liveSite" hidden><div class="lv-scrim" data-close></div><aside class="lv-panel" role="dialog" aria-modal="true" aria-label="Interactive live view of ${h.esc(title)}"><button class="lv-close" data-close aria-label="Close live view">×</button><iframe data-src="${h.esc(url)}" title="Interactive live view of ${h.esc(title)}" referrerpolicy="no-referrer"></iframe></aside></div>` : ''; }
  function websiteHtml(data, url, compact) {
    const { h } = C, shot = safeUrl(data.screenshot?.url), title = data.title || h.host(url), desc = data.description || 'No meta description was published or detected.';
    return `<div class="web-heading"><div><div class="section-label">Live web research</div><h2>${h.esc(title)}</h2><p>${h.esc(desc)}</p></div><span class="live-badge"><i></i> public capture</span></div>
      ${shot ? `<button class="site-shot ${compact ? 'compact' : ''}" id="expandShot" aria-label="Expand website screenshot"><img src="${h.esc(shot)}" alt="Captured homepage of ${h.esc(title)}" loading="lazy"><span>Click to inspect screenshot</span></button>` : `<div class="empty-research"><p>No screenshot was returned. Metadata below is still available.</p></div>`}</div>
      <div class="web-actions">${canEmbed(url) ? '<button class="action-btn" id="toggleLive">Open interactive live view</button>' : ''}<a class="action-btn" href="${h.esc(url)}" target="_blank" rel="noopener noreferrer">Open original site ↗</a>${data.screenshot?.url ? `<a class="action-btn" href="${h.esc(data.screenshot.url)}" target="_blank" rel="noopener noreferrer">Full capture ↗</a>` : ''}</div>
      ${liveHtml(url, title)}
      <dl class="site-meta"><div><dt>Publisher</dt><dd>${h.esc(data.publisher || 'Not detected')}</dd></div><div><dt>Canonical URL</dt><dd>${data.url ? h.ext(data.url, h.host(data.url)) : h.ext(url, h.host(url))}</dd></div><div><dt>Author</dt><dd>${h.esc(data.author || 'Not detected')}</dd></div><div><dt>Published / updated</dt><dd>${h.esc((data.date || '').slice(0, 10) || 'Not detected')}</dd></div></dl>
      <p class="src">Metadata and screenshot requested on demand from Microlink. Capture reflects the public page at request time; site claims are not independently verified.</p>
      <dialog class="shot-dialog" id="shotDialog"><button class="dialog-close" id="closeShot" aria-label="Close screenshot">×</button><img src="${h.esc(shot)}" alt="Expanded homepage capture of ${h.esc(title)}"></dialog>`;
  }
  function bindWebsite(url) {
    const toggle = document.getElementById('toggleLive'), live = document.getElementById('liveSite'), expand = document.getElementById('expandShot'), dialog = document.getElementById('shotDialog'), close = document.getElementById('closeShot');
    if (toggle && live) {
      document.querySelectorAll('body > .lv-layer').forEach(n => n.remove());
      document.body.appendChild(live);
      const fr = live.querySelector('iframe');
      const shut = () => { live.classList.remove('open'); document.removeEventListener('keydown', esc); setTimeout(() => { live.hidden = true; }, 380); };
      const esc = e => { if (e.key === 'Escape') shut(); };
      toggle.onclick = () => { if (!fr.src) fr.src = fr.dataset.src; live.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => live.classList.add('open'))); document.addEventListener('keydown', esc); };
      live.querySelectorAll('[data-close]').forEach(b => b.onclick = shut);
    }
    if (expand && dialog) expand.onclick = () => dialog.showModal();
    if (close && dialog) close.onclick = () => dialog.close();
    if (dialog) dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  }
  async function loadWebsite(mount, url, compact, version) {
    const { h } = C, key = url;
    try {
      let entry = cache.web.get(key);
      if (!entry || Date.now() - entry.fetched > 30 * 60e3) {
        const result = await fetchJson(`https://api.microlink.io/?url=${encodeURIComponent(url)}&screenshot=true&meta=true`, 40000);
        if (result.status !== 'success' || !result.data) throw new Error(result.message || 'The website capture service could not read this public URL.');
        entry = { data: result.data, fetched: Date.now() }; cache.web.set(key, entry);
      }
      if (version !== renderVersion || !mount.isConnected) return;
      mount.innerHTML = websiteHtml(entry.data, url, compact); bindWebsite(url);
    } catch (e) {
      if (version !== renderVersion || !mount.isConnected) return;
      mount.innerHTML = errorState('Website capture is temporarily unavailable', e.message, 'retryWeb') + `<div class="web-actions"><a class="action-btn" href="${h.esc(url)}" target="_blank" rel="noopener noreferrer">Open original website ↗</a>${canEmbed(url) ? '<button class="action-btn" id="toggleLive">Open interactive live view</button>' : ''}</div><p class="src">The directory metadata and all other company research remain available.</p>` + liveHtml(url, h.host(url));
      bindWebsite(url);
      const b = document.getElementById('retryWeb'); if (b) b.onclick = () => { cache.web.delete(key); drawBody(); };
    }
  }
  function drawWeb() {
    const { p, h } = C, website = p.links.find(l => l.type === 'website');
    if (!website) return `<section class="card">${errorState('No website URL is published in the source profiles', 'A preview cannot be generated without making an unsupported guess. Review the evidence and source links for the available public record.', '')}</section>`;
    const typeOrder = ['website', 'docs', 'github', 'gitlab', 'x', 'linkedin', 'discord', 'telegram', 'youtube', 'medium'];
    const links = [...p.links].sort((a, b) => typeOrder.indexOf(a.type) - typeOrder.indexOf(b.type));
    return `<div class="web-layout"><section class="card" id="webMount">${loading('Capturing public website', `Reading metadata and rendering ${h.host(website.url)}…`)}</section><aside><section class="card"><div class="section-label">Source-published channels</div><h2>Digital footprint</h2><div class="links">${links.map(l => { const s = h.LINK_STATUS[l.status]; return `<div><span class="ty">${h.esc(l.type)}</span>${h.ext(l.url, l.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 42))}<span class="pill" data-tip="${h.esc(s[2])}">${h.dot(s[1])} ${s[0]}</span></div>`; }).join('')}</div></section>${p.wiki_sections?.['Fee Breakdown'] ? `<section class="card"><div class="section-label">Commercial research</div><h2>Fees & pricing notes</h2><p class="research-copy">${h.esc(p.wiki_sections['Fee Breakdown'])}</p><p class="src">canton.wiki research wording · not a live price quote</p></section>` : ''}</aside></div>`;
  }
  function drawEvidence() {
    const { p, R, P, h } = C, f = p.facts, rel = R.relationships.filter(e => e.a === p.id || e.b === p.id);
    const fact = (k, label) => `<dt>${label || k}</dt><dd>${f[k] ? `${h.esc(f[k].value)} <span class="src">· ${h.ext(f[k].url, f[k].source)}</span>` : h.na()}</dd>`;
    const KIND = { same_legal_entity: 'Same legal entity', shares_domain: 'Shares website domain', mentioned_in_profile: 'Mentioned in profile', co_announced: 'Named together in news' };
    const typeOrder = ['website', 'docs', 'github', 'gitlab', 'x', 'linkedin', 'discord', 'telegram', 'youtube', 'medium'];
    const links = [...p.links].sort((a, b) => typeOrder.indexOf(a.type) - typeOrder.indexOf(b.type));
    return `<div class="grid g2"><div><section class="card"><div class="section-label">Source descriptions</div><h2>Public record</h2>${p.descriptions.length ? p.descriptions.map(d => `<p class="research-copy">${h.esc(d.text)}</p><p class="src">Source: ${h.ext(d.url, d.source)} — the source's own wording</p>`).join('') : `<p>${h.na('Neither directory publishes a description')}</p>`}</section>
      <section class="card"><div class="section-label">Claim classification</div><h2>Institutional adoption evidence</h2><p class="sub">Highest stage with a supporting sentence: <b>${h.STAGE_LABEL[p.adoption.stage]}</b>. Claims are not independently verified.</p><div class="stage">${R.stages.map((s, i) => `<i class="${i <= p.adoption.stage_index && p.adoption.evidence[s] ? 'on' : ''}" data-tip="${h.STAGE_LABEL[s]}"></i>`).join('')}</div>${R.stages.slice(1).reverse().filter(s => p.adoption.evidence[s]).map(s => `<h3 style="margin-top:14px">${h.STAGE_LABEL[s]}</h3>${p.adoption.evidence[s].slice(0, 4).map(e => `<div class="quote">“${h.esc(e.quote)}”<div class="src">${e.date ? h.esc(e.date) + ' · ' : ''}${h.ext(e.url, e.source)}</div></div>`).join('')}`).join('') || '<p class="src">No announcement, pilot or production statement found.</p>'}</section>
      ${p.wiki_sections ? `<section class="card"><div class="section-label">Independent directory notes</div><h2>Product & commercial research</h2>${Object.entries(p.wiki_sections).map(([k, t]) => `<h3 style="margin-top:14px">${h.esc(k)}</h3><p class="research-copy">${h.esc(t)}</p>`).join('')}<p class="src">canton.wiki source wording · not independently checked</p></section>` : ''}</div>
      <div><section class="card"><div class="section-label">Corporate identity</div><h2>Entity facts</h2><dl class="kv">${fact('Legal Name', 'Legal entity')}${fact('Headquarters')}${fact('Founded')}${fact('Founders')}${fact('Team Size', 'Team size')}${fact('Status')}${f.Chains ? fact('Chains') : ''}<dt>Canton roles</dt><dd>${p.roles.length ? h.esc(p.roles.join(', ')) + ' <span class="src">· canton.network</span>' : h.na('Not in the official directory')}</dd><dt>Alternatives listed</dt><dd>${p.alternatives_listed ? h.esc(p.alternatives_listed.value.join(', ')) + ' <span class="src">· canton.wiki</span>' : h.na()}</dd><dt>Record completeness</dt><dd>${p.completeness}% of ${R.schema_fields.length} tracked fields</dd></dl><p class="src" style="margin-top:14px">No sourced value for: ${p.unavailable.map(u => u.replace(/_/g, ' ')).join(', ') || '—'}.</p></section>
      <section class="card"><div class="section-label">Source-published links</div><h2>Digital footprint</h2><div class="links">${links.map(l => { const s = h.LINK_STATUS[l.status]; return `<div><span class="ty">${h.esc(l.type)}</span>${h.ext(l.url, l.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 42))}<span class="pill" data-tip="${h.esc(s[2])}">${h.dot(s[1])} ${s[0]}</span></div>`; }).join('')}</div></section>
      <section class="card"><div class="section-label">Ecosystem evidence</div><h2>Relationships</h2>${rel.slice(0, 14).map(e => { const o = P[e.a === p.id ? e.b : e.a]; return `<div style="margin:10px 0"><a href="#/project/${o.id}"><b>${h.esc(o.name)}</b></a> ${h.pill(KIND[e.kind])}<div class="src">${h.esc(e.evidence)}${e.url ? ' · ' + h.ext(e.url, 'source') : ''}</div></div>`; }).join('') || '<p class="src">No relationship found.</p>'}${rel.length > 14 ? `<p class="src">+ ${rel.length - 14} more in the graph.</p>` : ''}</section></div></div>
      <section class="card"><div class="section-label">Announcement corpus</div><h2>News & announcements</h2>${newsBlock(15)}</section>
      <section class="card"><div class="section-label">Audit trail</div><h2>Record provenance</h2><div class="scroll"><table><tr><th>Source</th><th>Kind</th><th>Fetched</th><th>Source last modified</th></tr>${p.sources.map(s => `<tr><td>${h.ext(s.url, s.url.replace(/^https?:\/\//, ''))}</td><td>${h.esc(s.kind)}</td><td class="mono">${h.esc(s.fetched_at)}</td><td class="mono">${s.source_modified ? h.esc(s.source_modified.slice(0, 10)) : '—'}</td></tr>`).join('')}</table></div></section>`;
  }
  async function searchAssetCatalog(q) {
    if (!assetCatalog) assetCatalog = fetchJson('data/assets.json').catch(e => { assetCatalog = null; throw e; });
    const coins = await assetCatalog, needle = q.toLowerCase();
    return coins.map(c => {
      const name = c.name.toLowerCase(), symbol = c.symbol.toLowerCase();
      let rank = 99;
      if (name === needle) rank = 0;
      else if (symbol === needle) rank = 1;
      else if (name.startsWith(needle)) rank = 2;
      else if (symbol.startsWith(needle)) rank = 3;
      else if (name.includes(needle)) rank = 4;
      else if (symbol.includes(needle)) rank = 5;
      return { ...c, rank };
    }).filter(c => c.rank < 99).sort((a, b) => a.rank - b.rank || a.name.length - b.name.length || a.name.localeCompare(b.name)).slice(0, 8);
  }
  function bindAssetSearch() {
    const form = document.getElementById('assetSearch'); if (!form) return;
    form.onsubmit = async e => {
      e.preventDefault(); const out = document.getElementById('assetResults'), q = document.getElementById('assetQuery').value.trim(); if (!q) return;
      out.innerHTML = loading('Searching public asset catalog', 'Matching is not saved until you explicitly select a result.');
      try {
        const coins = await searchAssetCatalog(q);
        out.innerHTML = coins.length ? `<div class="asset-results">${coins.map(c => `<button data-asset="${C.h.esc(c.id)}" data-name="${C.h.esc(c.name)} (${C.h.esc((c.symbol || '').toUpperCase())})"><span><b>${C.h.esc(c.name)}</b><small>${C.h.esc((c.symbol || '').toUpperCase())} · CoinGecko catalog match</small></span><span>Use asset →</span></button>`).join('')}</div><p class="src" style="margin-top:10px">Catalog snapshot contains ${C.h.num(coins.length)} best matches from 22,793 assets. Selection is session-only and fetches live market data separately.</p>` : '<p class="src">No public assets matched this search.</p>';
        out.querySelectorAll('[data-asset]').forEach(b => b.onclick = () => { selectedAssets[C.id] = { id: b.dataset.asset, note: b.dataset.name + ' · analyst-selected for this session' }; drawBody(); });
      } catch (err) { out.innerHTML = `<p class="src">${C.h.esc(err.message)}</p>`; }
    };
  }
  function exportResearch() {
    const { p, g, R, h, id } = C, lines = [`# ${p.name} — Canton Intelligence research`, '', `Exported: ${new Date().toISOString()}`, `Registry snapshot: ${R.generated}`, `GitHub snapshot: ${C.G.generated}`, '', '## Research briefing', '', ...researchNarrative(), '', '## Registry', '', `- Adoption evidence: ${h.STAGE_LABEL[p.adoption.stage]} (source claims, not independent verification)`, `- Record completeness: ${p.completeness}%`, `- Relationships: ${p.relationship_count}`, `- Website: ${p.website || 'not published'}`, '', '## Public engineering', '', g.repos.length ? `- ${g.repos.length} attributed repositories; ${g.an.length} analysed\n- ${g.c90} human commits in the last 90 days; ${g.prev90} in the prior 90 days\n- Momentum: ${g.score == null ? 'not scored' : g.score.toFixed(1) + '/100'}` : 'No public repository is asserted by the source profiles.', '', '### Largest repositories by annual activity', ''];
    g.an.sort((a, b) => b.analysis.windows['365d'].commits - a.analysis.windows['365d'].commits).slice(0, 20).forEach(r => lines.push(`- ${r.full_name}: ${r.analysis.windows['365d'].commits} human commits (1y), ${r.stars} stars — ${r.url}`));
    lines.push('', '## Source descriptions', ''); p.descriptions.forEach(d => lines.push(`- ${d.text} (${d.url})`));
    lines.push('', '## Indexed news', ''); p.news.slice(0, 20).forEach(i => { const a = R.news[i]; lines.push(`- ${a.published || 'undated'} — ${a.title} — ${a.url}`); });
    lines.push('', '## Provenance', ''); p.sources.forEach(s => lines.push(`- ${s.kind}: ${s.url} (fetched ${s.fetched_at})`));
    const web = p.website && cache.web.get(p.website)?.data; if (web) lines.push('', '## Live website metadata', '', `- Title: ${web.title || 'not detected'}`, `- Description: ${web.description || 'not detected'}`, `- Publisher: ${web.publisher || 'not detected'}`);
    const asset = selectedAssets[id] || MARKET_ASSETS[id], market = asset && cache.market.get(asset.id)?.data; if (market) lines.push('', '## Market snapshot', '', `- Asset: ${market.name} (${String(market.symbol).toUpperCase()})`, `- Price: ${money(market.current_price)}`, `- Market cap: ${money(market.market_cap)}`, `- 24h volume: ${money(market.total_volume)}`, `- Updated: ${market.last_updated}`, '- Token market data is not company fundamentals or investment advice.');
    lines.push('', '---', 'Generated from sourced public records. Missing data is not zero. Adoption labels classify published claims and are not independent verification.');
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${p.id}-canton-research.md`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function ghOrgs() {
    const { p, g, h } = C, set = new Map();
    p.links.filter(l => l.type === 'github' || l.type === 'gitlab').forEach(l => set.set(l.url, l.url));
    g.repos.forEach(r => { const o = String(r.full_name || '').split('/')[0]; if (o) set.set('https://github.com/' + o, 'https://github.com/' + o); });
    return set.size ? `<div class="src" style="margin-top:6px">Accounts: ${[...set.keys()].slice(0, 6).map(u => h.ext(u, u.replace(/^https?:\/\/(www\.)?/, ''))).join(' · ')}</div>` : '';
  }
  const SOCIAL = {
    x: ['X / Twitter', 'Social network', 'Announcements, product updates and public conversation'],
    linkedin: ['LinkedIn', 'Social network', 'Corporate identity, hiring and partnership posts'],
    youtube: ['YouTube', 'Content', 'Talks, demos and video explainers'],
    medium: ['Medium', 'Content', 'Long-form blog posts and research'],
    discord: ['Discord', 'Community', 'Developer and user community chat'],
    telegram: ['Telegram', 'Community', 'Community channel and announcements'],
    docs: ['Documentation', 'Content', 'Technical documentation and developer guides'],
    github: ['GitHub', 'Developer', 'Open-source code — see the GitHub tab for analytics'],
  };
  const socialCache = new Map();
  function handleOf(l) { try { const u = new URL(l.url), parts = u.pathname.split('/').filter(Boolean); if (l.type === 'x') return '@' + (parts[0] || ''); if (l.type === 'linkedin') return parts.slice(-1)[0] || u.host; return u.host.replace(/^www\./, '') + (parts.length ? '/' + parts.join('/') : ''); } catch { return l.url; } }
  function drawSocial() {
    const { p, h, R } = C, links = p.links.filter(l => SOCIAL[l.type]);
    const groups = {}; links.forEach(l => (groups[SOCIAL[l.type][1]] ||= []).push(l));
    const mentions = (p.news || []).filter(n => /x\.com|twitter|linkedin|medium|youtube/i.test(n.url || ''));
    const forum = R.community?.forum;
    const kpis = `<section class="card"><div class="kpis"><div class="kpi"><b>${links.length}</b><span>Public channels</span><small>published by source profiles</small></div><div class="kpi"><b>${links.filter(l => ['x', 'linkedin', 'youtube', 'medium'].includes(l.type)).length}</b><span>Social networks</span><small>X, LinkedIn, video & blogs</small></div><div class="kpi"><b>${links.filter(l => ['discord', 'telegram'].includes(l.type)).length}</b><span>Community chats</span><small>Discord & Telegram</small></div><div class="kpi"><b>${(p.news || []).length}</b><span>Indexed announcements</span><small>${mentions.length} from social platforms</small></div></div></section>`;
    if (!links.length) return kpis + `<section class="card">${errorState('No public social channels are published', 'Neither source profile lists social accounts for this company. No accounts are guessed from the name.', '')}</section>`;
    const order = ['Social network', 'Community', 'Content', 'Developer'];
    return kpis + order.filter(k => groups[k]).map(k => `<section class="card"><div class="section-heading"><div><div class="section-label">${k === 'Social network' ? 'Social networks' : k}</div><h2>${k === 'Social network' ? 'Social profiles' : k === 'Community' ? 'Community channels' : k === 'Content' ? 'Content & docs' : 'Developer presence'}</h2></div><span class="pill">${groups[k].length}</span></div><div class="grid g2">${groups[k].map(l => { const s = h.LINK_STATUS[l.status] || ['Unchecked', 'gray', '']; const i = p.links.indexOf(l); return `<div class="card" style="margin:0" data-social="${i}"><div class="section-label">${SOCIAL[l.type][0]}</div><h3 style="margin:4px 0">${h.ext(l.url, h.esc(handleOf(l)))}</h3><p class="sub" data-social-meta>${SOCIAL[l.type][2]}</p><div class="src">Source: ${h.ext(l.source_url || l.url, l.source || 'profile')} · <span data-tip="${h.esc(s[2])}">${h.dot(s[1])} ${s[0]}</span></div><div style="margin-top:10px"><a class="action-btn" href="${h.esc(l.url)}" target="_blank" rel="noopener">Open ${SOCIAL[l.type][0]} ↗</a></div></div>`; }).join('')}</div></section>`).join('')
      + (mentions.length ? `<section class="card"><div class="section-label">Social posts</div><h2>Recent posts indexed</h2>${mentions.slice(0, 10).map(n => `<div style="margin:10px 0"><b>${h.ext(n.url, h.esc(n.title || n.url))}</b><div class="src">${h.esc(n.date || '')}</div></div>`).join('')}</section>` : '')
      + (forum && p.roles?.length ? `<section class="card"><div class="section-label">Ecosystem community</div><h2>Canton Network forum activity</h2><p class="sub">${h.esc(p.name)} participates in the Canton Network; shared ecosystem forum statistics.</p><div class="kpis"><div class="kpi"><b>${h.num(forum.stats.active_users_30_days)}</b><span>Active users · 30d</span></div><div class="kpi"><b>${h.num(forum.stats.posts_30_days)}</b><span>Posts · 30d</span></div><div class="kpi"><b>${h.num(forum.stats.users_count)}</b><span>Members</span></div></div><p class="src">${h.ext(forum.url, 'forum.canton.network')}</p></section>` : '')
      + `<div class="banner"><b>Public data only.</b> Follower counts and post feeds are not available without platform sign-in; profile titles and descriptions are read live from each public page where the platform allows it.</div>`;
  }
  async function loadSocial(version) {
    const { p } = C;
    for (const el of document.querySelectorAll('[data-social]')) {
      const l = p.links[+el.dataset.social]; if (!l || l.type === 'github') continue;
      try {
        let d = socialCache.get(l.url);
        if (!d) { d = (await fetchJson(`https://api.microlink.io/?url=${encodeURIComponent(l.url)}`, 20000))?.data || {}; socialCache.set(l.url, d); }
        if (version !== renderVersion || !el.isConnected) return;
        const m = el.querySelector('[data-social-meta]'), t = d.title && !/log ?in|sign ?in|^x$/i.test(d.title) ? d.title : null;
        if (m && (t || d.description)) m.innerHTML = `${d.logo?.url || d.image?.url ? `<img src="${esc(d.logo?.url || d.image?.url)}" alt="" style="width:28px;height:28px;border-radius:6px;object-fit:cover;vertical-align:middle;margin-right:8px">` : ''}${t ? `<b>${esc(t)}</b><br>` : ''}${esc((d.description || '').slice(0, 220))}`;
      } catch {}
    }
  }
  function drawBody() {
    const mount = document.getElementById('companyContent'); if (!mount) return;
    const tab = C.state.companyTab;
    if (tab === 'analyst') { if (window.CIResearch) window.CIResearch.render(C); else mount.innerHTML = '<div class="empty-research"><h3>Analyst workspace unavailable</h3><p>The research module did not load.</p></div>'; return; }
    mount.innerHTML = tab === 'github' ? drawEngineering() : tab === 'social' ? drawSocial() : tab === 'market' ? drawMarket() : tab === 'web' ? drawWeb() : tab === 'evidence' ? drawEvidence() : drawBrief();
    document.querySelectorAll('.company-tabs button').forEach(b => { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-selected', b.dataset.tab === tab); });
    if (tab === 'social') loadSocial(renderVersion);
    if (tab === 'github') { const s = document.getElementById('companyPeriod'); if (s) s.onclick = e => { const b = e.target.closest('button'); if (!b) return; C.state.companyPeriod = b.dataset.v; drawBody(); }; }
    if (tab === 'market') { bindAssetSearch(); const asset = selectedAssets[C.id] || MARKET_ASSETS[C.id], m = document.getElementById('marketMount'); if (asset && m) loadMarket(asset, m, renderVersion); }
    if (tab === 'brief' || tab === 'web') { const website = C.p.links.find(l => l.type === 'website'), m = document.getElementById('webMount'); if (website && m) loadWebsite(m, website.url, tab === 'brief', renderVersion); }
  }
  function render(context) {
    C = context; if (C.state.companyTab === 'engineering') C.state.companyTab = 'github'; C.state.companyTab = TABS.some(t => t[0] === C.state.companyTab) ? C.state.companyTab : 'brief'; C.state.companyPeriod ||= '90d'; C.state.marketDays ||= '30';
    const version = ++renderVersion;
    C.view.innerHTML = (C.state.companyTab === 'analyst' ? companyTabs() : projectHeader()) + '<div id="companyContent" class="company-content"></div>';
    document.querySelectorAll('.company-tabs button').forEach(b => b.onclick = () => { C.state.companyTab = b.dataset.tab; const h = location.hash.split('?')[0] + '?tab=' + b.dataset.tab; if (location.hash !== h && /^#\/project\//.test(location.hash)) { window.__ciKeepScroll = true; location.hash = h; } else render(context); });
    const exportButton = document.getElementById('exportResearch');
    if (exportButton) exportButton.onclick = exportResearch;
    drawBody(version);
  }
  window.CompanyDashboard = { render };
})();
