/* CantonPDF — turns research papers, white papers and decks into organized PDFs.
   It uses the browser's "Save as PDF" print path on purpose: the printed copy is the
   live page text, so a page translated by the language switcher prints in that language. */
(() => {
  const ORB = `<svg class="pp-orb" viewBox="0 0 512 512" aria-hidden="true"><circle cx="256" cy="256" r="240" fill="#e6ff6a" fill-opacity=".14"/><g>${[0,22.5,45,67.5,90,112.5,135,157.5].map(a => `<ellipse cx="256" cy="256" rx="72" ry="224" fill="#a8bf00" fill-opacity=".35" transform="rotate(${a} 256 256)"/>`).join('')}</g></svg>`;
  const BRAND = `<span class="pp-brand notranslate" translate="no">${ORB}<span><b>Canton</b>Signals</span></span>`;
  const DISCLAIMER = `<section class="pp-disclaimer"><h2>Disclaimer — Infiniti Markets LLC</h2>
    <p>This document is published by <strong>Infiniti Markets LLC</strong> as open research for the Canton community. It is provided for informational purposes only and is not investment, legal, tax or accounting advice, nor an offer, solicitation or recommendation to buy, sell or hold any asset, token or security.</p>
    <p>Infiniti Markets LLC does not manage money, hold client assets, or act as a broker, adviser or exchange. No custody, reserves or issued tokens are connected to this research, and any modelled figures — including index values, NAV or basket compositions — are illustrative measurements, not representations of real backing.</p>
    <p>This is AI-assisted research built from public sources. Figures cited from third-party and self-reported sources may be revised; verify them at the original publishers before relying on them.</p>
    <p>Nothing here implies endorsement by, or affiliation with, the Canton Network, Digital Asset, or any company, institution or publisher named. All names, logos and trademarks remain the property of their owners.</p></section>`;
  const CSS = `
#ciPrint{display:none}
@media print{
  @page{size:A4;margin:14mm 14mm 12mm}
  @page deck{size:A4 landscape;margin:0}
  html[data-ci-printing],html[data-ci-printing] body{background:#fff!important;height:auto!important;overflow:visible!important}
  html[data-ci-printing] body>*:not(#ciPrint){display:none!important}
  html[data-ci-printing] #ciPrint{display:block!important}
}
  #ciPrint{font-family:Inter,system-ui,sans-serif;color:#1d1d22;font-size:10.5pt;line-height:1.6;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  #ciPrint *{box-sizing:border-box}
  #ciPrint a{color:#5d6a00;text-decoration:none}
  .pp-brand{display:inline-flex;align-items:center;gap:7px;font-weight:600;letter-spacing:-.01em;color:#141416}
  .pp-brand b{font-weight:800}.pp-orb{width:18px;height:18px}
  .pp-frame{width:100%;border-collapse:collapse}
  .pp-frame>thead td,.pp-frame>tfoot td{padding:0}
  .pp-head{display:flex;justify-content:space-between;align-items:center;font-size:8pt;color:#6a6a72;border-bottom:1px solid #e2e2dc;padding-bottom:6px;margin-bottom:14px}
  .pp-foot{font-size:7.5pt;color:#7a7a82;border-top:1px solid #e2e2dc;padding-top:6px;margin-top:14px;display:flex;justify-content:space-between;gap:12px}
  .pp-cover{break-after:page;min-height:240mm;display:flex;flex-direction:column;padding:10mm 4mm;border-left:4px solid #c9e000}
  .pp-cover .pp-brand{font-size:15pt}.pp-cover .pp-orb{width:32px;height:32px}
  .pp-kicker{margin-top:auto;font-size:9pt;text-transform:uppercase;letter-spacing:.14em;color:#5d6a00;font-weight:700}
  .pp-cover h1{font-size:30pt;font-weight:800;line-height:1.12;margin:10px 0 14px;color:#141416;letter-spacing:-.02em}
  .pp-cover .pp-sub{font-size:12pt;color:#4a4a52;margin:0 0 22px}
  .pp-meta{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:auto}
  .pp-meta span{border:1px solid #d2d2ca;border-radius:999px;padding:3px 10px;font-size:8.5pt;color:#4a4a52}
  .pp-cover-note{margin-top:30mm;font-size:8pt;color:#7a7a82;border-top:1px solid #e2e2dc;padding-top:8px}
  .pp-report-cover{--report-ink:#141416;--report-muted:#4a4a52;--report-line:#d2d2ca;border-left:0;border-top:4px solid var(--report-ink);padding:16mm 4mm 8mm;color:var(--report-ink)}
  .pp-report-cover .pp-brand{font-size:22pt;gap:14px}.pp-report-cover .pp-orb{width:64px;height:64px}
  .pp-report-cover .pp-kicker{color:var(--report-muted);letter-spacing:0;margin-top:38mm}
  .pp-report-cover h1{font-size:40pt;line-height:1.12;letter-spacing:0;margin:16px 0 22px}
  .pp-report-cover .pp-sub{font-size:16pt;color:var(--report-muted)}
  .pp-report-cover .pp-meta{display:block;border-top:1px solid var(--report-line);padding-top:16px;margin-top:12px}
  .pp-report-cover .pp-meta span{display:block;border:0;border-radius:0;padding:3px 0;font-size:10pt;color:var(--report-muted)}
  .pp-report-cover .pp-meta span:first-child{font-weight:700;color:var(--report-ink)}
  .pp-report-cover .pp-cover-note{margin-top:16mm}
  .pp-report-toc h2{font-size:22pt;margin-bottom:18px}
  .pp-report-toc ol{list-style:none;padding-left:0}
  .pp-report-toc li{padding:5px 0;font-size:10.5pt;line-height:1.6}
  .pp-report-toc a{color:var(--report-ink,#141416)}
  .pp-toc{break-after:page}
  .pp-toc h2,.pp-disclaimer h2{font-size:16pt;margin:0 0 12px;color:#141416}
  .pp-toc ol{padding-left:20px;margin:0}.pp-toc li{padding:4px 0;border-bottom:1px dotted #d2d2ca}
  .pp-body h1,.pp-body h2,.pp-body h3,.pp-body h4{color:#141416;line-height:1.25;break-after:avoid}
  .pp-body h2{font-size:15pt;margin:22px 0 8px;padding-bottom:4px;border-bottom:1px solid #e2e2dc}
  .pp-body h3{font-size:12pt;margin:16px 0 6px}
  .pp-body p{margin:0 0 9px;orphans:3;widows:3}
  .pp-body ul,.pp-body ol{padding-left:20px;margin:0 0 10px}
  .pp-body blockquote{margin:12px 0;padding:2px 0 2px 12px;border-left:3px solid #c9e000;color:#4a4a52}
  .pp-body table{display:table!important;width:100%!important;min-width:0!important;border-collapse:collapse;margin:8px 0 14px;font-size:8.8pt;break-inside:avoid;overflow:visible!important}
  .pp-body thead{display:table-header-group}
  .pp-body th,.pp-body td{border:1px solid #d9d9d2;padding:5px 8px;text-align:left;vertical-align:top;color:#1d1d22}
  .pp-body th{background:#f1f5d0!important;font-weight:700}
  .pp-body tbody tr:nth-child(even) td{background:#fafaf6}
  .pp-body figure,.pp-body svg,.pp-body img,.pp-body .katex-display,.pp-body [class*=chart]{break-inside:avoid;max-width:100%}
  .pp-body img,.pp-body figure svg{height:auto}
  .pp-body figure{margin:12px 0}.pp-body figcaption{font-size:8.5pt;color:#6a6a72;margin-top:4px}
  .pp-body .wp-table-scroll{overflow:visible!important}
  .pp-body .rs-links{display:flex;flex-wrap:wrap;gap:6px}
  .pp-body .rs-link{border:1px solid #d2d2ca;border-radius:999px;padding:3px 9px;font-size:8.5pt;color:#1d1d22}
  .pp-body .rs-link svg{width:11px;height:11px}
  .pp-body .rs-disclaimer{border:1px solid #e2e2dc;border-left:3px solid #c9e000;padding:8px 12px;font-size:9pt}
  .pp-body .wp-section-heading#wp-disclaimer{break-before:page}
  .pp-disclaimer{break-before:page;font-size:9.5pt}
  .pp-disclaimer p{margin:0 0 9px}
  /* Decks: one slide per landscape page, in the dark deck style */
  .pp-deck{--bg:#0b0b0c;--panel:#141416;--panel2:#17171a;--ink:#f2f2f3;--ink2:#b4b4ba;--ink3:#7d7d86;--line:#232327;--line2:#2e2e34;--blue:#e6ff6a;--blue2:#e6ff6a;--blue-dim:#8ea200;--blue-bg:rgba(230,255,106,.14);color:#f2f2f3}
  .pp-deck .dk-frame{page:deck;break-after:page;width:297mm;height:209mm;display:flex;align-items:center;justify-content:center;background:#0b0b0c;container-type:inline-size;overflow:hidden}
  .pp-deck .dk-frame:last-child{break-after:auto}
  .pp-deck .dk-slide{width:100%;border:0!important;border-radius:0!important;min-height:0!important;background:radial-gradient(circle at 92% 8%,rgba(230,255,106,.10),transparent 36%),#141416!important;color:#b4b4ba!important}
  .pp-deck .dk-slide h1,.pp-deck .dk-slide h2,.pp-deck .dk-slide .wp-brand,.pp-deck .dk-slide strong,.pp-deck .dk-slide b{color:#f2f2f3!important}
  .pp-deck .dk-slide .wp-brand{margin-bottom:auto!important}
/* Direct export: fixed A4 pages rendered off-screen */
#ciPrint.pp-export{display:block!important;position:fixed;left:-20000px;top:0;z-index:-1}
.pp-export .pp-page{width:794px;height:1123px;padding:48px 52px 40px;background:#fff;display:flex;flex-direction:column;overflow:hidden}
.pp-export .pp-content{flex:1 1 auto;overflow:hidden;min-height:0}
.pp-export .pp-head{margin-bottom:16px}.pp-export .pp-foot{margin-top:12px}
.pp-export .pp-cover{min-height:100%;height:100%;break-after:auto}
.pp-export .pp-toc,.pp-export .pp-disclaimer{break-before:auto;break-after:auto}
.pp-export .pp-body,.pp-export .pp-content{font-size:10.5pt}
.pp-export .pp-content>h2:first-child,.pp-export .pp-content>h3:first-child{margin-top:0}
.pp-page-navigation{display:flex;justify-content:flex-end;margin:0 0 10px;font-size:8pt}
.pp-page-navigation a{border:1px solid #d2d2ca;border-radius:4px;padding:4px 7px;color:#4a4a52!important}
.pp-front-disclosure{break-after:page}
.pp-export.pp-deck .pp-slide-page{width:1123px;height:794px}
/* Export-only dark report: independent of the reader's selected site theme. */
#ciPrint.pp-dark{--report-paper:var(--document-dark);--report-ink:var(--overview-foreground);--report-muted:var(--document-grey);--report-line:var(--document-line);--report-accent:var(--document-accent);--ink:var(--report-ink);--ink2:var(--report-muted);--ink3:var(--report-muted);--line:var(--report-line);--panel:var(--document-hover);color:var(--report-ink)}
.pp-dark .pp-page{background:var(--report-paper)}
.pp-dark .pp-report-cover{--report-ink:var(--overview-foreground);--report-muted:var(--document-grey);--report-line:var(--document-line);border-top-color:var(--report-accent)}
.pp-dark .pp-brand,.pp-dark .pp-cover h1,.pp-dark .pp-toc h2,.pp-dark .pp-disclaimer h2,.pp-dark .pp-body h1,.pp-dark .pp-body h2,.pp-dark .pp-body h3,.pp-dark .pp-body h4,.pp-dark .pp-body strong,.pp-dark .pp-body b{color:var(--report-ink)}
.pp-dark .pp-head,.pp-dark .pp-foot,.pp-dark .pp-cover .pp-sub,.pp-dark .pp-meta span,.pp-dark .pp-cover-note,.pp-dark .pp-body blockquote,.pp-dark .pp-body figcaption{color:var(--report-muted);border-color:var(--report-line)}
#ciPrint.pp-dark .pp-kicker,#ciPrint.pp-dark a{color:var(--report-accent)}
.pp-dark .pp-page-navigation a{color:var(--report-muted)!important;border-color:var(--report-line)}
.pp-dark .pp-toc li,.pp-dark .pp-body h2,.pp-dark .pp-body th,.pp-dark .pp-body td,.pp-dark .pp-body .rs-link,.pp-dark .pp-body .rs-disclaimer{border-color:var(--report-line)}
.pp-dark .pp-body th,.pp-dark .pp-body td,.pp-dark .pp-body .rs-link{color:var(--report-ink)}
.pp-dark .pp-body th{background:var(--document-hover)!important}
.pp-dark .pp-body tbody tr:nth-child(even) td{background:var(--document-hover)}
.pp-dark .pp-body blockquote,.pp-dark .pp-body .rs-disclaimer{border-left-color:var(--report-accent)}
`;
  let style;
  const ensureStyle = () => { if (!style) { style = document.createElement('style'); style.id = 'ciPrintCss'; style.textContent = CSS; document.head.appendChild(style); } };
  const translating = () => /googtrans=\/[a-z-]+\/(?!en\b)[a-zA-Z-]+/.test(document.cookie) || /translated-(ltr|rtl)/.test(document.documentElement.className);
  const slugify = s => String(s || 'canton-signals').replace(/&#?\w+;/g, '').replace(/<[^>]+>/g, ' ').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 80);
  const strip = s => String(s || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '');

  function run(root, title) {
    ensureStyle();
    document.getElementById('ciPrint')?.remove();
    document.body.appendChild(root);
    const prevTitle = document.title;
    const done = () => { document.documentElement.removeAttribute('data-ci-printing'); root.remove(); document.title = prevTitle; removeEventListener('afterprint', done); };
    // Wait for fonts, images and (when a language is active) the translator to rewrite the new text.
    const imgs = [...root.querySelectorAll('img')].map(i => i.decode ? i.decode().catch(() => {}) : null);
    Promise.all([document.fonts?.ready, ...imgs]).then(() => new Promise(r => setTimeout(r, translating() ? 2200 : 150))).then(() => {
      document.title = slugify(strip(title));
      document.documentElement.setAttribute('data-ci-printing', '');
      addEventListener('afterprint', done);
      window.print();
      setTimeout(() => { if (document.documentElement.hasAttribute('data-ci-printing') && !matchMedia('print').matches) done(); }, 60000);
    });
  }


  let busy = false;
  async function exportVia(payload, title, go, isDeck) {
    if (busy) return; busy = true;
    ensureStyle();
    const btns = [...document.querySelectorAll('#rsPdf,#wpPrint,#dkPdf')];
    btns.forEach(b => { b.dataset.label = b.textContent; b.textContent = 'Preparing PDF…'; b.disabled = true; });
    const holder = document.createElement('div'); holder.className = 'pp-export pp-holder'; holder.style.cssText = 'position:fixed;left:-20000px;top:0;width:794px';
    try {
      // Hold everything in the live page first so an active translation applies to it.
      const keys = isDeck ? null : Object.keys(payload);
      if (isDeck) holder.innerHTML = payload.map(h => `<div class="pp-x">${h}</div>`).join('');
      else holder.innerHTML = keys.map(k => `<div class="pp-x" data-k="${k}">${payload[k]}</div>`).join('');
      document.body.appendChild(holder);
      await new Promise(r => setTimeout(r, translating() ? 2500 : 50));
      const mod = await window.CantonPdfExport();
      const name = slugify(title);
      if (isDeck) await go(mod, [...holder.children].map(x => x.firstElementChild), name);
      else { const parts = {}; holder.querySelectorAll(':scope > .pp-x').forEach(x => { parts[x.dataset.k] = x.innerHTML; }); await go(mod, parts, name); }
    } catch (e) { console.error('PDF export failed', e); throw e; }
    finally { holder.remove(); busy = false; btns.forEach(b => { b.textContent = b.dataset.label || 'Download PDF ↓'; b.disabled = false; }); }
  }

  /* Long-form paper: cover, contents, body, disclaimer, repeating header/footer. */
  function doc({ title, kicker, subtitle, meta = [], body, disclaimer = true, reportCover = false, frontMatter = '', theme }) {
    const root = document.createElement('div'); root.id = 'ciPrint';
    if (theme === 'dark') root.className = 'pp-dark';
    const tmp = document.createElement('div'); tmp.innerHTML = body;
    tmp.querySelectorAll('script,button,.action-btn,[data-no-print],.wp-toc,.wp-contents-return').forEach(n => n.remove());
    const heads = [...tmp.querySelectorAll('h2')];
    heads.forEach((h, i) => { if (!h.id) h.id = 'pp-s' + i; });
    const toc = heads.length >= 3 ? `<section id="pp-contents" class="pp-toc${reportCover ? ' pp-report-toc' : ''}"><h2 id="pp-contents-heading">${reportCover ? 'Table of Contents' : 'Contents'}</h2><ol>${heads.map(h => `<li><a href="#${h.id}">${h.textContent.trim()}</a></li>`).join('')}</ol></section>` : '';
    const plain = strip(title);
    const P = {
      head: `<div class="pp-head">${BRAND}<span>${plain}</span></div>`,
      foot: `<div class="pp-foot"><span>© Infiniti Markets LLC · canton.w3ai.io</span><span>Information only. Not investment advice.</span><span class="pp-num"></span></div>`,
      cover: `<section class="pp-cover${reportCover ? ' pp-report-cover' : ''}">${BRAND}<div class="pp-kicker">${kicker || 'Canton Signals Research'}</div><h1>${title}</h1>${subtitle ? `<p class="pp-sub">${subtitle}</p>` : ''}<div class="pp-meta">${meta.filter(Boolean).map(m => `<span>${m}</span>`).join('')}</div><p class="pp-cover-note">Published by Infiniti Markets LLC for the Canton community. Informational research only; see the full disclosure in this document.</p></section>`,
      frontMatter, toc, body: tmp.innerHTML, disclaimer: disclaimer ? DISCLAIMER : ''
    };
    const filename = theme ? plain + (theme === 'dark' ? ' Dark' : ' Light') : plain;
    if (window.CantonPdfExport) return exportVia(P, filename, (m, parts, name) => m.exportDoc(theme ? { ...parts, theme } : parts, name));
    root.innerHTML = `<table class="pp-frame"><thead><tr><td><div class="pp-head">${BRAND}<span>${plain}</span></div></td></tr></thead>
      <tfoot><tr><td><div class="pp-foot"><span>© Infiniti Markets LLC · canton.w3ai.io</span><span>Information only. Not investment advice.</span></div></td></tr></tfoot>
      <tbody><tr><td>
        ${P.cover}
        ${frontMatter ? `<section class="pp-front-disclosure">${frontMatter}</section>` : ''}${toc}<div class="pp-body">${tmp.innerHTML}</div>${disclaimer ? DISCLAIMER : ''}
      </td></tr></tbody></table>`;
    run(root, filename);
  }

  /* Deck: every slide on its own landscape page. */
  function deck({ title, slides }) {
    const root = document.createElement('div'); root.id = 'ciPrint';
    root.className = 'ci-host pp-deck';
    if (window.CantonPdfExport) return exportVia(slides, title + ' deck', (m, list, name) => m.exportDeck(list, name), true);
    root.innerHTML = slides.map(s => `<div class="dk-frame">${s}</div>`).join('');
    run(root, title + ' deck');
  }

  window.CantonPDF = { doc, deck };
})();
