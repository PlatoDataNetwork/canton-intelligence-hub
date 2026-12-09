var safeHref = function (u) { var s = String(u == null ? '' : u).trim(); if (!s) return ''; if (/^(#|\/(?!\/)|\.\/|\?)/.test(s)) return s; try { var x = new URL(s, location.href); return ['http:', 'https:', 'mailto:'].indexOf(x.protocol) >= 0 ? s : ''; } catch (e) { return ''; } };
/* Canton Universe — 3D solar-system navigation of canton.network content */
(function () {
  /* Shared page header (src/components/site/page-head-html.ts installs window.CantonPageHead). */
  const pageHead = (o) => window.CantonPageHead ? window.CantonPageHead(o) : '<h1>' + o.primary + '</h1>' + (o.lede ? '<p class="lede">' + o.lede + '</p>' : '');
  let raf = 0, cleanup = [], full = false, globeEdges = null;
  const EXP = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>';
  const COL = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"></polyline><polyline points="20 10 14 10 14 4"></polyline><line x1="14" y1="10" x2="21" y2="3"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>';
  const ORBITS = [
    { k: 'network', label: 'Canton Network', r: 150, color: '#e6ff6a' },
    { k: 'validator', label: 'Validators', r: 185, color: '#ff6a00' },
    { k: 'usecase', label: 'Use cases', r: 225, color: '#7cf2c9' },
    { k: 'resource', label: 'Resources', r: 300, color: '#8fb4ff' },
    { k: 'press', label: 'Press releases', r: 390, color: '#ffc46b' },
    { k: 'blog', label: 'Insights & blog', r: 500, color: '#c8a6ff' },
    { k: 'news', label: 'In the news', r: 620, color: '#ff8fa3' },
  ];
  const ROLES = [
    { k: 'r-sv', role: 'Super Validator', label: 'Super Validators', color: '#e6ff6a' },
    { k: 'r-fi', role: 'Financial Institutions', label: 'Financial institutions', color: '#ffc46b' },
    { k: 'r-mi', role: 'Market Infrastructure', label: 'Market infrastructure', color: '#c8a6ff' },
    { k: 'r-app', role: 'Apps (All)', label: 'Apps', color: '#7cf2c9' },
    { k: 'r-sp', role: 'Service Provider', label: 'Service providers', color: '#8fb4ff' },
    { k: 'r-val', role: 'Validator', label: 'Validators', color: '#ff6a00' },
    { k: 'r-fm', role: 'Canton Foundation Member', label: 'Foundation members', color: '#ff8fa3' },
    { k: 'r-ot', role: '', label: 'Other participants', color: '#9aa0a6' },
  ];
  const OB = Object.fromEntries(ORBITS.concat(ROLES).map(o => [o.k, o]));
  const logos = new Map();
  const logo = u => { if (!u) return null; let im = logos.get(u); if (!im) { im = new Image(); im.decoding = 'async'; im.onerror = () => { im.bad = true; }; im.src = window.CantonImages?.resolve(u, 96) || u; logos.set(u, im); } return im.complete && !im.bad && im.naturalWidth ? im : null; };
  function destroy() { cancelAnimationFrame(raf); cleanup.forEach(f => f()); cleanup = []; }
  async function render({ view, esc, registry }) {
    destroy(); globeEdges = null;
    view.innerHTML = `${pageHead({ eyebrow: 'canton.network content map', primary: 'Canton Galaxy.', secondary: 'Every page, one map.', lede: 'Every page, article and press release on canton.network, arranged as a solar system. Drag to rotate, scroll to zoom, click a planet to read it.' })}
    <div class="uv-modes" role="tablist" aria-label="Galaxy view"><button class="uv-mode on" data-m="map">Network map</button><button class="uv-mode" data-m="globe">Globe</button><button class="uv-mode" data-m="orbit">Solar orbits</button><button class="uv-mode" data-m="spiral">Spiral arms</button><button class="uv-mode" data-m="cluster">Nebula clusters</button><button class="uv-mode" data-m="dna">Canton DNA</button></div><div class="uv-filters"><div class="uv-frow"><input class="uv-q" type="search" placeholder="Search titles and text…" aria-label="Search"><select class="uv-year" aria-label="Year"><option value="">All years</option></select></div><div class="uv-chips"></div><div class="uv-chips uv-mchips" hidden></div></div><div class="uv-zoom" hidden><button type="button" data-z="1" aria-label="Zoom in">+</button><button type="button" data-z="-1" aria-label="Zoom out">−</button><button type="button" data-z="0" aria-label="Reset view">⟲</button></div><div class="uv-wrap"><div class="uv-stage"><canvas></canvas><button type="button" class="feed-full-btn uv-stage-x" title="Expand galaxy" aria-label="Expand galaxy"></button><div class="uv-hint">Drag · Scroll · Click</div><div class="uv-count"></div></div><aside class="uv-side"><p class="muted">Loading the universe…</p></aside></div>`;
    let D;
    try { D = await fetch(CIH.abs('data/universe.json?v=2')).then(r => r.json()); } catch (e) { view.querySelector('.uv-side').innerHTML = '<p>Could not load the content. Refresh to try again.</p>'; return; }
    (registry?.projects || []).filter(p => (p.roles || []).some(r => /validator/i.test(r))).forEach(p => { const d = ((p.descriptions || [])[0] || {}).text || ''; D.items.push({ id: 'v-' + p.id, orbit: 'validator', title: p.name, desc: d.slice(0, 220), text: [d, 'Roles: ' + (p.roles || []).join(', '), (p.categories || []).length ? 'Categories: ' + p.categories.join(', ') : ''].filter(Boolean).join('\n\n'), url: p.website || 'https://www.canton.network/ecosystem', image: '', media: [], links: [{ label: 'Open registry profile →', url: '#/project/' + encodeURIComponent(p.id) }], date: '' }); });
    const mapItems = (registry?.projects || []).map(p => { const rs = p.roles || [], r = ROLES.find(x => x.role && rs.includes(x.role)) || ROLES[ROLES.length - 1], d0 = ((p.descriptions || [])[0] || {}).text || p.tagline || '', d = typeof d0 === 'string' ? d0 : String(d0.text || d0.en || '');
      return { id: 'm-' + p.id, orbit: r.k, roles: rs, title: p.name, desc: d.slice(0, 220), text: [d, rs.length ? 'Roles: ' + rs.join(', ') : '', (p.categories || []).length ? 'Categories: ' + p.categories.join(', ') : ''].filter(Boolean).join('\n\n'), url: p.website || 'https://www.canton.network/ecosystem', image: '', logo: p.logo || '', media: [], links: [{ label: 'Open registry profile →', url: '#/project/' + encodeURIComponent(p.id) }], date: '' }; });
    const byRole = {}; mapItems.forEach(it => (byRole[it.orbit] ||= []).push(it));
    const mOn = new Set(ROLES.map(r => r.k));
    let mode = localStorage.getItem('ci-galaxy-mode2') || 'map';
    const items = D.items, cv = view.querySelector('canvas'), ctx = cv.getContext('2d'), side = view.querySelector('.uv-side');
    const on = new Set(ORBITS.map(o => o.k)); let q = '', year = '', sel = null, hov = null;
    const byOrbit = {}; items.forEach(it => (byOrbit[it.orbit] ||= []).push(it));
    ORBITS.forEach(o => (byOrbit[o.k] || []).forEach((it, i, a) => { it.a0 = (i / a.length) * Math.PI * 2; it.rr = o.r + ((i * 37) % 3 - 1) * (a.length > 30 ? 14 : 0); it.y0 = ((i * 53) % 7 - 3) * 3; it.size = o.k === 'news' || o.k === 'blog' || o.k === 'validator' ? 4 : 7; it.speed = 9 / o.r; }));
    view.querySelector('.uv-chips').innerHTML = ORBITS.map(o => `<button class="uv-chip on" data-k="${o.k}"><i style="background:${o.color}"></i>${o.label} <span>${(byOrbit[o.k] || []).length}</span></button>`).join('');
    const yrs = [...new Set(items.map(i => (i.date || '').slice(0, 4)).filter(Boolean))].sort().reverse();
    view.querySelector('.uv-year').innerHTML += yrs.map(y => `<option>${y}</option>`).join('');
    const mapMatch = it => (mOn.has(it.orbit) || it.roles.some(r => ROLES.some(x => x.role === r && mOn.has(x.k)))) && (!q || (it.title + ' ' + it.text).toLowerCase().includes(q));
    const match = it => it.id.startsWith('m-') ? mapMatch(it) : on.has(it.orbit) && (!year || (it.date || '').startsWith(year)) && (!q || (it.title + ' ' + it.desc + ' ' + it.text).toLowerCase().includes(q));
    const upd = () => { const A = mode === 'map' ? mapItems : items; view.querySelector('.uv-count').textContent = A.filter(match).length + ' of ' + A.length + ' shown'; if (!sel) list(); };
    view.querySelectorAll('.uv-chip').forEach(b => b.onclick = () => { on.has(b.dataset.k) ? on.delete(b.dataset.k) : on.add(b.dataset.k); b.classList.toggle('on'); upd(); });
    view.querySelector('.uv-q').oninput = e => { q = e.target.value.trim().toLowerCase(); upd(); };
    view.querySelector('.uv-year').onchange = e => { year = e.target.value; upd(); };
    view.querySelector('.uv-mchips').innerHTML = ROLES.map(o => `<button class="uv-chip on" data-k="${o.k}"><i style="background:${o.color}"></i>${o.label} <span>${(byRole[o.k] || []).length}</span></button>`).join('');
    view.querySelectorAll('.uv-mchips .uv-chip').forEach(b => b.onclick = () => { mOn.has(b.dataset.k) ? mOn.delete(b.dataset.k) : mOn.add(b.dataset.k); b.classList.toggle('on'); upd(); });
    function list() {
      if (mode === 'map') { const m = mapItems.filter(match);
        side.innerHTML = `<h3>${m.length} participants</h3><p class="muted small">Every project in the Canton Project Registry, grouped by its main network role. Click a logo or a name.</p>` +
          ROLES.map(o => { const xs = m.filter(i => i.orbit === o.k); return xs.length ? `<h6 class="uv-h"><i style="background:${o.color}"></i>${o.label}</h6>` + xs.map(i => `<div class="uv-li" role="button" tabindex="0" data-id="${i.id}"><span class="uv-li-t">${esc(i.title)}</span>${i.desc ? `<em>${esc(i.desc.slice(0, 110))}${i.desc.length > 110 ? '…' : ''}</em>` : ''}</div>`).join('') : ''; }).join('');
        side.querySelectorAll('.uv-li').forEach(b => { const go = () => pick(mapItems.find(i => i.id === b.dataset.id)); b.onclick = go; b.onkeydown = e => { if (e.key === 'Enter') go(); }; });
        return; }
      const m = items.filter(match);
      side.innerHTML = `<h3>${m.length} items</h3><p class="muted small">Pulled from canton.network on ${esc(D.generated)}. Pick a planet or an item below.</p>` +
        ORBITS.filter(o => on.has(o.k)).map(o => { const xs = m.filter(i => i.orbit === o.k); return xs.length ? `<h6 class="uv-h"><i style="background:${o.color}"></i>${o.label}</h6>` + xs.slice(0, o.k === "validator" ? 9999 : 40).map(i => `<div class="uv-li" role="button" tabindex="0" data-id="${i.id}"><span class="uv-li-t">${esc(i.title)}</span>${i.date ? `<small>${esc(i.date)}</small>` : ''}${i.desc ? `<em>${esc(i.desc.slice(0, 130))}${i.desc.length > 130 ? '…' : ''}</em>` : ''}<button type="button" class="feed-full-btn uv-li-x" data-x="${i.id}" title="Open in full screen" aria-label="Open in full screen">${EXP}</button></div>`).join('') : ''; }).join('');
      side.querySelectorAll('.uv-li').forEach(b => { const go = e => { const x = !!e.target.closest('.uv-li-x'); pick(items.find(i => i.id === b.dataset.id), x); }; b.onclick = go; b.onkeydown = e => { if (e.key === 'Enter') go(e); }; });
    }
    function setFull(v) { full = v; side.classList.toggle('uv-side-full', v); if (sel) pick(sel, v); }
    const key = e => { if (e.key === 'Escape' && full) setFull(false); }; addEventListener('keydown', key); cleanup.push(() => removeEventListener('keydown', key));
    function pick(it, fv) {
      if (fv !== undefined) { full = fv; side.classList.toggle('uv-side-full', fv); }
      sel = it; if (!it) { full = false; side.classList.remove('uv-side-full'); return list(); } const o = OB[it.orbit];
      side.innerHTML = `<div class="uv-top"><button class="uv-back">← All items</button><button type="button" class="feed-full-btn uv-full" title="${full ? 'Exit full screen (Esc)' : 'Open in full screen'}" aria-label="${full ? 'Exit full screen' : 'Open in full screen'}">${full ? COL : EXP}</button></div><div class="uv-kind"><i style="background:${o.color}"></i>${o.label}${it.date ? ' · ' + esc(it.date) : ''}</div>
      <h2>${it.logo ? `<img class="uv-logo" ${window.CantonImages ? window.CantonImages.attributes(it.logo, 48, 48, '48px', false) : `src="${esc(safeHref(it.logo))}"`} alt="" onerror="this.remove()">` : ''}${esc(it.title)}</h2>${it.image ? `<img class="uv-hero" src="${esc(safeHref(it.image))}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}
      ${it.desc ? `<p class="uv-desc">${esc(it.desc)}</p>` : ''}
      <div class="uv-text">${it.text.split(/\n{2,}/).slice(0, full ? 999 : 14).map(p => `<p>${esc(p)}</p>`).join('')}</div>
      ${it.media && it.media.length ? `<h6 class="uv-h">Media</h6><div class="uv-media">${it.media.slice(0, 8).map(m => `<a href="${esc(safeHref(m))}" target="_blank" rel="noopener noreferrer"><img src="${esc(safeHref(m))}" alt="" loading="lazy" onerror="this.parentNode.remove()"></a>`).join('')}</div>` : ''}
      ${it.links && it.links.length ? `<h6 class="uv-h">Documents & links</h6>${it.links.slice(0, 10).map(l => `<a class="uv-doc" href="${esc(safeHref(l.url))}"${l.url.startsWith('#') ? '' : ' target="_blank" rel="noopener noreferrer"'}>${esc(l.label)}</a>`).join('')}` : ''}
      ${it.id.startsWith('m-') ? `<div class="uv-src">Website: <a href="${esc(safeHref(it.url))}" target="_blank" rel="noopener noreferrer">${esc(it.url.replace(/^https?:\/\//, ''))}</a><br>From the Canton Project Registry.</div>` : `<div class="uv-src">Source: <a href="${esc(safeHref(it.url))}" target="_blank" rel="noopener noreferrer">${esc(it.url.replace('https://', ''))}</a><br>Content © Canton Network / its publishers, shown as an excerpt with attribution. Read the full original at the link above.</div>`}`;
      side.querySelector('.uv-back').onclick = () => pick(null);
      side.querySelector('.uv-full').onclick = () => setFull(!full);
      side.scrollTop = 0;
    }
    upd();
    const modeBtns = view.querySelectorAll('.uv-mode'); const setMode = m => { mode = m; try { localStorage.setItem('ci-galaxy-mode2', m); } catch (e) {} modeBtns.forEach(b => b.classList.toggle('on', b.dataset.m === m)); const mp = m === 'map'; view.querySelector('.uv-chips:not(.uv-mchips)').hidden = mp; view.querySelector('.uv-year').hidden = mp; view.querySelector('.uv-mchips').hidden = !mp; view.querySelector('.uv-zoom').hidden = !mp; sel = null; full = false; side.classList.remove('uv-side-full'); upd(); list(); }; modeBtns.forEach(b => b.onclick = () => setMode(b.dataset.m)); setMode(mode);
    view.querySelector('.uv-stage').appendChild(view.querySelector('.uv-zoom'));
    const wrap = view.querySelector('.uv-wrap'), sx = view.querySelector('.uv-stage-x'); let big = false;
    const setBig = v => { big = v; wrap.classList.toggle('uv-big', v); sx.innerHTML = v ? COL : EXP; sx.title = v ? 'Exit expanded view (Esc)' : 'Expand galaxy'; }; setBig(false); sx.onclick = () => setBig(!big);
    const key2 = e => { if (e.key === 'Escape' && big && !full) setBig(false); }; addEventListener('keydown', key2); cleanup.push(() => removeEventListener('keydown', key2));
    // camera
    let panX = 0, panY = 0, mz = 1, yaw = 0.4, pitch = 0.55, zoom = 1, t = 0, drag = null, moved = 0, W = 0, H = 0, dpr = 1;
    const size = () => { const r = cv.parentNode.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; };
    size(); const ro = new ResizeObserver(size); ro.observe(cv.parentNode); cleanup.push(() => ro.disconnect());
    const proj = (x, y, z) => { const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const x1 = x * cy - z * sy, z1 = x * sy + z * cy, y1 = y * cp - z1 * sp, z2 = y * cp * 0 + y * sp + z1 * cp;
      const f = 900 / (900 + z2), s = Math.min(W, H) / 1400 * zoom * f; return [W / 2 + x1 * s, H / 2 + y1 * s, f, z2]; };
    cv.onpointerdown = e => { drag = [e.clientX, e.clientY]; moved = 0; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      if (drag && mode === 'map') { panX += e.clientX - drag[0]; panY += e.clientY - drag[1]; moved += Math.abs(e.clientX - drag[0]) + Math.abs(e.clientY - drag[1]); drag = [e.clientX, e.clientY]; } else if (drag) { const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; moved += Math.abs(dx) + Math.abs(dy); yaw += dx * 0.006; pitch = Math.max(0.05, Math.min(1.45, pitch + dy * 0.004)); drag = [e.clientX, e.clientY]; }
      hov = hit(mx, my); cv.style.cursor = hov ? 'pointer' : drag ? 'grabbing' : 'grab'; };
    cv.onpointerup = e => { drag = null; if (moved < 6) { const r = cv.getBoundingClientRect(), h = hit(e.clientX - r.left, e.clientY - r.top); if (h) pick(h, big ? true : undefined); } };
    const zoomAt = (f, mx, my) => { const n = Math.max(0.35, Math.min(8, mz * f)); f = n / mz; panX = mx - W / 2 - (mx - W / 2 - panX) * f; panY = my - H / 2 - (my - H / 2 - panY) * f; mz = n; };
    view.querySelectorAll('.uv-zoom button').forEach(b => b.onclick = () => { const z = +b.dataset.z; if (!z) { panX = panY = 0; mz = 1; } else zoomAt(z > 0 ? 1.4 : 1 / 1.4, W / 2, H / 2); });
    const wheel = e => { e.preventDefault(); const dy = e.deltaY * (e.deltaMode === 1 ? 16 : 1); if (mode === 'map') { const r = cv.getBoundingClientRect(); return zoomAt(Math.exp(-dy * 0.0015), e.clientX - r.left, e.clientY - r.top); } zoom = Math.max(0.5, Math.min(4, zoom * Math.exp(-dy * 0.0015))); };
    cv.addEventListener('wheel', wheel, { passive: false });
    let pts = [];
    const hit = (x, y) => { let b = null, bd = 14; pts.forEach(p => { const d = Math.hypot(p.x - x, p.y - y); if (d < Math.max(bd, p.s + 3) && match(p.it)) { bd = d; b = p.it; } }); return b; };
    const light = () => document.documentElement.classList.contains('light') || document.body.classList.contains('light');
    function frame() {
      t += sel ? 0.002 : 0.006; if (!drag && mode !== 'dna' && mode !== 'map') yaw += mode === 'globe' ? 0 : 0.0006;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const L = light();
      // stars
      ctx.fillStyle = L ? 'rgba(0,0,0,.25)' : 'rgba(255,255,255,.5)';
      for (let i = 0; i < 140; i++) ctx.fillRect((i * 997 % 1000) / 1000 * W, (i * 613 % 1000) / 1000 * H, 1, 1);
      if (mode === 'orbit') {
      ORBITS.forEach(o => { if (!on.has(o.k)) return; ctx.beginPath(); for (let a = 0; a <= 64; a++) { const p = proj(Math.cos(a / 64 * 6.283) * o.r, 0, Math.sin(a / 64 * 6.283) * o.r); a ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.strokeStyle = o.color + '33'; ctx.lineWidth = 1; ctx.stroke(); });
      const sun = proj(0, 0, 0), g = ctx.createRadialGradient(sun[0], sun[1], 0, sun[0], sun[1], 70 * zoom);
      g.addColorStop(0, '#e6ff6a'); g.addColorStop(.25, 'rgba(230,255,106,.5)'); g.addColorStop(1, 'rgba(230,255,106,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sun[0], sun[1], 70 * zoom, 0, 7); ctx.fill();
      { const R = 34 * zoom, cx = sun[0], cy = sun[1], og = ctx.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R);
        og.addColorStop(0, 'rgba(255,255,255,.55)'); og.addColorStop(.35, 'rgba(230,255,106,.35)'); og.addColorStop(1, 'rgba(20,24,10,.85)'); ctx.fillStyle = og; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(230,255,106,.6)'; ctx.lineWidth = 1; ctx.stroke();
        const N = 120, ry = performance.now() / 2600, cr = Math.cos(ry), sr = Math.sin(ry), A = R * .78, seg = [];
        for (let i = 0; i < N; i++) { const u = i / N * 6.283, d = 1 + Math.sin(u) ** 2, x = A * Math.cos(u) / d, y = A * Math.sin(u) * Math.cos(u) / d, z = A * .35 * Math.sin(u);
          seg.push({ x: cx + x * cr + z * sr, y: cy + y, z: -x * sr + z * cr }); }
        const ord = seg.map((p, i) => [p, seg[(i + 1) % N]]).sort((a, b) => a[0].z - b[0].z);
        ctx.lineCap = 'round'; ord.forEach(([p, q]) => { const k = (p.z / A + 1) / 2; ctx.strokeStyle = `rgba(${200 + 55 * k | 0},255,${90 + 140 * k | 0},${.45 + .55 * k})`; ctx.lineWidth = (2.5 + 3.5 * k) * Math.sqrt(zoom); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); });
        ctx.lineCap = 'butt'; }
      pts = items.map(it => { const a = it.a0 + t * it.speed, p = proj(Math.cos(a) * it.rr, it.y0, Math.sin(a) * it.rr); return { it, x: p[0], y: p[1], z: p[3], s: it.size * p[2] * Math.sqrt(zoom) }; }).sort((a, b) => b.z - a.z);
      } else if (mode === 'map') {
        // network map: Canton core in the middle, one region per network role, every registry project a logo node
        const sc = Math.min(W, H) / 1350 * mz, cx = W / 2 + panX, cy = H / 2 + panY, vis = ROLES.filter(o => (byRole[o.k] || []).length); pts = [];
        const hubs = vis.map((o, k) => { const n = byRole[o.k].length, ang = k / vis.length * 6.283 - 1.57, R = 520; return { o, n, x: cx + Math.cos(ang) * R * sc, y: cy + Math.sin(ang) * R * sc * 0.78, rad: (Math.sqrt(n) * 17 + 26) * sc }; });
        hubs.forEach(h => { const off = !mOn.has(h.o.k); ctx.strokeStyle = h.o.color + (off ? '10' : '40'); ctx.lineWidth = 1.2; ctx.setLineDash([4, 6]); ctx.lineDashOffset = -t * 20; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(h.x, h.y); ctx.stroke(); ctx.setLineDash([]);
          const g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, h.rad * 1.35); g.addColorStop(0, h.o.color + (off ? '08' : '26')); g.addColorStop(1, h.o.color + '00'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, h.rad * 1.35, 0, 7); ctx.fill();
          ctx.strokeStyle = h.o.color + (off ? '18' : '55'); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(h.x, h.y, h.rad * 1.12, 0, 7); ctx.stroke();
          ctx.fillStyle = off ? (L ? '#aaa' : '#555') : h.o.color; ctx.font = '700 ' + Math.max(10, Math.min(15, 12 * Math.sqrt(mz))) + 'px Inter,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(h.o.label.toUpperCase() + '  ' + h.n, h.x, h.y - h.rad * 1.12 - 8); ctx.textAlign = 'left';
          byRole[h.o.k].forEach((it, i) => { const a = i * 2.39996, r = Math.sqrt(i + 0.5) * 17 * sc; pts.push({ it, x: h.x + Math.cos(a) * r, y: h.y + Math.sin(a) * r, z: 0, s: 7.2 * sc * 1.15, map: 1 }); }); });
        // relationship lines: projects that hold several roles are linked to the other regions they belong to
        if (sel && sel.roles) { const sp0 = pts.find(p => p.it === sel); if (sp0) hubs.filter(h => h.o.k !== sel.orbit && sel.roles.includes(h.o.role)).forEach(h => { ctx.strokeStyle = h.o.color + 'aa'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(sp0.x, sp0.y); ctx.quadraticCurveTo((sp0.x + h.x) / 2, (sp0.y + h.y) / 2 - 60 * sc, h.x, h.y); ctx.stroke(); }); }
        const cr = 46 * sc, cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, cr * 2.4); cg.addColorStop(0, 'rgba(230,255,106,.55)'); cg.addColorStop(.4, 'rgba(230,255,106,.15)'); cg.addColorStop(1, 'rgba(230,255,106,0)'); ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, cr * 2.4, 0, 7); ctx.fill();
        ctx.fillStyle = L ? '#111' : '#0b0b0c'; ctx.beginPath(); ctx.arc(cx, cy, cr, 0, 7); ctx.fill(); ctx.strokeStyle = '#e6ff6a'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#e6ff6a'; ctx.font = '700 ' + Math.max(9, 13 * sc) + 'px Inter,sans-serif'; ctx.textAlign = 'center'; ctx.fillText('CANTON', cx, cy - 2); ctx.font = '500 ' + Math.max(7, 9 * sc) + 'px Inter,sans-serif'; ctx.fillText('NETWORK', cx, cy + 11 * sc); ctx.textAlign = 'left';
        ctx.fillStyle = L ? '#555' : '#888'; ctx.font = '10px Inter,sans-serif'; ctx.fillText(mapItems.length + ' participants · drag to pan · scroll or +/− to zoom · click a logo', 56, 22);
      } else if (mode === 'spiral') {
        // flat spiral galaxy: one arm per category, newest items nearest the core
        const sc = Math.min(W, H) / 900 * zoom, rot = yaw * 0.6 + t * 0.15, cx = W / 2, cy = H / 2, sq = 0.45 + pitch * 0.35;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 120 * sc); g.addColorStop(0, 'rgba(255,240,200,.9)'); g.addColorStop(.3, 'rgba(230,255,106,.25)'); g.addColorStop(1, 'rgba(230,255,106,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, 120 * sc, 120 * sc * sq, 0, 0, 7); ctx.fill();
        pts = []; ORBITS.forEach((o, k) => { const xs = byOrbit[o.k] || [], off = k / ORBITS.length * 6.283;
          ctx.beginPath(); for (let i = 0; i <= 80; i++) { const r = 30 + i * 4.6, a = off + rot + r * 0.012; const x = cx + Math.cos(a) * r * sc, y = cy + Math.sin(a) * r * sc * sq; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = o.color + (on.has(o.k) ? '2a' : '0a'); ctx.lineWidth = 10 * sc; ctx.stroke();
          xs.forEach((it, i) => { const r = 40 + (i / Math.max(1, xs.length)) * 360 + ((i * 29) % 11 - 5), a = off + rot + r * 0.012 + ((i * 17) % 9 - 4) * 0.012; pts.push({ it, x: cx + Math.cos(a) * r * sc, y: cy + Math.sin(a) * r * sc * sq, z: -Math.sin(a) * r, s: (it.size * 0.7 + 1) * Math.sqrt(zoom) }); }); });
        pts.sort((a, b) => b.z - a.z);
      } else if (mode === 'globe') {
        // globe: categories are latitude bands, items spread evenly within their band; drag to spin, scroll to zoom
        const R = Math.min(W, H) * 0.33 * zoom, cx = W / 2, cy = H / 2, cyw = Math.cos(yaw), syw = Math.sin(yaw), tp = pitch - 0.55, cp = Math.cos(tp), sp = Math.sin(tp);
        const P = (lat, lon) => { const x = Math.cos(lat) * Math.sin(lon), y = Math.sin(lat), z = Math.cos(lat) * Math.cos(lon); const x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw, y1 = y * cp - z1 * sp, z2 = y * sp + z1 * cp; return [cx + x1 * R, cy - y1 * R, z2]; };
        const ag = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 1.25); ag.addColorStop(0, 'rgba(230,255,106,.10)'); ag.addColorStop(1, 'rgba(230,255,106,0)'); ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, 7); ctx.fill();
        const bg = ctx.createRadialGradient(cx - R * .35, cy - R * .35, R * .1, cx, cy, R); bg.addColorStop(0, L ? 'rgba(0,0,0,.04)' : 'rgba(230,255,106,.07)'); bg.addColorStop(1, L ? 'rgba(0,0,0,.10)' : 'rgba(4,6,6,.96)'); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
        ctx.lineWidth = 1; const grid = L ? 'rgba(0,0,0,.10)' : 'rgba(230,255,106,.10)';
        for (let la = -60; la <= 60; la += 30) { ctx.beginPath(); for (let i = 0; i <= 72; i++) { const p = P(la * Math.PI / 180, i / 72 * 6.283); p[2] < 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); } ctx.strokeStyle = grid; ctx.stroke(); }
        for (let lo = 0; lo < 360; lo += 30) { ctx.beginPath(); for (let i = 0; i <= 48; i++) { const p = P((i / 48 - .5) * Math.PI, lo * Math.PI / 180); p[2] < 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); } ctx.strokeStyle = grid; ctx.stroke(); }
        const tot = items.length; let acc = 0; pts = [];
        ORBITS.forEach(o => { const xs = byOrbit[o.k] || []; if (!xs.length) return; const l0 = Math.asin(1 - 2 * acc / tot), l1 = Math.asin(1 - 2 * (acc + xs.length) / tot);
          xs.forEach((it, i) => { const f = (acc + i + .5) / tot, lat = Math.asin(1 - 2 * f), lon = (acc + i) * 2.39996, p = P(lat, lon); it.gu = [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)]; pts.push({ it, x: p[0], y: p[1], z: -p[2], s: (2.2 + (it.size > 5 ? 1.6 : 0)) * Math.sqrt(zoom) * (0.55 + 0.45 * (p[2] + 1) / 2), back: p[2] < 0 }); });
          acc += xs.length; });
        // mesh: every node links to its nearest neighbours on the sphere (computed once), with packets travelling the links
        if (!globeEdges) { const U = items.map(it => it.gu || [0, 0, 0]); globeEdges = [];
          U.forEach((a, i) => { const d = U.map((b, j) => [j, (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2]).filter(x => x[0] !== i).sort((x, y) => x[1] - y[1]); d.slice(0, 4).forEach(([j]) => { if (i < j || !globeEdges.some(e => e[0] === j && e[1] === i)) globeEdges.push([i, j]); }); }); }
        const pi = new Map(pts.map(p => [p.it, p])), PP = items.map(it => pi.get(it));
        ctx.lineWidth = 0.8; globeEdges.forEach(([i, j], n) => { const a = PP[i], b = PP[j]; if (!a || !b || (a.back && b.back)) return; const lit = match(a.it) && match(b.it);
          ctx.strokeStyle = lit ? (a.it.orbit === b.it.orbit ? OB[a.it.orbit].color : (L ? '#000000' : '#e6ff6a')) + (a.back || b.back ? '14' : '40') : (L ? '#0000000a' : '#ffffff08'); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          if (lit && !a.back && !b.back && n % 5 === 0) { const u = ((t * 0.9 + n * 0.137) % 1); ctx.fillStyle = L ? '#000' : '#fff'; ctx.globalAlpha = Math.sin(u * Math.PI); ctx.beginPath(); ctx.arc(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, 1.3, 0, 7); ctx.fill(); ctx.globalAlpha = 1; } });
        pts.sort((a, b) => b.z - a.z);
        // links: thin arcs from the selected item to its category neighbours
        if (sel) { const sp0 = pts.find(p => p.it === sel); if (sp0) pts.filter(p => p.it.orbit === sel.orbit && p !== sp0 && !p.back).slice(0, 12).forEach(p => { ctx.beginPath(); ctx.moveTo(sp0.x, sp0.y); ctx.quadraticCurveTo((sp0.x + p.x) / 2, (sp0.y + p.y) / 2 - 30, p.x, p.y); ctx.strokeStyle = OB[sel.orbit].color + '66'; ctx.stroke(); }); }
      } else if (mode === 'dna') {
        // genome: a double helix; each category is a "gene" segment, each item a base on one strand
        const seq = ORBITS.flatMap(o => (byOrbit[o.k] || []).map(it => ({ it, o }))), n = seq.length, pairs = Math.ceil(n / 2);
        const len = (W - 80) * zoom, step = len / pairs, x0 = W / 2 - len / 2 + (yaw - 0.4) * 120, cy = H / 2, A = Math.min(H * 0.2, 120), ph = t * 0.6 + pitch;
        pts = []; let gi = 0;
        let li = 0; const rowEnd = []; ORBITS.forEach(o => { const c = (byOrbit[o.k] || []).length; if (!c) return; const sx = x0 + Math.floor(gi / 2) * step, ex = Math.max(sx + 3, x0 + Math.ceil((gi + c) / 2) * step); gi += c;
          const lit = on.has(o.k), col = lit ? o.color : (L ? '#999999' : '#555555'); ctx.fillStyle = o.color + (lit ? '1c' : '06'); ctx.fillRect(sx, cy - A - 34, ex - sx, A * 2 + 68);
          ctx.fillStyle = o.color + (lit ? 'cc' : '33'); ctx.fillRect(sx, cy - A - 34, ex - sx, 3); ctx.fillRect(sx, cy + A + 31, ex - sx, 3);
          // every gene is labelled; labels alternate above/below so narrow segments never collide
          ctx.font = '600 10.5px Inter,sans-serif'; const lab = o.label.toUpperCase() + ' · ' + c, tw = ctx.measureText(lab).width, mx = (sx + ex) / 2, lx = Math.max(14 + tw / 2, Math.min(W - 14 - tw / 2, mx));
          let row = [0, 1, 2, 3].find(r => (rowEnd[r] ?? -1e9) < lx - tw / 2 - 10); if (row === undefined) row = li % 4; li++; rowEnd[row] = lx + tw / 2;
          const up = row % 2 === 0, tier = row >> 1, ly = up ? cy - A - 50 - tier * 18 : cy + A + 58 + tier * 18; ctx.strokeStyle = o.color + (lit ? '99' : '33'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(mx, up ? cy - A - 34 : cy + A + 34); ctx.lineTo(lx, up ? ly + 4 : ly - 12); ctx.stroke();
          ctx.fillStyle = col; ctx.font = '600 10.5px Inter,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(lab, lx, ly); ctx.textAlign = 'left'; });
        for (let k = 0; k < pairs; k++) { const x = x0 + k * step + step / 2, a = k * 0.11 + ph, y1 = cy + Math.sin(a) * A, y2 = cy - Math.sin(a) * A, d = Math.cos(a);
          ctx.strokeStyle = seq[Math.min(n - 1, 2 * k)].o.color + '30'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y2); ctx.stroke();
          [[2 * k, y1, d], [2 * k + 1, y2, -d]].forEach(([i, y, z]) => { if (i >= n) return; const e = seq[i]; pts.push({ it: e.it, x, y, z: -z, s: Math.max(2.4, Math.min(7, step * 0.8)) * (0.75 + 0.35 * (z + 1) / 2) }); }); }
        // strands take the colour of the gene (category) each base belongs to
        [0, 1].forEach(j => { for (let k = 0; k < pairs; k++) { const e = seq[Math.min(n - 1, 2 * k + j)]; const xa = x0 + k * step + step / 2, xb = xa + step, aa = k * 0.11 + ph, ab = aa + 0.11, sg = j ? -1 : 1;
          ctx.beginPath(); ctx.moveTo(xa, cy + sg * Math.sin(aa) * A); ctx.lineTo(xb, cy + sg * Math.sin(ab) * A); ctx.strokeStyle = e.o.color + (on.has(e.o.k) ? '88' : '22'); ctx.lineWidth = 2; ctx.stroke(); } });
        ctx.fillStyle = L ? '#555' : '#888'; ctx.font = '10px Inter,sans-serif'; ctx.fillText(n + ' bases · ' + ORBITS.filter(o => byOrbit[o.k]).length + ' genes · drag to slide, scroll to zoom', 14, 22);
        pts.sort((a, b) => b.z - a.z);
      } else {
        // nebula clusters: each category is its own glowing cloud, items packed sunflower-style
        const sc = Math.min(W, H) / 900 * zoom, cx = W / 2, cy = H / 2, vis = ORBITS.filter(o => on.has(o.k)); pts = [];
        vis.forEach((o, k) => { const xs = (byOrbit[o.k] || []), ang = k / vis.length * 6.283 + yaw * 0.3 - 1.57, R = vis.length > 1 ? 330 : 0, ox = cx + Math.cos(ang) * R * sc, oy = cy + Math.sin(ang) * R * sc * 0.82, rad = (Math.sqrt(xs.length) * 7.5 + 30) * sc;
          const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, rad * 1.5); g.addColorStop(0, o.color + '40'); g.addColorStop(1, o.color + '00'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ox, oy, rad * 1.5, 0, 7); ctx.fill();
          ctx.fillStyle = L ? '#333' : '#ddd'; ctx.font = '600 11px Inter,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(o.label.toUpperCase() + ' · ' + xs.length, ox, oy - rad * 1.15 - 6); ctx.textAlign = 'left';
          xs.forEach((it, i) => { const a = i * 2.39996 + t * 0.05, r = Math.sqrt(i + 0.5) * 7.5 * sc, br = 1 + Math.sin(t * 2 + i) * 0.04; pts.push({ it, x: ox + Math.cos(a) * r * br, y: oy + Math.sin(a) * r * br, z: 0, s: (it.size * 0.6 + 1.5) * Math.sqrt(zoom) }); }); });
      }
      pts.forEach(p => { const m = match(p.it), o = OB[p.it.orbit], act = p.it === sel || p.it === hov;
        if (p.map) { const vis = p.x > -20 && p.y > -20 && p.x < W + 20 && p.y < H + 20; if (!vis) return; const r = act ? p.s * 1.35 : p.s;
          ctx.globalAlpha = m ? 1 : 0.1; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fillStyle = L ? '#fff' : '#15171a'; ctx.fill();
          const im = r > 5 ? logo(p.it.logo) : null; if (im) { ctx.save(); ctx.clip(); ctx.drawImage(im, p.x - r * .78, p.y - r * .78, r * 1.56, r * 1.56); ctx.restore(); } else { ctx.fillStyle = o.color; ctx.font = '700 ' + Math.max(6, r * .9) + 'px Inter,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText((p.it.title[0] || '?').toUpperCase(), p.x, p.y + .5); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; }
          ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.strokeStyle = act ? (L ? '#000' : '#fff') : o.color + 'aa'; ctx.lineWidth = act ? 2 : 1; ctx.stroke();
          if (m && (act || r > 16)) { ctx.fillStyle = L ? '#222' : '#ddd'; ctx.font = (act ? '600 ' : '') + Math.min(12, Math.max(9, r * .42)) + 'px Inter,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(p.it.title.length > 22 ? p.it.title.slice(0, 21) + '…' : p.it.title, p.x, p.y + r + 11); ctx.textAlign = 'left'; }
          ctx.globalAlpha = 1; return; }
        ctx.globalAlpha = (m ? 1 : 0.08) * (p.back ? 0.25 : 1); ctx.beginPath(); ctx.arc(p.x, p.y, act ? p.s + 3 : p.s, 0, 7); ctx.fillStyle = o.color; ctx.fill();
        if (act) { ctx.strokeStyle = L ? '#000' : '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1; } });
      ctx.globalAlpha = 1; raf = requestAnimationFrame(frame);
    }
    frame();
  }
  window.CantonUniverse = { render, destroy };
})();
