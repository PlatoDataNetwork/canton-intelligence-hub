/* Canton Explorer — live network stats and a searchable, auto-updating feed of
   transfers and updates, read through /api/public/explorer. */
(function () {
  const API = (/(^|\.)w3ai\.io$/.test(location.hostname) ? 'https://canton-ecosystem-compass.lovable.app' : '') + '/api/public/explorer';
  let timer = null, alive = false, tab = 'transfers', paused = false, rows = [], seen = new Set(), filt = '', esc;
  const n = v => v == null || v === '' ? '—' : Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const cc = v => { const x = Number(v); return !isFinite(x) ? '—' : x >= 1e9 ? (x / 1e9).toFixed(2) + 'B' : x >= 1e6 ? (x / 1e6).toFixed(2) + 'M' : x >= 1e3 ? (x / 1e3).toFixed(1) + 'K' : x.toFixed(2); };
  const short = s => !s ? '—' : s.length > 22 ? s.slice(0, 10) + '…' + s.slice(-8) : s;
  const ago = t => { const s = Math.max(0, (Date.now() - new Date(t)) / 1000); return s < 60 ? Math.round(s) + 's ago' : s < 3600 ? Math.round(s / 60) + 'm ago' : Math.round(s / 3600) + 'h ago'; };
  const get = async (p, extra = '') => { const r = await fetch(`${API}?p=${p}${extra}`); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Unavailable'); return j; };

  const CSS = `.cx-stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px;margin:8px 0 18px}
  .cx-stat{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px 16px}
  .cx-stat small{display:block;font:600 10px var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--ink3)}
  .cx-stat b{display:block;font-size:22px;margin-top:6px;color:var(--ink)}
  .cx-spark{display:flex;align-items:flex-end;gap:4px;height:70px;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:18px}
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
  @media(max-width:1000px){.cx-wrap{grid-template-columns:1fr}}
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
  .cx-round b{display:block;color:var(--ink);font-size:14px}`;

  function stats(s) {
    const el = document.getElementById('cxStats'); if (!el) return;
    const t = [['Transactions', n(s.total_transaction)], ['Validators', n(s.total_validator)], ['Super Validators', n(s.total_sv)], ['Parties', n(s.total_parties)], ['CC price', s.cc_price ? '$' + s.cc_price : '—'], ['CC supply', cc(s.total_cc)], ['Rewards paid', cc(s.total_reward) + ' CC']];
    el.innerHTML = t.map(([k, v]) => `<div class="cx-stat"><small>${k}</small><b>${v}</b></div>`).join('');
    const h = s.history_tx_14d || [], mx = Math.max(1, ...h.map(d => d.tx_count));
    document.getElementById('cxSpark').innerHTML = h.map(d => `<i style="height:${Math.round(d.tx_count / mx * 100)}%" title="${d.day}: ${n(d.tx_count)} transactions"></i>`).join('') || '<span class="src">No daily history</span>';
  }
  const norm = (t, x) => t === 'transfers'
    ? { id: 'f' + x.id, time: x.created_at, a: x.sender_address, b: x.receiver_address, amt: cc(x.amount) + ' CC', raw: x }
    : { id: 'u' + x.update_id, time: x.record_time, a: x.update_id, b: x.choice || (x.is_cip56 ? 'CIP-56 token' : 'Ledger update'), amt: x.round ? 'Round ' + x.round : 'Mig ' + x.migration_id, raw: x };
  function draw() {
    const el = document.getElementById('cxFeed'); if (!el) return;
    const f = filt.toLowerCase();
    const list = rows.filter(r => !f || JSON.stringify(r.raw).toLowerCase().includes(f));
    el.innerHTML = `<div class="cx-row cx-head"><span>Time</span><span>${tab === 'transfers' ? 'Sender' : 'Update ID'}</span><span>${tab === 'transfers' ? 'Receiver' : 'Type'}</span><span style="text-align:right">${tab === 'transfers' ? 'Amount' : 'Round'}</span></div>` +
      (list.map(r => `<div class="cx-row${r.fresh ? ' new' : ''}" data-id="${esc(r.id)}"><span class="t">${ago(r.time)}</span><span title="${esc(r.a)}">${esc(short(r.a))}</span><span title="${esc(r.b)}">${esc(short(r.b))}</span><span class="amt">${esc(r.amt)}</span></div>`).join('') || `<p class="src" style="padding:16px">${rows.length ? 'Nothing in the live feed matches that.' : 'Loading live activity…'}</p>`);
    rows.forEach(r => r.fresh = false);
    document.getElementById('cxCount').textContent = list.length + ' shown';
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
        rows = rows.slice(0, 200); draw(); setMsg('');
      } catch (e) { setMsg(e.message); }
    }
    timer = setTimeout(poll, 12000);
  }
  const setMsg = m => { const e = document.getElementById('cxMsg'); if (e) e.textContent = m; };
  function switchTab(t) { tab = t; rows = []; seen.clear(); document.querySelectorAll('.cx-tab').forEach(b => b.classList.toggle('on', b.dataset.t === t)); draw(); clearTimeout(timer); poll(); }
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
      esc = e; alive = true; paused = false; rows = []; seen.clear(); filt = '';
      if (!document.getElementById('cxCss')) document.head.insertAdjacentHTML('beforeend', `<style id="cxCss">${CSS}</style>`);
      view.innerHTML = `<div class="eyebrow">Intelligence</div><h1>Canton Explorer</h1><p class="lede">Live activity on the Canton Network: totals, the last 14 days, and every new transfer and ledger update as it lands.</p>
      <div class="cx-stats" id="cxStats">${'<div class="cx-stat"><small>Loading</small><b>…</b></div>'.repeat(7)}</div>
      <div class="cx-spark" id="cxSpark" title="Transactions per day, last 14 days"></div>
      <div class="cx-bar"><input id="cxQ" type="search" placeholder="Filter the live feed, or press Enter to search the network (party, update ID, name)" aria-label="Search transactions">
      <button class="cx-tab on" data-t="transfers">Transfers</button><button class="cx-tab" data-t="transactions">Updates</button>
      <button class="cx-tab" id="cxPause">Pause</button><span class="cx-live" id="cxLive"><i></i>LIVE</span><span class="pill" id="cxCount"></span><span class="src" id="cxMsg"></span></div>
      <div class="cx-wrap"><div class="cx-feed" id="cxFeed"></div><aside class="cx-side" id="cxSide"><h3>Details</h3><p class="src">Click a row to see the full record, or search for a party or update ID.</p></aside></div>
      <h3 style="margin-top:22px">Recent rounds</h3><div class="cx-rounds" id="cxRounds"></div>
      <p class="src" style="margin-top:14px">Network data from Lighthouse by CantonLoop. Refreshes about every 12 seconds.</p>`;
      draw();
      get('stats').then(stats).catch(err => setMsg(err.message));
      get('rounds', '&limit=12').then(j => { document.getElementById('cxRounds').innerHTML = (j.rounds || []).map(r => `<div class="cx-round"><b>#${n(r.round)}</b>${ago(r.open_at)}<br>validator coupon ${r.issuance_per_validator_reward_coupon ?? '—'}</div>`).join(''); }).catch(() => {});
      view.querySelectorAll('.cx-tab[data-t]').forEach(b => b.onclick = () => switchTab(b.dataset.t));
      document.getElementById('cxPause').onclick = ev => { paused = !paused; ev.target.textContent = paused ? 'Resume' : 'Pause'; document.getElementById('cxLive').classList.toggle('off', paused); };
      const q = document.getElementById('cxQ');
      q.oninput = () => { filt = q.value.trim(); draw(); };
      q.onkeydown = ev => { if (ev.key === 'Enter' && q.value.trim()) lookup(q.value.trim()); };
      document.getElementById('cxFeed').onclick = ev => { const row = ev.target.closest('.cx-row[data-id]'); if (!row) return; document.querySelectorAll('.cx-row.sel').forEach(x => x.classList.remove('sel')); row.classList.add('sel'); const r = rows.find(x => x.id === row.dataset.id); if (r) detail(r); };
      poll();
    },
    destroy() { alive = false; clearTimeout(timer); },
  };
})();
