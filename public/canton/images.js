var safeHref = function (u) { var s = String(u == null ? '' : u).trim(); if (!s) return ''; if (/^(#|\/(?!\/)|\.\/|\?)/.test(s)) return s; try { var x = new URL(s, location.href); return ['http:', 'https:', 'mailto:'].indexOf(x.protocol) >= 0 ? s : ''; } catch (e) { return ''; } };
/* Responsive images shared by the classic dashboard and its native host. */
(function () {
  const catalog = window.CantonImageCatalog || {};
  const host = 'https://project--0010867a-6723-40dc-979c-6835a3042bf7.lovable.app';
  const escape = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const key = src => {
    try { const u = new URL(src, location.origin); return u.pathname.startsWith('/__l5e/') || u.origin === location.origin ? u.pathname : src; }
    catch { return src; }
  };
  const url = src => src.startsWith('/__l5e/') ? host + src : src;
  function attributes(src, width, height, sizes, eager) {
    const image = catalog[key(src)], variants = image?.variants;
    let chosen = src, srcset = '';
    if (variants?.length) {
      chosen = url(variants[0].url);
      srcset = variants.map(v => `${url(v.url)} ${v.width}w`).join(', ');
    } else {
      try {
        const u = new URL(src, location.origin);
        if (u.hostname === 'avatars.githubusercontent.com' || (u.hostname === 'github.com' && /\.png$/.test(u.pathname))) {
          srcset = [1, 2, 3].map(d => { const v = new URL(u); v.searchParams.delete('size'); v.searchParams.delete('s'); v.searchParams.set(u.hostname === 'github.com' ? 'size' : 's', String((width || 40) * d)); return `${v.href} ${d}x`; }).join(', ');
          chosen = srcset.split(' ')[0];
        }
      } catch { /* Unsupported sources stay unchanged. */ }
    }
    const w = width || image?.width, h = height || image?.height;
    // srcset comes before src so the browser doesn't fetch the original first.
    return `decoding="async" loading="${eager ? 'eager' : 'lazy'}"${srcset ? ` srcset="${escape(srcset)}" sizes="${escape(sizes || '100vw')}"` : ''}${w ? ` width="${w}"` : ''}${h ? ` height="${h}"` : ''} data-image-original="${escape(src)}" src="${escape(chosen)}"`;
  }
  function html(markup) {
    // Process only img tags; no remote fetching or arbitrary HTML execution here.
    return markup.replace(/<img\b[^>]*>/gi, tag => {
      if (/\bsrcset=|data-image-original=/.test(tag)) return tag;
      const match = tag.match(/\bsrc="([^"]+)"/i); if (!match) return tag;
      const src = match[1].replace(/&amp;/g, '&');
      const image = catalog[key(src)];
      const w = Number(tag.match(/\bwidth="(\d+)"/)?.[1]) || (/(?:logo|avatar)/i.test(tag) ? 48 : undefined);
      const h = Number(tag.match(/\bheight="(\d+)"/)?.[1]) || (w && !image ? w : undefined);
      const sizes = w && w <= 192 ? `${w}px` : '(max-width: 900px) calc(100vw - 48px), 880px';
      return tag.replace(/\s(?:src|width|height|loading|decoding)="[^"]*"/gi, '').replace(/>$/, ` ${attributes(src, w, h, sizes, false)}>`);
    });
  }
  function resolve(src, width) {
    const variants = catalog[key(src)]?.variants;
    if (!variants?.length) return src;
    return url((variants.find(v => v.width >= width) || variants[variants.length - 1]).url);
  }
  function enhance(root) {
    if (window.CIH?.host && root.id !== 'view' && !root.closest('#view')) return;
    root.querySelectorAll('img:not([data-image-original])').forEach(img => {
      if (!img.hasAttribute('decoding')) img.decoding = 'async';
      if (!img.hasAttribute('loading')) img.loading = 'lazy';
      const src = img.getAttribute('src');
      if (!src || img.hasAttribute('srcset')) return;
      const wrapper = document.createElement('template'); wrapper.innerHTML = html(img.outerHTML);
      const updated = wrapper.content.firstElementChild;
      if (!updated) return;
      for (const attribute of updated.attributes) img.setAttribute(attribute.name, attribute.value);
    });
  }
  window.CantonImages = { attributes, html, resolve, enhance };
  document.addEventListener('error', event => {
    const image = event.target;
    if (image?.tagName !== 'IMG' || !image.dataset.imageOriginal || image.dataset.imageFallback) return;
    if (image.src === new URL(image.dataset.imageOriginal, location.origin).href) return;
    event.stopImmediatePropagation(); image.dataset.imageFallback = 'true';
    image.removeAttribute('srcset'); image.removeAttribute('sizes'); image.src = image.dataset.imageOriginal;
  }, true);
  // Fallback for optional images injected by source widgets after their initial render.
  const observer = new MutationObserver(records => { for (const record of records) for (const node of record.addedNodes) if (node.nodeType === 1) { if (node.tagName === 'IMG') enhance(node.parentElement || document); else enhance(node); } });
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();