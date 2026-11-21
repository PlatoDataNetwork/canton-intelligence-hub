import logos from '../../public/media/logos.json';
import { imageKey, type ImageCatalog } from '@/lib/responsive-image';
import { ResponsiveImage } from './ResponsiveImage';
import type { ImgHTMLAttributes } from 'react';

const catalog = logos as ImageCatalog;
export function LogoImage({ src, width = 48, height = 48, ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  return <ResponsiveImage {...props} src={src} width={width} height={height}
    image={src ? catalog[imageKey(src)] : undefined} sizes={`${width}px`} />;
}