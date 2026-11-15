/* Canton Explorer — live network stats and a searchable, auto-updating feed of
   transfers and updates, read through /api/public/explorer. */
(function () {
  const API = (/(^|\.)w3ai\.io$/.test(location.hostname) ? 'https://canton-ecosystem-compass.lovable.app' : '') + '/api/public/explorer';
  let timer = null, alive = false, tab = 'transfers', paused = false, rows = [], seen = new Set(), filt = '', esc;
  const n = v => v == null || v === '' ? '—' : Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const cc = v => { const x = Number(v); return !isFinite(x) ? '—' : x >= 1e9 ? (x / 1e9).toFixed(2) + 'B' : x >= 1e6 ? (x / 1e6).toFixed(2) + 'M' : x >= 1e3 ? (x / 1e3).toFixed(1) + 'K' : x.toFixed(2); };
  const short = s => !s ? '—' : s.length > 22 ? s.slice(0, 10) + '…' + s.slice(-8) : s;
  const ago = t => { const s = Math.max(0, (Date.now() - new Date(t)) / 1000); return s < 60 ? Math.round(s) + 's ago' : s < 3600 ? Math.round(s / 60) + 'm ago' : Math.round(s / 3600) + 'h ago'; };
  const get = async (p, extra = '') => { const url = `${API}?p=${p}${extra}`; let r; try { r = await fetch(url); if (r.status === 429 || r.status >= 500) throw r; } catch { await new Promise(ok => setTimeout(ok, 3000)); r = await fetch(url); } const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Unavailable'); return j; };

  const CSS = `.cx-stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:8px 0 18px}
  .cx-stat{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px 16px}
  .cx-stat small{display:block;font:600 10px var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--ink3)}
  .cx-stat b{display:block;font-size:22px;margin-top:6px;color:var(--ink)}
  .cx-spark{display:flex;align-items:flex-end;gap:2px;height:240px;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:18px}
  .cx-spark i{flex:1;background:var(--blue);opacity:.75;border-radius:3px 3px 0 0;min-height:3px}
  .cx-spark i:hover{opacity:1}
  .cx-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px}
  .cx-bar input{flex:1 1 320px;padding:11px 14px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:var(--ink);font:inherit}
  .cx-tab{padding:9px 14px;border-radius:999px;border:1px solid var(--line);background:var(--panel);color:var(--ink2);cursor:pointer;font:inherit}
  .cx-tab.on{background:var(--blue);color:#0b0b0c;border-color:var(--blue)}
  .cx-live{display:inline-flex;align-items:center;gap:6px;font:600 11px var(--mono);color:var(--ink3)}
  .cx-live i{width:8px;height:8px;border-radius:50%;background:var(--good);box-shadow:0 0 0 0 var(--good);animation:cxp 1.6s infinite}
  .cx-live.off i{background:var(--neutral);animation:none}
  @keyframes cxp{0%{box-shadow:0 0 0 0 rgba(63,180,124,.6)}100%{box-shadow:0 0 0 9px rgba(63,180,124,0)}}
  .cx-wrap{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:14px}
  @media(max-width:1000px){.cx-wrap{grid-template-columns:1fr}.cx-stats{grid-template-columns:repeat(3,minmax(0,1fr))}}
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
  .cx-rounds{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px;margin-top:18px}
  .cx-round{flex:0 0 auto;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:12px var(--mono);color:var(--ink2)}
  .cx-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:14px;margin-top:18px}
  .cx-card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:16px}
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

  let hist14 = [], hist6m = null, span = 30;
  function drawSpark() {
    const el = document.getElementById('cxSpark'); if (!el) return;
    const src = span <= 14 || !hist6m ? hist14 : hist6m, h = src.slice(-span), mx = Math.max(1, ...h.map(d => d.tx_count));
    el.innerHTML = h.map(d => `<i tabindex="0" role="img" aria-label="${d.day}: ${n(d.tx_count)} transactions" style="height:${Math.round(d.tx_count / mx * 100)}%" title="${d.day}: ${n(d.tx_count)} transactions"></i>`).join('') || (window.CantonAnalytics?.state('Transaction history unavailable', 'No observations returned for this period.') || '<span class="src">History unavailable</span>');
    const full = span > (hist6m || []).length && hist6m;
    document.getElementById('cxSparkL').innerHTML = h.length ? `<span>${h[0].day}</span><span>Transactions per day · peak ${n(mx)}${full ? ' · full available history (' + hist6m.length + ' days)' : ''}</span><span>${h[h.length - 1].day}</span>` : '';
    document.querySelectorAll('[data-span]').forEach(b => (b.classList.toggle('on', +b.dataset.span === span), b.setAttribute('aria-pressed', String(+b.dataset.span === span))));
  }
  function stats(s) {
    const el = document.getElementById('cxStats'); if (!el) return;
    const hh = (s.history_tx_14d || []).filter(d => d.tx_count > 0), full = hh.slice(0, -1).length ? hh.slice(0, -1) : hh;
    const avg = full.length ? full.reduce((a, d) => a + d.tx_count, 0) / full.length : null;
    const half = Math.floor(full.length / 2), a1 = full.slice(0, half), a2 = full.slice(half), m = x => x.reduce((a, d) => a + d.tx_count, 0) / (x.length || 1);
    const tp = a1.length && a2.length ? (m(a2) / m(a1) - 1) * 100 : null, trend = tp == null ? '—' : `<span style="color:var(--${tp >= 0 ? 'good' : 'bad'})">${tp >= 0 ? '▲' : '▼'} ${Math.abs(tp).toFixed(1)}%</span>`;
    const t = [['Market cap', s.cc_price ? '$' + cc(s.cc_price * s.total_cc) : '—'], ['Transactions', n(s.total_transaction)], ['Validators', n(s.total_validator)], ['Super Validators', n(s.total_sv)], ['Parties', n(s.total_parties)], ['CC price', s.cc_price ? '$' + s.cc_price : '—'], ['CC supply', cc(s.total_cc)], ['Rewards paid', cc(s.total_reward) + ' CC'], ['Featured apps', n(s.featured_app_count)], ['Avg tx / day (14d)', n(Math.round(avg))], ['14-day trend', trend], ['Tx per party', n(Math.round(s.total_transaction / s.total_parties))], ['Network version', esc(s.version || '—') + ' · mig ' + n(s.migration)], ['Busiest day (6M)', '<span id="cxPeak">…</span>'], ['Canton Index', '<a href="#/index" id="cxIdx" style="color:var(--blue)">…</a>']];
    el.innerHTML = t.map(([k, v]) => `<div class="cx-stat"><small>${k}</small><b>${v}</b></div>`).join('');
    hist14 = s.history_tx_14d || []; drawSpark();
  }
  const norm = (t, x) => t === 'transfers'
    ? { id: 'f' + x.id, time: x.created_at, a: x.sender_address, b: x.receiver_address, amt: cc(x.amount) + ' CC', raw: x }
    : { id: 'u' + x.update_id, time: x.record_time, a: x.update_id, b: x.choice || (x.is_cip56 ? 'CIP-56 token' : 'Ledger update'), amt: x.round ? 'Round ' + x.round : 'Mig ' + x.migration_id, raw: x };
  function draw() {
    const el = document.getElementById('cxFeed'); if (!el) return;
    const f = filt.toLowerCase();
    const list = rows.filter(r => !f || JSON.stringify(r.raw).toLowerCase().includes(f));
    el.innerHTML = `<div class="cx-row cx-head"><span>Time</span><span>${tab === 'transfers' ? 'Sender' : 'Update ID'}</span><span>${tab === 'transfers' ? 'Receiver' : 'Type'}</span><span style="text-align:right">${tab === 'transfers' ? 'Amount' : 'Round'}</span></div>` +
      (list.map(r => `<div class="cx-row${r.fresh ? ' new' : ''}" data-id="${esc(r.id)}" tabindex="0" role="button" aria-label="${esc((tab === 'transfers' ? 'Transfer ' : 'Update ') + r.amt + ', ' + short(r.a) + ' to ' + short(r.b))}"><span class="t">${ago(r.time)}</span><span title="${esc(r.a)}">${esc(short(r.a))}</span><span title="${esc(r.b)}">${esc(short(r.b))}</span><span class="amt">${esc(r.amt)}</span></div>`).join('') || `<p class="src" style="padding:16px">${rows.length ? 'Nothing in the live feed matches that.' : 'Loading live activity…'}</p>`);
    rows.forEach(r => r.fresh = false);
    document.getElementById('cxCount').textContent = list.length + ' shown';
    if (feedError && !rows.length) el.innerHTML = window.CantonAnalytics?.state('Activity unavailable', feedError, 'error') || feedError;
    feedStats();
  }
  const bars = (pairs, fmt) => { const mx = Math.max(1, ...pairs.map(p => p[1])); return pairs.map(([k, v]) => `<div class="cx-hb"><span title="${esc(k)}">${esc(k)}</span><div><i style="width:${v / mx * 100}%"></i></div><b>${fmt(v)}</b></div>`).join(''); };
  const owner = a => (a || '').split('::')[0] || '—';
  function feedStats() {
    const el = document.getElementById('cxFlow'); if (!el) return;
    if (tab !== 'transfers') { el.innerHTML = '<h3>Live flow</h3><p class="src">Switch to Transfers to see volume analytics for the live feed.</p>'; return; }
    const t = rows.map(r => r.raw).filter(x => x.amount != null); if (!t.length) { el.innerHTML = '<h3>Live flow</h3><p class="src">Waiting for transfers…</p>'; return; }
    const vol = t.reduce((a, x) => a + Number(x.amount), 0), big = Math.max(...t.map(x => Number(x.amount)));
    const span = (new Date(t[0].created_at) - new Date(t[t.length - 1].created_at)) / 60000 || 1;
    const recv = {}; t.forEach(x => recv[owner(x.receiver_address)] = (recv[owner(x.receiver_address)] || 0) + Number(x.amount));
    const send = new Set(t.map(x => x.sender_address)).size;
    const bk = [['< 1 CC', 0, 1], ['1–10', 1, 10], ['10–100', 10, 100], ['100–1K', 100, 1e3], ['1K–100K', 1e3, 1e5], ['100K+', 1e5, Infinity]].map(([k, lo, hi]) => [k, t.filter(x => x.amount >= lo && x.amount < hi).length]);
    el.innerHTML = `<h3>Live flow</h3><p class="src">From the ${t.length} transfers in the feed (${span.toFixed(1)} min).</p>
    <div class="cx-mini"><div><small>Volume</small><b>${cc(vol)} CC</b></div><div><small>Avg size</small><b>${cc(vol / t.length)}</b></div><div><small>Largest</small><b>${cc(big)}</b></div>
    <div><small>Per minute</small><b>${n(t.length / span)}</b></div><div><small>Senders</small><b>${n(send)}</b></div><div><small>Value</small><b>${price ? '$' + cc(vol * price) : '—'}</b></div></div>
    <h3 style="font-size:13px;margin-top:6px">Transfer sizes</h3>${bars(bk, n)}
    <h3 style="font-size:13px;margin-top:12px">Top receivers by volume</h3>${bars(Object.entries(recv).sort((a, b) => b[1] - a[1]).slice(0, 6), v => cc(v))}`;
  }
  let price = 0, feedError = '';
  function validators(j) {
    const el = document.getElementById('cxVal'); if (!el) return;
    const v = j.validators || [], sp = {}; v.forEach(x => { const k = owner(x.sponsor); sp[k] = (sp[k] || 0) + 1; });
    const yr = {}; v.forEach(x => { const y = (x.created_at || '').slice(0, 7); if (y) yr[y] = (yr[y] || 0) + 1; });
    const months = Object.entries(yr).sort().slice(-8);
    el.innerHTML = `<h3>Validators</h3><p class="src">${n(j.count)} licensed validators. ${v.length >= j.count ? "Breakdown across all of them." : `Breakdown from the ${v.length} most recent records.`}</p>
    <h3 style="font-size:13px">Top sponsors (Super Validators)</h3>${bars(Object.entries(sp).sort((a, b) => b[1] - a[1]).slice(0, 7), n)}
    <h3 style="font-size:13px;margin-top:12px">Onboarded by month</h3>${bars(months, n)}`;
  }
  function governance(j) {
    const el = document.getElementById('cxGov'); if (!el) return;
    const v = j.vote_requests || [], open = v.filter(x => new Date(x.vote_before) > Date.now());
    el.innerHTML = `<h3>Governance</h3><p class="src">${open.length} open vote${open.length === 1 ? '' : 's'} among the latest ${v.length} Super Validator proposals.</p>` +
      v.slice(0, 5).map(x => `<div class="cx-vote"><b>${esc(x.requester || 'Unknown')}</b> · ${new Date(x.vote_before) > Date.now() ? '<span style="color:var(--good)">open until ' : 'closed '}${esc((x.vote_before || '').slice(0, 10))}${new Date(x.vote_before) > Date.now() ? '</span>' : ''}<br>${esc((x.reason_body || '').slice(0, 180))}${(x.reason_body || '').length > 180 ? '…' : ''}${x.reason_url ? ` <a href="${esc(x.reason_url)}" target="_blank" rel="noopener">Details</a>` : ''}</div>`).join('');
  }
  function detail(r) {
    const s = document.getElementById('cxSide');
    s.innerHTML = `<h3>${tab === 'transfers' ? 'Transfer' : 'Ledger update'}</h3><div class="cx-kv">${Object.entries(r.raw).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `<span>${esc(k.replace(/_/g, ' '))}</span><code>${esc(typeof v === 'object' ? JSON.stringify(v, null, 1) : String(v))}</code>`).join('')}</div>`;
  }
  async function poll() {
    if (!alive) return;
    if (!paused) {
      try {
        const j = await get(tab, '&limit=25');
        const t = tab, list = (j[t] || []).map(x => norm(t, x));
        const first = !rows.length;
        list.reverse().forEach(r => { if (!seen.has(r.id)) { seen.add(r.id); r.fresh = !first; rows.unshift(r); } });
        rows = rows.slice(0, 200); feedError = ''; draw(); setMsg(''); const status = document.getElementById('cxLive'); if (status) { status.classList.remove('off'); status.innerHTML = '<i></i>LIVE'; }
      } catch (e) { feedError = e.message; setMsg(e.message); const el = document.getElementById('cxFeed'); if (el && !rows.length) el.innerHTML = window.CantonAnalytics?.state('Activity unavailable', e.message, 'error') || e.message; const status = document.getElementById('cxLive'); if (status) { status.classList.add('off'); status.innerHTML = '<i></i>UNAVAILABLE'; } }
    }
    timer = setTimeout(poll, 12000);
  }
  const setMsg = m => { const e = document.getElementById('cxMsg'); if (e) e.textContent = m; };
  function switchTab(t) { tab = t; rows = []; seen.clear(); feedError = ''; document.querySelectorAll('.cx-tab[data-t]').forEach(b => (b.classList.toggle('on', b.dataset.t === t), b.setAttribute('aria-pressed', String(b.dataset.t === t)))); draw(); clearTimeout(timer); poll(); }
  async function lookup(q) {
    const s = document.getElementById('cxSide'); s.innerHTML = '<p class="src">Searching the network…</p>';
    try {
      const j = await get('search', '&q=' + encodeURIComponent(q));
      const items = Array.isArray(j) ? j : (j.results || j.items || Object.values(j).find(Array.isArray) || []);
      s.innerHTML = `<h3>Network search: “${esc(q)}”</h3>` + (items.length ? items.slice(0, 12).map(x => `<div class="cx-kv" style="border-top:1px solid var(--line);padding-top:8px;margin-top:8px">${Object.entries(x).filter(([, v]) => v != null && v !== '' && typeof v !== 'object').slice(0, 6).map(([k, v]) => `<span>${esc(k)}</span><code>${esc(String(v))}</code>`).join('')}</div>`).join('') : `<div class="cx-kv">${Object.entries(j).filter(([, v]) => v != null && typeof v !== 'object').map(([k, v]) => `<span>${esc(k)}</span><code>${esc(String(v))}</code>`).join('') || '<p class="src">No matches on the network.</p>'}</div>`);
    } catch (e) { s.innerHTML = `<p class="src">${esc(e.message)}</p>`; }
  }

  window.CantonExplorer = {
    render({ view, esc: e }) {
      esc = e; window.CantonAnalytics?.prepare(view, 'explorer'); feedError = ''; alive = true; paused = false; rows = []; seen.clear(); filt = '';
      if (!document.getElementById('cxCss')) document.head.insertAdjacentHTML('beforeend', `<style id="cxCss">${CSS}</style>`);
      view.innerHTML = `<header class="an-header"><div><div class="eyebrow">Intelligence / Explorer</div><h1>Canton Explorer</h1><p class="lede">Network activity, Canton Coin and ledger observations.</p></div><span class="an-tag">Lighthouse · CantonLoop</span></header><div class="an-source cx-source"><span>Public network observations</span><span id="cxChecked">Awaiting source response</span></div>
      <div class="cx-stats" id="cxStats">${Array.from({length:15}, () => '<div class="cx-stat"><small>Loading observation</small>' + (window.CantonAnalytics?.skeleton() || '<b>…</b>') + '</div>').join('')}</div>
      <section class="cx-chart-panel" aria-label="Transactions per day"><div class="cx-bar" style="margin:0 0 8px"><h2 style="margin:0 auto 0 0">Transactions per day</h2>${[[30, '30D'], [60, '60D'], [90, '90D'], [365, '1Y'], [1825, '5Y']].map(([v, l]) => `<button class="cx-tab" data-span="${v}" aria-pressed="${span === v}">${l}</button>`).join('')}</div><div class="cx-spark" id="cxSpark" aria-label="Transaction history">${window.CantonAnalytics?.skeleton("Loading transaction history") || ""}</div><div class="cx-sparkl" id="cxSparkL"></div><p class="src">Source · Lighthouse daily transaction observations. Longer ranges show only available history.</p></section>
      <div class="cx-bar"><input id="cxQ" type="search" placeholder="Search party, update ID or name" aria-label="Search transactions">
      <button class="cx-tab on" aria-pressed="true" data-t="transfers">Transfers</button><button class="cx-tab" aria-pressed="false" data-t="transactions">Updates</button>
      <button class="cx-tab" id="cxPause">Pause</button><span class="cx-live" id="cxLive"><i></i>LIVE</span><span class="pill" id="cxCount"></span><span class="src" id="cxMsg" role="status"></span></div>
      <div class="cx-wrap"><div class="cx-feed" id="cxFeed"></div><aside class="cx-side" id="cxSide"><h3>Details</h3><p class="src">No record selected.</p></aside></div>
      <div class="cx-grid2"><div class="cx-card" id="cxFlow"></div><div class="cx-card" id="cxVal"><h3>Validators</h3><p class="src">Loading…</p></div><div class="cx-card" id="cxGov"><h3>Governance</h3><p class="src">Loading…</p></div></div>
      <h3 style="margin-top:22px">Recent rounds</h3><div class="cx-rounds" id="cxRounds"></div>
      <p class="src" style="margin-top:14px">Network data from Lighthouse by CantonLoop. Refreshes about every 12 seconds.</p>`;
      draw();
      get('stats').then(j => { price = Number(j.cc_price) || 0; stats(j); feedStats(); document.getElementById('cxChecked').textContent = 'Response received · ' + new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC'; }).catch(err => { setMsg(err.message); const el = document.getElementById('cxStats'); if (el) el.innerHTML = Array.from({length:15}, (_, i) => `<div class="cx-stat"><small>${['Market cap', 'Transactions', 'Validators', 'Super Validators', 'Parties', 'CC price', 'CC supply', 'Rewards paid', 'Featured apps', 'Avg tx / day (14d)', '14-day trend', 'Tx per party', 'Network version', 'Busiest day (6M)', 'Canton Index'][i]}</small><b>—</b><small>Unavailable</small></div>`).join(''); document.getElementById('cxChecked').textContent = 'Source unavailable'; });
      view.querySelectorAll('[data-span]').forEach(b => b.onclick = () => { span = +b.dataset.span; drawSpark(); });
      const loadHist = (tries) => get('stats/tx-history', '&window=6m').then(j => { hist6m = j.history || []; drawSpark(); const pk = hist6m.reduce((a, d) => d.tx_count > a.tx_count ? d : a, { tx_count: 0 }); const e = document.getElementById('cxPeak'); if (e) e.innerHTML = n(pk.tx_count) + '<small style="display:block;margin-top:4px;font-size:10px;color:var(--ink3)">' + (pk.day || '') + '</small>'; }).catch(() => { const el = document.getElementById('cxSpark'); if (el && !hist14.length) el.innerHTML = window.CantonAnalytics?.state('Transaction history unavailable', 'Source observations could not be loaded.') || 'History unavailable'; if (tries && alive) setTimeout(() => loadHist(tries - 1), 5000); });
      setTimeout(() => loadHist(3), 800);
      if (window.CantonIndex) window.CantonIndex.load().then(d => { const v = d.series[d.series.length - 1], p = d.series[d.series.length - 2]; const e = document.getElementById('cxIdx'); if (e) e.innerHTML = v.v.toFixed(1) + `<small style="display:inline;margin-left:6px;color:var(--${v.v >= p.v ? 'good' : 'bad'})">${v.v >= p.v ? '▲' : '▼'} ${Math.abs((v.v / p.v - 1) * 100).toFixed(2)}%</small>`; }).catch(() => { const el = document.getElementById('cxIdx'); if (el) el.textContent = 'Unavailable'; });
      setTimeout(() => get('validators', '&limit=200').then(validators).catch(() => { const e = document.getElementById('cxVal'); if (e) e.innerHTML = '<h3>Validators</h3><p class="src">Validator data is busy. Refresh in a minute.</p>'; }), 1500);
      setTimeout(() => get('governance', '&limit=20').then(governance).catch(() => { const e = document.getElementById('cxGov'); if (e) e.innerHTML = '<h3>Governance</h3><p class="src">Governance data is busy. Refresh in a minute.</p>'; }), 3000);
      get('rounds', '&limit=12').then(j => { document.getElementById('cxRounds').innerHTML = (j.rounds || []).map(r => `<div class="cx-round"><b>#${n(r.round)}</b>${ago(r.open_at)}<br>validator coupon ${r.issuance_per_validator_reward_coupon ?? '—'}</div>`).join(''); }).catch(() => { const el = document.getElementById('cxRounds'); if (el) el.innerHTML = window.CantonAnalytics?.state('Rounds unavailable') || 'Unavailable'; });
      view.querySelectorAll('.cx-tab[data-t]').forEach(b => b.onclick = () => switchTab(b.dataset.t));
      document.getElementById('cxPause').onclick = ev => { paused = !paused; ev.target.textContent = paused ? 'Resume' : 'Pause'; document.getElementById('cxLive').classList.toggle('off', paused); };
      const q = document.getElementById('cxQ');
      q.oninput = () => { filt = q.value.trim(); draw(); };
      q.onkeydown = ev => { if (ev.key === 'Enter' && q.value.trim()) lookup(q.value.trim()); };
      document.getElementById('cxFeed').onkeydown = ev => { if (['Enter', ' '].includes(ev.key) && ev.target.matches('[data-id]')) { ev.preventDefault(); ev.target.click(); } };
      document.getElementById('cxFeed').onclick = ev => { const row = ev.target.closest('.cx-row[data-id]'); if (!row) return; document.querySelectorAll('.cx-row.sel').forEach(x => x.classList.remove('sel')); row.classList.add('sel'); const r = rows.find(x => x.id === row.dataset.id); if (r) detail(r); };
      poll();
    },
    destroy() { alive = false; clearTimeout(timer); },
  };
})();
