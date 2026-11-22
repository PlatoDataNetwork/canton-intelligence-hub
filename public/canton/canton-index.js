/* Canton Index Protocol: observed daily basket, 50% CC, 50% ecosystem. */
(function () {
  const API = '/api/public/canton-index';
  let data, pending, range = 90, mode = 'day';
  // Seed from the feed cache written by the React index page so the level paints instantly on revisit.
  try { const c = JSON.parse(localStorage.getItem('cip-index-feed-v1') || 'null'); if (c?.payload?.constituents && !c.payload.liveError) data = { loaded: Date.now(), value: c.payload, seeded: true }; } catch (e) {}
  const load = () => {
    if (data && !data.seeded && Date.now() - data.loaded < 15000) return Promise.resolve(data.value);
    pending ||= fetch(API, { signal: AbortSignal.timeout(10000) }).then(async r => {
      const j = await r.json(); if (!r.ok) throw Error(j.error || 'Unavailable');
      // Keep a live level under 10 minutes old rather than reverting to the archived close.
      if (j.liveError && data && !data.seeded && !data.value.liveError && Date.now() - data.loaded < 600000) return data.value;
      data = { loaded: Date.now(), value: j };
      if (!j.liveError) try {
        const old = JSON.parse(localStorage.getItem('cip-index-feed-v1') || 'null');
        localStorage.setItem('cip-index-feed-v1', JSON.stringify({ level: j.currentLevel, generated: j.generated, payload: j, ticks: old?.ticks || [] }));
      } catch (e) {}
      return j;
    }).finally(() => pending = null);
    // Keep prior prices visible throughout refresh, including slow or failed reads.
    if (data) { pending.catch(() => {}); return Promise.resolve(data.value); }
    return pending;
  };
  const money = v => v == null ? '—' : '$' + (v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : v >= 1 ? v.toFixed(2) : v.toPrecision(4));
  const pct = v => v == null || !isFinite(v) ? '—' : `<span class="${v >= 0 ? 'ix-positive' : 'ix-negative'}">${v >= 0 ? '+' : ''}${v.toFixed(2)}%</span>`;
  const CSS = `.ix-summary{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:22px 0}.ix-stat,.ix-asset,.ix-formula{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:18px}.ix-stat small,.ix-label{display:block;font:600 10px var(--mono);color:var(--ink3);text-transform:uppercase;margin-bottom:10px}.ix-stat b{font-size:23px;color:var(--ink)}.ix-positive{color:var(--good)}.ix-negative{color:var(--bad)}.ix-method{display:grid;grid-template-columns:1fr 1.15fr;gap:30px;padding:28px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}.ix-method p,.ix-method li{color:var(--ink2);font-size:13px;line-height:1.7}.ix-method ol{padding-left:20px}.ix-method li{margin-bottom:12px}.ix-method h3{margin-top:0}.ix-formula code{display:block;white-space:normal;line-height:1.8;color:var(--blue);font-size:13px;padding:12px 0}.ix-weights{display:flex;flex-wrap:wrap;gap:6px}.ix-weights span{border:1px solid var(--line);border-radius:6px;padding:9px;text-align:center;font:11px var(--mono)}.ix-weights b{display:block;font-size:14px;margin-top:5px}.ix-assets{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:16px 0 28px}.ix-asset-head{display:flex;justify-content:space-between;gap:10px}.ix-asset h4{margin:0 0 5px;font-size:16px}.ix-asset small{color:var(--ink3);font-size:11px}.ix-asset .ix-sym{font-size:16px}.ix-price{text-align:right}.ix-price b{display:block;font-size:18px;margin-bottom:5px}.ix-price span{font-size:11px}.ix-metrics{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:16px 0;font-size:12px}.ix-metrics small{display:block;margin-bottom:4px}.ix-meter{height:5px;background:var(--line);border-radius:3px;overflow:hidden;margin:7px 0 14px}.ix-meter i{display:block;height:100%;background:var(--blue)}.ix-asset p{font-size:12px;line-height:1.5;color:var(--ink2);min-height:36px}.ix-links{display:flex;gap:12px;font-size:11px}.ix-chart{border-top:1px solid var(--line);padding:20px 0}.ix-chart svg{width:100%;height:250px}.ix-chart-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.ix-simulator{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin:16px 0}.ix-simulator label{font-size:12px;color:var(--ink2)}.ix-simulator input{display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:10px;background:var(--panel);border:1px solid var(--line);border-radius:6px;color:var(--ink)}.ix-notice{border-left:3px solid var(--blue);padding:10px 14px;color:var(--ink2);font-size:12px;line-height:1.6;margin:16px 0}.ix-section{padding:24px 0;border-bottom:1px solid var(--line)}@media(max-width:1100px){.ix-summary{grid-template-columns:repeat(3,minmax(0,1fr))}.ix-assets{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:650px){.ix-summary,.ix-assets,.ix-method,.ix-simulator{grid-template-columns:1fr}.ix-stat b{font-size:22px}}`;
  const chartState = {range:90, selected:new Set(['cip','cip-token','canton-network']),hidden:new Set(),filter:'all'};
  let history, tableObserver;
  function render({ view, esc }) {
    tableObserver?.disconnect();
    if (!document.getElementById('ixCss')) document.head.insertAdjacentHTML('beforeend', `<style id="ixCss">${CSS}</style>`);
    if (!document.getElementById('ixLayout')) document.head.insertAdjacentHTML('beforeend', `<style id="ixLayout">.ix-chart{padding:24px 0 30px;border-bottom:1px solid var(--line)}.ix-chart svg{height:auto;min-height:260px;max-height:440px;display:block;margin-top:18px}.ix-chart-title{font-size:32px;font-weight:700;margin:8px 0}.ix-legend{display:flex;gap:20px;flex-wrap:wrap;font:11px var(--mono);color:var(--ink3)}.ix-cip-key{color:var(--blue)}.ix-chart-empty{height:280px;display:grid;place-items:center;color:var(--ink3)}.ix-analytics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;padding:20px 0}.ix-analytics small{display:block;color:var(--ink3);font:10px var(--mono);margin-bottom:8px}.ix-analytics b{font-size:19px}.ix-flow{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:20px 0}.ix-flow-row{display:grid;grid-template-columns:65px 1fr 90px;gap:12px;align-items:center;font:12px var(--mono)}.ix-flow-track{height:6px;background:var(--line)}.ix-flow-track i{display:block;height:100%;background:var(--good)}.ix-flow-track i.negative{background:var(--bad)}.ix-log{max-height:300px;overflow:auto;border:1px solid var(--line);border-radius:12px;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}.ix-log table{width:100%;border-collapse:collapse;font:12px var(--mono)}.ix-log th,.ix-log td{padding:12px;text-align:right;border-bottom:1px solid var(--line)}.ix-log th:first-child,.ix-log td:first-child{text-align:left}.ix-log th{color:var(--ink3)}@media(max-width:650px){.ix-analytics{grid-template-columns:repeat(2,minmax(0,1fr))}.ix-flow{grid-template-columns:1fr}.ix-chart-title{font-size:26px}.ix-chart svg{min-height:180px}}</style>`);
    if (!document.getElementById('ixControls')) document.head.insertAdjacentHTML('beforeend', '<style id="ixControls">#ixBody .cx-bar{display:flex;gap:4px;flex-wrap:wrap}#ixBody .cx-tab{border:1px solid var(--line2);background:var(--panel);color:var(--ink2);padding:6px 10px;border-radius:6px;font-size:11px;cursor:pointer}#ixBody .cx-tab.on{background:var(--blue-bg);border-color:var(--blue-dim);color:var(--ink)}#ixBody .cx-tab:focus-visible{outline:2px solid var(--blue);outline-offset:2px}</style>');
    view.innerHTML = `<div class="eyebrow">Intelligence · CIPX</div><h1>Canton Index Protocol</h1><p class="lede">50% Canton Coin. 50% Canton-connected projects. One basket, balanced daily.</p><div class="ix-section"><a class="action-btn primary" href="/app/backtest">Basket backtesting →</a><p class="src">Hypothetical current-basket scenario · dated market histories · execution costs</p></div><div id="ixBody"><p class="src">Loading public market observations…</p></div>`;
    const body = view.querySelector('#ixBody');
    let prices = history || { prices: {} }, updateChart;
    if (!history) fetch(CIH.abs('data/canton-index-history.json'), { signal: AbortSignal.timeout(20_000) }).then(r=>{if(!r.ok)throw Error('History unavailable');return r.json();}).then(h=>{
      history = h; prices = h;
      if (body?.isConnected) updateChart?.();
    }).catch(()=>{});
    load().then(d => {
      const el = document.getElementById('ixBody'); if (!el) return;
      if (el !== body) return;
      const included = d.constituents.filter(c => c.target > 0), excluded = d.constituents.filter(c => !c.target);
      const base = d.series[0]?.v, totalReturn = base && d.currentLevel != null ? (d.currentLevel / base - 1) * 100 : null;
      let peak = null, runningPeak = 0, drawdown = null;
      d.series.forEach(r => { runningPeak = Math.max(runningPeak, r.v); peak = runningPeak; drawdown = Math.min(drawdown ?? 0, (r.v / runningPeak - 1) * 100); });
      const resetValue = d.series.at(-1)?.v;
      const flows = included.filter(c=>c.price != null && resetValue != null).map(c=>({...c, points:c.units*c.price-resetValue*c.target}));
      const flowMax = Math.max(...flows.map(c=>Math.abs(c.points)), .001);
      let initialCapital = 1_000_000, liabilities = 0;
      const draw = () => {
        tableObserver?.disconnect();
        el.innerHTML = `
        <div class="ix-summary">${[['CIPX index level', d.currentLevel == null ? '—' : d.currentLevel.toFixed(2)], ['Canton Coin target', '50.00%'], ['Ecosystem basket', included.length ? (included.length - 1) + ' assets · 50%' : 'Awaiting quotes'], ['Since inception', pct(totalReturn)], ['CIPX token · modeled NAV', '<span id="ixTokenQuote">—</span><small id="ixTokenGain"></small>']].map(([label,value]) => `<div class="ix-stat"><small>${label}</small><b>${value}</b></div>`).join('')}</div>
        <div class="ix-chart"><div class="ix-chart-head"><div><div class="eyebrow">CIPX Index · performance</div><div class="ix-chart-title">Market comparison</div></div><div class="cx-bar">${[[7,'7D'],[30,'30D'],[90,'90D'],[2000,'All']].map(([v,l]) => `<button class="cx-tab${range === v ? ' on' : ''}" data-r="${v}">${l}</button>`).join('')}</div></div><div id="ixInteractiveChart"></div><div class="ix-analytics">${[['Observed high', peak == null ? '—' : peak.toFixed(2)],['Max drawdown', pct(drawdown)],['Daily observations', d.series.length],['Next rebalance · UTC', esc(d.nextRebalance.slice(0,16).replace('T',' '))]].map(([label,value])=>`<div><small>${label}</small><b>${value}</b></div>`).join('')}</div><p class="src">Daily reset: 00:00 UTC · Last observation: ${esc(d.lastRebalance || 'Pending')}${d.skipped.length ? ' · Missing-quote days skipped: ' + d.skipped.length : ''}</p></div>
        <div class="ix-notice"><b>Reference basket · CIPX token not issued</b><br>No custody, verified reserves, circulating supply, minting, or redemption is connected. Index points are not a CIPX token market price.${d.provisional ? '<br>Initial live preview: awaiting the first scheduled daily observation.' : ''}${d.liveError ? '<br>Live quotes unavailable; showing the last archived observations.' : ''}</div>

        <div class="ix-section"><div class="eyebrow">Constituents</div><div class="ix-chart-head"><h3>Constituents</h3><div class="cx-bar"><button class="cx-tab${mode === 'day' ? ' on' : ''}" data-mode="day">Trailing 24h</button><button class="cx-tab${mode === 'base' ? ' on' : ''}" data-mode="base">Since inception</button></div></div><div class="ix-assets">${included.map(c => asset(c,false)).join('')}</div><h3>Candidate watchlist & screened assets</h3><div class="ix-assets">${excluded.map(c => asset(c,true)).join('')}</div></div>
        <div class="ix-section"><div class="eyebrow">Weighted contribution · since latest reset</div><h3>What is moving the basket now?</h3><p class="src">Modeled units × live price minus the allocation at the last observation. Contributions sum to the intraday change in index points; these are not lifetime asset returns.</p><div class="ix-flow">${flows.map(c=>`<div class="ix-flow-row"><span>${esc(c.symbol)}</span><div class="ix-flow-track"><i class="${c.points < 0 ? 'negative' : ''}" style="width:${Math.abs(c.points)/flowMax*100}%"></i></div><span class="${c.points < 0 ? 'ix-negative' : 'ix-positive'}">${c.points >= 0 ? '+' : ''}${c.points.toFixed(3)} pts</span></div>`).join('')}</div></div>
        <div class="ix-section"><div class="eyebrow">Daily data</div><h3>Observed CIPX index prints</h3><div class="ix-log"><table><thead><tr><th>Date · UTC</th><th>CIPX level</th><th>Change from prior observation</th></tr></thead><tbody>${d.series.map((r,i)=>`<tr><td>${esc(r.d)}</td><td>${r.v.toFixed(2)}</td><td>${i ? pct((r.v/d.series[i-1].v-1)*100) : 'Inception'}</td></tr>`).reverse().join('')}</tbody></table></div></div>
        <div class="ix-method"><div><div class="eyebrow">Methodology</div><h3>How the index is priced</h3><p>CIPX uses a daily, self-financing weighted basket. Canton Coin resets to 50%; each of the other ${Math.max(0,included.length - 1)} eligible assets resets to ${included.length > 1 ? (50 / (included.length - 1)).toFixed(4) : '—'}%.</p><ol><li><b>Observe and screen.</b> Capture USD prices once daily. Require $100,000 daily volume and $1 million market cap for non-native assets; exclude stablecoins.</li><li><b>Value the existing holdings.</b> Multiply yesterday’s units by today’s prices. This captures the day’s gain or loss before changing the basket.</li><li><b>Reset the dollar allocations.</b> Allocate 50% to CC and divide 50% equally among the eligible ecosystem tokens. Sell or buy modeled units without injecting extra capital.</li><li><b>Publish and mark live.</b> Start at 1,000 points on the first observation. Intraday weights drift; the next daily reset restores targets.</li></ol></div>
        <div class="ix-formula"><div class="eyebrow">Pricing formula</div><code>w_CC = 0.5; w_i = 0.5 / N<br>I_d = I_(d−1) × [0.5 × (P_CC,d / P_CC,d−1)<br> + (0.5 / N) × Σ(P_i,d / P_i,d−1)]</code><p>For an unchanged eligible set: N is the number of non-CC constituents. Returns compound across daily periods—not from one permanently fixed inception price.</p><code>V_d = Σ(q_i,previous × P_i,d)<br>q_i,new = V_d × w_i,new / P_i,d<br>Σ(q_i,new × P_i,d) = V_d</code><p>If membership changes, value the old basket first, then buy the new basket at that same observation. A missing held-asset price pauses the reset rather than pricing it at zero.</p><div class="ix-weights">${included.map(c => `<span>${esc(c.symbol)}<b>${(c.target * 100).toFixed(3)}%</b></span>`).join('')}</div><p><b>Example:</b> CC rises 10%, every other asset is flat → CIPX rises 5%. At 1,000 points the new level is 1,050. A rebalance alone does not create profit.</p></div></div>
        <div class="ix-section"><div class="eyebrow">Token NAV · composition model</div><h3>CIPX basket per 100,000,000 tokens</h3><p class="src">Fixed modeled float: 100,000,000 CIPX. Holdings scale from the daily-rebalanced index basket and are valued at current constituent prices. Initial basket capital is an assumption, not verified reserves. No CIPX tokens have been issued.</p><div class="ix-formula"><code>Modeled units_i = index units_i × initial basket capital / inception index level<br>Modeled basket value = Σ(modeled units_i × current USD price_i)<br>Modeled NAV per CIPX = (modeled basket value − liabilities) / 100,000,000</code><p class="src">50% Canton Coin and 50% eligible ecosystem tokens at each daily reset; live values drift with prices. A token float alone cannot determine NAV without a basket capital assumption.</p></div><div class="ix-simulator"><label>Initial modeled basket capital (USD)<input id="ixReserve" type="number" min="0" step="1000" value="${initialCapital}"></label><label>Modeled liabilities (USD)<input id="ixLiabilities" type="number" min="0" step="1000" value="${liabilities}"></label><label>Fixed modeled token float<input id="ixSupply" type="number" value="100000000" readonly></label></div><div class="ix-analytics"><div><small>Modeled NAV per CIPX</small><b id="ixNav">—</b></div><div><small>Marked basket value</small><b id="ixGross">—</b></div><div><small>Net modeled assets</small><b id="ixNet">—</b></div><div><small>Verified token NAV</small><b>Not available</b></div></div><p class="src">Modeled CC value: <span id="ixAllocation">—</span> · Ecosystem value: <span id="ixOther">—</span></p><div class="ix-log"><table><thead><tr><th>Constituent</th><th>Target</th><th>Modeled units</th><th>Current value</th><th>Units per CIPX</th></tr></thead><tbody id="ixNavHoldings"></tbody></table></div></div>
        <p class="src">Source: CoinGecko public USD quotes. No invented sentiment scores. No historical CIPX backfill using today’s membership. Daily captures are provider observations near midnight, not exchange-certified closing prices. Fees, slippage, taxes, yield, custody costs and actual trades are not modeled. Research only, not investment advice. Updated ${esc(d.generated)}.</p>`;
        chartState.range = range;
        window.CipChart.mount(el.querySelector('#ixInteractiveChart'), { ...d, tokenModel:{base,initialCapital,liabilities} }, prices, chartState, () => {}, esc);
        el.querySelectorAll('[data-add-chart]').forEach(button=>button.onclick=()=>{chartState.selected.add(button.dataset.addChart);chartState.hidden.delete(button.dataset.addChart);window.CipChart.mount(el.querySelector('#ixInteractiveChart'), { ...d, tokenModel:{base,initialCapital,liabilities} }, prices, chartState, () => {}, esc);el.querySelector('.ix-chart').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});
        el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { range = +b.dataset.r; draw(); });
        el.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { mode = b.dataset.mode; draw(); });
        const updateNav = () => {
          const model = window.CipNav.model(d.constituents, base, initialCapital, liabilities);
          el.querySelector('#ixNav').textContent = model ? '$' + model.nav.toFixed(8) : '—';
          el.querySelector('#ixTokenQuote').textContent = model ? '$' + model.nav.toFixed(6) : '—';
          el.querySelector('#ixTokenGain').innerHTML = model ? `${pct(model.gainPercent)} since inception · ${model.gain >= 0 ? '+' : '−'}$${Math.abs(model.gain).toFixed(6)}` : 'Model unavailable';
          window.CipChart.mount(el.querySelector('#ixInteractiveChart'), { ...d, tokenModel:{base,initialCapital,liabilities} }, prices, chartState, () => {}, esc);
          el.querySelector('#ixGross').textContent = money(model?.gross);
          el.querySelector('#ixNet').textContent = money(model?.net);
          const ccValue = model?.rows.find(c=>c.id==='canton-network')?.value;
          el.querySelector('#ixAllocation').textContent = money(ccValue);
          el.querySelector('#ixOther').textContent = money(model && ccValue != null ? model.gross-ccValue : null);
          el.querySelector('#ixNavHoldings').innerHTML = model ? model.rows.map(c=>`<tr><td>${esc(c.symbol)}</td><td>${(c.target*100).toFixed(3)}%</td><td>${c.units.toLocaleString('en-US',{maximumFractionDigits:6})}</td><td>${money(c.value)}</td><td>${c.unitsPerToken.toPrecision(6)}</td></tr>`).join('') : '<tr><td colspan="5">Complete prices and valid capital assumptions required</td></tr>';
        };
        el.querySelector('#ixReserve').oninput = e => { initialCapital = e.target.value === '' ? NaN : +e.target.value; updateNav(); };
        el.querySelector('#ixLiabilities').oninput = e => { liabilities = e.target.value === '' ? NaN : +e.target.value; updateNav(); };
        updateNav();
        tableObserver = new ResizeObserver(() => {
          if (!el.isConnected) { tableObserver.disconnect(); return; }
          el.querySelectorAll('.ix-log').forEach(region => region.dispatchEvent(new Event('scroll')));
        });
        el.querySelectorAll('.ix-log').forEach(region => {
          const hint = document.createElement('div');
          hint.className = 'ix-swipe-hint';
          hint.innerHTML = '<span aria-hidden="true">↔</span><span>Swipe for more columns</span>';
          region.after(hint);
          const updateHint = () => {
            hint.hidden = region.scrollWidth - region.clientWidth - region.scrollLeft <= 2;
          };
          region.addEventListener('scroll', updateHint, { passive: true });
          tableObserver.observe(region);
          const table = region.querySelector('table');
          if (table) tableObserver.observe(table);
          updateHint();
        });
      };
      function asset(c, screened) {
        const change = mode === 'day' ? c.change24h : c.changeSinceInception;
        return `<article class="ix-asset" style="--asset-color:${window.CipChart.color(d.constituents.findIndex(x=>x.id===c.id))}"><div class="ix-asset-head"><div><h4><i class="ix-swatch"></i><a href="/app/asset/${esc(c.id)}" style="color:inherit">${esc(c.name)}</a></h4><small class="ix-sym">${esc(c.symbol)}</small></div><div class="ix-price"><b>${money(c.price)}</b>${pct(change)} <small>${mode === 'day' ? '' : change == null ? 'Unavailable' : 'Since inception'}</small></div></div><div class="ix-metrics"><div><small>Target allocation</small>${(c.target * 100).toFixed(3)}%</div><div><small>Live weight</small>${(c.weight * 100).toFixed(3)}%</div><div><small>Market cap</small>${money(c.marketCap)}</div><div><small>Circulating supply</small>${c.circulating == null ? '—' : Math.round(c.circulating).toLocaleString('en-US') + ' ' + esc(c.symbol)}</div><div><small>24h trading volume</small>${money(c.volume)}</div><div><small>Perps 24h open interest</small>${money(c.openInterest)}</div></div><small>${screened ? esc(c.excluded) : 'Allocation · daily target'}</small><div class="ix-meter"><i style="width:${c.target * 100}%"></i></div><p>${esc(c.connection || (c.native ? 'Asset issued on Canton.' : 'Public token of a Canton registry project.'))}</p><div class="ix-links">${!screened ? `<button data-add-chart="${esc(c.id)}" ${!(prices.prices?.[c.id]?.length > 1) ? 'disabled title="Historical prices pending"' : ''}>Compare ↗</button>` : ''}<a href="/app/asset/${esc(c.id)}">Price page →</a><a href="/app/asset/${esc(c.id)}">Price page →</a>${c.pid ? `<a href="#/project/${esc(c.pid)}">Research →</a>` : ''}<a href="${esc(c.source || 'https://www.coingecko.com/en/coins/' + c.id)}" target="_blank" rel="noopener noreferrer">Source ↗</a></div></article>`;
      }
      updateChart = () => window.CipChart.mount(el.querySelector('#ixInteractiveChart'), { ...d, tokenModel:{base,initialCapital,liabilities} }, prices, chartState, () => {}, esc);
      draw();
    }).catch(e => { const el = document.getElementById('ixBody'); if (el) el.innerHTML = `<p class="src">${esc(e.message)}</p>`; });
  }
  window.CantonIndex = { render, load };
})();
