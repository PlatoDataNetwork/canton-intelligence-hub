export type ImageVariant = { width: number; height: number; url: string; bytes: number };
export type ImageSource = { width: number; height: number; originalBytes: number; variants: ImageVariant[] };
export type ImageCatalog = Record<string, ImageSource>;

// External deployments do not proxy Lovable's asset endpoint. Keep their existing
// working asset origin, rather than breaking pictures on those deployments.
const ASSET_HOST = 'https://canton-ecosystem-compass.lovable.app';
export function assetUrl(url: string): string {
  if (!url.startsWith('/__l5e/')) return url;
  return ASSET_HOST + url;
}

export function imageKey(src: string): string {
  if (!src.startsWith('http')) return src.split('?')[0] ?? src;
  try {
    const url = new URL(src);
    return url.pathname.startsWith('/__l5e/') ? url.pathname : src;
  } catch { return src; }
}

export function responsiveSource(image: ImageSource | undefined, sizes: string, fallback: string) {
  const first = image?.variants[0];
  if (!image || !first) return { src: fallback };
  return {
    src: assetUrl(first.url),
    srcSet: image.variants.map((v) => `${assetUrl(v.url)} ${v.width}w`).join(', '),
    sizes,
    width: image.width,
    height: image.height,
  };
}

/** Only use URL transformations actually supported by the upstream provider. */
export function providerSource(src: string, width: number) {
  try {
    const url = new URL(src);
    if (!(width > 0)) return { src };
    if (url.hostname === 'avatars.githubusercontent.com' || (url.hostname === 'github.com' && /\.png$/.test(url.pathname))) {
      const candidates = [width, width * 2, width * 3].map((size) => {
        const variant = new URL(url);
        variant.searchParams.delete('size'); variant.searchParams.delete('s');
        variant.searchParams.set(url.hostname === 'github.com' ? 'size' : 's', String(size));
        return `${variant.href} ${size / width}x`;
      });
      const first = candidates[0]?.split(' ')[0];
      return { src: first ?? src, srcSet: candidates.join(', ') };
    }
    // CoinGecko publishes these three named variants; don't invent resize APIs.
    if (['coin-images.coingecko.com', 'assets.coingecko.com'].includes(url.hostname) && /\/large\//.test(url.pathname)) {
      return { src: src.replace('/large/', '/small/'), srcSet: `${src.replace('/large/', '/small/')} 1x, ${src} 2x` };
    }
    if (url.hostname === 'i.ytimg.com' && /^\/vi\/[\w-]+\/(?:mqdefault|hqdefault|sddefault|maxresdefault)\.jpg$/.test(url.pathname)) {
      const base = url.href.replace(/[^/]+\.jpg$/, '');
      return { src: `${base}mqdefault.jpg`, srcSet: `${base}mqdefault.jpg 320w, ${base}hqdefault.jpg 480w, ${base}sddefault.jpg 640w`, sizes: '(max-width: 640px) calc(100vw - 48px), (max-width: 1024px) 45vw, 30vw' };
    }
  } catch { /* Relative assets and unknown providers remain untouched. */ }
  return { src };
}