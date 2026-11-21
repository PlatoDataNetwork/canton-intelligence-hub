import { useEffect } from 'react';

/** Lightweight defaults for optional/third-party images not owned by a page renderer. */
export function ImageLoading() {
  useEffect(() => {
    function improve(root: Element) {
      const images = root instanceof HTMLImageElement ? [root] : root.querySelectorAll<HTMLImageElement>('img');
      for (const image of images) {
        if (!image.hasAttribute('decoding')) image.decoding = 'async';
        if (!image.hasAttribute('loading')) {
          const box = image.getBoundingClientRect();
          image.loading = box.top >= window.innerHeight || box.bottom <= 0 ? 'lazy' : 'eager';
        }
      }
    }
    improve(document.documentElement);
    const observer = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) if (node instanceof Element) improve(node);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return null;
}