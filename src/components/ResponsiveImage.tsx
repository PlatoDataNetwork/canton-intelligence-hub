import { useState, type ImgHTMLAttributes } from 'react';
import { providerSource, responsiveSource, type ImageSource } from '@/lib/responsive-image';

type Props = ImgHTMLAttributes<HTMLImageElement> & { image?: ImageSource | undefined; sizes?: string; priority?: boolean };

/** Keep SVGs and unsupported remote URLs unchanged; always preserve caller fallbacks. */
export function ResponsiveImage({ image, src, sizes = '100vw', priority = false, width, height, loading, decoding, onError, ...props }: Props) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const fallback = src ?? '';
  const candidates = failedSource === fallback ? { src: fallback } : image
    ? responsiveSource(image, sizes, fallback)
    : providerSource(fallback, typeof width === 'number' ? width : 48);
  return <img {...props} {...candidates} width={width ?? image?.width} height={height ?? image?.height}
    loading={priority ? 'eager' : loading ?? 'lazy'} decoding={decoding ?? 'async'}
    fetchPriority={priority ? 'high' : 'auto'}
    onError={(event) => {
      if (failedSource !== fallback && event.currentTarget.currentSrc !== new URL(fallback, document.baseURI).href) {
        setFailedSource(fallback); return;
      }
      onError?.(event);
    }} />;
}