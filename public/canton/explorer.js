var safeHref = function (u) { var s = String(u == null ? '' : u).trim(); if (!s) return ''; if (/^(#|\/(?!\/)|\.\/|\?)/.test(s)) return s; try { var x = new URL(s, location.href); return ['http:', 'https:', 'mailto:'].indexOf(x.protocol) >= 0 ? s : ''; } catch (e) { return ''; } };
/* Canton Explorer — live network stats and a searchable, auto-updating feed of
   transfers and updates, read through /api/public/explorer. */
(function () {
  /* Shared page header (src/components/site/page-head-html.ts installs window.CantonPageHead). */
  const pageHead = (o) => window.CantonPageHead ? window.CantonPageHead(o) : '<h1>' + o.primary + '</h1>' + (o.lede ? '<p class="lede">' + o.lede + '</p>' : '');
  const API = '/api/public/explorer';
  /* The newest feed data must be this recent for the pulsing LIVE label; otherwise the page says when it was last updated. */
  const LIVE_MS = 5 * 60 * 1000;
  let generation = 0, tasks = [], requests = new Set(), loaded = new Set(), observations = {}, stale = {};
  /* One instance at a time. Every lookup stays inside the element it was rendered into, so the Explorer page and the
     Network page's Explorer tab can never read or write each other's markup. */
  let root = null, host = null, placeholder = 0, onVisible = null, statsWaiting = false, observed = null, indexHref = '#/index';
  const $ = id => root ? root.querySelector('#' + id) : null;
  const when = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const hidden = () => typeof document !== 'undefined' && document.hidden === true;
  const later = (fn, ms) => { const g = generation; const id = setTimeout(() => { if (alive && g === generation) fn(); }, ms); tasks.push(id); return id; };
  const isLive = () => !paused && loaded.has(tab) && !stale[tab] && !!observations[tab] && Date.now() - observations[tab] < LIVE_MS;
  function status() {
    const el = $('cxLive'); if (!el) return;
    const at = observations[tab], live = isLive();
    el.className = live ? 'cx-live' : 'cx-live off';
    el.innerHTML = live ? '<i></i>LIVE' : (paused ? 'Paused · ' : '') + (at ? 'Last updated ' + esc(when(at)) : 'Connecting…');
  }
  const freshness = () => { status(); const el = $('cxFresh'); if (!el) return; const dates = ['stats', tab].map(p => observations[p]).filter(Boolean); if (!dates.length) { el.textContent = 'Connecting to network…'; return; } const at = Math.min(...dates), old = stale.stats || stale[tab] || Date.now() - at >= LIVE_MS; el.textContent = 'Data as of ' + new Date(at).toLocaleString() + (old ? ' · saved copy, still trying for live data' : ' · refreshing automatically'); };
  let timer = null, alive = false, tab = 'transfers', paused = false, rows = [], seen = new Set(), filt = '', esc;
  const n = v => v == null || v === '' ? '—' : Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const cc = v => { const x = Number(v); return !isFinite(x) ? '—' : x >= 1e9 ? (x / 1e9).toFixed(2) + 'B' : x >= 1e6 ? (x / 1e6).toFixed(2) + 'M' : x >= 1e3 ? (x / 1e3).toFixed(1) + 'K' : x.toFixed(2); };
  const short = s => !s ? '—' : s.length > 22 ? s.slice(0, 10) + '…' + s.slice(-8) : s;
  const ago = t => { const s = Math.max(0, (Date.now() - new Date(t)) / 1000); return s < 60 ? Math.round(s) + 's ago' : s < 3600 ? Math.round(s / 60) + 'm ago' : s < 172800 ? Math.round(s / 3600) + 'h ago' : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
  const get = async (p, extra = '') => { const g = generation, controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 12000); controller.timeout = timeout; requests.add(controller); try { const r = await fetch(`${API}?p=${p}${extra}`, { signal: controller.signal }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Unavailable'); if (!alive || g !== generation) throw new Error('View closed'); loaded.add(p); observations[p] = Date.parse(r.headers.get('X-Observed-At') || '') || Date.now(); stale[p] = r.headers.get('X-Stale') === '1'; freshness(); if (observed) observed(p, observations[p], stale[p]); return j; } finally { clearTimeout(timeout); requests.delete(controller); } };

  const CSS = `.cx-root{container-type:inline-size;container-name:cx;min-width:0}
  .cx-stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:8px 0 18px}
  .cx-stat{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px 16px;min-width:0}
  .cx-stat small{display:block;font:600 10px var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--ink3)}
  .cx-stat b{display:block;font-size:clamp(15px,2.1cqw,22px);line-height:1.25;margin-top:6px;color:var(--ink);overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
  .cx-spark{display:flex;align-items:flex-end;gap:2px;height:240px;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:18px;min-width:0;overflow:hidden}
  .cx-spark i{flex:1 1 0;min-width:0;background:var(--blue);opacity:.75;border-radius:3px 3px 0 0;min-height:3px}
  .cx-spark i:hover{opacity:1}
  .cx-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px}
  .cx-bar input{flex:1 1 320px;padding:11px 14px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:var(--ink);font:inherit}
  .cx-tab{padding:9px 14px;border-radius:999px;border:1px solid var(--line);background:var(--panel);color:var(--ink2);cursor:pointer;font:inherit}
  .cx-tab.on{background:var(--blue);color:#0b0b0c;border-color:var(--blue)}
  .cx-live{display:inline-flex;align-items:center;gap:6px;font:600 11px var(--mono);color:var(--ink3)}
  .cx-live i{width:8px;height:8px;border-radius:50%;background:var(--good);box-shadow:0 0 0 0 var(--good);animation:cxp 1.6s infinite}
  .cx-live.off i{background:var(--neutral);animation:none}
  .cx-saved{margin:0;padding:10px 14px;border-bottom:1px solid var(--line);border-left:2px solid var(--warn,var(--ink3));font-size:12px;line-height:1.5;color:var(--ink)}
  .cx-row:focus-visible,.cx-side:focus-visible,.cx-tab:focus-visible{outline:2px solid var(--blue);outline-offset:-2px}
  @media(prefers-reduced-motion:reduce){.cx-live i,.cx-row.new{animation:none}}
  @keyframes cxp{0%{box-shadow:0 0 0 0 rgba(63,180,124,.6)}100%{box-shadow:0 0 0 9px rgba(63,180,124,0)}}
  .cx-wrap{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:14px}
  @container cx (max-width:1000px){.cx-wrap{grid-template-columns:minmax(0,1fr)}.cx-stats{grid-template-columns:repeat(3,minmax(0,1fr))}.cx-stat b{font-size:clamp(15px,3.2cqw,22px)}.cx-side{position:static}}
  @container cx (max-width:520px){.cx-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.cx-stat{padding:12px}.cx-stat b{font-size:clamp(15px,4.6cqw,18px)}.cx-spark{gap:0}.cx-row{grid-template-columns:52px minmax(0,1fr) minmax(0,1fr) 68px;gap:6px;padding:11px 8px}.cx-row>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cx-grid2{grid-template-columns:minmax(0,1fr)}}
  .cx-feed{background:var(--panel);border:1px solid var(--line);border-radius:12px;overflow:hidden;max-height:620px;overflow-y:auto}
  .cx-row{display:grid;grid-template-columns:90px 1fr 1fr 110px;gap:10px;padding:11px 14px;border-bottom:1px solid var(--line);font:12px var(--mono);color:var(--ink2);cursor:pointer;align-items:center}
  .cx-row:hover,.cx-row.sel{background:var(--panel2)}
  .cx-row.new{animation:cxin .8s ease}
  @keyframes cxin{from{background:var(--blue-bg);transform:translateY(-6px);opacity:0}to{opacity:1}}
  .cx-row .amt{color:var(--blue);text-align:right;font-weight:600}
  .cx-row .t{color:var(--ink3)}
  .cx-head{position:sticky;top:0;background:var(--panel2);cursor:default;font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink3)}
  .cx-side{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:16px;align-self:start;position:sticky;top:12px}
  .cx-side h3{margin:0 0 10px;font-size:15px}
  .cx-kv{display:grid;grid-template-columns:110px 1fr;gap:6px 10px;font:12px var(--mono)}
  .cx-kv span{color:var(--ink3)} .cx-kv code{color:var(--ink);word-break:break-all;white-space:pre-wrap}
  .cx-disc{margin-top:14px;padding-top:10px;border-top:1px solid var(--line);font:11px/1.65 var(--mono);color:var(--ink3)}
  .cx-rounds{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px;margin-top:18px}
  .cx-round{flex:0 0 auto;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:12px var(--mono);color:var(--ink2)}
  .cx-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr));gap:14px;margin-top:18px}
  .cx-card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:16px;min-width:0}
  .cx-card h3{margin:0 0 4px;font-size:15px} .cx-card .src{margin:0 0 12px}
  .cx-hb{display:grid;grid-template-columns:140px 1fr 70px;gap:8px;align-items:center;font:12px var(--mono);color:var(--ink2);margin:6px 0}
  .cx-hb span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .cx-hb div{height:8px;background:var(--line);border-radius:4px;overflow:hidden} .cx-hb div i{display:block;height:100%;background:var(--blue)}
  .cx-hb b{text-align:right;color:var(--ink);font-weight:600}
  .cx-mini{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:12px}
  .cx-mini div{background:var(--panel2);border-radius:10px;padding:10px} .cx-mini small{display:block;font:600 9.5px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--ink3)} .cx-mini b{font-size:16px}
  .cx-vote{border-top:1px solid var(--line);padding:10px 0;font-size:13px;color:var(--ink2)} .cx-vote b{color:var(--ink)} .cx-vote a{color:var(--blue)}
  .cx-spark{position:relative} .cx-sparkl{display:flex;justify-content:space-between;font:10px var(--mono);color:var(--ink3);margin:-12px 2px 18px}
  .cx-round b{display:block;color:var(--ink);font-size:14px}`;

  let hist14 = [], hist6m = null, span = 1825, selId = null;
  function drawSpark() {
    const el = $('cxSpark'); if (!el) return;
    const src = span <= 14 || !hist6m ? hist14 : hist6m, h = src.slice(-span), mx = Math.max(1, ...h.map(d => d.tx_count));
    // Long ranges drop the gap between bars so every day still fits the width it is given.
    el.style.gap = h.length > 240 ? '0' : h.length > 100 ? '1px' : '';
    el.innerHTML = h.map(d => `<i style="height:${Math.round(d.tx_count / mx * 100)}%" title="${d.day}: ${n(d.tx_count)} transactions"></i>`).join('') || '<span class="src">Loading history…</span>';
    const full = span > (hist6m || []).length && hist6m;
    $('cxSparkL').innerHTML = h.length ? `<span>${h[0].day}</span><span>Transactions per day · peak ${n(mx)}${full ? ' · full available history (' + hist6m.length + ' days)' : ''}</span><span>${h[h.length - 1].day}</span>` : '';
    root.querySelectorAll('[data-span]').forEach(b => b.classList.toggle('on', +b.dataset.span === span));
  }
  function stats(s) {
    const el = $('cxStats'); if (!el) return;
    const hh = (s.history_tx_14d || []).filter(d => d.tx_count > 0), full = hh.slice(0, -1).length ? hh.slice(0, -1) : hh;
    const avg = full.length ? full.reduce((a, d) => a + d.tx_count, 0) / full.length : null;
    const half = Math.floor(full.length / 2), a1 = full.slice(0, half), a2 = full.slice(half), m = x => x.reduce((a, d) => a + d.tx_count, 0) / (x.length || 1);
    const tp = a1.length && a2.length ? (m(a2) / m(a1) - 1) * 100 : null, trend = tp == null ? '—' : `<span style="color:var(--${tp >= 0 ? 'good' : 'bad'})">${tp >= 0 ? '▲' : '▼'} ${Math.abs(tp).toFixed(1)}%</span>`;
    const t = [['Market cap', s.cc_price ? '$' + cc(s.cc_price * s.total_cc) : '—'], ['Transactions', n(s.total_transaction)], ['Validators', n(s.total_validator)], ['Super Validators', n(s.total_sv)], ['Parties', n(s.total_parties)], ['CC price', s.cc_price ? '$' + s.cc_price : '—'], ['CC supply', cc(s.total_cc)], ['Rewards paid', cc(s.total_reward) + ' CC'], ['Featured apps', n(s.featured_app_count)], ['Avg tx / day (14d)', n(Math.round(avg))], ['14-day trend', trend], ['Tx per party', n(Math.round(s.total_transaction / s.total_parties))], ['Network version', esc(s.version || '—') + ' · mig ' + n(s.migration)], ['Busiest day (6M)', '<span id="cxPeak">…</span>'], ['Canton Index', '<a href="' + esc(indexHref) + '" id="cxIdx" style="color:var(--blue)">…</a>']];
    const peak = $('cxPeak')?.innerHTML, index = $('cxIdx')?.innerHTML;
    el.innerHTML = t.map(([k, v]) => `<div class="cx-stat"><small>${k}</small><b>${v}</b></div>`).join('');
    if (peak) $('cxPeak').innerHTML = peak;
    if (index) $('cxIdx').innerHTML = index;
    hist14 = s.history_tx_14d || []; drawSpark();
  }
  const norm = (t, x) => t === 'transfers'
    ? { id: 'f' + x.id, time: x.created_at, a: x.sender_address, b: x.receiver_address, amt: cc(x.amount) + ' CC', raw: x }
    : { id: 'u' + x.update_id, time: x.record_time, a: x.update_id, b: x.choice || (x.is_cip56 ? 'CIP-56 token' : 'Ledger update'), amt: x.round ? 'Round ' + x.round : 'Mig ' + x.migration_id, raw: x };
  function draw() {
    const el = $('cxFeed'); if (!el) return;
    const active = typeof document !== 'undefined' ? document.activeElement : null, held = active && el.contains(active) && active.dataset ? active.dataset.id : null;
    const f = filt.toLowerCase();
    const list = rows.filter(r => !f || JSON.stringify(r.raw).toLowerCase().includes(f));
    el.innerHTML = `<div class="cx-row cx-head"><span>Time</span><span>${tab === 'transfers' ? 'Sender' : 'Update ID'}</span><span>${tab === 'transfers' ? 'Receiver' : 'Type'}</span><span style="text-align:right">${tab === 'transfers' ? 'Amount' : 'Round'}</span></div>` +
      (placeholder && rows.length ? `<p class="cx-saved" role="status">Saved copy from ${esc(when(placeholder))}, not live. New rows will replace it as soon as the network answers.</p>` : '') +
      (list.map(r => `<div class="cx-row${r.fresh ? ' new' : ''}${r.id === selId ? ' sel' : ''}" data-id="${esc(r.id)}" role="button" tabindex="0" aria-pressed="${r.id === selId}"><span class="t">${ago(r.time)}</span><span title="${esc(r.a)}">${esc(short(r.a))}</span><span title="${esc(r.b)}">${esc(short(r.b))}</span><span class="amt">${esc(r.amt)}</span></div>`).join('') || `<p class="src" style="padding:16px">${rows.length ? 'Nothing in the live feed matches that.' : 'Loading live activity…'}</p>`);
    rows.forEach(r => r.fresh = false);
    if (held) { const again = [...el.querySelectorAll('.cx-row[data-id]')].find(x => x.dataset.id === held); if (again) again.focus({ preventScroll: true }); }
    $('cxCount').textContent = list.length + ' shown';
    feedStats();
  }
  const bars = (pairs, fmt) => { const mx = Math.max(1, ...pairs.map(p => p[1])); return pairs.map(([k, v]) => `<div class="cx-hb"><span title="${esc(k)}">${esc(k)}</span><div><i style="width:${v / mx * 100}%"></i></div><b>${fmt(v)}</b></div>`).join(''); };
  const owner = a => (a || '').split('::')[0] || '—';
  function feedStats() {
    const el = $('cxFlow'); if (!el) return;
    if (tab !== 'transfers') { el.innerHTML = '<h3>Live flow</h3><p class="src">Switch to Transfers to see volume analytics for the live feed.</p>'; return; }
    const t = rows.map(r => r.raw).filter(x => x.amount != null); if (!t.length) { el.innerHTML = '<h3>Live flow</h3><p class="src">Waiting for transfers…</p>'; return; }
    const vol = t.reduce((a, x) => a + Number(x.amount), 0), big = Math.max(...t.map(x => Number(x.amount)));
    const span = (new Date(t[0].created_at) - new Date(t[t.length - 1].created_at)) / 60000 || 1;
    const recv = {}; t.forEach(x => recv[owner(x.receiver_address)] = (recv[owner(x.receiver_address)] || 0) + Number(x.amount));
    const send = new Set(t.map(x => x.sender_address)).size;
    const bk = [['< 1 CC', 0, 1], ['1–10', 1, 10], ['10–100', 10, 100], ['100–1K', 100, 1e3], ['1K–100K', 1e3, 1e5], ['100K+', 1e5, Infinity]].map(([k, lo, hi]) => [k, t.filter(x => x.amount >= lo && x.amount < hi).length]);
    el.innerHTML = `<h3>${placeholder ? 'Saved flow' : 'Live flow'}</h3><p class="src">${placeholder ? `From the ${t.length} transfers in the saved copy of ${esc(when(placeholder))}. Not live.` : `From the ${t.length} transfers in the feed (${span.toFixed(1)} min).`}</p>
    <div class="cx-mini"><div><small>Volume</small><b>${cc(vol)} CC</b></div><div><small>Avg size</small><b>${cc(vol / t.length)}</b></div><div><small>Largest</small><b>${cc(big)}</b></div>
    <div><small>Per minute</small><b>${n(t.length / span)}</b></div><div><small>Senders</small><b>${n(send)}</b></div><div><small>Value</small><b>${price ? '$' + cc(vol * price) : '—'}</b></div></div>
    <h3 style="font-size:13px;margin-top:6px">Transfer sizes</h3>${bars(bk, n)}
    <h3 style="font-size:13px;margin-top:12px">Top receivers by volume</h3>${bars(Object.entries(recv).sort((a, b) => b[1] - a[1]).slice(0, 6), v => cc(v))}`;
  }
  let price = 0;
  function validators(j) {
    const el = $('cxVal'); if (!el) return;
    const v = j.validators || [], sp = {}; v.forEach(x => { const k = owner(x.sponsor); sp[k] = (sp[k] || 0) + 1; });
    const yr = {}; v.forEach(x => { const y = (x.created_at || '').slice(0, 7); if (y) yr[y] = (yr[y] || 0) + 1; });
    const months = Object.entries(yr).sort().slice(-8);
    el.innerHTML = `<h3>Validators</h3><p class="src">${n(j.count)} licensed validators. ${v.length >= j.count ? "Breakdown across all of them." : `Breakdown from the ${v.length} most recent records.`}</p>
    <h3 style="font-size:13px">Top sponsors (Super Validators)</h3>${bars(Object.entries(sp).sort((a, b) => b[1] - a[1]).slice(0, 7), n)}
    <h3 style="font-size:13px;margin-top:12px">Onboarded by month</h3>${bars(months, n)}`;
  }
  function governance(j) {
    const el = $('cxGov'); if (!el) return;
    const v = j.vote_requests || [], open = v.filter(x => new Date(x.vote_before) > Date.now());
    el.innerHTML = `<h3>Governance</h3><p class="src">${open.length} open vote${open.length === 1 ? '' : 's'} among the latest ${v.length} Super Validator proposals.</p>` +
      v.slice(0, 5).map(x => `<div class="cx-vote"><b>${esc(x.requester || 'Unknown')}</b> · ${new Date(x.vote_before) > Date.now() ? '<span style="color:var(--good)">open until ' : 'closed '}${esc((x.vote_before || '').slice(0, 10))}${new Date(x.vote_before) > Date.now() ? '</span>' : ''}<br>${esc((x.reason_body || '').slice(0, 180))}${(x.reason_body || '').length > 180 ? '…' : ''}${x.reason_url ? ` <a href="${esc(safeHref(x.reason_url))}" target="_blank" rel="noopener">Details</a>` : ''}</div>`).join('');
  }
  function detail(r) {
    const s = $('cxSide'); if (!s) return;
    s.innerHTML = `<h3>${tab === 'transfers' ? 'Transfer' : 'Ledger update'}</h3><div class="cx-kv">${Object.entries(r.raw).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `<span>${esc(k.replace(/_/g, ' '))}</span><code>${esc(typeof v === 'object' ? JSON.stringify(v, null, 1) : String(v))}</code>`).join('')}</div>
    <div class="cx-disc">Source: Lighthouse by CantonLoop, Canton's public feed.<br>Infiniti Markets LLC does not verify or audit records.<br>Not affiliated with Canton Network or DigitalAsset.<br>Information only — not investment advice or an offer.</div>`;
  }
  async function poll() {
    if (!alive) return;
    // A hidden browser tab reads nothing; it starts again when it is shown.
    if (hidden()) return;
    const run = generation;
    if (!paused) {
      try {
        const t = tab, g = generation, j = await get(t, '&limit=25');
        if (!alive || g !== generation || t !== tab) return;
        const list = (j[t] || []).map(x => norm(t, x));
        const same = stale[t] && placeholder === observations[t] && rows.length;
        if (!same) {
          // Saved rows and live rows are never mixed: one replaces the other, so sizes, pace and receivers describe one set.
          if (stale[t] || placeholder) { rows = []; seen.clear(); selId = null; }
          placeholder = stale[t] ? observations[t] : 0;
          const first = !rows.length;
          list.reverse().forEach(r => { if (!seen.has(r.id)) { seen.add(r.id); r.fresh = !first; rows.unshift(r); } });
          rows = rows.slice(0, 200);
          if (first && rows.length) selId = rows[0].id;
          draw();
          if (first && rows.length) detail(rows[0]);
        }
        setMsg('');
      } catch (e) { if (alive && run === generation) setMsg(e.message); }
    }
    // A read that outlived its view must not start a second polling loop in the next one.
    if (!alive || run !== generation) return;
    status();
    timer = later(poll, 12000);
  }
  const setMsg = m => { const e = $('cxMsg'); if (e) e.textContent = m; };
  function switchTab(t) { tab = t; rows = []; seen.clear(); selId = null; placeholder = 0; root.querySelectorAll('.cx-tab[data-t]').forEach(b => { b.classList.toggle('on', b.dataset.t === t); b.setAttribute('aria-pressed', String(b.dataset.t === t)); }); draw(); clearTimeout(timer); poll(); }
  async function lookup(q) {
    const s = $('cxSide'); if (!s) return; s.innerHTML = '<p class="src">Searching the network…</p>';
    try {
      const j = await get('search', '&q=' + encodeURIComponent(q));
      const items = Array.isArray(j) ? j : (j.results || j.items || Object.values(j).find(Array.isArray) || []);
      s.innerHTML = `<h3>Network search: “${esc(q)}”</h3>` + (items.length ? items.slice(0, 12).map(x => `<div class="cx-kv" style="border-top:1px solid var(--line);padding-top:8px;margin-top:8px">${Object.entries(x).filter(([, v]) => v != null && v !== '' && typeof v !== 'object').slice(0, 6).map(([k, v]) => `<span>${esc(k)}</span><code>${esc(String(v))}</code>`).join('')}</div>`).join('') : `<div class="cx-kv">${Object.entries(j).filter(([, v]) => v != null && typeof v !== 'object').map(([k, v]) => `<span>${esc(k)}</span><code>${esc(String(v))}</code>`).join('') || '<p class="src">No matches on the network.</p>'}</div>`);
    } catch (e) { s.innerHTML = `<p class="src">${esc(e.message)}</p>`; }
  }

  window.CantonExplorer = {
    /* embedded: the same Explorer inside another page (the Network page's Explorer tab). It leaves out the big page
       header, which that page already has, and nothing else. */
    render({ view, esc: e, embedded = false, loadIndex, indexHref: href, onObserved }) {
      this.destroy(); generation++; loaded = new Set(); observations = {}; stale = {}; hist14 = []; hist6m = null; price = 0; tab = 'transfers';
      esc = e || (v => String(v == null ? '' : v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')); alive = true; paused = false; rows = []; seen.clear(); filt = ''; selId = null; placeholder = 0; statsWaiting = false;
      observed = typeof onObserved === 'function' ? onObserved : null; indexHref = href || '#/index'; host = view;
      if (!document.getElementById('cxCss')) document.head.insertAdjacentHTML('beforeend', `<style id="cxCss">${CSS}</style>`);
      view.innerHTML = `<div class="cx-root${embedded ? ' cx-embedded' : ''}">${embedded ? '' : pageHead({ eyebrow: 'Intelligence', primary: 'Canton Explorer.', secondary: 'Live network activity.', lede: 'Live activity on the Canton Network: totals, the last 14 days, and every new transfer and ledger update as it lands.' })}
      <p class="src" id="cxFresh" role="status">Connecting to network…</p><div class="cx-stats" id="cxStats">${'<div class="cx-stat"><small>Loading</small><b>…</b></div>'.repeat(15)}</div>
      <div class="cx-bar" style="margin:0 0 8px"><h3 style="margin:0 auto 0 0">Transactions per day</h3>${[[30, '30D'], [60, '60D'], [90, '90D'], [365, '1Y'], [1825, '5Y']].map(([v, l]) => `<button type="button" class="cx-tab" data-span="${v}">${l}</button>`).join('')}</div><div class="cx-spark" id="cxSpark" title="Transactions per day, last 14 days"></div><div class="cx-sparkl" id="cxSparkL"></div>
      <div class="cx-bar"><input id="cxQ" type="search" placeholder="Filter the live feed, or press Enter to search the network (party, update ID, name)" aria-label="Search transactions">
      <button type="button" class="cx-tab on" data-t="transfers" aria-pressed="true">Transfers</button><button type="button" class="cx-tab" data-t="transactions" aria-pressed="false">Updates</button>
      <button type="button" class="cx-tab" id="cxPause">Pause</button><span class="cx-live off" id="cxLive" role="status">Connecting…</span><span class="pill" id="cxCount"></span><span class="src" id="cxMsg"></span></div>
      <div class="cx-wrap"><div class="cx-feed" id="cxFeed" aria-label="Network feed"></div><aside class="cx-side" id="cxSide" tabindex="0" aria-label="Record details" aria-live="polite"><h3>Details</h3><p class="src">Click a row to see the full record, or search for a party or update ID.</p></aside></div>
      <div class="cx-grid2"><div class="cx-card" id="cxFlow"></div><div class="cx-card" id="cxVal"><h3>Validators</h3><div class="loading-slot" data-loading></div></div><div class="cx-card" id="cxGov"><h3>Governance</h3><div class="loading-slot" data-loading></div></div></div>
      <h3 style="margin-top:22px">Recent rounds</h3><div class="cx-rounds" id="cxRounds"></div>
      <p class="src" style="margin-top:14px">Network data from Lighthouse by CantonLoop. Refreshes about every 12 seconds.</p></div>`;
      root = view.querySelector('.cx-root');
      draw();
      const g = generation;
      const applyStats = j => { price = Number(j.cc_price) || 0; stats(j); feedStats(); };
      const applyHistory = j => { hist6m = j.history || []; drawSpark(); const pk = hist6m.reduce((a, d) => d.tx_count > a.tx_count ? d : a, { tx_count: 0 }); const el = $('cxPeak'); if (el) el.innerHTML = n(pk.tx_count) + '<small style="display:block;margin-top:4px;font-size:10px;color:var(--ink3)">' + (pk.day || '') + '</small>'; };
      const applyRounds = j => { const el = $('cxRounds'); if (el) el.innerHTML = (j.rounds || []).map(r => `<div class="cx-round"><b>#${n(r.round)}</b>${ago(r.open_at)}<br>validator coupon ${r.issuance_per_validator_reward_coupon ?? '—'}</div>`).join(''); };
      fetch('/canton/data/explorer-startup.json', { signal: AbortSignal.timeout(5000) }).then(r => r.ok ? r.json() : null).then(s => {
        if (!s || !alive || g !== generation) return;
        const data = s.data, at = Date.parse(s.capturedAt);
        if (!loaded.has('stats')) { observations.stats = at; applyStats(data.stats); }
        if (!loaded.has('stats/tx-history')) applyHistory(data['stats/tx-history']);
        if (!loaded.has('rounds')) applyRounds(data.rounds);
        if (!loaded.has('transfers') && tab === 'transfers') { observations.transfers = at; placeholder = at; rows = (data.transfers.transfers || []).map(x => norm('transfers', x)); rows.forEach(r => seen.add(r.id)); selId = rows[0]?.id; draw(); if (rows[0]) detail(rows[0]); }
        freshness();
      }).catch(() => {});
      const loadStats = () => hidden() ? void (statsWaiting = true) : get('stats').then(j => { applyStats(j); later(loadStats, 60000); }).catch(err => { if (alive && g === generation) { setMsg(err.message); later(loadStats, 15000); } });
      loadStats();
      onVisible = () => { if (!alive || hidden()) return; clearTimeout(timer); poll(); if (statsWaiting) { statsWaiting = false; loadStats(); } };
      document.addEventListener('visibilitychange', onVisible);
      view.querySelectorAll('[data-span]').forEach(b => b.onclick = () => { span = +b.dataset.span; drawSpark(); });
      const loadHist = (tries) => get('stats/tx-history', '&window=6m').then(applyHistory).catch(() => { if (tries && alive && g === generation) later(() => loadHist(tries - 1), 15000); });
      later(() => loadHist(3), 4000);
      const index = typeof loadIndex === 'function' ? loadIndex : window.CantonIndex ? () => window.CantonIndex.load() : null;
      if (index) Promise.resolve().then(index).then(d => { if (!alive || g !== generation) return; const level = d.currentLevel ?? d.series.at(-1)?.v, prior = d.series.at(-2)?.v; const e = $('cxIdx'); if (e && Number.isFinite(level)) { e.textContent = level.toFixed(1); if (prior > 0) e.insertAdjacentHTML('beforeend', `<small style="display:inline;margin-left:6px;color:var(--${level >= prior ? 'good' : 'bad'})">${level >= prior ? '▲' : '▼'} ${Math.abs((level / prior - 1) * 100).toFixed(2)}%</small>`); e.title = `${d.liveError ? 'Last stored pricing' : 'Live pricing'} · ${d.generated}`; } }).catch(() => { const e = $('cxIdx'); if (e && alive && g === generation) { e.textContent = '—'; e.title = 'The index level is not available right now'; } });
      later(() => get('validators', '&limit=200').then(validators).catch(() => { const e = $('cxVal'); if (alive && g === generation && e) e.innerHTML = '<h3>Validators</h3><p class="src">Validator data is busy. Refresh in a minute.</p>'; }), 7000);
      later(() => get('governance', '&limit=20').then(governance).catch(() => { const e = $('cxGov'); if (alive && g === generation && e) e.innerHTML = '<h3>Governance</h3><p class="src">Governance data is busy. Refresh in a minute.</p>'; }), 10000);
      later(() => get('rounds', '&limit=12').then(applyRounds).catch(() => {}), 2000);
      view.querySelectorAll('.cx-tab[data-t]').forEach(b => b.onclick = () => switchTab(b.dataset.t));
      $('cxPause').onclick = ev => { paused = !paused; ev.target.textContent = paused ? 'Resume' : 'Pause'; status(); if (!paused) { clearTimeout(timer); poll(); } };
      const q = $('cxQ');
      q.oninput = () => { filt = q.value.trim(); draw(); };
      q.onkeydown = ev => { if (ev.key === 'Enter' && q.value.trim()) lookup(q.value.trim()); };
      const open = row => { root.querySelectorAll('.cx-row.sel').forEach(x => { x.classList.remove('sel'); x.setAttribute('aria-pressed', 'false'); }); row.classList.add('sel'); row.setAttribute('aria-pressed', 'true'); selId = row.dataset.id; const r = rows.find(x => x.id === row.dataset.id); if (r) detail(r); };
      $('cxFeed').onclick = ev => { const row = ev.target.closest('.cx-row[data-id]'); if (row) open(row); };
      $('cxFeed').onkeydown = ev => { if (ev.key !== 'Enter' && ev.key !== ' ') return; const row = ev.target.closest('.cx-row[data-id]'); if (!row) return; ev.preventDefault(); open(row); };
      poll();
    },
    /* Stops every timer, request and listener. Given an element, it only acts when the Explorer is mounted there, so
       one page leaving cannot stop the Explorer another page has just opened. */
    destroy(only) {
      if (only && host !== only) return;
      alive = false; generation++; clearTimeout(timer); timer = null; tasks.forEach(clearTimeout); tasks = [];
      requests.forEach(c => { clearTimeout(c.timeout); c.abort(); }); requests.clear();
      if (onVisible) { document.removeEventListener('visibilitychange', onVisible); onVisible = null; }
      observed = null; statsWaiting = false;
      if (root && root.parentNode) root.parentNode.removeChild(root);
      root = null; host = null;
    },
    /* True while the feed's newest data is recent enough for the LIVE label. */
    isLive: () => alive && isLive(),
  };
})();
