import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { POST_TAGLINE } from '@/lib/site-meta';

const postRoutes = {
  terminalPost: 'src/routes/_dashboard.signals.$slug.tsx',
  publicPost: 'src/routes/feed_.$slug.tsx',
  legacyPost: 'src/routes/_dashboard.intelligence.$slug.tsx',
};

/* The user fixed the post meta tag: one brand tagline, formatted properly, on every
   single-post page — public /feed/<slug>, Terminal /signals/<slug> and legacy
   /intelligence/<slug>. */
describe('Post meta tagline', () => {
  it('is the brand tagline, formatted with one separator and no double spaces', () => {
    expect(POST_TAGLINE).toBe(
      'Canton Signals — Open Super Intelligence for the Canton Ecosystem. Full Privacy. Free Forever.',
    );
    expect(POST_TAGLINE).not.toMatch(/\s{2,}/);
    expect(POST_TAGLINE.length).toBeLessThanOrEqual(160);
  });

  it('is the description, og:description and twitter:description on every post page', () => {
    for (const file of Object.values(postRoutes)) {
      const src = readFileSync(file, 'utf8');
      expect(src).toContain('{ name: "description", content: POST_TAGLINE }');
      expect(src).toContain('{ property: "og:description", content: POST_TAGLINE }');
      expect(src).toContain('{ name: "twitter:description", content: POST_TAGLINE }');
    }
  });

  it('drops the old generic feed description from the Terminal post page', () => {
    expect(readFileSync(postRoutes.terminalPost, 'utf8')).not.toContain(
      'Live Canton Network and registry-company news',
    );
  });
});
