import { describe, expect, it } from 'vitest';
import { imageKey, providerSource, responsiveSource, type ImageSource } from './responsive-image';

const source: ImageSource = {
  width: 1920, height: 1080, originalBytes: 240000,
  variants: [
    { width: 640, height: 360, url: '/__l5e/assets-v1/a/screenshot-640.webp', bytes: 12000 },
    { width: 1280, height: 720, url: '/__l5e/assets-v1/b/screenshot-1280.webp', bytes: 30000 },
  ],
};

describe('responsive image selection', () => {
  it('offers real encoded widths and preserves the source aspect ratio', () => {
    const output = responsiveSource(source, '(max-width: 720px) 100vw, 1192px', '/tour/original.png');
    expect(output.srcSet).toContain('screenshot-640.webp 640w');
    expect(output.srcSet).toContain('screenshot-1280.webp 1280w');
    expect(output.sizes).toBe('(max-width: 720px) 100vw, 1192px');
    expect(output.width).toBe(1920);
    expect(output.height).toBe(1080);
  });

  it('leaves missing catalog images at their original source', () => {
    expect(responsiveSource(undefined, '100vw', '/tour/original.png')).toEqual({ src: '/tour/original.png' });
    expect(responsiveSource({ ...source, variants: [] }, '100vw', '/tour/original.png')).toEqual({ src: '/tour/original.png' });
  });

  it('matches cache-busted research images and absolute asset pointers', () => {
    expect(imageKey('/canton/research/img/da-c1.png?v=2')).toBe('/canton/research/img/da-c1.png');
    expect(imageKey('https://example.com/__l5e/assets-v1/a/chart.webp')).toBe('/__l5e/assets-v1/a/chart.webp');
    expect(imageKey('https://example.com/logo.png?v=2')).toBe('https://example.com/logo.png?v=2');
  });

  it('requests GitHub avatars at one, two and three device-pixel densities', () => {
    const result = providerSource('https://avatars.githubusercontent.com/u/123?v=4&s=400', 40);
    expect(result.src).toBe('https://avatars.githubusercontent.com/u/123?v=4&s=40');
    expect(result.srcSet).toContain('s=80 2x');
    expect(result.srcSet).toContain('s=120 3x');
  });

  it('does not invent transform URLs for unknown providers or SVG assets', () => {
    const original = 'https://example.org/company-logo.svg';
    expect(providerSource(original, 48)).toEqual({ src: original });
    expect(providerSource('https://github.com/example.png', 0)).toEqual({ src: 'https://github.com/example.png' });
  });
});