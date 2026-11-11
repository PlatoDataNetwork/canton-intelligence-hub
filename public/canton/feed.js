/* Canton Intelligence — Canton Signal Feed.
   Official registry news renders immediately; live web scans rotate through every
   registry company and persist locally so each visit builds on earlier scans. */
(() => {
  const CACHE_KEY = 'ci-canton-feed-v1';
  let C = null, root = null, controller = null;
  const state = { items: [], q: '', source: '', project: '', topic: '', time: '', selected: '', limit: 60, loading: false, error: '', cursor: 0, lastRefresh: 0, scanned: 0, total: 0 };
  const $ = (s, el = root) => el && el.querySelector(s);
  const esc = value => C.esc(value);
  const canon = url => { try { const u = new URL(url); u.hash = ''; u.search = ''; return u.href.replace(/\/$/, '').toLowerCase(); } catch { return String(url || '').toLowerCase(); } };
  const idFor = url => { let h = 2166136261; const s = canon(url); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return 'f' + (h >>> 0).toString(36); };
  const dateOf = item => Date.parse(item.published || item.age || '') || 0;
  const hostOf = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const kindLabel = item => item.origin === 'registry' ? ({ press_release: 'Press release', blog: 'Blog', news: 'News' }[item.kind] || 'Network update') : item.kind === 'news' ? 'News' : 'Web story';
  const topicOf = item => {
    const t = `${item.title} ${item.description}`.toLowerCase();
    if (/sec\b|regulat|commodity|compliance|legal|policy/.test(t)) return 'Regulation';
    if (/partner|collaborat|integrat|joins|adopt/.test(t)) return 'Partnerships';
    if (/hack|exploit|security|outage|vulnerab|risk/.test(t)) return 'Security';
    if (/fund|raise|invest|grant|valuation|acqui/.test(t)) return 'Funding';
    if (/launch|release|product|mainnet|pilot|deploy|upgrade|ship/.test(t)) return 'Product';
    return 'Ecosystem';
  };
  const staticItems = () => C.R.news.map(n => ({
    id: idFor(n.url), url: n.url, title: n.title, description: '', host: hostOf(n.url) || 'canton.network', favicon: '', age: n.published || '', published: n.published || '', kind: n.kind,
    projectIds: (n.projects || []).map(p => p.id), origin: 'registry', fetchedAt: n.fetched_at || '',
  }));
  const validLive = item => item && typeof item.url === 'string' && /^https:\/\//i.test(item.url) && typeof item.title === 'string' && item.title.trim();
  const normaliseLive = item => ({
    id: idFor(item.url), url: item.url, title: item.title.trim(), description: String(item.description || ''), host: String(item.host || hostOf(item.url)), favicon: String(item.favicon || ''), age: String(item.age || ''), published: String(item.age || ''),
    kind: item.kind === 'news' ? 'news' : 'web', projectIds: Array.isArray(item.projectIds) ? item.projectIds.filter(id => C.P[id]) : [], origin: 'live', fetchedAt: new Date().toISOString(),
  });
  function merge(items) {
    const map = new Map();
    items.filter(validLive).forEach(raw => {
      const item = raw.origin ? raw : normaliseLive(raw), key = canon(item.url), old = map.get(key);
      if (!old) { map.set(key, { ...item, id: idFor(item.url), projectIds: [...new Set(item.projectIds || [])] }); return; }
      map.set(key, { ...old, description: old.description.length >= (item.description || '').length ? old.description : item.description,
        age: old.age || item.age, published: old.published || item.published, favicon: old.favicon || item.favicon,
        projectIds: [...new Set([...(old.projectIds || []), ...(item.projectIds || [])])], origin: old.origin === 'registry' || item.origin === 'registry' ? 'registry' : 'live' });
    });
    return [...map.values()].sort((a, b) => dateOf(b) - dateOf(a) || a.title.localeCompare(b.title));
  }
  function readCache() {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (!cached) return [];
      state.cursor = Number(cached.cursor) || 0;
      state.lastRefresh = Number(cached.lastRefresh) || 0;
      state.scanned = Number(cached.scanned) || 0;
      state.total = Number(cached.total) || C.R.projects.length;
      return Array.isArray(cached.items) ? cached.items.filter(validLive).slice(0, 250) : [];
    } catch { return []; }
  }
  function saveCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ cursor: state.cursor, lastRefresh: state.lastRefresh, scanned: state.scanned, total: state.total, items: state.items.filter(i => i.origin === 'live').slice(0, 250) })); } catch { /* storage can be unavailable in private browsing */ }
  }
  function filtered() {
    const q = state.q.trim().toLowerCase(), now = Date.now(), span = { day: 864e5, week: 7 * 864e5, month: 30 * 864e5 }[state.time];
    return state.items.filter(item => {
      if (q && !`${item.title} ${item.description} ${item.host} ${(item.projectIds || []).map(id => C.P[id]?.name || '').join(' ')}`.toLowerCase().includes(q)) return false;
      if (state.source && item.host !== state.source) return false;
      if (state.project === '__network' && (item.projectIds || []).length) return false;
      if (state.project && state.project !== '__network' && !(item.projectIds || []).includes(state.project)) return false;
      if (state.topic && topicOf(item) !== state.topic) return false;
      if (span && (!dateOf(item) || now - dateOf(item) > span)) return false;
      return true;
    });
  }
  function formatDate(item, long = false) {
    const d = dateOf(item);
    if (!d) return item.origin === 'registry' ? 'Undated' : 'Recently indexed';
    return new Date(d).toLocaleDateString('en-US', long ? { month: 'long', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' });
  }
  function relative(item) {
    const d = dateOf(item); if (!d) return '';
    const hours = Math.max(0, Math.floor((Date.now() - d) / 36e5));
    if (hours < 1) return 'Just now'; if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24); return days < 31 ? `${days}d ago` : formatDate(item);
  }
  function projectChips(item, limit = 3, linked = true) {
    const ids = (item.projectIds || []).filter(id => C.P[id]);
    if (!ids.length) return '<span class="feed-network-chip">Canton Network</span>';
    return ids.slice(0, limit).map(id => linked
      ? `<a href="#/project/${encodeURIComponent(id)}" class="feed-project-chip">${esc(C.P[id].name)}</a>`
      : `<span class="feed-project-chip">${esc(C.P[id].name)}</span>`).join('') + (ids.length > limit ? `<span class="feed-more-projects">+${ids.length - limit}</span>` : '');
  }
  function detail(item) {
    if (!item) return '<div class="feed-detail-empty"><span class="feed-empty-mark">◎</span><h2>Select a signal</h2><p>Choose a headline to read its source snippet, registry matches and provenance.</p></div>';
    const projects = (item.projectIds || []).filter(id => C.P[id]);
    const summary = item.description || `This ${kindLabel(item).toLowerCase()} is indexed from the official Canton Network source stream. Open the original report for the complete announcement.`;
    const provenance = item.origin === 'registry' ? 'Official Canton Network registry index' : 'Live web scan, matched against the project registry';
    const first = projects[0];
    return `<article class="feed-story">
      <div class="feed-story-top"><span>CANTON SIGNAL FEED</span><span>${esc(formatDate(item, true))}</span></div>
      <h2>${esc(item.title)}</h2>
      <div class="feed-story-byline"><span class="feed-source-dot"></span><b>${esc(item.host)}</b><span>·</span><span>${esc(kindLabel(item))}</span><span>·</span><span>${esc(relative(item) || 'Source date unavailable')}</span></div>
      <p class="feed-summary">${esc(summary)}</p>
      <div class="feed-story-actions"><a class="action-btn primary" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Read original ↗</a>${first ? `<button type="button" class="action-btn" data-feed-analyse="${esc(first)}">Analyse ${esc(C.P[first].name)}</button>` : ''}</div>
      <section class="feed-context"><h3>Signal context</h3><dl><div><dt>Topic</dt><dd>${esc(topicOf(item))}</dd></div><div><dt>Provenance</dt><dd>${esc(provenance)}</dd></div><div><dt>Registry relevance</dt><dd>${projects.length ? `${projects.length} matched ${projects.length === 1 ? 'company' : 'companies'}` : 'Canton Network — network-wide story'}</dd></div></dl></section>
      <section class="feed-related"><h3>${projects.length ? 'Related registry projects' : 'Scope'}</h3><div>${projectChips(item, 12)}</div></section>
      <p class="feed-source-note">${item.description ? 'The summary above is the source-provided snippet, not an AI-written conclusion.' : 'The registry index does not duplicate the article body; use the original source for the full report.'} Reporting remains with the original publisher.</p>
    </article>`;
  }
  function listItem(item) {
    return `<button type="button" class="feed-item ${state.selected === item.id ? 'on' : ''}" data-feed-id="${esc(item.id)}" aria-pressed="${state.selected === item.id}">
      <span class="feed-item-meta"><time>${esc(formatDate(item))}</time><b>${esc(item.host)}</b><i>${esc(topicOf(item))}</i></span>
      <span class="feed-item-title">${esc(item.title)}</span>
      ${item.description ? `<span class="feed-item-desc">${esc(item.description)}</span>` : ''}
      <span class="feed-item-projects">${projectChips(item, 2, false)}</span>
    </button>`;
  }
  function paint() {
    if (!root || !root.isConnected) return;
    const rows = filtered();
    if (!rows.some(i => i.id === state.selected)) state.selected = rows[0]?.id || '';
    const selected = rows.find(i => i.id === state.selected) || null;
    $('#feedCount').textContent = `${rows.length} of ${state.items.length} stories · showing ${Math.min(state.limit, rows.length)}`;
    $('#feedList').innerHTML = rows.length ? rows.slice(0, state.limit).map(listItem).join('') + (rows.length > state.limit ? `<button type="button" class="feed-show-more" data-feed-more>Show ${Math.min(60, rows.length - state.limit)} more stories</button>` : '') : '<div class="feed-no-results"><h3>No signals match these filters</h3><p>Try a wider time range or clear the company and topic filters.</p><button type="button" class="action-btn" data-feed-clear>Clear filters</button></div>';
    $('#feedDetail').innerHTML = detail(selected);
    const ticker = rows.slice(0, 12);
    $('#feedTicker').innerHTML = `<span class="feed-ticker-label">LATEST SIGNALS</span><div>${ticker.map(i => `<button type="button" data-feed-id="${esc(i.id)}">${esc(i.title)}</button>`).join('<i>◆</i>') || '<span>No matching headlines</span>'}</div>`;
    paintChrome();
  }
  function paintChrome() {
    if (!root) return;
    const live = $('#feedLive'), button = $('#feedRefresh'), notice = $('#feedNotice');
    live.classList.toggle('scanning', state.loading);
    live.innerHTML = `<i></i>${state.loading ? 'SCANNING' : 'LIVE'}`;
    button.disabled = state.loading;
    button.innerHTML = state.loading ? '<span class="feed-mini-spin"></span>Scanning registry…' : '<span aria-hidden="true">↻</span> Refresh feed';
    notice.hidden = !state.error;
    notice.textContent = state.error;
    $('#feedCoverage').textContent = state.scanned ? `Last live scan: ${state.scanned} of ${state.total || C.R.projects.length} registry companies · every refresh advances through the full registry` : `${C.R.projects.length} registry companies in the live-scan rotation · ${C.R.news.length} official stories indexed`;
  }
  function syncOptions() {
    const sources = [...new Set(state.items.map(i => i.host).filter(Boolean))].sort();
    const projectIds = [...new Set(state.items.flatMap(i => i.projectIds || []))].filter(id => C.P[id]).sort((a, b) => C.P[a].name.localeCompare(C.P[b].name));
    if (state.source && !sources.includes(state.source)) state.source = '';
    if (state.project && state.project !== '__network' && !projectIds.includes(state.project)) state.project = '';
    $('#feedSource').innerHTML = '<option value="">All sources</option>' + sources.map(s => `<option value="${esc(s)}"${s === state.source ? ' selected' : ''}>${esc(s)}</option>`).join('');
    $('#feedProject').innerHTML = '<option value="">All Canton & registry companies</option><option value="__network">Canton Network only</option>' + projectIds.map(id => `<option value="${esc(id)}"${id === state.project ? ' selected' : ''}>${esc(C.P[id].name)}</option>`).join('');
  }
  async function refresh() {
    if (state.loading || !root) return;
    state.loading = true; state.error = ''; paintChrome();
    controller = new AbortController();
    try {
      const response = await fetch('/api/public/canton-feed', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
        body: JSON.stringify({ cursor: state.cursor, projects: C.R.projects.map(p => ({ id: p.id, name: p.name, website: p.website || '' })) }) });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Live news search could not be reached.');
      const live = (Array.isArray(data?.items) ? data.items : []).filter(validLive).map(normaliseLive);
      state.items = merge([...staticItems(), ...state.items.filter(i => i.origin === 'live'), ...live]);
      state.cursor = Number(data?.meta?.nextCursor) || 0;
      state.scanned = Array.isArray(data?.meta?.scannedProjects) ? data.meta.scannedProjects.length : 0;
      state.total = Number(data?.meta?.totalProjects) || C.R.projects.length;
      state.lastRefresh = Date.now();
      state.error = data?.meta?.failed ? `${data.meta.failed} search ${data.meta.failed === 1 ? 'source' : 'sources'} did not respond; all other results were kept.` : live.length ? '' : 'No new matched stories in this scan. Earlier stories and official registry news remain available.';
      saveCache(); syncOptions(); paint();
    } catch (error) {
      if (error?.name !== 'AbortError') { state.error = error.message || 'Live refresh failed. Official registry stories remain available.'; paintChrome(); }
    } finally { state.loading = false; controller = null; paintChrome(); }
  }
  function bind() {
    $('#feedSearch').addEventListener('input', e => { state.q = e.target.value; state.limit = 60; paint(); });
    [['feedSource', 'source'], ['feedProject', 'project'], ['feedTopic', 'topic'], ['feedTime', 'time']].forEach(([id, key]) => $('#' + id).addEventListener('change', e => { state[key] = e.target.value; state.limit = 60; paint(); }));
    root.addEventListener('click', e => {
      const story = e.target.closest('[data-feed-id]');
      if (story) { state.selected = story.dataset.feedId; paint(); if (window.innerWidth < 900) $('#feedDetail').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (e.target.closest('[data-feed-more]')) { state.limit += 60; paint(); return; }
      if (e.target.closest('[data-feed-clear]')) { state.q = ''; state.source = ''; state.project = ''; state.topic = ''; state.time = ''; $('#feedSearch').value = ''; $('#feedSource').value = ''; $('#feedProject').value = ''; $('#feedTopic').value = ''; $('#feedTime').value = ''; paint(); return; }
      if (e.target.closest('#feedRefresh')) { refresh(); return; }
      const analyse = e.target.closest('[data-feed-analyse]');
      if (analyse) location.hash = `#/project/${encodeURIComponent(analyse.dataset.feedAnalyse)}?tab=analyst&new=1`;
    });
  }
  function render(context) {
    destroy(); C = context; root = C.view;
    const cached = state.items.some(i => i.origin === 'live') ? state.items.filter(i => i.origin === 'live') : readCache();
    state.total = state.total || C.R.projects.length;
    state.items = merge([...staticItems(), ...cached]);
    root.innerHTML = `<section class="feed-page">
      <header class="feed-head"><div><div class="eyebrow">Research signals</div><h1>Canton Signal Feed</h1><p class="lede">Network and registry-company intelligence, discovered from official sites and the live web.</p></div><div class="feed-head-actions"><span class="feed-live" id="feedLive"><i></i>LIVE</span><button type="button" class="action-btn" id="feedRefresh"><span aria-hidden="true">↻</span> Refresh feed</button></div></header>
      <div class="feed-provenance"><span id="feedCoverage"></span><span>Only Canton Network and project-registry matches are included.</span></div>
      <div class="feed-notice" id="feedNotice" role="status" hidden></div>
      <div class="feed-workspace">
        <section class="feed-stream" aria-label="Signal headlines"><div class="feed-controls"><label class="feed-search"><span aria-hidden="true">⌕</span><input type="search" id="feedSearch" placeholder="Search headlines, companies or sources" value="${esc(state.q)}" aria-label="Search signal headlines"></label><div class="feed-filter-grid"><select id="feedSource" aria-label="Filter by source"></select><select id="feedProject" aria-label="Filter by registry company"></select><select id="feedTopic" aria-label="Filter by topic"><option value="">All topics</option>${['Ecosystem', 'Product', 'Partnerships', 'Funding', 'Regulation', 'Security'].map(t => `<option value="${t}"${state.topic === t ? ' selected' : ''}>${t}</option>`).join('')}</select><select id="feedTime" aria-label="Filter by time"><option value="">Any time</option><option value="day"${state.time === 'day' ? ' selected' : ''}>Last 24 hours</option><option value="week"${state.time === 'week' ? ' selected' : ''}>Last 7 days</option><option value="month"${state.time === 'month' ? ' selected' : ''}>Last 30 days</option></select></div><div class="feed-count" id="feedCount" aria-live="polite"></div></div><div class="feed-list" id="feedList"></div></section>
        <aside class="feed-detail" id="feedDetail" aria-label="Selected signal"></aside>
      </div>
      <div class="feed-ticker" id="feedTicker"></div>
    </section>`;
    syncOptions(); $('#feedSearch').value = state.q; $('#feedSource').value = state.source; $('#feedProject').value = state.project;
    bind(); paint();
    if (Date.now() - state.lastRefresh > 10 * 60 * 1000) refresh();
  }
  function destroy() { if (controller) controller.abort(); controller = null; state.loading = false; root = null; }
  window.CantonFeed = { render, destroy };
})();
