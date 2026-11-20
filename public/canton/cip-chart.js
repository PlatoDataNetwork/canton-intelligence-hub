/* Browser-only chart over published prices; never reconstructs CIPX history. */
(function () {
  function color(index) { return `var(--cip-asset-${index})`; }
  function buildSeries(d, history, days) {
    const end = Date.parse(d.generated), start = days >= 2000 ? 0 : end - days * 86400000;
    const rows = [{ id:'cip', symbol:'CIPX', name:'CIPX Index', color:'var(--cip-line)', points:d.series.map(r=>({t:Date.parse(r.d),p:r.v})), unit:'points' }];
    if (d.tokenModel?.initialCapital >= 0 && d.tokenModel?.base > 0) {
      const m=d.tokenModel;
      rows.push({id:'cip-token',symbol:'CIPX Token',name:'Modeled token NAV',color:'var(--cip-token-line)',unit:'USD',points:d.series.map(r=>({t:Date.parse(r.d),p:(r.v*m.initialCapital/m.base-m.liabilities)/100_000_000}))});
    }
    d.constituents.forEach((c,i) => {
      if (c.target <= 0) return;
      const points = new Map();
      (history.prices?.[c.id] || []).forEach(([t,p])=>{ if (p > 0 && Number.isFinite(t)) points.set(new Date(t).toISOString().slice(0,10), {t:Date.parse(new Date(t).toISOString().slice(0,10)),p}); });
      if (c.price > 0) { const day=d.generated.slice(0,10); points.set(day,{t:Date.parse(day),p:c.price}); }
      rows.push({id:c.id,symbol:c.symbol,name:c.name,color:color(i),points:[...points.values()].sort((a,b)=>a.t-b.t),unit:'USD'});
    });
    return rows.map(r=>{ const points=r.points.filter(p=>p.t>=start && p.t<=end); const base=points[0]?.p; return {...r,points:points.map(p=>({...p,v:base ? p.p/base*100 : 100}))}; });
  }
  function mount(root, d, history, state, changed, esc) {
    const series=buildSeries(d,history,state.range);
    const plotted=series.filter(r=>state.selected.has(r.id) && !state.hidden.has(r.id) && r.points.length>=2);
    const activeIds=series.filter(r=>state.selected.has(r.id));
    const filterItems = series.filter(r=>state.filter==='all' || r.id==='cip-token' || r.id==='cip' || (state.filter==='native' ? d.constituents.find(c=>c.id===r.id)?.native : r.id!=='cip' && !d.constituents.find(c=>c.id===r.id)?.native));
    root.innerHTML=`<div class="ix-chart-tools"><details class="ix-picker"><summary>Compare (${activeIds.length}) ▾</summary><div class="ix-picker-menu"><input type="search" aria-label="Search comparison constituents" placeholder="Search constituents"><div class="ix-picker-list">${filterItems.map(r=>`<label data-search="${esc((r.symbol+' '+r.name).toLowerCase())}" style="--asset-color:${r.color}"><input type="checkbox" data-series="${esc(r.id)}" ${state.selected.has(r.id)?'checked':''} ${r.points.length<2?'disabled':''}><i class="ix-swatch"></i>${esc(r.symbol)}<small>${r.points.length<2?'History pending':esc(r.name)}</small></label>`).join('')}</div><label class="ix-filter">Filter <select aria-label="Comparison filter"><option value="all" ${state.filter==='all'?'selected':''}>All constituents</option><option value="native" ${state.filter==='native'?'selected':''}>Canton-native</option><option value="ecosystem" ${state.filter==='ecosystem'?'selected':''}>Ecosystem projects</option></select></label><div class="cx-bar"><button class="cx-tab" data-action="all">Select available</button><button class="cx-tab" data-action="reset" title="Reset chart comparisons">↺ Reset</button></div></div></details></div><div class="ix-legend">${activeIds.map(r=>`<button data-legend="${esc(r.id)}" aria-pressed="${!state.hidden.has(r.id)}" style="--asset-color:${r.color}" title="${r.points.length<2?'History pending': 'Show or hide '+esc(r.name)}"><i class="ix-swatch"></i>${esc(r.symbol)}${r.points.length<2?' · pending':''}</button>`).join('')}</div><div class="ix-plot"></div><p class="src">${d.series.length<2?'CIPX & token NAV history: one daily observation. ':''}Comparison base 100 · asset histories are not CIPX backfill.</p>`;
    root.querySelector('input[type="search"]').oninput=e=>root.querySelectorAll('[data-search]').forEach(l=>l.hidden=!l.dataset.search.includes(e.target.value.toLowerCase()));
    root.querySelector('select').onchange=e=>{state.filter=e.target.value; mount(root,d,history,state,changed,esc);root.querySelector('details').open=true;};
    root.querySelectorAll('[data-series]').forEach(input=>input.onchange=()=>{input.checked?state.selected.add(input.dataset.series):state.selected.delete(input.dataset.series);state.hidden.delete(input.dataset.series);mount(root,d,history,state,changed,esc);root.querySelector('details').open=true;changed();});
    root.querySelectorAll('[data-legend]').forEach(button=>button.onclick=()=>{state.hidden.has(button.dataset.legend)?state.hidden.delete(button.dataset.legend):state.hidden.add(button.dataset.legend);mount(root,d,history,state,changed,esc);});
    root.querySelector('[data-action="all"]').onclick=()=>{filterItems.filter(r=>r.points.length>=2).forEach(r=>state.selected.add(r.id));state.hidden.clear();mount(root,d,history,state,changed,esc);changed();};
    root.querySelector('[data-action="reset"]').onclick=()=>{state.selected=new Set(['cip','cip-token','canton-network']);state.hidden.clear();state.filter='all';mount(root,d,history,state,changed,esc);changed();};
    const plot=root.querySelector('.ix-plot');
    if (!plotted.length) {plot.innerHTML='<div class="ix-chart-empty">No selected series with enough history</div>';return;}
    const points=plotted.flatMap(r=>r.points), first=Math.min(...points.map(p=>p.t)), last=Math.max(...points.map(p=>p.t));
    const lo=Math.min(...points.map(p=>p.v)), hi=Math.max(...points.map(p=>p.v)), spread=hi-lo||10, lower=lo-spread*.1, upper=hi+spread*.1;
    const X=t=>65+(t-first)/(last-first||1)*860, Y=v=>310-(v-lower)/(upper-lower)*270;
    const dates=[...new Set(points.map(p=>p.t))].sort((a,b)=>a-b);
    plot.innerHTML=`<svg viewBox="0 0 1000 360" tabindex="0" role="img" aria-label="Interactive CIPX and constituent comparison chart">${[0,1,2,3,4].map(i=>{const v=lower+(upper-lower)*i/4;return `<line x1="65" x2="925" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="940" y="${Y(v)+4}" fill="var(--ink3)" font-size="12">${v.toFixed(0)}</text>`;}).join('')}${plotted.map(r=>`<polyline data-line="${esc(r.id)}" fill="none" stroke="${r.color}" stroke-width="${r.id==='cip'?3.5:2}" points="${r.points.map(p=>`${X(p.t)},${Y(p.v)}`).join(' ')}"/>`).join('')}<line class="ix-crosshair" x1="65" x2="65" y1="40" y2="310" stroke="var(--ink3)" stroke-dasharray="4 4" visibility="hidden"/><g class="ix-dots"></g><text x="65" y="345" fill="var(--ink3)" font-size="12">${new Date(first).toISOString().slice(0,10)}</text><text x="925" y="345" text-anchor="end" fill="var(--ink3)" font-size="12">${new Date(last).toISOString().slice(0,10)}</text></svg><div class="ix-tooltip" hidden></div>`;
    const svg=plot.querySelector('svg'), tip=plot.querySelector('.ix-tooltip'), cross=plot.querySelector('.ix-crosshair'), dots=plot.querySelector('.ix-dots');
    let cursor=dates.length-1,pinned=false;
    function show(index) {
      cursor=Math.max(0,Math.min(dates.length-1,index));const t=dates[cursor];tip.hidden=false;cross.setAttribute('visibility','visible');cross.setAttribute('x1',X(t));cross.setAttribute('x2',X(t));
      const matches=plotted.map(r=>({r,p:r.points.find(p=>p.t===t)})).filter(x=>x.p);
      tip.innerHTML=`<b>${new Date(t).toISOString().slice(0,10)}${pinned?' · pinned':''}</b>${matches.map(({r,p})=>`<div class="ix-tooltip-row"><span style="--asset-color:${r.color}"><i class="ix-swatch"></i> ${esc(r.symbol)}</span><span>${p.v.toFixed(2)} <small>${r.unit==='USD'?'$'+p.p.toPrecision(5):p.p.toFixed(2)+' pts'}</small></span></div>`).join('')}`;
      dots.innerHTML=matches.map(({r,p})=>`<circle cx="${X(t)}" cy="${Y(p.v)}" r="4" fill="${r.color}" stroke="var(--panel)" stroke-width="2"/>`).join('');
    }
    function move(e) {const rect=svg.getBoundingClientRect();const target=first+Math.max(0,Math.min(1,((e.clientX-rect.left)/rect.width*1000-65)/860))*(last-first);show(dates.reduce((best,t,i)=>Math.abs(t-target)<Math.abs(dates[best]-target)?i:best,0));}
    svg.onpointermove=e=>{if(!pinned)move(e);};
    svg.onpointerleave=()=>{if(!pinned){tip.hidden=true;cross.setAttribute('visibility','hidden');dots.innerHTML='';}};
    svg.onclick=e=>{pinned=!pinned;move(e);};
    svg.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Escape','Enter'].includes(e.key)){e.preventDefault();if(e.key==='Escape'){pinned=false;tip.hidden=true;cross.setAttribute('visibility','hidden');dots.innerHTML='';}else{if(e.key==='Enter')pinned=!pinned;show(cursor+(e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0));}}};
  }
  window.CipChart={mount,buildSeries,color};
})();