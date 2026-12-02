/* Canton Signals — Infiniti Signals white-paper reader. */
(() => {
  let controller = null, observer = null, root = null, renderId = 0;

  const slug = value => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());

  function inline(value, esc) {
    return esc(value)
      .replace(/\\~/g, '~')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  }

  function markdown(source, esc) {
    const lines = source.replace(/\r/g, '').split('\n'), headings = [], out = [];
    let skippedCover = false, inSources = false;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i], trimmed = line.trim();
      if (!skippedCover && /^#\s+/.test(trimmed)) { skippedCover = true; continue; }
      if (skippedCover && !headings.length && /^Nov 11, 2026/.test(trimmed)) continue;
      if (!trimmed) continue;
      if (trimmed === ':::power25') { out.push('<div data-power25></div>'); continue; }

      const figure = trimmed.match(/^!\[([^\]]+)\]\((\/canton\/figures\/[a-z0-9-]+\.svg)\)$/);
      if (figure) {
        out.push(`<figure class="wp-research-figure"><img src="${figure[2]}" alt="${esc(figure[1])}" width="900" height="480"><figcaption>${esc(figure[1])}</figcaption></figure>`);
        continue;
      }

      if (trimmed.startsWith(':::equation ')) {
        const label = trimmed.slice(12), formula = [];
        while (i + 1 < lines.length && lines[i + 1].trim() !== ':::') formula.push(lines[++i]);
        if (i + 1 < lines.length) i++;
        const tex = formula.join('\n');
        const math = window.katex.renderToString(tex, { displayMode: true, throwOnError: false, trust: false, output: 'htmlAndMathml' });
        out.push(`<figure class="wp-equation"><figcaption>${inline(label, esc)}</figcaption><div class="wp-equation-scroll">${math}</div></figure>`);
        continue;
      }

      const heading = trimmed.match(/^##\s+(.+)$/);
      if (heading) {
        const title = heading[1].trim(), id = 'wp-' + slug(title);
        headings.push({ id, title });
        inSources = title === 'Sources';
        out.push(`<h2 id="${id}" class="wp-section-heading">${inline(title, esc)}</h2>`);
        continue;
      }
      if (/^###\s+/.test(trimmed)) {
        out.push(`<h3>${inline(trimmed.replace(/^###\s+/, ''), esc)}</h3>`);
        continue;
      }
      if (trimmed.startsWith('|')) {
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(cells(lines[i])); i++; }
        i--;
        const head = rows.shift() || [];
        if (rows.length && rows[0].every(cell => /^:?-{3,}:?$/.test(cell.replace(/\s/g, '')))) rows.shift();
        out.push(`<div class="wp-table-scroll"><table><thead><tr>${head.map(cell => `<th>${inline(cell, esc)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${inline(cell, esc)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
        continue;
      }
      if (/^[-*]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*]\s+/, '')); i++;
        }
        i--;
        const tag = inSources ? 'ol' : 'ul';
        out.push(`<${tag}${inSources ? ' class="wp-source-list"' : ''}>${items.map(item => `<li>${inline(item, esc)}</li>`).join('')}</${tag}>`);
        continue;
      }
      const paragraph = [trimmed];
      while (i + 1 < lines.length && lines[i + 1].trim() && !/^(?:#{1,3}\s+|[-*]\s+|\||:::power25|:::equation )/.test(lines[i + 1].trim())) {
        paragraph.push(lines[++i].trim());
      }
      out.push(`<p>${inline(paragraph.join(' '), esc)}</p>`);
    }
    return { html: out.join(''), headings };
  }

  function contents(headings, esc) {
    return headings.map((heading, index) => `<a href="#${heading.id}" data-wp-target="${heading.id}"><span>${String(index + 1).padStart(2, '0')}</span>${esc(heading.title)}</a>`).join('');
  }

  function destroy() {
    if (controller) controller.abort();
    if (observer) observer.disconnect();
    controller = null; observer = null; root = null;
  }

  const DOCS = {
    'canton-network-ecosystem-deep-dive': { src: 'data/whitepaper.md?v=20261202-technical-story', short: 'Canton Ecosystem Deep Dive', kicker: 'Canton Signals · Community Intelligence Brief', title: 'The Canton Network<br>Ecosystem', subtitle: 'A Deep Dive White Paper', prepared: 'Published November 11, 2026 · Updated Dec 2, 2026 · Technical Storytelling edition', meta: ['Updated Dec 2, 2026', 'Canton Signals'], author: 'Canton Signals', asOf: 'December 2, 2026', deckLabel: 'Updated ecosystem deck ⤢', pdfs: false },
    'canton-index-protocol': { src: 'data/cip-whitepaper.md?v=6', short: 'CIPX Whitepaper', kicker: 'Canton Index Protocol · Whitepaper', title: 'Canton Index Protocol<br>(CIPX)', subtitle: 'Open Intelligence for the Canton Network', prepared: 'Reference basket · token not issued · CC-BY-4.0', meta: ['Nov 19, 2026', '50% Canton Coin', '30 constituents'], pdfs: false },
    'canton-issued-carbon-credits': { src: 'data/carbon-credits-whitepaper.md', short: 'Carbon Credits Whitepaper', kicker: 'Infiniti Deep Dive White Paper', title: 'Canton Issued<br>Carbon Credits', subtitle: 'The carbon credit market and Canton\'s approach to high-value market infrastructure', prepared: 'Prepared for the Canton Community Dashboard · November 2026', meta: ['Nov 16, 2026', 'Carbon markets', 'Market infrastructure'], pdfs: false },
  };
  async function render({ view, esc, slug: key }) {
    const D = DOCS[key] || DOCS['canton-network-ecosystem-deep-dive'];
    destroy();
    const current = ++renderId;
    controller = new AbortController();
    root = view;
    view.innerHTML = `<div class="wp-loading"><span class="loader"></span><div><b>Opening the ${D.short}</b><p>Loading the complete paper…</p></div></div>`;
    try {
      const markdownResponse = await fetch(CIH.abs(D.src), { signal: controller.signal });
      if (!markdownResponse.ok) throw new Error(`White-paper source returned HTTP ${markdownResponse.status}`);
      const source = await markdownResponse.text();
      if (current !== renderId || root !== view) return;
      const document = markdown(source, esc), sourceCount = (source.split('## Sources')[1] || '').split('\n').filter(line => /^[-*]\s+/.test(line.trim())).length;
      document.headings.push({ id: 'wp-disclaimer', title: 'Disclaimer — Infiniti Markets LLC' });
      document.html += `<h2 id="wp-disclaimer" class="wp-section-heading">Disclaimer — Infiniti Markets LLC</h2>
        <p>This white paper is published by <strong>Infiniti Markets LLC</strong> as open research for the Canton community. It is provided for informational purposes only and is not investment, legal, tax or accounting advice, nor an offer, solicitation or recommendation to buy, sell or hold any asset, token or security.</p>
        <p>Infiniti Markets LLC does not manage money, hold client assets, or act as a broker, adviser or exchange. No custody, reserves or issued tokens are connected to this research, and any modelled figures — including index values, NAV or basket compositions — are illustrative measurements, not representations of real backing.</p>
        <p>The paper is AI-assisted research built from public sources. Figures cited from third-party and self-reported sources may be revised; verify them at the original publishers listed in Sources before relying on them.</p>
        <p>Nothing here implies endorsement by, or affiliation with, the Canton Network, Digital Asset, or any company, institution or publisher named. All names, logos and trademarks remain the property of their owners.</p>`;
      const isReport = key === 'canton-network-ecosystem-deep-dive';
      const fullDisclosure = window.CantonResearchDisclosure || '';
      const frontDisclaimer = isReport && fullDisclosure ? `<section class="wp-front-disclaimer"><h2>Research Disclaimer &amp; Important Disclosures</h2>${fullDisclosure.split('\n\n').map(p => `<p>${esc(p)}</p>`).join('')}</section>` : '';
      if (isReport) document.html = document.html.replace(/(<h2[^>]*class="wp-section-heading"[^>]*>)([\s\S]*?)(<\/h2>)/g, '$1<span>$2</span><a class="wp-contents-return" href="#wp-contents" data-wp-target="wp-contents">Table of Content ↑</a>$3');
      view.innerHTML = `<article class="wp-page">
        <header class="wp-cover">
          <div class="wp-brand notranslate" translate="no"><img class="wp-logo" src="/canton/orb.svg" alt="" width="34" height="34"><span class="wp-wordmark"><b>Canton</b>Signals</span></div>
          <div class="wp-kicker">${D.kicker}</div>
          <h1>${D.title}</h1>
          <p class="wp-subtitle">${D.subtitle}</p>
          <div class="wp-cover-rule"></div>
          <p class="wp-prepared">${D.prepared}</p>
          <div class="wp-meta">${D.meta.map(m => `<span>${m}</span>`).join('')}${sourceCount ? `<span>${sourceCount} sources</span>` : ''}</div>
          <div class="wp-actions"${CIH.host && key === 'canton-network-ecosystem-deep-dive' ? ` data-document-actions="${key}"` : ''}>
            ${CIH.host && key === 'canton-network-ecosystem-deep-dive' ? '' : `
            ${D.pdfs ? `<a class="action-btn primary" href="/api/public/whitepaper-pdf?slug=canton-deep-dive-dark" target="_blank" rel="noopener" download="Canton-Ecosystem-Whitepaper-Dark.pdf">Download dark PDF ↓</a>
            <a class="action-btn" href="/api/public/whitepaper-pdf?slug=canton-deep-dive-light" target="_blank" rel="noopener" download="Canton-Ecosystem-Whitepaper-Light.pdf">Download light PDF ↓</a>` : ''}
            <a class="action-btn primary" href="#/whitepapers/${key in DOCS ? key : 'canton-network-ecosystem-deep-dive'}/deck">${D.deckLabel || 'View 16-slide deck ⤢'}</a>
            <button class="action-btn" type="button" id="wpPrint">Download PDF ↓</button>`}
          </div>
        </header>
        ${frontDisclaimer}
        <div class="wp-layout${key === 'canton-network-ecosystem-deep-dive' ? ' wp-layout-inline' : ''}">
          <section id="wp-contents" class="wp-toc${key === 'canton-network-ecosystem-deep-dive' ? ' wp-inline-contents' : ''}"><button class="action-btn wp-cover-link" type="button" id="wpCoverTop">↑ Back to cover</button><details open><summary>Table of Contents <span>${document.headings.length} sections</span></summary><nav aria-label="White-paper contents">${contents(document.headings, esc)}</nav></details><div class="wp-toc-note">Research as of ${D.asOf || 'November 2026'}<br>${D.author || 'Infiniti Signals'}</div></section>
          <div class="wp-document"><div class="wp-reading-label">${D.short} <span>Full text</span></div><div class="wp-article">${document.html}</div>
            <footer class="wp-footer"><div class="wp-footer-brand notranslate" translate="no">${D.author || 'Infiniti Signals'}</div><p>This brief is prepared by ${D.author || 'Infiniti Signals'} for the Canton Community Dashboard. It synthesizes publicly available data and reporting as of ${D.asOf || 'November 2026'} and should not be construed as financial, investment, or legal advice. Figures cited from third-party and self-reported sources may be revised; see Sources for provenance.</p><button type="button" class="action-btn" id="wpTop">Back to top ↑</button></footer>
          </div>
        </div>
      </article>`;

      const buttons = [...view.querySelectorAll('[data-wp-target]')];
      const activate = id => buttons.forEach(button => button.classList.toggle('on', button.dataset.wpTarget === id));
      buttons.forEach(button => { button.onclick = event => {
        event.preventDefault();
        const target = view.querySelector('#' + button.dataset.wpTarget);
        if (target) target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
        activate(button.dataset.wpTarget);
        const details = button.closest('details');
        if (details && innerWidth <= 900 && !details.closest('.wp-inline-contents')) details.open = false;
      }; });
      observer = new IntersectionObserver(entries => {
        const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) activate(visible[0].target.id);
      }, { rootMargin: '-12% 0px -72% 0px', threshold: 0 });
      view.querySelectorAll('.wp-section-heading').forEach(heading => observer.observe(heading));
      const printButton = view.querySelector('#wpPrint');
      if (printButton) printButton.onclick = () => window.CantonPDF ? window.CantonPDF.doc({ title: D.title, kicker: D.kicker, subtitle: D.subtitle, meta: [...D.meta, D.prepared], body: view.querySelector('.wp-article').innerHTML, frontMatter: frontDisclaimer, reportCover: isReport, disclaimer: false }) : window.print();
      const backToCover = () => {
        const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
        const scroller = view.closest('.document-dialog-scroll') || CIH.scroller;
        if (scroller) scroller.scrollTo({ top: 0, behavior }); else window.scrollTo({ top: 0, behavior });
        view.querySelector('.wp-toc nav').scrollTop = 0;
        buttons.forEach(button => button.classList.remove('on'));
      };
      view.querySelector('#wpTop').onclick = backToCover;
      view.querySelector('#wpCoverTop').onclick = backToCover;
    } catch (error) {
      if (error.name === 'AbortError' || current !== renderId) return;
      view.innerHTML = `<div class="wp-error"><div class="eyebrow">Provenance</div><h1>${D.short}</h1><p>The document could not be loaded. ${esc(error.message)}</p><button type="button" class="action-btn" id="wpRetry">Try again</button></div>`;
      view.querySelector('#wpRetry').onclick = () => render({ view, esc, slug: key });
    }
  }

  window.CantonWhitePaper = { render, destroy };
})();
