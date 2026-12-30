var safeHref = function (u) { var s = String(u == null ? '' : u).trim(); if (!s) return ''; if (/^(#|\/(?!\/)|\.\/|\?)/.test(s)) return s; try { var x = new URL(s, location.href); return ['http:', 'https:', 'mailto:'].indexOf(x.protocol) >= 0 ? s : ''; } catch (e) { return ''; } };
/* Canton Signals — Canton Signal Feed.
   Official registry news renders immediately; live web scans rotate through every
   registry company and persist locally so each visit builds on earlier scans. */
(() => {
  /* Shared page header (src/components/site/page-head-html.ts installs window.CantonPageHead). */
  const pageHead = (o) => window.CantonPageHead ? window.CantonPageHead(o) : '<div class="site-page-head page-head-inset"><div class="site-eyebrow">' + o.eyebrow + '</div><h1 class="site-h1 text-left"><span class="page-heading-primary">' + o.primary + '</span>' + (o.secondary ? '<br><span class="page-heading-secondary">' + o.secondary + '</span>' : '') + '</h1>' + (o.lede ? '<p class="site-page-lede">' + o.lede + '</p>' : '') + '</div>';
  /* canton.w3ai.io (Vercel) has no backend keys, so stories come from the Lovable deployment there. */
  const API_BASE = /(^|\.)w3ai\.io$/.test(location.hostname) ? 'https://project--0010867a-6723-40dc-979c-6835a3042bf7.lovable.app' : '';
  const ARTICLE_API = /(^|\.)w3ai\.io$/.test(location.hostname) ? 'https://project--0010867a-6723-40dc-979c-6835a3042bf7.lovable.app/api/public/canton-article' : '/api/public/canton-article';
  const CACHE_KEY = 'ci-canton-feed-ready-v2', ARTICLE_CACHE_KEY = 'ci-canton-articles-ready-v3', VIEW_KEY = 'ci-canton-feed-view';
  let C = null, root = null, controller = null, articleController = null, articleFor = '';
  let newsFor = '', newsShown = '', prefetchTimer = 0;
  const newsCache = new Map(), newsPending = new Map();
  /* One paid You.com search per headline fetches NEWS_FETCH results; the rail queues up to NEWS_QUEUE of
     what survives de-duplication and shows NEWS_PER_PAGE at a time. Paging is client-side, so turning a
     page costs nothing. newsPages remembers the page per query. The numbers match TAO's rail, so every
     instance queues and pages the same way. */
  const NEWS_FETCH = 100, NEWS_QUEUE = 100, NEWS_PER_PAGE = 10;
  const newsPages = new Map();
  // Layout choice (cards or list) survives visits; a blocked storage read just keeps the default.
  const readView = () => { try { return localStorage.getItem(VIEW_KEY) === 'card' ? 'card' : 'list'; } catch { return 'list'; } };
  const state = { synced: false, items: [], q: '', source: '', pub: '', project: '', topic: '', cat: '', ver: '', imp: '', time: '', selected: '', limit: 60, loading: false, error: '', cursor: 0, lastRefresh: 0, scanned: 0, total: 0, article: null, articleLoading: false, articleError: '', view: readView() };
  const $ = (s, el = root) => el && el.querySelector(s);
  // Backticks are escaped too, so a value is safe in any attribute.
  const esc = value => C.esc(value).replace(/`/g, '&#96;');
  /* Inline SVG so the refresh mark never depends on a system glyph fallback. */
  const REFRESH_ICON = '<svg class="feed-refresh-icon" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="21 4 21 10 15 10"></polyline><path d="M19.06 14.5a8 8 0 1 1-1.88-8.31L21 10"></path></svg>';
  const EXPAND_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>';
  const COLLAPSE_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"></polyline><polyline points="20 10 14 10 14 4"></polyline><line x1="14" y1="10" x2="21" y2="3"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>';
  const NEWS_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"></path></svg>';
  const CARD_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="3" width="7" height="7" rx="1"></rect><rect x="3" y="14" width="7" height="7" rx="1"></rect><rect x="14" y="14" width="7" height="7" rx="1"></rect></svg>';
  const LIST_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>';
  let fullView = false;
  const fullBtn = () => `<button type="button" class="feed-full-btn" data-feed-full aria-label="${fullView ? 'Exit full screen' : 'Open signal in full screen'}" title="${fullView ? 'Exit full screen (Esc)' : 'Open in full screen'}">${fullView ? COLLAPSE_ICON : EXPAND_ICON}</button>`;
  const BACK_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>';
  const CLOSE_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
  const SOURCE_VALUES = ['gen:infiniti', 'type:web', 'type:github', 'host:canton.network'];
  const SOURCE_ALIASES = { infiniti: 'gen:infiniti', signals: 'gen:infiniti', 'canton-signals': 'gen:infiniti', web: 'type:web', news: 'type:web', github: 'type:github', canton: 'host:canton.network', 'canton.network': 'host:canton.network' };
  /* The list opens on All sources. A link may still name one: ?source=infiniti (or web, github, canton). */
  const sourceFromLink = () => { try { const v = (new URLSearchParams(location.search).get('source') || '').trim().toLowerCase(); return SOURCE_VALUES.includes(v) ? v : (SOURCE_ALIASES[v] || ''); } catch { return ''; } };
  /* Card and list summaries are plain text. GitHub release notes arrive as markdown (fences, headings,
     links, tables); only their words are shown. */
  const plainText = value => String(value == null ? '' : value)
    .replace(/\r\n?/g, '\n')
    .replace(/```[^\n`]*\n?([\s\S]*?)(```|$)/g, ' $1 ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/?[a-z][^>\n]*>/gi, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\((?:[^()]|\([^)]*\))*\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/^\s{0,3}\[[^\]]+\]:\s*\S+.*$/gm, ' ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>+\s?/gm, '')
    .replace(/^\s*\|?[\s:|-]*-{3,}[\s:|-]*$/gm, ' ')
    .replace(/^\s{0,3}(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/gm, '')
    .replace(/^\s*([-*_])(?:\s*\1){2,}\s*$/gm, ' ')
    .replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, '$2')
    .replace(/(^|[\s(])([*_])(?=\S)([^*_\n]*?\S)\2(?=[\s).,;:!?]|$)/g, '$1$3')
    .replace(/~~(?=\S)([\s\S]*?\S)~~/g, '$1')
    .replace(/`+([^`\n]*)`+/g, '$1')
    .replace(/\s*\|\s*/g, ' ')
    .replace(/\s+/g, ' ').trim();
  const summaryOf = item => plainText(item.description);
  const reduceMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let fullTimer = 0;
  /* Translation. Google's page translator translates what is on the page when it runs and never
     what is written afterwards. So while a language is selected the translator waits until the
     list, the story and its article are on screen (C.ready), and from then on the page is not
     redrawn: a story opens as an ordinary page load of its own address, a filter change reloads
     the list with the same settings, and new stories wait behind a "new signals" button.
     Without a language, everything stays instant and in place. */
  const NAV_KEY = 'ci-canton-feed-nav-v2';
  const translating = () => { const m = document.cookie.match(/(?:^|;\s*)googtrans=\/[^/]*\/([^;]+)/); return (!!m && decodeURIComponent(m[1]) !== 'en') || /translated-(ltr|rtl)/.test(document.documentElement.className); };
  let frozen = false, readySent = false, readyTimer = 0, registryReady = false, archiveLoaded = false, archiveJob = null, frozenTop = 0, restoreScroll = null;
  let lastListSig = '', detailFor = null, tickerSig = '', chromeSig = '';
  // The full archive is only needed for search, other filters and older pages; the first view reads recent stories.
  const needsArchive = () => !!(state.q || state.source || state.pub || state.project || state.topic || state.cat || state.ver || state.time || state.limit > 60);
  function ensureArchive() {
    if (archiveLoaded) return Promise.resolve();
    if (!archiveJob) archiveJob = loadSynced(false).finally(() => { archiveJob = null; });
    return archiveJob;
  }
  function markReady(why = 'content') {
    if (readySent || !root) return;
    readySent = true; clearTimeout(readyTimer);
    root.dataset.feedReady = why;
    if (translating()) { frozen = true; frozenTop = state.items.reduce((m, i) => Math.max(m, dateOf(i)), 0); }
    try { if (C.ready) C.ready(); } catch { /* the translator also has its own deadline */ }
    if (!frozen && !archiveLoaded) setTimeout(() => { if (root) ensureArchive(); }, 4000);
  }
  function checkReady() {
    if (readySent || !root || !state.synced || wantSlug) return;
    if (!registryReady && !C.R.projects.length) return;
    if (needsArchive() && !archiveLoaded) return;
    if (state.selected && state.articleLoading) return;
    markReady();
  }
  function noteFresh() {
    const el = $('#feedFresh'); if (!el) return;
    const n = filtered().filter(i => dateOf(i) > frozenTop).length;
    el.hidden = !n;
    if (n) el.innerHTML = `<button type="button" class="feed-fresh-btn" data-feed-reload>${REFRESH_ICON}<span>${n} new signal${n === 1 ? '' : 's'}</span></button>`;
  }
  function saveNav(extra) {
    const list = $('#feedList');
    try { sessionStorage.setItem(NAV_KEY, JSON.stringify({ q: state.q, source: state.source, pub: state.pub, project: state.project, topic: state.topic, cat: state.cat, ver: state.ver, time: state.time, limit: state.limit, view: state.view, list: list ? list.scrollTop : 0, y: window.scrollY, ...extra })); } catch { /* the reload still works, from the top */ }
  }
  function readNav() {
    try { const v = JSON.parse(sessionStorage.getItem(NAV_KEY) || 'null'); sessionStorage.removeItem(NAV_KEY); return v && typeof v === 'object' ? v : null; } catch { return null; }
  }
  const storyHref = item => (C.href ? C.href(`feed/${slugOf(item)}/`) : `#/feed/${slugOf(item)}/`);
  const listHref = () => (C.href ? C.href('feed') : '#/feed');
  // Translated page: a story is its own page load, so the translator sees it whole.
  function openStory(item) { saveNav(); location.assign(storyHref(item)); }
  // Translated page: a different list is a fresh page load of the list, with the same settings.
  function reloadList(extra) { saveNav(extra); const href = listHref(); if (location.pathname + location.search + location.hash === href) location.reload(); else location.assign(href); }
  /* Full screen is a short two-step move: the list and story fade out, the layout
     changes while nothing is visible, then the story rises in and the web results
     slide in from the right. The search was already started when the story was
     picked, so the results are usually there by the time the rail arrives. */
  function setFull(on) {
    if (on === fullView) return;
    const d = $('#feedDetail'), ws = $('.feed-workspace');
    const selected = state.items.find(i => i.id === state.selected);
    if (on) prefetchNews(selected);
    clearTimeout(fullTimer);
    const swap = () => {
      fullView = on;
      if (!d || !ws) return;
      ws.classList.remove('feed-leaving');
      d.classList.toggle('feed-detail-full', on);
      const b = $('[data-feed-full]'); if (b) b.outerHTML = fullBtn();
      ws.classList.add(on ? 'feed-entering-full' : 'feed-entering-split');
      if (on) { d.scrollTop = 0; loadNews(selected); }
      else {
        newsFor = '';
        // Back on the list, the story just read stays in view and highlighted.
        const row = state.selected && root.querySelector(`.feed-item[data-feed-id="${CSS.escape(state.selected)}"]`);
        if (row) row.scrollIntoView({ block: 'nearest' });
      }
      fullTimer = setTimeout(() => ws.classList.remove('feed-entering-full', 'feed-entering-split'), 560);
    };
    if (!ws || reduceMotion()) { swap(); return; }
    ws.classList.add('feed-leaving');
    fullTimer = setTimeout(swap, 150);
  }

  const onKey = e => { if (e.key === 'Escape' && fullView) setFull(false); };
  const canon = url => { try { const u = new URL(url); u.hash = ''; u.search = ''; return u.href.replace(/\/$/, '').toLowerCase(); } catch { return String(url || '').toLowerCase(); } };
  const idFor = url => { let h = 2166136261; const s = canon(url); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return 'f' + (h >>> 0).toString(36); };
  const dateOf = item => Date.parse(item.published || item.age || '') || 0;
  const hostOf = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
  // Capitalize the first letter, plus any letter that follows a digit ("21shares" -> "21Shares"),
  // while leaving brand-internal casing alone ("BitGo", "BNY", "ACME").
  const capLabel = value => value.replace(/(^|[0-9])([a-z])/g, (m, p, c) => p + c.toUpperCase());
  const isInfiniti = item => item.kind === 'muse' || !!(item.meta && (item.meta.generator === 'infiniti' || item.meta.generator === 'canton-signals'));
  const kindLabel = item => isInfiniti(item) ? 'Infiniti Briefing' : item.kind === 'muse' ? 'Signal briefing' : item.kind === 'github' ? 'GitHub activity' : item.origin === 'registry' ? ({ press_release: 'Press release', blog: 'Blog', news: 'News' }[item.kind] || 'Network update') : item.kind === 'news' ? 'News' : 'Web signal';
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
    kind: item.kind === 'news' ? 'news' : 'web', projectIds: Array.isArray(item.projectIds) ? item.projectIds.slice() : [], origin: 'live', fetchedAt: new Date().toISOString(),
  });
  const expandSynced = (row, columns) => {
    if (!Array.isArray(row)) return row;
    const expanded = {};
    (Array.isArray(columns) ? columns : ['id', 'url', 'title', 'description', 'host', 'source_type', 'project_ids', 'published_at', 'fetched_at', 'meta']).forEach((key, index) => { expanded[key] = row[index]; });
    return expanded;
  };
  const normaliseSynced = row => ({
    id: row.source_type === 'github' ? row.id : idFor(row.url), url: row.url, title: String(row.title || '').trim(), description: String(row.description || ''), host: String(row.host || hostOf(row.url)), favicon: String(row.meta?.favicon || ''),
    age: row.published_at || '', published: row.published_at || '', kind: row.source_type === 'muse' ? 'muse' : row.source_type === 'news' ? 'news' : row.source_type === 'github' ? 'github' : 'web', sourceType: row.source_type === 'github' ? 'github' : 'web',
    projectIds: Array.isArray(row.project_ids) ? row.project_ids.slice() : [], origin: 'live', fetchedAt: row.fetched_at || '', repo: row.meta?.repo || '', meta: row.meta || null,
  });
  const intelOf = item => (item.meta && item.meta.generator === 'infiniti' && item.meta.intel) || null;
  const srcName = item => { if (isInfiniti(item)) return 'Infiniti'; const id = (item.projectIds || [])[0]; return (id && C.P[id] && C.P[id].name) || item.host || 'Source'; };
  // The publication an article originated from: the name the feed recorded, else its host.
  const pubOf = item => {
    const meta = item.meta || {};
    const lead = (meta.source_links || []).find(l => l && l.url);
    return String(meta.source_name || (lead && lead.source) || item.host || srcName(item)).trim();
  };
  // Original-publisher attribution: prefer the source Muse supplied, else the feed host.
  function attrOf(item) {
    const meta = item.meta || {};
    const links = (meta.source_links || []).filter(l => l && l.url);
    const lead = links[0];
    const sourceName = pubOf(item);
    const sourceUrl = meta.source_url || (lead && lead.url) || null;
    let publisherHost = item.host;
    if (sourceUrl) { try { publisherHost = new URL(sourceUrl).host; } catch (e) {} }
    const publisherLabel = item.kind === 'muse' && links.length ? sourceName : publisherHost;
    return { sourceName, sourceUrl, publisherHost, publisherLabel, links };
  }
  // A linked story newer than the cached list: fetch just that one so it opens without waiting for the whole feed.
  // One request per story returns the signal and its stored article together. canton.w3ai.io serves
  // it itself, so the full text arrives with the page instead of from a second request afterwards.
  const storyJobs = new Map();
  function fetchStory(slug) {
    if (!slug) return Promise.resolve(null);
    if (storyJobs.has(slug)) return storyJobs.get(slug);
    // The page starts the request for a linked story before this script has loaded; reuse it.
    const early = window.__cantonStory && window.__cantonStory.slug === slug ? window.__cantonStory.response : null;
    if (early) window.__cantonStory = null;
    const ask = () => fetch('/api/public/feed-story?slug=' + encodeURIComponent(slug));
    const job = (async () => {
      let response = (early && await early.catch(() => null)) || await ask();
      if (response.status >= 500) { await new Promise((r) => setTimeout(r, 1500)); response = await ask(); }
      const data = response.ok ? await response.json().catch(() => null) : null;
      if (data?.article?.markdown) { data.article = { ...data.article, sourceUrl: data.article.sourceUrl || data.item?.url }; cacheArticle(data.article); }
      return data;
    })().catch(() => null);
    storyJobs.set(slug, job);
    job.then((d) => { if (!d) storyJobs.delete(slug); });
    return job;
  }
  // The stored article for a list item: the story request first; official registry news has no
  // story row, so only that falls back to the article endpoint.
  async function fetchArticle(item, signal) {
    const story = await fetchStory(slugOf(item));
    if (story?.article?.markdown) return story.article;
    const response = await fetch(ARTICLE_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal, body: JSON.stringify({ url: item.url }) });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error((typeof data?.error === 'string' ? data.error : data?.error?.message) || 'The article source could not be retrieved.');
    if (!data?.article?.markdown) throw new Error('The source returned no readable article text.');
    cacheArticle(data.article);
    return data.article;
  }
  async function loadLinked(slug) {
    try {
      const data = await fetchStory(slug);
      if (!data?.item || wantSlug !== slug) return;
      const row = normaliseSynced(data.item);
      if (!validLive(row)) return;
      state.items = merge([...state.items, row]);
      if (root) { syncOptions(); paint(); }
    } catch { /* full feed still loading */ }
  }
  async function loadSynced(updates = false) {
    try {
      const response = await fetch(API_BASE + '/api/public/feed-items' + (updates ? '?updates=1' : '?all=1&compact=1'), { signal: AbortSignal.timeout(updates ? 10000 : 60000) });
      const data = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(data?.items)) return;
      if (Array.isArray(data.githubProjects)) C.GH_PROJECTS = data.githubProjects;
      const rows = data.items.map(row => normaliseSynced(expandSynced(row, data.columns))).filter(validLive);
      state.items = merge([...rows, ...state.items]); state.synced = true; saveCache();
      if (!updates) archiveLoaded = true;
      if (root) { if (frozen) noteFresh(); else { syncOptions(); paint(); } }
    } catch { /* registry stories remain */ } finally { if (!state.synced && root) { state.synced = true; if (!frozen) paint(); } if (root) checkReady(); }
  }
  function merge(items) {
    const map = new Map();
    items.filter(validLive).forEach(raw => {
      const item = raw.origin ? raw : normaliseLive(raw), key = item.kind === 'github' ? item.id : canon(item.url), old = map.get(key);
      if (!old) { map.set(key, { ...item, id: item.kind === 'github' ? item.id : idFor(item.url), projectIds: [...new Set(item.projectIds || [])] }); return; }
      map.set(key, { ...old, description: old.description.length >= (item.description || '').length ? old.description : item.description,
        age: dateOf(item) >= dateOf(old) ? item.age : old.age, published: dateOf(item) >= dateOf(old) ? item.published : old.published, favicon: old.favicon || item.favicon,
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
      state.total = Math.max(Number(cached.total) || 0, C.R.projects.length);
      return Array.isArray(cached.items) ? cached.items.filter(validLive).slice(0, 250) : [];
    } catch { return []; }
  }
  function saveCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ cursor: state.cursor, lastRefresh: state.lastRefresh, scanned: state.scanned, total: state.total, items: [...state.items.filter(isInfiniti).slice(0, 120), ...state.items.filter(i => !isInfiniti(i)).slice(0, 80)] })); } catch { /* storage can be unavailable in private browsing */ }
  }
  function articleStore() {
    try { const value = JSON.parse(localStorage.getItem(ARTICLE_CACHE_KEY) || '{}'); return value && typeof value === 'object' ? value : {}; } catch { return {}; }
  }
  function cachedArticle(url) {
    const entry = articleStore()[canon(url)];
    if (!entry || !entry.article?.markdown || Date.now() - Number(entry.savedAt) > 864e5) return null;
    return entry.article;
  }
  function cacheArticle(article) {
    try {
      const store = articleStore();
      store[canon(article.sourceUrl)] = { savedAt: Date.now(), article };
      const keep = Object.entries(store).sort((a, b) => Number(b[1].savedAt) - Number(a[1].savedAt)).slice(0, 4);
      localStorage.setItem(ARTICLE_CACHE_KEY, JSON.stringify(Object.fromEntries(keep)));
    } catch { /* large articles and private browsing can exceed storage limits */ }
  }
  // Turn bare web addresses into links, skipping URLs already inside tags. Input is escaped text.
  function linkifyUrls(html) {
    return String(html).split(/(<[^>]+>)/g).map(part => part.startsWith('<') ? part : part.replace(/(?:https?:\/\/|www\.)(?:(?!&(?:quot|lt|gt|#96);)[^\s<`\uE000\uE001])+/g, (m) => {
      const trail = (m.match(/(?:&#39;|&amp;|[.,;:!?)\]])+$/) || [''])[0];
      const url = m.slice(0, m.length - trail.length);
      const href = articleHref(unesc(url.startsWith('www.') ? 'https://' + url : url), true);
      return href ? `<a href="${esc(href)}" target="_blank" rel="nofollow noopener noreferrer">${url}</a>${trail}` : m;
    })).join('');
  }
  const unesc = value => value.replace(/&(amp|lt|gt|quot|#39|#96);/g, (m, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", '#96': '`' }[k]));
  /* The only addresses an article may use: http(s), plus mailto and this site's own pages for links.
     Anything else (javascript:, data:, control characters, encoded schemes) returns '' and stays text. */
  function articleHref(raw, webOnly) {
    if (/[\u0000-\u0020\u007f-\u009f\\]/.test(raw)) return '';
    try {
      if (/^https?:\/\//i.test(raw)) return /^https?:$/.test(new URL(raw).protocol) ? raw : '';
      if (webOnly) return '';
      if (/^mailto:[^@:]+@[^@]+$/i.test(raw)) return new URL(raw).protocol === 'mailto:' ? raw : '';
      if (/^(?:\/(?!\/)|#|\?|\.\/)/.test(raw)) return new URL(raw, location.origin).origin === location.origin ? raw : '';
    } catch { /* not an address */ }
    return '';
  }
  const TARGET = /\]\(([^\s)]+)(?:\s+"[^\n]*?")?\)/y, TOKEN_LIMIT = 2000;
  function targetAt(text, at) { TARGET.lastIndex = at; const m = TARGET.exec(text); return m && { url: m[1], end: TARGET.lastIndex }; }
  // ![description](address): brackets inside the description, a link included, are part of its text.
  function imageAt(text, i) {
    const first = text.indexOf(']', i + 2); if (first < 0) return null;
    for (let j = i + 2, depth = 0; j < text.length && j < i + TOKEN_LIMIT; j++) {
      if (text[j] === '[') depth++;
      else if (text[j] === ']' && !depth--) { const t = targetAt(text, j); if (t) return { ...t, alt: text.slice(i + 2, j) }; break; }
    }
    const t = targetAt(text, first); return t && { ...t, alt: text.slice(i + 2, first) };
  }
  // [label](address): the label may hold images.
  function linkAt(text, i, image) {
    if (text.indexOf(']', i + 1) < 0) return null;
    for (let j = i + 1; j < text.length && j < i + TOKEN_LIMIT; j++) {
      if (text[j] === '!' && text[j + 1] === '[') { const img = image(j); if (img) { j = img.end - 1; continue; } }
      if (text[j] === ']') { const t = j > i + 1 && targetAt(text, j); return t ? { ...t, label: text.slice(i + 1, j) } : null; }
    }
    return null;
  }
  /* Images and links are cut out of the raw text in one pass, built from escaped parts and put back
     at the very end, so markup already produced is never read as markdown again. */
  function inlineMarkdown(value, inLink) {
    const text = String(value == null ? '' : value).replace(/[\uE000\uE001]/g, ''), built = [], images = new Map();
    const image = i => {
      if (!images.has(i)) { const t = imageAt(text, i); images.set(i, t && articleHref(t.url, true) ? t : null); }
      return images.get(i);
    };
    const keep = html => { built.push(html); return `\uE000${built.length - 1}\uE001`; };
    let rest = '', from = 0;
    for (let i = text.indexOf('['); i >= 0; i = text.indexOf('[', Math.max(i + 1, from))) {
      const img = i > from && text[i - 1] === '!' ? image(i - 1) : null;
      const link = img || inLink ? null : linkAt(text, i, image), href = link && articleHref(link.url);
      if (img) { rest += text.slice(from, i - 1) + keep(`<img src="${esc(img.url)}" alt="${esc(img.alt)}" loading="lazy" referrerpolicy="no-referrer">`); from = img.end; }
      else if (href) {
        const away = /^https?:/i.test(href) ? ' target="_blank" rel="nofollow noopener noreferrer"' : '';
        rest += text.slice(from, i) + keep(`<a href="${esc(href)}"${away}>${inlineMarkdown(link.label, true)}</a>`); from = link.end;
      }
    }
    let html = C.esc(rest + text.slice(from));
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
    if (!inLink) html = linkifyUrls(html);
    return html.replace(/\uE000(\d+)\uE001/g, (m, n) => built[n]);
  }
  function renderMarkdown(markdown, articleTitle) {
    const lines = String(markdown || '').replace(/\r/g, '').split('\n'), out = [];
    let paragraph = [], items = [], listType = '', code = [], inCode = false, seenContent = false;
    const flushParagraph = () => { if (paragraph.length) { out.push(`<p>${inlineMarkdown(paragraph.join(' '))}</p>`); paragraph = []; seenContent = true; } };
    const flushList = () => { if (items.length) { out.push(`<${listType}>${items.map(item => `<li>${inlineMarkdown(item)}</li>`).join('')}</${listType}>`); items = []; listType = ''; seenContent = true; } };
    const cleanTitle = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    for (const line of lines) {
      if (/^(\*\*)?Original sources:/i.test(line.trim())) continue;
      if (/^#{1,6}\s+Keep Reading\b/i.test(line.trim()) || /^(?:#{1,6}\s+|\*\*)Stay connected with .*Subscribe/i.test(line.trim())) break;
      if (/^#{1,6}\s+Share this article\b/i.test(line.trim()) || /^\s*[-*+]\s+\[Share via /i.test(line)) continue;
      if (/^\s*```/.test(line)) {
        flushParagraph(); flushList();
        if (inCode) { out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`); code = []; seenContent = true; }
        inCode = !inCode; continue;
      }
      if (inCode) { code.push(line); continue; }
      if (!line.trim()) { flushParagraph(); flushList(); continue; }
      const heading = line.match(/^(#{1,6})\s+(.+)$/);
      if (heading) {
        flushParagraph(); flushList();
        const level = Math.min(4, heading[1].length + 1), duplicate = cleanTitle(heading[2]) === cleanTitle(articleTitle);
        if (!duplicate) { out.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`); seenContent = true; }
        continue;
      }
      const unordered = line.match(/^\s*[-*+]\s+(.+)$/), ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);
      if (unordered || ordered) {
        flushParagraph();
        const wanted = ordered ? 'ol' : 'ul'; if (listType && listType !== wanted) flushList(); listType = wanted;
        items.push((unordered || ordered)[1]); continue;
      }
      if (/^\s*>/.test(line)) { flushParagraph(); flushList(); out.push(`<blockquote>${inlineMarkdown(line.replace(/^\s*>\s?/, ''))}</blockquote>`); seenContent = true; continue; }
      if (/^\s*(---+|___+|\*\*\*+)\s*$/.test(line)) { flushParagraph(); flushList(); out.push('<hr>'); continue; }
      // Section labels written as bold text ("**What happened**" or "**What happened:** text") start their own line.
      const label = line.trim().match(/^\*\*([^*]{2,60}?):?\*\*:?\s*(.*)$/);
      if (label) { flushParagraph(); flushList(); out.push(`<h3>${inlineMarkdown(label[1])}</h3>`); seenContent = true; if (label[2]) paragraph.push(label[2]); continue; }
      flushList(); paragraph.push(line.trim());
    }
    flushParagraph(); flushList();
    if (inCode && code.length) out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
    const markup = out.join('');
    return window.CantonImages?.html(markup) || markup;
  }
  function renderArticle(item) {
    queueMicrotask(checkReady);
    const body = $('#feedArticleBody'); if (!body || !item) return;
    if (item.sourceType === 'github' || item.kind === 'github') { const f = ghFacts.get(ghRepoOf(item)); if (f) renderGithubFacts(item, f); return; }
    if (state.articleLoading) {
      body.innerHTML = '<div class="research-loading" aria-busy="true"><span class="loader"></span><div><b>Loading Infiniti Briefing</b><p>Opening the full signal…</p></div></div>';
      return;
    }
    if (state.articleError) {
      body.innerHTML = `<div class="feed-article-error"><b>Full article unavailable</b><p>${esc(state.articleError)}</p><div><button type="button" class="action-btn" data-article-retry>Retry full article</button><a class="action-btn" href="${esc(safeHref(item.url))}" target="_blank" rel="nofollow noopener noreferrer">Read at source ↗</a></div></div>`;
      return;
    }
    if (!state.article) { body.innerHTML = '<p class="feed-article-placeholder">Full-article retrieval will begin when this signal is selected.</p>'; return; }
    body.innerHTML = `<div class="feed-article-markdown">${renderMarkdown(state.article.markdown, item.title)}</div>${state.article.truncated ? '<p class="feed-article-truncated">This source exceeded the reader’s size limit. Open the original for the complete page.</p>' : ''}`;
    const canonical = state.article.sourceUrl || item.url, link = $('#feedCanonicalUrl');
    if (link) { link.href = safeHref(canonical); link.textContent = canonical; }
    const author = $('#feedArticleAuthor'); if (author) author.textContent = state.article.author || 'Not listed by the source';
  }
  const prefetching = new Map();
  function prefetchArticle(item) {
    if (!item?.url || cachedArticle(item.url) || prefetching.has(item.url)) return prefetching.get(item?.url);
    const job = fetchArticle(item).catch(() => null).finally(() => prefetching.delete(item.url));
    prefetching.set(item.url, job); return job;
  }
  let warmTimer = 0;
  function warmVisible(rows) {
    clearTimeout(warmTimer);
    warmTimer = setTimeout(async () => { for (const it of rows.slice(0, 8)) { if (!root || !root.isConnected) return; await prefetchArticle(it); } }, 300);
  }
  const ghFacts = new Map();
  function ghRepoOf(item) { const m = String(item.url || '').match(/github\.com\/([^/?#]+)\/([^/?#]+)/i); return item.repo || (m ? `${m[1]}/${m[2]}` : ''); }
  function renderGithubFacts(item, f) {
    const body = $('#feedArticleBody'); if (!body || articleFor !== item.id) return;
    if (!f) { body.innerHTML = '<div class="research-loading" aria-busy="true"><span class="loader"></span><div><b>Loading GitHub activity</b><p>Fetching repository facts…</p></div></div>'; return; }
    const d = v => v ? `${new Date(v).toLocaleDateString('en-US', { timeZone: ET, year: 'numeric', month: 'short', day: 'numeric' })} · ${new Date(v).toLocaleTimeString('en-US', { timeZone: ET, hour: 'numeric', minute: '2-digit', hour12: true })} EST` : '—';
    const n = v => v == null ? '—' : Number(v).toLocaleString();
    const r = f.repo || {}, rows = [['Repository', `<a href="https://github.com/${esc(f.name)}" target="_blank" rel="nofollow noopener noreferrer">${esc(f.name)}</a>`], ['Language', esc(r.language || '—')], ['Stars', n(r.stargazers_count)], ['Forks', n(r.forks_count)], ['Open issues', n(r.open_issues_count)], ['Last push', d(r.pushed_at)]];
    const commits = (f.commits || []).slice(0, 5).map(c => `<li><a href="${esc(safeHref(c.html_url))}" target="_blank" rel="nofollow noopener noreferrer">${esc(String(c.commit?.message || '').split('\n')[0].slice(0, 110))}</a><span> — ${esc(c.commit?.author?.name || c.author?.login || '')}, ${d(c.commit?.author?.date)}</span></li>`).join('');
    body.innerHTML = `<div class="feed-article-markdown">${r.description ? `<p>${esc(r.description)}</p>` : ''}<table><tbody>${rows.map(([k, v]) => `<tr><th style="text-align:left;padding-right:16px">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>${commits ? `<h3>Latest commits</h3><ul>${commits}</ul>` : ''}</div>`;
  }
  async function loadGithubFacts(item) {
    const name = ghRepoOf(item); state.articleLoading = false; state.articleError = '';
    if (!name) { const body = $('#feedArticleBody'); if (body) body.innerHTML = ''; return; }
    if (ghFacts.has(name)) return renderGithubFacts(item, ghFacts.get(name));
    renderGithubFacts(item, null);
    const get = u => fetch(u, { headers: { Accept: 'application/vnd.github+json' } }).then(r => r.ok ? r.json() : null).catch(() => null);
    const [repo, commits] = await Promise.all([get(`https://api.github.com/repos/${name}`), get(`https://api.github.com/repos/${name}/commits?per_page=5`)]);
    const f = { name, repo: repo || { description: item.description }, commits: Array.isArray(commits) ? commits : [] };
    ghFacts.set(name, f); renderGithubFacts(item, f);
  }
  async function loadArticle(item, force = false) {
    if (!item) return;
    if (item.sourceType === 'github' || item.kind === 'github') { if (articleController) articleController.abort(); articleFor = item.id; state.article = null; return loadGithubFacts(item); }
    if (articleController) articleController.abort();
    articleFor = item.id; state.article = null; state.articleError = '';
    if (force) storyJobs.delete(slugOf(item));
    const cached = force ? null : cachedArticle(item.url);
    if (cached) { state.article = cached; state.articleLoading = false; renderArticle(item); return; }
    if (!force && prefetching.has(item.url)) {
      state.articleLoading = true; renderArticle(item);
      const got = await prefetching.get(item.url);
      if (articleFor !== item.id) return;
      if (got) { state.article = got; state.articleLoading = false; renderArticle(item); return; }
    }
    state.articleLoading = true; renderArticle(item);
    // Each request keeps its own controller. When the feed is torn down and mounted again (the first
    // load does this as the address changes to the story), cancelling the old request must also stop
    // its retry; otherwise its late result redraws the article after the page was translated.
    const ctl = articleController = new AbortController();
    try {
      const article = await fetchArticle(item, ctl.signal);
      if (ctl.signal.aborted || articleFor !== item.id) return;
      state.article = article; state.articleLoading = false; renderArticle(item);
    } catch (error) {
      if (error?.name === 'AbortError' || ctl.signal.aborted || articleFor !== item.id) return;
      state.articleLoading = false; state.articleError = error.message || 'The full article could not be retrieved.'; renderArticle(item);
    }
  }
  const newsQuery = item => String(item?.title || '').replace(/\s+/g, ' ').trim().slice(0, 240);
  function newsStamp(source) {
    const raw = String(source?.age || '').trim();
    if (!raw) return '';
    const t = Date.parse(raw); if (!t) return raw;
    const m = Math.max(0, Math.round((Date.now() - t) / 60000));
    return m < 60 ? `${m || 1}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : m < 43200 ? `${Math.round(m / 1440)}d ago` : stamp({ published: raw });
  }
  function paintNews(item, sources) {
    const box = $('#feedNewsResults'); if (!box || !item || newsQuery(item) !== newsFor) return;
    const results = sources.filter(s => s && safeHref(s.url) && canon(s.url) !== canon(item.url)).sort((a, b) => Number(b.kind === 'news') - Number(a.kind === 'news')).slice(0, NEWS_QUEUE);
    const pages = Math.max(1, Math.ceil(results.length / NEWS_PER_PAGE));
    const page = Math.min(Math.max(newsPages.get(newsFor) || 0, 0), pages - 1);
    newsPages.set(newsFor, page);
    const from = page * NEWS_PER_PAGE, shown = results.slice(from, from + NEWS_PER_PAGE);
    const pager = pages > 1 ? `<nav class="feed-news-pager" aria-label="Web result pages"><button type="button" class="action-btn" data-news-page="${page - 1}"${page === 0 ? ' disabled' : ''}>Previous results</button><span>Page ${page + 1} of ${pages}</span><button type="button" class="action-btn" data-news-page="${page + 1}"${page >= pages - 1 ? ' disabled' : ''}>Next results</button></nav>` : '';
    const label = $('#feedNewsQuery');
    if (label) label.textContent = pages > 1
      ? `${from + 1}–${from + shown.length} of ${results.length} results for “${newsQuery(item)}”`
      : `${results.length} result${results.length === 1 ? '' : 's'} for “${newsQuery(item)}”`;
    box.setAttribute('aria-busy', 'false');
    // Results cascade in the first time they show for a story; a background repaint of the same story stays still.
    const reveal = newsShown !== newsFor && !reduceMotion();
    newsShown = newsFor;
    box.classList.toggle('feed-news-reveal', reveal);
    box.innerHTML = results.length ? shown.map((source, n) => {
      const href = safeHref(source.url), favicon = safeHref(source.favicon), age = newsStamp(source);
      return `<a class="feed-news-result" style="--i:${n}" href="${esc(href)}" target="_blank" rel="nofollow noopener noreferrer"><span class="feed-news-source"><span class="feed-news-favicon">${favicon ? `<img src="${esc(favicon)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-news-favicon>` : NEWS_ICON}</span><span class="feed-news-host">${esc(source.host || hostOf(href))}</span>${age ? `<time>${esc(age)}</time>` : ''}</span><strong>${esc(source.title || source.host || href)}</strong>${source.description ? `<p>${esc(source.description)}</p>` : ''}</a>`;
    }).join('') + pager : '<div class="feed-news-empty"><p>No related news was found for this headline.</p><button type="button" class="action-btn" data-news-retry>Search again</button></div>';
  }
  function paintNewsLoading(item) {
    const box = $('#feedNewsResults'); if (!box) return;
    newsFor = newsQuery(item);
    const label = $('#feedNewsQuery'); if (label) label.textContent = `Searching for “${newsFor}”`;
    box.setAttribute('aria-busy', 'true');
    box.innerHTML = '<div class="feed-news-skeleton"><i></i><i></i><i></i></div><div class="feed-news-skeleton"><i></i><i></i><i></i></div><div class="feed-news-skeleton"><i></i><i></i><i></i></div>';
  }
  /* One search per headline: a pick, a hover on the full-screen button and the
     full-screen view itself all share the same request, and its answer is kept. */
  function fetchNews(query) {
    if (newsCache.has(query)) return Promise.resolve(newsCache.get(query));
    if (newsPending.has(query)) return newsPending.get(query);
    const pending = fetch('/api/public/research-search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: query, count: NEWS_FETCH }) })
      .then(async response => {
        const data = await response.json().catch(() => null);
        if (!response.ok || !Array.isArray(data?.sources)) throw new Error('News search unavailable');
        const sources = data.sources.filter(s => s && typeof s.url === 'string' && /^https?:\/\//i.test(s.url));
        newsCache.set(query, sources);
        if (newsCache.size > 12) newsCache.delete(newsCache.keys().next().value);
        return sources;
      })
      .finally(() => newsPending.delete(query));
    newsPending.set(query, pending);
    return pending;
  }
  // Start the search before full screen opens, so the rail rarely has to show a loader.
  function prefetchNews(item, delay = 0) {
    clearTimeout(prefetchTimer);
    const query = newsQuery(item);
    if (!query || newsCache.has(query) || newsPending.has(query)) return;
    const run = () => { if (root) fetchNews(query).catch(() => { /* the rail shows its own retry */ }); };
    if (delay) prefetchTimer = setTimeout(run, delay); else run();
  }
  async function loadNews(item, force = false) {
    if (!fullView || !item || !newsQuery(item)) return;
    const query = newsQuery(item);
    if (force) { newsCache.delete(query); newsPages.set(query, 0); }
    newsFor = query;
    if (newsCache.has(query)) { paintNews(item, newsCache.get(query)); return; }
    paintNewsLoading(item);
    try {
      const sources = await fetchNews(query);
      if (!root || newsFor !== query) return;
      paintNews(item, sources);
    } catch (error) {
      if (!root || newsFor !== query) return;
      const box = $('#feedNewsResults');
      if (box) { box.setAttribute('aria-busy', 'false'); box.innerHTML = '<div class="feed-news-empty"><p>Related news is temporarily unavailable.</p><button type="button" class="action-btn" data-news-retry>Try again</button></div>'; }
      const label = $('#feedNewsQuery'); if (label) label.textContent = `Search for “${query}”`;
    }
  }
  function filtered() {
    const q = state.q.trim().toLowerCase(), now = Date.now(), span = { day: 864e5, week: 7 * 864e5, month: 30 * 864e5 }[state.time];
    return state.items.filter(item => {
      if (q && !`${item.title} ${item.description} ${item.host} ${(item.projectIds || []).map(id => C.P[id]?.name || '').join(' ')}`.toLowerCase().includes(q)) return false;
      if (state.source) {
        const [kind, val] = state.source.split(':'), gh = item.sourceType === 'github' || item.kind === 'github';
        if (kind === 'gen' && !isInfiniti(item)) return false;
        if (kind === 'type' && (val === 'github') !== gh) return false;
        if (kind === 'gh' && !(gh && (item.projectIds || []).includes(val))) return false;
        if (kind === 'web' && (gh || !(item.projectIds || []).includes(val))) return false;
        // The Canton Network filter covers everything from the official Canton feeds
        // (canton.network pages plus the official RSS stream, incl. CantonNews.org).
        if (kind === 'host' && item.host !== val && !(val === 'canton.network' && item.meta?.feed === 'rss')) return false;
      }
      if (state.pub && pubOf(item).toLowerCase() !== state.pub.toLowerCase()) return false;
      if (state.project === '__network' && (item.projectIds || []).length) return false;
      if (state.project && state.project !== '__network' && !(item.projectIds || []).includes(state.project)) return false;
      if (state.topic && topicOf(item) !== state.topic) return false;
      const intel = intelOf(item);
      if (state.cat && intel?.category !== state.cat) return false;
      if (state.ver && intel?.verification !== state.ver) return false;
      if (state.imp && intel?.impact !== state.imp) return false;
      if (span && (!dateOf(item) || now - dateOf(item) > span)) return false;
      return true;
    });
  }
  const ET = 'America/New_York';
  function formatDate(item, long = false) {
    const d = dateOf(item);
    if (!d) return item.origin === 'registry' ? 'Undated' : 'Recently indexed';
    return new Date(d).toLocaleDateString('en-US', long ? { timeZone: ET, month: 'long', day: 'numeric', year: 'numeric' } : { timeZone: ET, month: 'short', day: 'numeric' });
  }
  function stamp(item, long = false) {
    const d = dateOf(item); if (!d) return formatDate(item, long);
    const dt = new Date(d), time = dt.toLocaleTimeString('en-US', { timeZone: ET, hour: 'numeric', minute: '2-digit', hour12: true });
    // Feed times are shown in US Eastern time and always labelled EST.
    return `${dt.toLocaleDateString('en-US', long ? { timeZone: ET, month: 'short', day: 'numeric', year: 'numeric' } : { timeZone: ET, month: 'short', day: 'numeric' })} · ${time} EST`;
  }
  // Article byline uses the same AM/PM EST stamp as list and card times.
  function bylineStamp(item) {
    return stamp(item, true);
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
    const attr = attrOf(item);
    const summary = item.description || `This ${kindLabel(item).toLowerCase()} is indexed from the official Canton Network source stream. Open the original report for the complete announcement.`;
    const provenance = item.origin === 'registry' ? 'Official Canton Network registry index' : 'Live web scan, matched against the project registry';
    const first = projects[0];
    return `<article class="feed-story" style="position:relative"><div class="feed-story-layout"><div class="feed-story-main">
      <div class="feed-story-top" style="position:absolute;top:14px;right:14px;margin:0;padding:0;border:0"><span class="feed-story-when">${fullBtn()}</span></div>
      <button type="button" class="feed-back-btn" data-feed-back aria-label="Back to all signals" title="Back to all signals (Esc)">${BACK_ICON}<span>All signals</span></button>
      <h2 style="margin-top:0;padding-right:40px">${esc(item.title)}</h2>
      <hr class="feed-story-rule">
      <p class="feed-summary"><b class="feed-dateline">Canton Signals · ${esc(bylineStamp(item))}</b> ${item.description ? linkifyUrls(esc(item.kind === 'github' ? plainText(summary) : summary)) : ''}</p>
      <section class="feed-full-article"><div id="feedArticleBody"></div></section>
      <section class="feed-meta-grid">${intelOf(item) ? `<div><span>Category</span><b>${esc(intelOf(item).category)}</b></div><div><span>Verification</span><b>${esc(intelOf(item).verification)}</b></div><div><span>Impact</span><b>${esc(intelOf(item).impact)}</b></div><div><span>Provenance</span><b>Infiniti original analysis of the cited sources</b></div>${(intelOf(item).entities || []).length ? `<div class="wide"><span>Involved</span><div class="feed-meta-chips">${intelOf(item).entities.map(e => `<span class="feed-chip">${esc(e)}</span>`).join('')}</div></div>` : ''}` : `<div><span>Topic</span><b>${esc(topicOf(item))}</b></div><div><span>Provenance</span><b>${esc(provenance)}</b></div>`}<div class="wide"><span>${projects.length ? 'Related projects' : 'Scope'}</span><div class="feed-meta-chips">${projectChips(item, 12)}</div></div></section>
      <section class="feed-attribution"><h3>Sources, Attribution &amp; Disclaimer</h3><dl><div><dt>Published</dt><dd class="fa-strong">${esc(stamp(item, true))}</dd></div><div><dt>Source</dt><dd class="fa-name">${esc(attr.sourceName)}</dd></div><div><dt>Publisher</dt><dd>${attr.publisherHost ? `<a href="${esc(safeHref(attr.sourceUrl || 'https://' + attr.publisherHost))}" target="_blank" rel="nofollow noopener noreferrer">${esc(attr.publisherLabel || attr.publisherHost)}</a>` : 'The publisher did not list a web address.'}</dd></div><div><dt>Source page</dt><dd>${attr.sourceUrl || item.url ? `<a id="feedCanonicalUrl" href="${esc(safeHref(attr.sourceUrl || item.url))}" target="_blank" rel="nofollow noopener noreferrer">${esc(attr.sourceUrl || item.url)}</a>` : "The feed did not publish this signal's article address."}</dd></div>${attr.links.length > 0 ? `<div><dt>Cited sources</dt><dd>${attr.links.map((l, i) => `${i > 0 ? ' · ' : ''}<a href="${esc(safeHref(l.url))}" target="_blank" rel="nofollow noopener noreferrer">${esc(l.source || l.url)}</a>`).join('')}</dd></div>` : ''}</dl>${item.kind === 'muse' && !attr.sourceUrl ? '<p class="feed-dmca-note">Original publisher article links were not supplied with this briefing.</p>' : ''}<p class="feed-dmca-note">Full attribution under the Digital Millennium Copyright Act (DMCA), 17 U.S.C. § 512: this signal is published by Canton Signals, owned and published by Infiniti Markets LLC, and summarizes the reporting of the publishers named above, links to their original work where an address is supplied, and reproduces no protected expression beyond brief factual reference and in-line attribution (“according to ${esc(attr.sourceName)}”). All rights in the underlying reporting remain with the publishers listed; nothing here implies endorsement by or affiliation with them. Rights holders may request correction, update or removal at <a href="mailto:Infiniiti@w3ai.io">Infiniiti@w3ai.io</a>.</p><p class="feed-dmca-note"><strong>Disclaimer:</strong> For information only; not investment, legal or tax advice. Canton Signals and Infiniti Markets LLC are independent and not affiliated with the Global Synchronizer Foundation or Digital Asset. Check the original sources before relying on any figure.</p></section>
      </div><aside class="feed-news-rail" aria-label="Related web results"><header class="feed-news-head"><button type="button" class="feed-news-close" data-news-close aria-label="Close and return to all signals" title="Close (Esc)">${CLOSE_ICON}</button><span class="feed-news-glyph">${NEWS_ICON}</span><div><h3>Web results</h3><p id="feedNewsQuery">Related to this headline</p></div></header><div class="feed-news-results" id="feedNewsResults" aria-live="polite" aria-busy="false"></div></aside></div>
    </article>`;
  }
  function storyTags(item) {
    const i = intelOf(item); if (!i) return '';
    return `<div class="feed-story-tags" style="display:flex;flex-wrap:wrap;justify-content:flex-end;gap:5px;margin:0">${[i.category, i.verification, i.impact ? i.impact + ' impact' : ''].filter(Boolean).map((t, n) => `<span style="font-size:11.5px;padding:1px 8px;border:1px solid ${n ? 'var(--line)' : 'currentColor'};border-radius:999px;color:${n ? 'var(--ink3)' : 'var(--ink)'};font-weight:${n ? 400 : 600}">${esc(t)}</span>`).join('')}</div>`;
  }
  // Card and list summaries: one full sentence, cut at a whole word with a full stop when it runs long.
  function fitDescs(root) {
    (root || document).querySelectorAll('.feed-item-desc[data-full]').forEach(el => {
      const full = el.dataset.full.replace(/\s+/g, ' ').trim();
      el.style.webkitLineClamp = 'unset'; el.style.display = 'block';
      const lh = parseFloat(getComputedStyle(el).lineHeight) || 21, max = lh * (el.closest('.feed-list-cards') ? 4 : 3) + 2;
      const fits = t => { el.textContent = t; return el.scrollHeight <= max; };
      const end = t => /[.!?]["”’)]?$/.test(t) ? t : t.replace(/[,;:\s–—-]+$/, '') + '.';
      const sents = full.split(/(?<=[.!?]["”’)]?)\s+(?=[A-Z0-9"“‘(])/).map(x => x.trim()).filter(Boolean);
      let out = fits(end(sents[0])) ? sents[0] : '';
      if (!out) { const w = sents[0].split(' '); let lo = 1, hi = w.length; while (lo < hi) { const m = (lo + hi + 1) >> 1; fits(end(w.slice(0, m).join(' '))) ? lo = m : hi = m - 1; } out = w.slice(0, lo).join(' '); }
      el.textContent = end(out);
    });
  }
  /* Card layout. A plain grid stretches every row to its tallest card, which leaves blank areas in and
     under shorter cards. Each card keeps its natural height instead and goes to the column that is
     free first (leftmost on a tie), so the top row reads newest-first left to right and no row leaves
     a hole. The order in the page (and so keyboard focus) stays newest first. Placement depends only
     on the cards before a card and uses a fixed 4px step, so loading more does not move the ones
     already shown (only a list several hundred cards long switches to a coarser step, once). */
  function packCards(list) {
    if (!list) return;
    const kids = [...list.children];
    const clear = () => { list.classList.remove('feed-packed'); list.style.removeProperty('--feed-unit'); kids.forEach(k => { k.style.gridColumn = ''; k.style.gridRow = ''; }); };
    if (!list.classList.contains('feed-list-cards') || !kids.some(k => k.classList.contains('feed-card'))) { clear(); return; }
    const top = list.scrollTop;
    clear();
    list.dataset.packedWidth = String(list.clientWidth);
    const cs = getComputedStyle(list);
    const cols = Math.max(1, cs.gridTemplateColumns.split(' ').filter(Boolean).length);
    const gap = parseFloat(cs.columnGap) || 10;
    // One column has no neighbours to leave a hole beside: the plain grid is already tight.
    if (cols < 2) return;
    const heights = kids.map(k => Math.ceil(k.getBoundingClientRect().height));
    // Browsers cap the number of grid lines (10,000 in Firefox), so a long list uses a coarser unit.
    const total = heights.reduce((s, h) => s + h + gap, 0) / cols + Math.max(0, ...heights);
    let unit = 4; while (total / unit > 9000) unit *= 2;
    const free = new Array(cols).fill(0);
    kids.forEach((k, i) => {
      const span = Math.max(1, Math.ceil((heights[i] + gap) / unit));
      if (!k.classList.contains('feed-card')) { const at = Math.max(...free); k.style.gridColumn = '1 / -1'; k.style.gridRow = `${at + 1} / span ${span}`; free.fill(at + span); return; }
      let c = 0; for (let n = 1; n < cols; n++) if (free[n] < free[c]) c = n;
      k.style.gridColumn = String(c + 1); k.style.gridRow = `${free[c] + 1} / span ${span}`; free[c] += span;
    });
    list.style.setProperty('--feed-unit', unit + 'px');
    list.classList.add('feed-packed');
    if (list.scrollTop !== top) list.scrollTop = top;
  }
  const layoutList = list => { fitDescs(list); packCards(list); list.dataset.fitWidth = String(list.clientWidth); };
  let fitTimer, fitWidth = 0; const refit = () => { clearTimeout(fitTimer); fitTimer = setTimeout(() => { const list = document.getElementById('feedList'); if (list) { fitWidth = list.clientWidth; layoutList(list); } }, 150); };
  window.addEventListener('resize', refit);
  // The list also changes width without a window resize (sidebar, full-screen story), and text reflows once web fonts arrive.
  const listWatch = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => { const w = entries[0].target.clientWidth; if (!w || w === fitWidth) return; fitWidth = w; /* re-place at once, before the next paint, so cards never overlap; the text fit follows */ packCards(entries[0].target); refit(); }) : null;
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { const list = document.getElementById('feedList'); if (list) packCards(list); }).catch(() => {});
  function listItem(item) {
    return `<button type="button" class="feed-item ${state.selected === item.id ? 'on' : ''}" data-feed-id="${esc(item.id)}" aria-pressed="${state.selected === item.id}">
      <span class="feed-item-meta"><i>Canton Signal Feed</i><time datetime="${esc(item.published || '')}">${esc(stamp(item))}</time></span>
      <span class="feed-item-title">${esc(item.title)}</span>
      ${summaryOf(item) ? `<span class="feed-item-desc" data-full="${esc(summaryOf(item))}">${esc(summaryOf(item))}</span>` : ''}
    </button>`;
  }
  // Card layout: same signal, framed as a panel. Title first, tray names the feed with the timestamp at the right.
  function cardItem(item) {
    return `<button type="button" class="feed-item feed-card ${state.selected === item.id ? 'on' : ''}" data-feed-id="${esc(item.id)}" aria-pressed="${state.selected === item.id}">
      <span class="feed-item-title">${esc(item.title)}</span>
      ${summaryOf(item) ? `<span class="feed-item-desc" data-full="${esc(summaryOf(item))}">${esc(summaryOf(item))}</span>` : ''}
      <span class="feed-card-foot"><i>Canton Signal Feed</i><em>${esc(stamp(item))}</em></span>
    </button>`;
  }
  function slugOf(item) { return String(item?.title || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90).replace(/-+$/, '') || 'story'; }
  function slugFromHash() { if (C && C.slug !== undefined) return C.slug || ''; const m = CIH.hash.match(/^#\/?feed\/([^/?]+)/); return m ? decodeURIComponent(m[1]) : ''; }
  let wantSlug = '';
  function syncSlug(item) {
    const path = item ? `feed/${slugOf(item)}/` : 'feed';
    if (C && C.route) { C.route(path); return; }
    if (CIH.hash.replace(/^#\/?/, '') === path) return;
    CIH.quiet('#/' + path);
    try { if (parent !== window) parent.postMessage({ type: 'ci:route', path }, location.origin); } catch (e) {}
  }
  function paint() {
    if (!root || !root.isConnected) return;
    if (wantSlug) { const hit = state.items.find(i => slugOf(i) === wantSlug); if (hit) { state.selected = hit.id; if (!filtered().some(i => i.id === hit.id)) { state.q = state.source = state.pub = state.project = state.topic = state.cat = state.ver = state.imp = state.time = ''; } wantSlug = ''; } }
    const rows = filtered();
    if (!rows.some(i => i.id === state.selected)) state.selected = rows[0]?.id || '';
    const selected = rows.find(i => i.id === state.selected) || null;
    const countText = `${rows.length} of ${state.items.length} signals · showing ${Math.min(state.limit, rows.length)}`;
    if ($('#feedCount').textContent !== countText) $('#feedCount').textContent = countText;
    const clearBtn = $('.feed-clear-btn');
    if (clearBtn) clearBtn.disabled = !(state.q || state.source || state.pub || state.project || state.topic || state.cat || state.ver || state.imp || state.time);
    const listEl = $('#feedList');
    if (listEl) {
      const card = state.view === 'card';
      // Rebuild the list only when what it shows changes; picking a story just moves the highlight.
      const sig = [state.view, state.synced, archiveLoaded, rows.length, state.limit, ...rows.slice(0, state.limit).map(i => i.id)].join('|');
      if (sig !== lastListSig) {
        lastListSig = sig;
        listEl.classList.toggle('feed-list-cards', card);
        listEl.innerHTML = !rows.length && !state.synced ? '<div class="feed-article-skeleton" aria-busy="true" aria-label="Loading signals" style="padding:16px"><i></i><i></i><i></i><i></i><i></i><i></i></div>' : rows.length ? rows.slice(0, state.limit).map(item => (card ? cardItem(item) : listItem(item))).join('') + (rows.length > state.limit ? `<button type="button" class="feed-show-more" data-feed-more>Show ${Math.min(60, rows.length - state.limit)} more signals</button>` : !archiveLoaded && state.synced ? '<button type="button" class="feed-show-more" data-feed-more>Load older signals</button>' : '') : '<div class="feed-no-results"><h3>No signals match these filters</h3><p>Try a wider time range or clear the company and topic filters.</p><button type="button" class="action-btn" data-feed-clear>Clear filters</button></div>';
        fitWidth = listEl.clientWidth; layoutList(listEl); if (listWatch) { listWatch.disconnect(); listWatch.observe(listEl); }
      }
      listEl.querySelectorAll('.feed-item[data-feed-id]').forEach(b => { const on = b.dataset.feedId === state.selected; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      if (restoreScroll && state.synced) { const at = restoreScroll; restoreScroll = null; listEl.scrollTop = at.list; requestAnimationFrame(() => window.scrollTo(0, at.y)); }
    }
    root.querySelectorAll('[data-feed-view]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.feedView === 'card' ? 'card' : 'list') === state.view)));
    // The story pane is rebuilt only when a different story is shown, never by a background refresh.
    const detailId = selected?.id || '';
    if (detailId !== detailFor) {
      detailFor = detailId;
      $('#feedDetail').innerHTML = detail(selected);
      if (detailId !== articleFor) { loadArticle(selected); if (selected) prefetchNews(selected, 600); } else renderArticle(selected);
      if (fullView) loadNews(selected);
    }
    if (!wantSlug) syncSlug(selected);
    warmVisible(rows.slice(0, state.limit));
    const ticker = rows.slice(0, 12), tsig = ticker.map(i => i.id).join('|');
    if (tsig !== tickerSig) tickerSig = tsig, $('#feedTicker').innerHTML = `<span class="feed-ticker-label">LATEST SIGNALS</span><div>${ticker.map(i => `<button type="button" data-feed-id="${esc(i.id)}">${esc(i.title)}</button>`).join('<i>◆</i>') || '<span>No matching headlines</span>'}</div>`;
    paintChrome();
    checkReady();
  }
  function paintChrome() {
    if (!root) return;
    const csig = [state.loading, state.error, state.scanned, state.total, C.R.projects.length, C.R.news.length].join('|');
    if (csig === chromeSig) return;
    chromeSig = csig;
    const live = $('#feedLive'), button = $('#feedRefresh'), notice = $('#feedNotice');
    live.classList.toggle('scanning', state.loading);
    live.innerHTML = `<i></i>${state.loading ? 'SCANNING' : 'LIVE'}`;
    button.disabled = state.loading;
    button.innerHTML = state.loading ? '<span class="feed-mini-spin"></span><span>Scanning registry…</span>' : `${REFRESH_ICON}<span>Refresh feed</span>`;
    notice.hidden = !state.error;
    notice.textContent = state.error;
    $('#feedCoverage').textContent = state.scanned ? `Last live scan: ${state.scanned} of ${state.total || C.R.projects.length} registry companies · every refresh advances through the full registry` : `${C.R.projects.length} registry companies in the live-scan rotation · ${C.R.news.length} official signals indexed`;
  }
  function syncOptions() {
    const byName = (a, b) => a.name.localeCompare(b.name);
    const webProjects = C.R.projects.filter(p => p.website).sort(byName);
    const ghIds = new Set(state.items.filter(i => i.kind === 'github').flatMap(i => i.projectIds || []));
    (C.GH_PROJECTS || []).forEach(id => ghIds.add(id));
    const ghProjects = [...ghIds].filter(id => C.P[id]).map(id => C.P[id]).sort(byName);
    const sources = ['gen:infiniti', 'type:web', 'type:github', 'host:canton.network'];
    // Every source publication the feed has indexed, alphabetized; a name drops out once no story still comes from it.
    const pubs = new Map();
    state.items.forEach(item => { const n = pubOf(item); if (n && !pubs.has(n.toLowerCase())) pubs.set(n.toLowerCase(), n); });
    if (state.pub && !pubs.has(state.pub.toLowerCase())) state.pub = '';
    const pubNames = [...pubs.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    const projectIds = [...new Set(state.items.flatMap(i => i.projectIds || []))].filter(id => C.P[id]).sort((a, b) => C.P[a].name.localeCompare(C.P[b].name));
    if (state.source && !sources.includes(state.source)) state.source = '';
    if (state.project && state.project !== '__network' && !projectIds.includes(state.project)) state.project = '';
    const opt = (v, label) => `<option value="${esc(v)}"${v === state.source ? ' selected' : ''}>${esc(label)}</option>`;
    $('#feedSource').innerHTML = opt('', 'All sources') + opt('gen:infiniti', 'Canton Signals') + opt('type:web', 'All websites & news') + opt('type:github', 'All GitHub activity') + opt('host:canton.network', 'Canton Network');
    $('#feedPub').innerHTML = '<option value="">Sources</option>' + pubNames.map(n => `<option value="${esc(n)}"${n === state.pub ? ' selected' : ''}>${esc(n)}</option>`).join('');
    void webProjects; void ghProjects; // individual companies live in the Registry dropdown
    $('#feedProject').innerHTML = '<option value="">Registry</option><option value="__network">Canton</option>' + projectIds.map(id => `<option value="${esc(id)}"${id === state.project ? ' selected' : ''}>${esc(C.P[id].name)}</option>`).join('');
  }
  async function refresh() {
    if (state.loading || !root) return;
    state.loading = true; state.error = ''; paintChrome();
    try { await loadSynced(); state.lastRefresh = Date.now(); paint();
    } finally { state.loading = false; controller = null; paintChrome(); }
    // A story link that no longer matches any story falls back to the feed list.
    setTimeout(() => { if (wantSlug && root && root.isConnected) { wantSlug = ''; if (C && C.go) C.go('#/feed'); else paint(); } }, 15000);
  }
  // Scroll the actual page container, not the document hidden by the native host.
  // Reset the reader even when the same card is tapped after reading further down.
  function revealMobileArticle() {
    if (window.innerWidth > 900) return;
    const pane = $('#feedDetail');
    if (!pane) return;
    pane.scrollTop = 0;
    let scroller = pane.parentElement;
    while (scroller && !(/auto|scroll/.test(getComputedStyle(scroller).overflowY) && scroller.scrollHeight > scroller.clientHeight)) scroller = scroller.parentElement;
    if (scroller) {
      scroller.scrollTo({ top: scroller.scrollTop + pane.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 12, behavior: 'instant' });
    } else pane.scrollIntoView({ behavior: 'instant', block: 'start' });
  }
  function bind() {
    root.addEventListener('error', e => { if (e.target instanceof HTMLImageElement && e.target.hasAttribute('data-news-favicon')) e.target.outerHTML = NEWS_ICON; }, true);
    $('#feedSearch').addEventListener('input', e => { if (frozen) return; state.q = e.target.value; state.limit = 60; if (needsArchive()) ensureArchive(); paint(); });
    $('#feedSearch').addEventListener('change', e => { if (!frozen) return; state.q = e.target.value; state.limit = 60; reloadList({ list: 0 }); });
    [['feedSource', 'source'], ['feedPub', 'pub'], ['feedProject', 'project'], ['feedTopic', 'topic'], ['feedCat', 'cat'], ['feedVer', 'ver'], ['feedTime', 'time']].forEach(([id, key]) => $('#' + id).addEventListener('change', e => { state[key] = e.target.value; state.limit = 60; if (frozen) { reloadList({ list: 0 }); return; } if (needsArchive()) ensureArchive(); paint(); }));
    root.addEventListener('pointerover', e => {
      const b = e.target.closest('.feed-item[data-feed-id]'); if (b) prefetchArticle(state.items.find(i => i.id === b.dataset.feedId));
      if (!fullView && e.target.closest('[data-feed-full]')) prefetchNews(state.items.find(i => i.id === state.selected));
    });
    root.addEventListener('click', e => {
      const story = e.target.closest('[data-feed-id]');
      if (story && frozen) { const item = state.items.find(i => i.id === story.dataset.feedId); if (item) { openStory(item); return; } }
      if (story) { wantSlug = ''; state.selected = story.dataset.feedId; paint(); revealMobileArticle(); return; }
      if (e.target.closest('[data-feed-more]')) {
        if (frozen) { state.limit += 60; saveNav(); location.reload(); return; }
        if (!archiveLoaded) ensureArchive(); else state.limit += 60;
        paint(); return;
      }
      if (e.target.closest('[data-feed-reload]')) { reloadList({ list: 0, y: 0 }); return; }
      const viewBtn = e.target.closest('[data-feed-view]');
      if (viewBtn) {
        const next = viewBtn.dataset.feedView === 'card' ? 'card' : 'list';
        if (next !== state.view) { state.view = next; try { localStorage.setItem(VIEW_KEY, next); } catch { /* layout still applies for this visit */ } if (frozen) { saveNav(); location.reload(); return; } paint(); }
        return;
      }
      if (e.target.closest('[data-feed-clear]')) { state.q = ''; state.source = ''; state.pub = ''; state.project = ''; state.topic = ''; state.cat = ''; state.ver = ''; state.imp = ''; state.time = ''; $('#feedSearch').value = ''; ['#feedCat', '#feedVer', '#feedImp'].forEach(id => { const el = $(id); if (el) el.value = ''; }); $('#feedSource').value = ''; $('#feedPub').value = ''; $('#feedProject').value = ''; $('#feedTopic').value = ''; $('#feedTime').value = ''; if (frozen) { reloadList({ list: 0 }); return; } paint(); return; }
      if (e.target.closest('[data-feed-full]')) { setFull(!fullView); return; }
      if (e.target.closest('[data-feed-back]')) { setFull(false); return; }
      if (e.target.closest('[data-news-close]')) { setFull(false); return; }
      if (e.target.closest('#feedRefresh')) { if (frozen) { reloadList({ list: 0, y: 0 }); return; } refresh(); return; }
      if (e.target.closest('[data-article-retry]')) { loadArticle(state.items.find(i => i.id === state.selected), true); return; }
      const newsPageBtn = e.target.closest('[data-news-page]');
      if (newsPageBtn) {
        const want = Number(newsPageBtn.getAttribute('data-news-page'));
        const story = state.items.find(i => i.id === state.selected);
        if (Number.isFinite(want) && story && newsCache.has(newsFor)) { newsPages.set(newsFor, Math.max(0, want)); paintNews(story, newsCache.get(newsFor)); }
        return;
      }
      if (e.target.closest('[data-news-retry]')) { loadNews(state.items.find(i => i.id === state.selected), true); return; }
      const analyse = e.target.closest('[data-feed-analyse]');
      if (analyse) { const h = `#/project/${encodeURIComponent(analyse.dataset.feedAnalyse)}?tab=analyst&new=1`; if (C.go) C.go(h); else CIH.hash = h; }
    });
  }
  function render(context) {
    destroy(); C = context; root = C.view;
    const warm = readCache();
    wantSlug = slugFromHash();
    if (wantSlug) fetchStory(wantSlug);
    const cached = [];
    state.total = Math.max(state.total, C.R.projects.length);
    // Only stored, rewritten stories (from feed-items) are listed.
    state.items = merge(warm); state.synced = false;
    // Settings carried over a translated page load (filters, layout, scroll).
    const nav = readNav();
    if (nav) {
      ['q', 'source', 'pub', 'project', 'topic', 'cat', 'ver', 'time'].forEach(k => { if (typeof nav[k] === 'string') state[k] = nav[k]; });
      state.limit = Number(nav.limit) > 60 ? Number(nav.limit) : 60;
      if (nav.view === 'card' || nav.view === 'list') state.view = nav.view;
      restoreScroll = { list: Number(nav.list) || 0, y: Number(nav.y) || 0 };
    }
    const linked = sourceFromLink(); if (linked && !(nav && typeof nav.source === 'string')) state.source = linked;
    root.innerHTML = `<section class="feed-page">
      <header class="feed-head">${pageHead({ tag: 'div', eyebrow: 'Research signals', primary: 'Canton Signal Feed.', secondary: 'Intel across 35 languages.', lede: 'Network and registry-company intelligence, discovered from official sites and the live web.' })}<div class="feed-head-actions"><span class="feed-live" id="feedLive"><i></i>LIVE</span><button type="button" class="action-btn" id="feedRefresh">${REFRESH_ICON}<span>Refresh feed</span></button></div></header>
      <div class="feed-provenance"><span id="feedCoverage"></span><span>Only Canton Network and project-registry matches are included.</span></div>
      <div class="feed-notice" id="feedNotice" role="status" hidden></div>
      <div class="feed-fresh" id="feedFresh" role="status" hidden></div>
      <div class="feed-controls feed-controls-bar"><label class="feed-search"><span aria-hidden="true">⌕</span><input type="search" id="feedSearch" placeholder="Search headlines, companies or sources" value="${esc(state.q)}" aria-label="Search signal headlines"></label><div class="feed-filter-grid"><select id="feedSource" aria-label="Filter by source"></select><select id="feedPub" aria-label="Filter by source publication"></select><select id="feedProject" aria-label="Filter by registry company"></select><select id="feedTopic" aria-label="Filter by topic"><option value="">Topics</option>${['Ecosystem', 'Product', 'Partnerships', 'Funding', 'Regulation', 'Security'].map(t => `<option value="${t}"${state.topic === t ? ' selected' : ''}>${t}</option>`).join('')}</select><select id="feedCat" aria-label="Filter by all categories"><option value="">Categories</option>${['Breaking News', 'Institutional Adoption', 'Tokenization & RWA', 'Canton Network', 'Governance & CIP', 'Developer & Technology', 'Regulatory Intelligence', 'Ecosystem & Markets', 'Research & Analysis'].map(t => `<option value="${esc(t)}"${state.cat === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select><select id="feedVer" aria-label="Filter by any verification"><option value="">Any verification</option>${['Official source', 'Corroborated', 'Single source'].map(t => `<option value="${esc(t)}"${state.ver === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select><select id="feedTime" aria-label="Filter by time"><option value="">Any time</option><option value="day"${state.time === 'day' ? ' selected' : ''}>Last 24 hours</option><option value="week"${state.time === 'week' ? ' selected' : ''}>Last 7 days</option><option value="month"${state.time === 'month' ? ' selected' : ''}>Last 30 days</option></select></div><div class="feed-count"><span id="feedCount" aria-live="polite"></span><div class="feed-count-tools"><div class="feed-view-toggle" role="group" aria-label="Signal layout"><button type="button" class="feed-view-btn" data-feed-view="card" aria-pressed="false" title="Show signals as cards">${CARD_ICON}<span>Cards</span></button><button type="button" class="feed-view-btn" data-feed-view="list" aria-pressed="true" title="Show signals as a list">${LIST_ICON}<span>List</span></button></div><button type="button" class="feed-clear-btn" data-feed-clear title="Clear all filters">Clear filters</button></div></div>
      <div class="feed-workspace">
        <section class="feed-stream" aria-label="Signal headlines"><div class="feed-list" id="feedList"></div></section>
        <aside class="feed-detail" id="feedDetail" aria-label="Selected signal"></aside>
      </div>
      <div class="feed-ticker" id="feedTicker"></div>
    </section>`;
    syncOptions(); $('#feedSearch').value = state.q; $('#feedSource').value = state.source; $('#feedPub').value = state.pub; $('#feedProject').value = state.project;
    bind(); paint(); if (wantSlug && !state.items.some(i => slugOf(i) === wantSlug)) loadLinked(wantSlug);
    // Recent stories come from the refresh below (it reads at once); the archive waits until it is needed.
    if (needsArchive()) ensureArchive();
    readyTimer = setTimeout(() => markReady('deadline'), 9000);
    if (window.CantonFeedRefresh) stopRefresh = window.CantonFeedRefresh(() => loadSynced(true));
    else { loadSynced(true); autoTimer = setInterval(() => { if (!document.hidden) loadSynced(true); }, 60 * 1000); document.addEventListener('visibilitychange', onVisible); }
    document.addEventListener('keydown', onKey);
  }
  let autoTimer = null;
  let stopRefresh = null;
  const onVisible = () => { if (!document.hidden) loadSynced(true); };
  function destroy() { frozen = false; readySent = false; clearTimeout(readyTimer); lastListSig = ''; detailFor = null; tickerSig = ''; chromeSig = ''; restoreScroll = null; stopRefresh?.(); stopRefresh = null; clearInterval(autoTimer); autoTimer = null; document.removeEventListener('visibilitychange', onVisible); document.removeEventListener('keydown', onKey); fullView = false; if (listWatch) listWatch.disconnect(); clearTimeout(fullTimer); clearTimeout(prefetchTimer); if (controller) controller.abort(); if (articleController) articleController.abort(); controller = null; articleController = null; articleFor = ''; newsFor = ''; newsShown = ''; state.article = null; state.articleLoading = false; state.articleError = ''; state.loading = false; root = null; }
  // Registry arrives after first paint; refresh names and filter lists once it does.
  function update() { registryReady = true; if (!root || frozen) return; syncOptions(); $('#feedProject').value = state.project; $('#feedPub').value = state.pub; detailFor = null; lastListSig = ''; paint(); }
  window.CantonFeed = { render, destroy, update };
})();
