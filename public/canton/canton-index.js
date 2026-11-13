/* Canton Index (CIX) view — equal-dollar-weighted, monthly rebalanced index of
   Canton-anchored assets (SIP methodology). Data: /api/public/canton-index. */
(function () {
  const API = (/(^|\.)w3ai\.io$/.test(location.hostname) ? 'https://canton-ecosystem-compass.lovable.app' : '') + '/api/public/canton-index';
  let data = null, pending = null, range = 90;
  const load = () => data ? Promise.resolve(data) : (pending ||= fetch(API).then(async r => { const j = await r.json(); if (!r.ok) { pending = null; throw new Error(j.error || 'Unavailable'); } return (data = j); }));
  const money = v => !v ? '—' : '$' + (v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : v >= 1 ? v.toFixed(2) : v.toPrecision(3));
  const pct = v => v == null || !isFinite(v) ? '—' : `<span style="color:var(--${v >= 0 ? 'good' : 'bad'})">${v >= 0 ? '+' : ''}${v.toFixed(2)}%</span>`;
  const chg = (s, days) => { if (s.length < 2) return null; const last = s[s.length - 1].v, i = Math.max(0, s.length - 1 - days); return (last / s[i].v - 1) * 100; };
  const CSS = `.ix-hero{display:flex;flex-wrap:wrap;gap:24px;align-items:flex-end;margin:6px 0 18px}.ix-hero b{font-size:48px;line-height:1}.ix-hero small{display:block;font:600 10px var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--ink3);margin-bottom:6px}
  .ix-chart{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px;margin-bottom:18px}.ix-chart svg{width:100%;height:280px;display:block}
  .ix-t{width:100%;border-collapse:collapse;font-size:13px}.ix-t th{text-align:left;font:600 10px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--ink3);padding:8px;border-bottom:1px solid var(--line)}.ix-t td{padding:9px 8px;border-bottom:1px solid var(--line);color:var(--ink2)}.ix-t td b{color:var(--ink)}
  .ix-w{display:inline-block;height:6px;background:var(--blue);border-radius:3px;vertical-align:middle;margin-right:6px}
  .ix-m{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-top:18px}.ix-m div{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px;font-size:13px;color:var(--ink2)}.ix-m h4{margin:0 0 6px;color:var(--ink);font-size:14px}`;
  function chart(d) {
    const s = d.series.slice(-range - 1), cc0 = d.cc.filter(x => x.d >= s[0].d), W = 1000, H = 280, P = 30;
    const ccv = cc0.length ? cc0.map(x => ({ d: x.d, v: x.p / cc0[0].p * s[0].v })) : [];
    const all = s.concat(ccv).map(x => x.v), lo = Math.min(...all), hi = Math.max(...all);
    const X = i => P + i / Math.max(1, s.length - 1) * (W - 2 * P), Y = v => H - P - (v - lo) / (hi - lo || 1) * (H - 2 * P);
    const idx = new Map(s.map((x, i) => [x.d, i]));
    const line = (pts, col, w) => `<polyline fill="none" stroke="${col}" stroke-width="${w}" points="${pts.filter(x => idx.has(x.d)).map(x => X(idx.get(x.d)) + ',' + Y(x.v)).join(' ')}"/>`;
    const reb = d.rebalances.filter(r => idx.has(r)).map(r => `<line x1="${X(idx.get(r))}" x2="${X(idx.get(r))}" y1="${P}" y2="${H - P}" stroke="var(--line2)" stroke-dasharray="3 4"/><text x="${X(idx.get(r)) + 3}" y="${P - 8}" fill="var(--ink3)" font-size="10">rebalance ${r.slice(5)}</text>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${reb}${line(ccv, 'var(--ink3)', 1.4)}${line(s, 'var(--blue)', 2.4)}
      <text x="${P}" y="${H - 8}" fill="var(--ink3)" font-size="11">${s[0].d}</text><text x="${W - P}" y="${H - 8}" fill="var(--ink3)" font-size="11" text-anchor="end">${s[s.length - 1].d}</text>
      <text x="${W - P}" y="${Y(hi) + 12}" fill="var(--ink3)" font-size="11" text-anchor="end">${hi.toFixed(0)}</text><text x="${W - P}" y="${Y(lo) - 4}" fill="var(--ink3)" font-size="11" text-anchor="end">${lo.toFixed(0)}</text></svg>
      <div class="src" style="display:flex;gap:16px;margin-top:6px"><span style="color:var(--blue)">━ Canton Index</span><span>━ Canton Coin alone (rebased)</span><span>┆ monthly rebalance</span></div>`;
  }
  function render({ view, esc }) {
    if (!document.getElementById('ixCss')) document.head.insertAdjacentHTML('beforeend', `<style id="ixCss">${CSS}</style>`);
    view.innerHTML = `<div class="eyebrow">Intelligence</div><h1>Canton Index</h1><p class="lede">A dynamically rebalanced index of Canton-anchored projects, built with the same logic as the Saylor Index Protocol (SIP): every eligible asset gets an equal dollar weight, and the basket resets to equal weights each month.</p><div id="ixBody"><p class="src">Loading live prices…</p></div>`;
    load().then(d => {
      const el = document.getElementById('ixBody'); if (!el) return;
      const s = d.series, last = s[s.length - 1], inn = d.constituents.filter(c => !c.excluded).sort((a, b) => b.weight - a.weight), out = d.constituents.filter(c => c.excluded);
      const draw = () => {
        el.innerHTML = `<div class="ix-hero"><div><small>CIX level</small><b>${last.v.toFixed(2)}</b></div><div><small>1 day</small>${pct(chg(s, 1))}</div><div><small>7 days</small>${pct(chg(s, 7))}</div><div><small>30 days</small>${pct(chg(s, 30))}</div><div><small>Since launch (${s[0].d})</small>${pct(chg(s, s.length))}</div><div><small>Constituents</small><b style="font-size:22px">${inn.length}</b></div><div><small>Next rebalance</small><b style="font-size:22px">${d.nextRebalance}</b></div></div>
        <div class="cx-bar">${[[30, '30D'], [90, '90D'], [999, 'All']].map(([v, l]) => `<button class="cx-tab${range === v ? ' on' : ''}" data-r="${v}">${l}</button>`).join('')}</div>
        <div class="ix-chart">${chart(d)}</div>
        <h3>Constituents</h3><div class="cx-card" style="padding:0;overflow-x:auto"><table class="ix-t"><thead><tr><th>Asset</th><th>Price</th><th>24h</th><th>Current weight</th><th>Target</th><th>Market cap</th><th>24h volume</th></tr></thead><tbody>
        ${inn.map(c => `<tr><td><b>${esc(c.symbol)}</b> ${c.pid ? `<a href="#/project/${esc(c.pid)}">${esc(c.name)}</a>` : esc(c.name)}${c.native ? ' <span class="pill">Canton-native</span>' : ''}</td><td>${money(c.price)}</td><td>${pct(c.change24h)}</td><td><span class="ix-w" style="width:${c.weight * 400}px"></span>${(c.weight * 100).toFixed(2)}%</td><td>${(100 / inn.length).toFixed(2)}%</td><td>${money(c.marketCap)}</td><td>${money(c.volume)}</td></tr>`).join('')}</tbody></table></div>
        <h3 style="margin-top:18px">Screened out this cycle</h3><div class="cx-card" style="padding:0"><table class="ix-t"><tbody>${out.map(c => `<tr><td><b>${esc(c.symbol)}</b> ${esc(c.name)}</td><td>${esc(c.excluded)}</td></tr>`).join('')}</tbody></table></div>
        <div class="ix-m"><div><h4>Universe</h4>Canton Coin, assets issued natively on Canton (such as CBTC), and the traded tokens of companies listed in the Canton registry.</div>
        <div><h4>Eligibility</h4>A live market price, at least $${d.rules.minVolume.toLocaleString('en-US')} in 24-hour trading volume and, for non-native tokens, at least $${d.rules.minMarketCap.toLocaleString('en-US')} market cap. Stablecoins are excluded. Re-checked every rebalance.</div>
        <div><h4>Weighting</h4>Equal dollar weight: each constituent starts every period at 1/${inn.length} of the index value. Weights then drift with price until the next rebalance.</div>
        <div><h4>Rebalancing</h4>On the first day of each month the basket is reset to equal weights and eligibility is re-run. Base value ${d.rules.base} on ${s[0].d}.</div></div>
        <p class="src" style="margin-top:14px">Prices from CoinGecko, refreshed hourly. Earlier levels are a back-calculation using today's eligible set. This is a reference index, not an investable product or investment advice.</p>`;
        el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { range = +b.dataset.r; draw(); });
      };
      draw();
    }).catch(e => { const el = document.getElementById('ixBody'); if (el) el.innerHTML = `<p class="src">${esc(e.message)}</p>`; });
  }
  window.CantonIndex = { render, load };
})();
