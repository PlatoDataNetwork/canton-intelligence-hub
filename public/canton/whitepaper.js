/* Canton Intelligence — Infiniti Signals white-paper reader. */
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
      while (i + 1 < lines.length && lines[i + 1].trim() && !/^(?:#{1,3}\s+|[-*]\s+|\|)/.test(lines[i + 1].trim())) {
        paragraph.push(lines[++i].trim());
      }
      out.push(`<p>${inline(paragraph.join(' '), esc)}</p>`);
    }
    return { html: out.join(''), headings };
  }

  function contents(headings, esc) {
    return headings.map((heading, index) => `<button type="button" data-wp-target="${heading.id}"><span>${String(index + 1).padStart(2, '0')}</span>${esc(heading.title)}</button>`).join('');
  }

  async function getJson(url, signal) {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
    return response.json();
  }

  function destroy() {
    if (controller) controller.abort();
    if (observer) observer.disconnect();
    controller = null; observer = null; root = null;
  }

  async function render({ view, esc }) {
    destroy();
    const current = ++renderId;
    controller = new AbortController();
    root = view;
    view.innerHTML = `<div class="wp-loading"><span class="loader"></span><div><b>Opening the Canton white paper</b><p>Loading the complete paper and both PDF editions…</p></div></div>`;
    try {
      const [markdownResponse, dark, light] = await Promise.all([
        fetch('data/whitepaper.md', { signal: controller.signal }),
        getJson('assets/canton-whitepaper-dark.pdf.asset.json', controller.signal),
        getJson('assets/canton-whitepaper-light.pdf.asset.json', controller.signal),
      ]);
      if (!markdownResponse.ok) throw new Error(`White-paper source returned HTTP ${markdownResponse.status}`);
      const source = await markdownResponse.text();
      if (current !== renderId || root !== view) return;
      const document = markdown(source, esc), sourceCount = (source.split('## Sources')[1] || '').split('\n').filter(line => /^[-*]\s+/.test(line.trim())).length;
      view.innerHTML = `<article class="wp-page">
        <header class="wp-cover">
          <div class="wp-brand notranslate" translate="no"><span class="wp-brand-mark">∞</span><span>Infiniti <b>Signals</b></span></div>
          <div class="wp-kicker">Infiniti Signals · Community Intelligence Brief</div>
          <h1>The Canton Network<br>Ecosystem</h1>
          <p class="wp-subtitle">A Deep Dive White Paper</p>
          <div class="wp-cover-rule"></div>
          <p class="wp-prepared">Prepared for the Canton Community Dashboard · November 2026</p>
          <div class="wp-meta"><span>Nov 11, 2026</span><span>@Bryan</span><span>14-page PDF</span><span>${sourceCount} sources</span></div>
          <div class="wp-actions">
            <a class="action-btn primary" href="${esc(dark.url)}" target="_blank" rel="noopener" download="Canton-Ecosystem-Whitepaper-Dark.pdf">Download dark PDF ↓</a>
            <a class="action-btn" href="${esc(light.url)}" target="_blank" rel="noopener" download="Canton-Ecosystem-Whitepaper-Light.pdf">Download light PDF ↓</a>
            <button class="action-btn" type="button" id="wpPrint">Print / save</button>
          </div>
        </header>
        <div class="wp-layout">
          <aside class="wp-toc"><details open><summary>Contents <span>${document.headings.length} sections</span></summary><nav aria-label="White-paper contents">${contents(document.headings, esc)}</nav></details><div class="wp-toc-note">Research as of November 2026<br>Infiniti Signals</div></aside>
          <div class="wp-document"><div class="wp-reading-label">White Paper on Canton <span>Full text</span></div><div class="wp-article">${document.html}</div>
            <footer class="wp-footer"><div class="wp-footer-brand notranslate" translate="no">Infiniti Signals</div><p>This brief is prepared by Infiniti Signals for the Canton Community Dashboard. It synthesizes publicly available data and reporting as of November 2026 and should not be construed as financial, investment, or legal advice. Figures cited from third-party and self-reported sources may be revised; see Sources for provenance.</p><button type="button" class="action-btn" id="wpTop">Back to top ↑</button></footer>
          </div>
        </div>
      </article>`;

      const buttons = [...view.querySelectorAll('[data-wp-target]')];
      const activate = id => buttons.forEach(button => button.classList.toggle('on', button.dataset.wpTarget === id));
      buttons.forEach(button => { button.onclick = () => {
        const target = view.querySelector('#' + button.dataset.wpTarget);
        if (target) target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
        activate(button.dataset.wpTarget);
        const details = button.closest('details');
        if (details && innerWidth <= 900) details.open = false;
      }; });
      observer = new IntersectionObserver(entries => {
        const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) activate(visible[0].target.id);
      }, { rootMargin: '-12% 0px -72% 0px', threshold: 0 });
      view.querySelectorAll('.wp-section-heading').forEach(heading => observer.observe(heading));
      view.querySelector('#wpPrint').onclick = () => window.print();
      view.querySelector('#wpTop').onclick = () => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    } catch (error) {
      if (error.name === 'AbortError' || current !== renderId) return;
      view.innerHTML = `<div class="wp-error"><div class="eyebrow">Provenance</div><h1>White Paper on Canton</h1><p>The document could not be loaded. ${esc(error.message)}</p><button type="button" class="action-btn" id="wpRetry">Try again</button></div>`;
      view.querySelector('#wpRetry').onclick = () => render({ view, esc });
    }
  }

  window.CantonWhitePaper = { render, destroy };
})();
