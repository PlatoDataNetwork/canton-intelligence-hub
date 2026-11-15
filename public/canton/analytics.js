/* Presentation-only adapters for existing legacy analytics. No fetching or calculations. */
(function () {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function prepare(view, page) {
    view.classList.add('analytics-view');
    view.dataset.analytics = page;
    if (!document.querySelector('link[data-analytics-styles]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet'; link.href = '/canton/analytics.css?v=1';
      link.dataset.analyticsStyles = 'true'; document.head.appendChild(link);
    }
  }
  const state = (title, description = '', kind = 'unavailable') => `<div class="an-state an-state-${esc(kind)}" role="${kind === 'error' ? 'alert' : 'status'}"><span class="an-state-mark" aria-hidden="true">${kind === 'error' ? '!' : '—'}</span><div><strong>${esc(title)}</strong>${description ? `<p>${esc(description)}</p>` : ''}</div></div>`;
  const skeleton = (label = 'Loading observations') => `<div class="an-skeleton" role="status" aria-label="${esc(label)}"><span></span><span></span><span></span></div>`;
  const source = (name, timestamp) => `<div class="an-source"><span>${esc(name)}</span>${timestamp ? `<span>Snapshot · ${esc(timestamp)}</span>` : ''}</div>`;
  window.CantonAnalytics = { prepare, state, skeleton, source };
})();