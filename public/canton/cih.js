/* Canton host bridge. The static dashboard reads and writes its route through window.CIH.
   Standalone (index.html) it maps to the real location hash; when the native /app shell
   hosts these scripts in-page it predefines CIH so routes map to /app/... URLs. */
window.CIH = window.CIH || {
  host: false,
  get hash() { return location.hash; },
  set hash(v) { location.hash = v; },
  replace(v) { location.replace(v); },
  quiet(v) { history.replaceState(history.state, '', v); },
  listen(f) { addEventListener('hashchange', f); },
  abs(u) { return u; },
  scroller: null,
};
