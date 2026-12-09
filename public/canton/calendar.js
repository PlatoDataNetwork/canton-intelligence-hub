var safeHref = function (u) { var s = String(u == null ? '' : u).trim(); if (!s) return ''; if (/^(#|\/(?!\/)|\.\/|\?)/.test(s)) return s; try { var x = new URL(s, location.href); return ['http:', 'https:', 'mailto:'].indexOf(x.protocol) >= 0 ? s : ''; } catch (e) { return ''; } };
/* Official Canton schedules; never extrapolate dates or invent event listings. */
(() => {
  /* Shared page header (src/components/site/page-head-html.ts installs window.CantonPageHead). */
  const pageHead = (o) => window.CantonPageHead ? window.CantonPageHead(o) : '<h1>' + o.primary + '</h1>' + (o.lede ? '<p class="lede">' + o.lede + '</p>' : '');
let generation = 0;
let refreshTimer, activeController;
const observations = new Map();
const refreshMs = 300000;
let lastData = window.__cantonCalendarSnapshot || null;
window.CantonCalendar = {
  destroy() { generation++; clearInterval(refreshTimer); activeController?.abort(); },
  async render({ view, esc }) {
    clearInterval(refreshTimer); activeController?.abort();
    const run = ++generation;
    const now = new Date(), today = now.toISOString().slice(0,10);
    let month = new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1)), mode = innerWidth < 600 ? 'agenda' : 'month', selected = null;
    let data = lastData ? JSON.parse(JSON.stringify(lastData)) : null, query = '', network = '', type = '', status = '', loading = false;
    view.innerHTML = pageHead({ tag: 'div', eyebrow: 'Signals · Official schedules', primary: 'Canton Calendar.', secondary: 'Official schedules.', lede: 'Loading official schedules…' });
    const dayKey = d => d.toISOString().slice(0,10);
    const dateLabel = (d, opts = {}) => new Date(d.length === 10 ? d+'T00:00:00Z' : d).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',...opts});
    const timeLabel = e => e.start.length === 10 ? 'Time not announced' : new Date(e.start).toLocaleTimeString('en-US',{timeZone:'UTC',hour:'numeric',minute:'2-digit'})+' UTC';
    function exportEvents(events) {
      const escapeIcs = s => String(s||'').replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
      const stamp = s => new Date(s).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
      const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Canton Signals//Official Calendar//EN','CALSCALE:GREGORIAN'];
      events.forEach(e => {
        const allDay = e.start.length === 10;
        const end = allDay ? dayKey(new Date(Date.parse(e.end)+86400000)).replace(/-/g,'') : stamp(e.end);
        lines.push('BEGIN:VEVENT','UID:'+e.id+'@canton.w3ai.io','DTSTAMP:'+stamp(new Date()),'DTSTART'+(allDay?';VALUE=DATE:':':')+(allDay?e.start.replace(/-/g,''):stamp(e.start)),'DTEND'+(allDay?';VALUE=DATE:':':')+end,'SUMMARY:'+escapeIcs(e.title),'DESCRIPTION:'+escapeIcs(e.description+'\nStatus: '+e.status+'\nSource: '+e.url),'URL:'+e.url,'STATUS:'+(e.status==='Cancelled'?'CANCELLED':e.status==='Tentative'?'TENTATIVE':'CONFIRMED'),'END:VEVENT');
      });
      lines.push('END:VCALENDAR');
      const u = URL.createObjectURL(new Blob([lines.join('\r\n')+'\r\n'],{type:'text/calendar'}));
      const a = document.createElement('a');a.href=u;a.download='canton-events.ics';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
    }
    const options = (values, cur, title) => `<option value="">${title}</option>`+values.map(v=>`<option${cur===v?' selected':''}>${esc(v)}</option>`).join('');
    function draw() {
      if (run !== generation || !data) return;
      const events = data.events.filter(e=>(!query || (e.title+' '+e.description+' '+e.source).toLowerCase().includes(query.toLowerCase()))&&(!network||e.network===network)&&(!type||e.type===type)&&(status?e.status===status:e.status!=='Cancelled')).sort((a,b)=>a.start.localeCompare(b.start));
      const start = dayKey(month), end = dayKey(new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,1)));
      const visible = events.filter(e=>e.start.slice(0,10)>=start&&e.start.slice(0,10)<end);
      if(selected && !visible.some(e=>e.id===selected.id))selected=null;
      const upcoming = data.events.filter(e=>e.start.slice(0,10)>=today&&e.status!=='Cancelled');
      const next = [...upcoming].sort((a,b)=>a.start.localeCompare(b.start))[0];
      const eventButton = (e, agenda=false) => `<button class="cal-event ${esc(e.network.toLowerCase().replace(/\s+/g,'-'))} ${e.status.toLowerCase()} ${selected?.id===e.id?'selected':''}" data-event="${esc(e.id)}" title="${esc(e.title)}"><span>${esc(e.title)}${e.previousStart?' · Rescheduled':''}</span>${agenda?`<small>${esc(e.network)} · ${esc(e.status)} · ${timeLabel(e)}</small>`:''}</button>`;
      const byDay = key => events.filter(e=>e.start.slice(0,10)===key);
      let body = '';
      if(mode==='month') {
        const first = new Date(month);first.setUTCDate(1-((first.getUTCDay()+6)%7));
        body = '<div class="cal-month">'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<div class="cal-weekday">${d}</div>`).join('');
        for(let i=0;i<42;i++) { const d=new Date(first);d.setUTCDate(first.getUTCDate()+i);const key=dayKey(d), rows=byDay(key);
          body+=`<div class="cal-day ${key===today?'today':''} ${d.getUTCMonth()!==month.getUTCMonth()?'outside':''}"><span class="cal-date">${d.getUTCDate()}</span>${rows.slice(0,3).map(e=>eventButton(e)).join('')}${rows.length>3?`<button class="cal-more" data-day="${key}">+${rows.length-3} more</button>`:''}</div>`;
        }body+='</div>';
      } else {
        body = visible.length ? [...new Set(visible.map(e=>e.start.slice(0,10)))].map(key=>`<section class="cal-agenda-day"><time>${dateLabel(key,{weekday:'short'})}</time><div>${byDay(key).map(e=>eventButton(e,true)).join('')}</div></section>`).join('') : '<div class="cal-empty">No matching official events this month.</div>';
      }
      const e = selected;
      const detail = e ? `<span class="pill ${e.status==='Confirmed'?'blue':''}">${esc(e.status)}</span><h2>${esc(e.title)}</h2><p>${esc(e.description||'Scheduled network operation published by the Canton Foundation.')}</p><dl><div><dt>Date</dt><dd>${dateLabel(e.start,{year:'numeric',weekday:'long'})}${e.end.slice(0,10)!==e.start.slice(0,10)?' – '+dateLabel(e.end,{year:'numeric'}):''}</dd></div><div><dt>Time</dt><dd>${timeLabel(e)}</dd></div><div><dt>Network · Activity</dt><dd>${esc(e.network)} · ${esc(e.type)}</dd></div>${e.minimumVersion?`<div><dt>Minimum validator version</dt><dd>Splice ${esc(e.minimumVersion)}</dd></div>`:''}<div><dt>Official organizer</dt><dd>${esc(e.source)}</dd></div></dl><a class="action-btn primary" href="${esc(safeHref(e.url))}" target="_blank" rel="noopener noreferrer">Official details ↗</a><button class="action-btn" id="calSave">↓ Add to calendar</button>` : '<div class="eyebrow">Event details</div><h2>On the Canton horizon</h2><p>No event selected.</p>';
      view.innerHTML = `<div class="cal-top">${pageHead({ tag: 'div', eyebrow: 'Signals · Official schedules', primary: 'Canton Calendar.', secondary: 'Official schedules.', lede: 'Network operations, conferences and community events.' })}<button id="calRefresh" class="action-btn cal-icon" title="Refresh official schedules" aria-label="Refresh official schedules">↻</button></div><div class="cal-stats"><div><b>${upcoming.length}</b><span>Upcoming plans</span></div><div><b>${upcoming.filter(e=>e.status==='Confirmed').length}</b><span>Confirmed</span></div><div><b>${next?dateLabel(next.start):'—'}</b><span>Next scheduled event · UTC</span></div></div><div class="cal-filters"><input id="calQ" type="search" aria-label="Search events" placeholder="Search events…" value="${esc(query)}"><select id="calNetwork" aria-label="Network filter">${options([...new Set(data.events.map(e=>e.network))].sort(),network,'All networks')}</select><select id="calType" aria-label="Event type filter">${options([...new Set(data.events.map(e=>e.type))].sort(),type,'All event types')}</select><select id="calStatus" aria-label="Status filter">${options(['Confirmed','Tentative','Cancelled'],status,'Planned · not cancelled')}</select></div><div class="cal-toolbar"><div class="cal-heading"><button class="action-btn cal-icon" id="calPrev" aria-label="Previous month" title="Previous month">←</button><h2>${month.toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})}</h2><button class="action-btn cal-icon" id="calNext" aria-label="Next month" title="Next month">→</button><button class="action-btn" id="calToday">Today</button></div><div class="cal-heading"><div class="seg"><button data-mode="month" class="${mode==='month'?'on':''}" aria-pressed="${mode==='month'}">Month</button><button data-mode="agenda" class="${mode==='agenda'?'on':''}" aria-pressed="${mode==='agenda'}">Agenda</button></div><button class="action-btn cal-icon" id="calExport" aria-label="Export filtered month" title="Export filtered month">↓</button></div></div><div class="cal-legend"><span><i></i>MainNet</span><span><i class="testnet"></i>TestNet</span><span><i class="devnet"></i>DevNet</span><span><i class="community"></i>Community</span><span>${visible.length} events · UTC · Dashed = tentative</span></div><div class="cal-layout"><div>${body}</div><aside class="cal-detail" id="calDetail">${detail}</aside></div><footer class="cal-sources"><b>Official sources</b><p>${data.sources.map(s=>`<a href="${esc(safeHref(s.url))}" target="_blank" rel="noopener noreferrer">${esc(s.name)} ↗</a><span class="${s.ok?'':'cal-error'}">${s.ok?s.count+' listings':'Unavailable — coverage incomplete'}</span>`).join(' · ')}</p><p>Checked ${dateLabel(data.checkedAt,{year:'numeric'})} at ${new Date(data.checkedAt).toLocaleTimeString('en-US',{timeZone:'UTC'})} UTC. Plans may change; the organizer’s schedule is authoritative. Coverage is limited to these official calendars.</p></footer>`;
      const find = s => view.querySelector(s);
      const feedUrl = location.origin + '/api/public/calendar.ics';
      const webcal = feedUrl.replace(/^https?:/, 'webcal:');
      find('#calExport').insertAdjacentHTML('afterend', `<details class="cal-subscribe"><summary class="action-btn">＋ Subscribe</summary><div class="cal-subscribe-menu"><a class="action-btn" href="https://calendar.google.com/calendar/u/0/r?cid=${encodeURIComponent(webcal)}" target="_blank" rel="noopener noreferrer">Google Calendar ↗</a><a class="action-btn" href="${esc(safeHref(webcal))}">Apple Calendar ↗</a><a class="action-btn" href="https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(feedUrl)}&name=Canton%20Official%20Events" target="_blank" rel="noopener noreferrer">Outlook ↗</a><label>Calendar subscription URL<input aria-label="Calendar subscription URL" type="url" readonly value="${esc(feedUrl)}"></label><button class="action-btn" id="calCopyFeed">Copy subscription URL</button><p>All official events, including schedule changes and cancellations. Your calendar service controls refresh timing; updates may take several hours.</p></div></details>`);
      find('#calCopyFeed').onclick=async()=>{try{await navigator.clipboard.writeText(feedUrl);find('#calCopyFeed').textContent='Copied';}catch{find('[aria-label="Calendar subscription URL"]').select();}};
      const sourceFooter = find('.cal-sources');
      sourceFooter.innerHTML = `<b>Official sources</b>${data.sources.map(s=>`<p><a href="${esc(safeHref(s.url))}" target="_blank" rel="noopener noreferrer">${esc(s.name)} ↗</a> · <span class="${s.ok?'':'cal-error'}">${s.ok?s.count+' listings':'Unavailable — previous listings may be stale'}</span><br>Last checked: ${esc(new Date(s.checkedAt||data.checkedAt).toLocaleString('en-US',{timeZone:'UTC'}))} UTC${s.lastSuccessAt?` · Last successful check: ${esc(new Date(s.lastSuccessAt).toLocaleString('en-US',{timeZone:'UTC'}))} UTC`:''}</p>`).join('')}<p>Updates every five minutes while open. Dates and statuses come from the organizers; coverage is limited to these official calendars.</p>`;
      if(e?.previousStart) find('#calDetail').insertAdjacentHTML('afterbegin',`<p>Rescheduled · Previously ${esc(dateLabel(e.previousStart,{year:'numeric'}))}</p>`);
      if(e?.sources?.length>1) find('#calDetail').insertAdjacentHTML('beforeend',`<p>${e.sources.map(s=>`<a href="${esc(safeHref(s.url))}" target="_blank" rel="noopener noreferrer">${esc(s.name)} ↗</a>`).join(' · ')}</p>`);
      find('#calQ').oninput = ev => {const pos=ev.target.selectionStart;query=ev.target.value;draw();const input=find('#calQ');input.focus();input.setSelectionRange(pos,pos);};
      [['#calNetwork',v=>network=v],['#calType',v=>type=v],['#calStatus',v=>status=v]].forEach(([id,set])=>{find(id).onchange=ev=>{set(ev.target.value);selected=null;draw();};});
      find('#calPrev').onclick=()=>{month.setUTCMonth(month.getUTCMonth()-1);draw();};
      find('#calNext').onclick=()=>{month.setUTCMonth(month.getUTCMonth()+1);draw();};
      find('#calToday').onclick=()=>{month=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1));draw();};
      view.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;draw();});
      view.querySelectorAll('[data-event]').forEach(b=>b.onclick=()=>{selected=data.events.find(e=>e.id===b.dataset.event);draw();if(innerWidth<1200)find('#calDetail').scrollIntoView({block:'start'});});
      view.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{const day=b.dataset.day;month=new Date(day+'T00:00:00Z');month.setUTCDate(1);mode='agenda';draw();const section=[...view.querySelectorAll('.cal-agenda-day')].find(s=>s.querySelector('[data-event]')&&data.events.find(e=>e.id===s.querySelector('[data-event]').dataset.event)?.start.slice(0,10)===day);section?.scrollIntoView({block:'start'});});
      find('#calExport').onclick=()=>exportEvents(visible);
      find('#calExport').disabled=visible.length===0;
      if(e)find('#calSave').onclick=()=>exportEvents([e]);
      find('#calRefresh').onclick=load;
    }
    async function load() {
      if(loading||run!==generation)return;
      loading=true; activeController=new AbortController();
      try {
        const r=await fetch('/api/public/calendar-events',{cache:'no-store',signal:activeController.signal});
        const next=await r.json();if(!Array.isArray(next.events)||!Array.isArray(next.sources))throw new Error();
        if(run!==generation)return;
        const checked=next.checkedAt;
        for(const source of next.sources){
          const old=data?.sources.find(s=>s.name===source.name);
          source.lastSuccessAt=source.lastSuccessAt||(source.ok?(source.checkedAt||checked):old?.lastSuccessAt);
          if(!source.ok && !next.events.some(e=>e.source===source.name)) next.events.push(...(data?.events||[]).filter(e=>e.source===source.name));
        }
        next.events=next.events.map(e=>{
          const ids=e.aliases||[e.id];const old=ids.map(id=>observations.get(id)).find(Boolean);
          const updated={...e,previousStart:e.previousStart||(old&&old.start!==e.start?old.start:old?.previousStart)};
          ids.forEach(id=>observations.set(id,updated));return updated;
        });
        data=next;
        lastData=JSON.parse(JSON.stringify(next));
        window.__cantonCalendarSnapshot=lastData;
        selected=selected?data.events.find(e=>e.id===selected.id||(e.aliases||[]).includes(selected.id))||null:null;
        if(!selected)selected=data.events.filter(e=>e.start.slice(0,10)>=today&&e.status!=='Cancelled').sort((a,b)=>a.start.localeCompare(b.start))[0]||null;
        draw();
      }
      catch {
        if(run!==generation)return;
        if(data){data.sources=data.sources.map(s=>({...s,ok:false,checkedAt:new Date().toISOString()}));draw();}
        else {view.innerHTML=pageHead({ tag: 'div', eyebrow: 'Signals · Official schedules', primary: 'Canton Calendar.', secondary: 'Official schedules.' })+'<p class="cal-error">Official schedules could not be loaded.</p><button class="action-btn" id="calRetry">Retry</button>';view.querySelector('#calRetry').onclick=load;}
      } finally {loading=false;}
    }
    if(data)draw();
    await load();
    if(run===generation)refreshTimer=setInterval(()=>{if(!document.hidden)load();},refreshMs);
  }
};
})();